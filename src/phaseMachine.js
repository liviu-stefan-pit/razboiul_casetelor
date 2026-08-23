'use strict';

const {
  createGameState,
  startGame,
  adoptResolvedState,
  hasNightAction,
  getPlayerById,
  pushChat,
  resetToLobby,
  shouldAbandonNoHumans,
  isBotControlled,
  sweepAfkPlayers,
  addOneBot,
  removeOneBot,
  forcePlayerRole,
} = require('./gameState');
const { logError } = require('./errorLog');
const { resolveNight } = require('./nightResolver');
const { resolveVotes, peekLynchTarget, buildVoteTally } = require('./dayResolver');
const { checkWin } = require('./winConditions');
const { applyBotNightActions, applyBotDayChat, applyBotVotes, applyDefenseChat, followGodfatherTarget } = require('./bots');
const { maybeBotLine } = require('./botChat');
const { ingestNightKnowledge, noteChat } = require('./botMemory');
const { applyLynchBelief, decayHeats, initBeliefs } = require('./botBelief');
const { assignPersona } = require('./botPersona');
const { resetDayReacts, collectReactions, produceReaction } = require('./botReact');
const { resetDefenseSwings, planDefenseVoteSwings, applyVoteSwing } = require('./defenseVotes');
const { getRole, formatRoleLabel } = require('./roles');
const { formatWin, formatNightFall, formatBotsContinue } = require('./events');
const { reasonText, winLabelsMap } = require('./rulesCopy');
const { randomFn, shuffle } = require('./roleAssignment');
const {
  buildAnnouncement,
  announceDurationMs,
  extraMorningDeaths,
} = require('./announce');

function recordDeaths(bucket, deaths) {
  if (!bucket || !deaths) return;
  for (const death of deaths) {
    if (!death || !death.role) continue;
    bucket[death.role] = (bucket[death.role] || 0) + 1;
  }
}

function appendEvents(state, events) {
  if (!events) return;
  for (const event of events) {
    state.events.push(event);
    if (state.events.length > 120) state.events.shift();
  }
}

function enterNight(state) {
  state.phase = 'night';
  state.nightActions = {};
  state.endsAt = null;
  state.privateInbox = {};
  state.announcement = null;
}

function enterDay(state) {
  state.phase = 'day';
  state.votes = {};
  state.endsAt = null;
  state.defenseTargetId = null;
  state.defenseRetargets = 0;
  state.defenseHistory = [];
  state.announcement = null;
  resetDayReacts(state);
  resetDefenseSwings(state);
}

function enterGameOver(state, winners, reason) {
  state.phase = 'gameover';
  state.endsAt = null;
  state.winners = Array.isArray(winners) ? winners.slice() : [];
  state.winReason = reason || state.winReason || null;
  for (const player of state.players) {
    player.revealedRole = player.role;
  }
  appendEvents(state, [{ type: 'win', text: formatWin(state.winners, state.winReason) }]);
}

function gameOverPayload(state) {
  return {
    winners: (state.winners || []).slice(),
    roles: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      faction: p.faction,
      alive: p.alive,
    })),
  };
}

function resolveNightPhase(state, extra = {}) {
  const actionsSnapshot = { ...(state.nightActions || {}) };
  const result = resolveNight(state, state.nightActions || {});
  adoptResolvedState(state, result.newState);
  ingestNightKnowledge(state, result.privateResults, actionsSnapshot);
  state.nightActions = {};
  state.lastNightDeaths = result.deaths || [];
  state.lastNightSaves = result.saves || [];
  state.lastNightBulletin = (result.publicEvents || []).map((event) => {
    const row = { type: event.type, text: event.text };
    if (event.name) row.name = event.name;
    return row;
  });
  state.privateInbox = {};
  for (const pr of result.privateResults) {
    if (!state.privateInbox[pr.playerId]) state.privateInbox[pr.playerId] = [];
    state.privateInbox[pr.playerId].push(pr);
  }
  appendEvents(state, result.publicEvents);
  recordDeaths(extra.deathsByRole, result.deaths);
  return result;
}

function resolveDayPhase(state, extra = {}) {
  const result = resolveVotes(state, state.votes || {});
  adoptResolvedState(state, result.newState);
  state.votes = {};
  appendEvents(state, result.publicEvents);
  if (result.eliminated) {
    recordDeaths(extra.deathsByRole, [result.eliminated]);
    applyLynchBelief(state, result.eliminated);
  }
  const decay = extra.heatDecay != null ? extra.heatDecay : 0.7;
  decayHeats(state, decay);
  return result;
}

function allNightActionsIn(state) {
  return state.players.filter(hasNightAction).every((p) =>
    Object.prototype.hasOwnProperty.call(state.nightActions, p.id),
  );
}

function idleHumansReady(state) {
  return state.players
    .filter((p) => p.alive && !isBotControlled(p) && !hasNightAction(p))
    .every((p) => Object.prototype.hasOwnProperty.call(state.nightActions, p.id));
}

function allLivingHumansVoted(state) {
  const humans = state.players.filter((p) => p.alive && !isBotControlled(p));
  if (humans.length === 0) return true;
  return humans.every((p) => state.votes[p.id]);
}

function allAliveVoted(state) {
  const alive = state.players.filter((p) => p.alive);
  if (alive.length === 0) return true;
  return alive.every((p) => state.votes[p.id]);
}

function validateNightAction(state, player, payload) {
  if (state.phase !== 'night') return 'Nu e noapte.';
  if (!player || !player.alive) return 'Ești spectator.';
  const meta = getRole(player.role);

  if (!meta || !meta.nightAction) {
    if (payload && (payload.action === 'wait' || payload.action === 'pass')) return null;
    return 'Rolul tău nu are acțiune nocturnă.';
  }

  if (player.role === 'pirotehnist') {
    if (payload.action === 'ignite') return null;
    if (payload.action === 'douse' || payload.targetId) {
      const target = getPlayerById(state, payload.targetId);
      if (!target || !target.alive) return 'Țintă invalidă.';
      return null;
    }
    return 'Alege Stropește sau Scânteia.';
  }

  if (meta.needsTarget) {
    const target = getPlayerById(state, payload.targetId);
    if (!target || !target.alive) return 'Țintă invalidă.';
    if (target.id === player.id && meta.canTargetSelf === false) {
      return 'Nu te poți ținti pe tine.';
    }
    if (player.role === 'rocker' && target.id === player.id && player.selfProtectedLastNight) {
      return 'Nu te poți autoproteja două nopți la rând.';
    }
  }
  return null;
}

function validateVote(state, player, targetId) {
  if (state.phase !== 'day' && state.phase !== 'defense') return 'Nu e ziua votului.';
  if (!player || !player.alive) return 'Ești spectator.';
  if (targetId == null) return null;
  const target = getPlayerById(state, targetId);
  if (!target || !target.alive) return 'Țintă invalidă.';
  return null;
}

function heatDecayOf(config, extra) {
  if (extra && extra.heatDecay != null) return extra.heatDecay;
  return config && config.botChat && config.botChat.heatDecay;
}

/**
 * Play unresolved night/day phases with bots until checkWin.
 * Does not call enterGameOver — the caller decides how to close.
 */
function playUntilOver(state, config, extra = {}) {
  const rng = extra.rng || Math.random;
  const deathsByRole = extra.deathsByRole || {};
  const heatDecay = heatDecayOf(config, extra);
  let steps = 0;
  const cap = extra.cap || ((state.maxDays || 20) * 6 + 10);

  while (state.phase !== 'gameover') {
    if (++steps > cap) {
      const seed = extra.seed != null ? `seed=${extra.seed}, ` : '';
      throw new Error(`Meciul nu s-a terminat (${seed}zi=${state.dayNumber}, faza=${state.phase})`);
    }
    if (state.phase === 'night') {
      appendEvents(state, [{ type: 'night', text: formatNightFall() }]);
      applyBotNightActions(state, rng, config);
      resolveNightPhase(state, { deathsByRole, heatDecay });
      const win = checkWin(state);
      if (win.over) return win;
      enterDay(state);
    } else if (state.phase === 'day' || state.phase === 'defense') {
      if (state.phase === 'defense') state.phase = 'day';
      applyBotDayChat(state, rng, config, 0);
      applyBotDayChat(state, rng, config, 1);
      applyBotDayChat(state, rng, config, 2);
      applyBotVotes(state, rng);
      applyDefenseChat(state, rng, config);
      resolveDayPhase(state, { deathsByRole, heatDecay });
      const win = checkWin(state);
      if (win.over) return win;
      state.dayNumber += 1;
      enterNight(state);
    } else {
      throw new Error(`Fază neașteptată: ${state.phase}`);
    }
  }

  return {
    winners: (state.winners || []).slice(),
    over: true,
    reason: state.winReason || null,
  };
}

/**
 * After the last human dies, fast-forward the remaining days among bots.
 * Current phase is assumed already resolved (same hook as finishIfOverOrAbandoned).
 */
function continueAbandonedBots(state, config, extra = {}) {
  const already = checkWin(state);
  if (already.over) return already;
  appendEvents(state, [{ type: 'system', text: formatBotsContinue() }]);
  if (state.phase === 'night') {
    enterDay(state);
  } else if (state.phase === 'day' || state.phase === 'defense' || state.phase === 'announce') {
    state.dayNumber += 1;
    enterNight(state);
  }
  return playUntilOver(state, config, extra);
}

function runHeadlessGame(config, seed) {
  const state = createGameState(config);
  const rng = randomFn(seed);
  const deathsByRole = {};
  const started = startGame(state, { rng });
  if (!started.ok) throw new Error(started.message);

  const win = playUntilOver(state, config, { rng, deathsByRole, seed });
  enterGameOver(state, win.winners, win.reason);

  return {
    winners: state.winners.slice(),
    dayNumber: state.dayNumber,
    deathsByRole,
    state,
  };
}

function createPhaseRuntime(state, config, hooks = {}) {
  const timers = { phase: null, botVote: null, chat: [], reactions: [], afk: null };
  let rng = hooks.rng || Math.random;
  const deathsByRole = {};
  let announceDone = null;

  function guard(label, fn) {
    return function guarded(...args) {
      try {
        return fn.apply(this, args);
      } catch (err) {
        logError(err, {
          where: label,
          phase: state.phase,
          dayNumber: state.dayNumber,
        });
        return undefined;
      }
    };
  }

  function phaseDurationSec(kind) {
    const fast = state.fastMode && config.fastMode;
    if (kind === 'night') {
      if (fast && config.fastMode.nightDurationSec != null) return config.fastMode.nightDurationSec;
      return config.nightDurationSec || 60;
    }
    if (kind === 'day') {
      if (fast && config.fastMode.dayDurationSec != null) return config.fastMode.dayDurationSec;
      return config.dayDurationSec || 120;
    }
    return config.defenseDurationSec != null ? config.defenseDurationSec : 25;
  }

  function clearTimers() {
    if (timers.phase) clearTimeout(timers.phase);
    if (timers.botVote) clearTimeout(timers.botVote);
    for (const t of timers.chat) clearTimeout(t);
    for (const job of timers.reactions) {
      if (job && job.timer) clearTimeout(job.timer);
    }
    timers.phase = null;
    timers.botVote = null;
    timers.chat = [];
    timers.reactions = [];
  }

  function emitPhase() {
    if (hooks.onPhaseChange) {
      hooks.onPhaseChange({
        phase: state.phase,
        endsAt: state.endsAt,
        dayNumber: state.dayNumber,
        announcement: state.announcement || null,
      });
    }
  }

  function enterAnnounceLive(announcement, onDone) {
    const extra = announcement && announcement.kind === 'morning'
      ? extraMorningDeaths(announcement.subjects)
      : 0;
    const ms = announcement
      ? announceDurationMs(announcement.kind, config, extra)
      : 0;
    state.announcement = announcement || null;
    announceDone = onDone;
    if (!ms) {
      announceDone = null;
      onDone();
      return;
    }
    state.phase = 'announce';
    state.endsAt = Date.now() + ms;
    emitPhase();
    broadcast();
    timers.phase = setTimeout(guard('announce', () => {
      if (state.phase !== 'announce') return;
      const done = announceDone;
      announceDone = null;
      if (done) done();
    }), ms);
  }

  function accusedSubject(player) {
    return player ? { id: player.id, name: player.name } : null;
  }

  function lynchSubject(eliminated) {
    if (!eliminated) return null;
    return {
      id: eliminated.playerId,
      name: eliminated.name,
      role: eliminated.role,
      roleName: formatRoleLabel(eliminated.role),
      cause: 'lynch',
    };
  }

  function morningSubjects(deaths, saves) {
    const deathSubs = (deaths || []).map((d) => ({
      id: d.playerId,
      name: d.name,
      role: d.role,
      roleName: formatRoleLabel(d.role),
      cause: d.cause,
      causes: d.causes || [d.cause],
      lastAction: d.lastAction || null,
    }));
    const saveSubs = (saves || []).map((s) => ({
      id: s.playerId || s.targetId,
      name: s.name,
      cause: 'saved',
      kind: 'saved',
    }));
    return deathSubs.concat(saveSubs);
  }

  function broadcast() {
    if (hooks.onBroadcast) hooks.onBroadcast();
  }

  function emitEvents(events) {
    if (!hooks.onGameEvent || !events) return;
    for (const event of events) hooks.onGameEvent(event);
  }

  function emitPrivates(results) {
    if (!hooks.onPrivateMessage || !results) return;
    for (const pr of results) {
      hooks.onPrivateMessage(pr.playerId, {
        kind: pr.kind,
        text: pr.text,
        data: pr.data,
      });
    }
  }

  function finishAsGameOver(winners, reason) {
    flushPendingHumanReactions();
    state.winners = Array.isArray(winners) ? winners.slice() : [];
    state.winReason = reason || null;
    const announcement = buildAnnouncement('final', {
      winners: state.winners,
      winLabels: winLabelsMap(),
      reason: state.winReason,
      reasonText: reasonText(state.winReason),
    }, rng);
    enterAnnounceLive(announcement, () => {
      enterGameOver(state, winners, reason);
      if (hooks.onGameOver) hooks.onGameOver(gameOverPayload(state));
      emitEvents(state.events.slice(-1));
      emitPhase();
      broadcast();
    });
  }

  function finishIfOverOrAbandoned() {
    try {
      const win = checkWin(state);
      if (win.over) {
        finishAsGameOver(win.winners, win.reason);
        return true;
      }
      if (shouldAbandonNoHumans(state)) {
        const before = state.events.length;
        const played = continueAbandonedBots(state, config, {
          rng,
          deathsByRole,
          heatDecay: config.botChat && config.botChat.heatDecay,
        });
        emitEvents(state.events.slice(before));
        finishAsGameOver(played.winners, played.reason);
        return true;
      }
      return false;
    } catch (err) {
      logError(err, { where: 'finishIfOverOrAbandoned', phase: state.phase, dayNumber: state.dayNumber });
      return false;
    }
  }

  function emitBotChat(msg) {
    if (!msg) return;
    pushChat(state, msg);
    noteChat(state, msg);
    if (hooks.onChat) hooks.onChat(msg);
    broadcast();
    scheduleDefenseSwings(msg);
  }

  function scheduleDefenseSwings(msg) {
    if (state.phase !== 'defense' || !msg) return;
    const swings = planDefenseVoteSwings(state, msg, rng, config);
    for (const item of swings) {
      const jt = setTimeout(guard('defenseSwing', () => {
        if (state.phase !== 'defense') return;
        applyVoteSwing(state, item);
        broadcast();
      }), item.delayMs);
      timers.chat.push(jt);
    }
  }

  function chatPhaseOpen() {
    return state.phase === 'day' || state.phase === 'defense';
  }

  function fireReactionJob(item, opts = {}) {
    if (!opts.force && !chatPhaseOpen()) return;
    const bot = state.players.find((p) => p.id === item.botId);
    const reply = produceReaction(state, bot, item.trigger, rng, config);
    if (!reply) return;
    emitBotChat(reply);
    if (!opts.chain && item.trigger && item.trigger.kind === 'insulted' && rng() < 0.3) {
      scheduleReactions(reply, { chain: true, onlyCounterSwear: true });
    }
  }

  function flushPendingHumanReactions() {
    const jobs = (timers.reactions || []).filter((job) => job && job.humanDirected);
    timers.reactions = (timers.reactions || []).filter((job) => job && !job.humanDirected);
    for (const job of jobs) {
      if (job.timer) clearTimeout(job.timer);
      job.timer = null;
      fireReactionJob(job, { force: true, chain: job.chain });
    }
  }

  function scheduleReactions(msg, opts = {}) {
    if (!msg || !chatPhaseOpen()) return;
    const picked = collectReactions(state, msg, rng, config, opts);
    for (const item of picked) {
      const job = {
        botId: item.botId,
        trigger: item.trigger,
        humanDirected: msg.fromBot === false && (
          item.trigger.kind === 'insulted'
          || item.trigger.kind === 'accused'
          || item.trigger.kind === 'addressed'
        ),
        chain: !!opts.chain,
        timer: null,
      };
      job.timer = setTimeout(guard('reaction', () => {
        timers.reactions = timers.reactions.filter((j) => j !== job);
        if (!chatPhaseOpen()) return;
        fireReactionJob(job, { chain: job.chain });
      }), item.delayMs);
      timers.reactions.push(job);
    }
  }

  function onPublicChat(msg) {
    scheduleReactions(msg);
    scheduleDefenseSwings(msg);
  }

  function scheduleChatWaves(dayMs) {
    const firstMs = 1500;
    const fractions = [Math.min(firstMs / Math.max(dayMs, 1), 0.05), 0.25, 0.5];
    for (let wave = 0; wave < 3; wave++) {
      const base = Math.floor(dayMs * fractions[wave]);
      const t = setTimeout(guard(`chatWave${wave}`, () => {
        if (state.phase !== 'day') return;
        const bots = shuffle(state.players.filter((p) => p.isBot && p.alive), rng);
        const forceN = wave === 0 ? Math.min(bots.length, 1) : 0;
        let remainingForce = forceN;
        let acc = 0;
        for (const bot of bots) {
          const delay = acc;
          acc += 250 + Math.floor(rng() * 800);
          const force = remainingForce > 0;
          if (force) remainingForce -= 1;
          const jt = setTimeout(guard('chatLine', () => {
            if (state.phase !== 'day') return;
            const msg = maybeBotLine(state, bot, rng, config, wave, force ? { force: true } : {});
            if (!msg) return;
            emitBotChat(msg);
            scheduleReactions(msg);
          }), delay);
          timers.chat.push(jt);
        }
      }), base);
      timers.chat.push(t);
    }
  }

  function enterDayLive() {
    enterDay(state);
    state._botsVoted = false;
    const dayMs = phaseDurationSec('day') * 1000;
    const voteWindow = (config.botVoteWindowSec || 10) * 1000;
    state.endsAt = Date.now() + dayMs;
    emitPhase();
    broadcast();
    scheduleChatWaves(dayMs);

    const untilVote = Math.max(0, dayMs - voteWindow);
    timers.botVote = setTimeout(guard('botVote', () => {
      if (state.phase !== 'day') return;
      ensureBotVotes();
      broadcast();
      maybeAdvanceDay();
    }), untilVote);

    timers.phase = setTimeout(guard('day', () => {
      if (state.phase !== 'day') return;
      lockVotesAndContinue();
    }), dayMs);
  }

  function scheduleDefenseChat(defenseMs) {
    const accused = getPlayerById(state, state.defenseTargetId);
    const bots = shuffle(state.players.filter((p) => p.isBot && p.alive), rng);
    const lines = [];
    if (accused && accused.isBot) {
      lines.push({ bot: accused, delay: 400 + Math.floor(rng() * 400), force: true });
      if (rng() < 0.55) {
        lines.push({
          bot: accused,
          delay: Math.floor(defenseMs * 0.45) + Math.floor(rng() * 400),
          force: true,
        });
      }
    }
    const others = bots.filter((b) => !accused || b.id !== accused.id);
    const extra = Math.min(others.length, 1 + Math.floor(rng() * 2));
    for (let i = 0; i < extra; i++) {
      const span = Math.max(800, defenseMs - 1200);
      lines.push({
        bot: others[i],
        delay: 700 + Math.floor(rng() * span),
        force: rng() < 0.3,
      });
    }
    for (const item of lines) {
      const jt = setTimeout(guard('defenseChat', () => {
        if (state.phase !== 'defense') return;
        const msg = maybeBotLine(state, item.bot, rng, config, 'defense', {
          force: item.force,
          mode: 'defense',
        });
        if (!msg) return;
        emitBotChat(msg);
        scheduleReactions(msg);
      }), item.delay);
      timers.chat.push(jt);
    }
  }

  function rememberStand(playerId) {
    if (!playerId) return;
    if (!Array.isArray(state.defenseHistory)) state.defenseHistory = [];
    if (!state.defenseHistory.includes(playerId)) state.defenseHistory.push(playerId);
  }

  function enterDefenseLive(accused) {
    state.announcement = null;
    state.phase = 'defense';
    state.defenseTargetId = accused.id;
    rememberStand(accused.id);
    const defenseMs = (config.defenseDurationSec != null ? config.defenseDurationSec : 25) * 1000;
    state.endsAt = Date.now() + defenseMs;
    emitPhase();
    broadcast();
    scheduleDefenseChat(defenseMs);
    timers.phase = setTimeout(guard('defense', () => {
      if (state.phase !== 'defense') return;
      endDefenseLive();
    }), defenseMs);
  }

  function endDefenseLive() {
    if (state.phase !== 'defense') return;
    const prev = getPlayerById(state, state.defenseTargetId);
    const leader = peekLynchTarget(state, state.votes);
    if (leader && prev && leader.id !== prev.id && (state.defenseRetargets || 0) === 0) {
      state.defenseRetargets = 1;
      rememberStand(prev.id);
      rememberStand(leader.id);
      flushPendingHumanReactions();
      clearTimers();
      const announcement = buildAnnouncement('retarget', {
        name: leader.name,
        prev: prev.name,
        subjects: [accusedSubject(leader)].filter(Boolean),
        tally: buildVoteTally(state, state.votes),
      }, rng);
      enterAnnounceLive(announcement, () => enterDefenseLive(leader));
      return;
    }
    finishDayLive();
  }

  function lockVotesAndContinue() {
    if (state.phase !== 'day') return;
    flushPendingHumanReactions();
    clearTimers();
    ensureBotVotes({ force: true });
    const accused = peekLynchTarget(state, state.votes);
    if (!accused) {
      finishDayLive();
      return;
    }
    const announcement = buildAnnouncement('accused', {
      name: accused.name,
      subjects: [accusedSubject(accused)].filter(Boolean),
      tally: buildVoteTally(state, state.votes),
    }, rng);
    enterAnnounceLive(announcement, () => enterDefenseLive(accused));
  }

  function enterNightLive() {
    enterNight(state);
    state.announcement = null;
    const nightMs = phaseDurationSec('night') * 1000;
    state.endsAt = Date.now() + nightMs;
    applyBotNightActions(state, rng, config);
    appendEvents(state, [{ type: 'night', text: formatNightFall() }]);
    emitEvents([{ type: 'night', text: formatNightFall() }]);
    emitPhase();
    broadcast();
    timers.phase = setTimeout(guard('night', () => {
      if (state.phase === 'night') completeNightLive();
    }), nightMs);
    maybeAdvanceNight();
  }

  function completeNightLive() {
    if (state.phase !== 'night') return;
    clearTimers();
    const result = resolveNightPhase(state, { deathsByRole });
    emitPrivates(result.privateResults);
    emitEvents(result.publicEvents);
    if (finishIfOverOrAbandoned()) return;
    const deaths = result.deaths || [];
    const announcement = buildAnnouncement('morning', {
      subjects: morningSubjects(deaths, result.saves),
    }, rng);
    enterAnnounceLive(announcement, () => enterDayLive());
  }

  function finishDayLive() {
    if (state.phase !== 'day' && state.phase !== 'defense') return;
    flushPendingHumanReactions();
    clearTimers();
    if (state.phase === 'day') ensureBotVotes({ force: true });
    const tally = buildVoteTally(state, state.votes);
    const result = resolveDayPhase(state, {
      deathsByRole,
      heatDecay: config.botChat && config.botChat.heatDecay,
    });
    state.defenseTargetId = null;
    state.announcement = null;
    emitEvents(result.publicEvents);
    if (finishIfOverOrAbandoned()) return;

    const kind = result.eliminated ? 'lynch' : 'no_lynch';
    const elim = result.eliminated;
    const judgment = buildAnnouncement(kind, {
      name: elim ? elim.name : '',
      role: elim ? formatRoleLabel(elim.role) : '',
      subjects: elim ? [lynchSubject(elim)] : [],
      tally,
    }, rng);
    enterAnnounceLive(judgment, () => {
      const nightfall = buildAnnouncement('nightfall', {}, rng);
      enterAnnounceLive(nightfall, () => {
        state.dayNumber += 1;
        enterNightLive();
      });
    });
  }

  function ensureBotVotes(opts = {}) {
    if (state._botsVoted) return;
    state._botsVoted = true;
    applyBotVotes(state, rng, opts);
  }

  function maybeAdvanceNight() {
    if (state.phase !== 'night') return;
    if (allNightActionsIn(state) && idleHumansReady(state)) {
      completeNightLive();
    }
  }

  function maybeAdvanceDay() {
    if (state.phase !== 'day') return;
    if (allAliveVoted(state)) {
      lockVotesAndContinue();
    }
  }

  function begin(opts = {}) {
    try {
      if (opts.rng) rng = opts.rng;
      else if (opts.seed != null) rng = randomFn(opts.seed);
      const result = startGame(state, { rng });
      if (!result.ok) return result;
      enterNightLive();
      return result;
    } catch (err) {
      logError(err, { where: 'begin' });
      return { ok: false, message: 'Eroare la pornirea jocului.' };
    }
  }

  function submitNightAction(playerId, payload = {}) {
    const player = getPlayerById(state, playerId);
    const error = validateNightAction(state, player, payload);
    if (error) return error;
    const action = {};
    if (payload.targetId) action.targetId = payload.targetId;
    if (payload.action) action.action = payload.action;
    state.nightActions[playerId] = action;
    if (player.role === 'bisnitar') {
      followGodfatherTarget(state, action.targetId);
    }
    broadcast();
    maybeAdvanceNight();
    return null;
  }

  function submitVote(playerId, targetId) {
    const player = getPlayerById(state, playerId);
    const error = validateVote(state, player, targetId);
    if (error) return error;
    if (targetId == null) {
      delete state.votes[playerId];
    } else {
      state.votes[playerId] = targetId;
    }
    broadcast();
    if (allLivingHumansVoted(state)) {
      ensureBotVotes({ force: true });
    }
    maybeAdvanceDay();
    return null;
  }

  function rematch() {
    if (state.phase !== 'gameover') {
      return { ok: false, message: 'Rematch doar la final de festival.' };
    }
    clearTimers();
    announceDone = null;
    resetToLobby(state);
    emitPhase();
    broadcast();
    return { ok: true };
  }

  function sweepAfk(now = Date.now()) {
    const timeoutMs = (config.afkTimeoutSec != null ? config.afkTimeoutSec : 45) * 1000;
    const marked = sweepAfkPlayers(state, now, timeoutMs);
    if (!marked.length) return marked;
    const onlyIds = new Set(marked.map((p) => p.id));
    if (state.phase === 'night') {
      applyBotNightActions(state, rng, config, { onlyIds });
    } else if (state.phase === 'day' || state.phase === 'defense') {
      applyBotVotes(state, rng, { onlyIds, force: true });
    }
    broadcast();
    if (state.phase === 'night') maybeAdvanceNight();
    if (state.phase === 'day') {
      if (allLivingHumansVoted(state)) ensureBotVotes({ force: true });
      maybeAdvanceDay();
    }
    return marked;
  }

  function skipPhase() {
    if (state.phase === 'lobby' || state.phase === 'gameover') {
      return { ok: false, message: 'Nimic de sărit.' };
    }
    if (state.phase === 'night') {
      completeNightLive();
      return { ok: true };
    }
    if (state.phase === 'day') {
      lockVotesAndContinue();
      return { ok: true };
    }
    if (state.phase === 'defense') {
      endDefenseLive();
      return { ok: true };
    }
    if (state.phase === 'announce') {
      clearTimers();
      const done = announceDone;
      announceDone = null;
      if (done) done();
      return { ok: true };
    }
    return { ok: false, message: 'Nimic de sărit.' };
  }

  function setFastMode(on) {
    state.fastMode = on == null ? !state.fastMode : !!on;
    broadcast();
    return { ok: true, fastMode: state.fastMode };
  }

  function forceRoleCmd(playerId, roleId) {
    if (state.phase === 'lobby') {
      return { ok: false, message: 'Rolurile se forțează după START.' };
    }
    const result = forcePlayerRole(state, playerId, roleId);
    if (result.ok) {
      if (result.player.memory) initBeliefs(result.player, state);
      broadcast();
    }
    return result;
  }

  function addBotCmd() {
    const result = addOneBot(state, rng);
    if (!result.ok) return result;
    if (state.phase !== 'lobby' && result.player) {
      assignPersona(result.player, rng);
      initBeliefs(result.player, state);
    }
    broadcast();
    return result;
  }

  function removeBotCmd() {
    const result = removeOneBot(state);
    if (result.ok) broadcast();
    return result;
  }

  function debug(cmd, payload = {}) {
    if (cmd === 'skipPhase') return skipPhase();
    if (cmd === 'forceRole') return forceRoleCmd(payload.playerId, payload.role || payload.roleId);
    if (cmd === 'fastMode') return setFastMode(payload.on);
    if (cmd === 'addBot') return addBotCmd();
    if (cmd === 'removeBot') return removeBotCmd();
    return { ok: false, message: 'Comandă debug necunoscută.' };
  }

  function destroy() {
    clearTimers();
    announceDone = null;
    if (timers.afk) clearInterval(timers.afk);
    timers.afk = null;
  }

  timers.afk = setInterval(guard('afkSweep', () => sweepAfk()), 500);
  if (timers.afk.unref) timers.afk.unref();

  return {
    begin,
    rematch,
    submitNightAction,
    submitVote,
    onPublicChat,
    sweepAfk,
    skipPhase,
    setFastMode,
    debug,
    destroy,
    deathsByRole,
  };
}

module.exports = {
  createPhaseRuntime,
  runHeadlessGame,
  playUntilOver,
  continueAbandonedBots,
  gameOverPayload,
  enterNight,
  enterDay,
  enterGameOver,
  resolveNightPhase,
  resolveDayPhase,
  allNightActionsIn,
  allAliveVoted,
  allLivingHumansVoted,
};
