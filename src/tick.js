'use strict';

const {
  getPlayerById,
  hasNightAction,
  isBotControlled,
  pushChat,
  resetToLobby,
  shouldAbandonNoHumans,
  sweepAfkPlayers,
} = require('./gameState');
const {
  enterNight,
  enterDay,
  enterGameOver,
  resolveNightPhase,
  resolveDayPhase,
  allNightActionsIn,
  allAliveVoted,
  allLivingHumansVoted,
  gameOverPayload,
  continueAbandonedBots,
  validateNightAction,
  validateVote,
  idleHumansReady,
} = require('./phaseMachine');
const { logError } = require('./errorLog');
const { checkWin } = require('./winConditions');
const { peekLynchTarget, buildVoteTally } = require('./dayResolver');
const { applyBotNightActions, applyBotVotes, followGodfatherTarget } = require('./bots');
const { maybeBotLine } = require('./botChat');
const { noteChat } = require('./botMemory');
const { resetDayReacts, collectReactions, produceReaction } = require('./botReact');
const { resetDefenseSwings, planDefenseVoteSwings, applyVoteSwing } = require('./defenseVotes');
const { formatRoleLabel } = require('./roles');
const { formatNightFall } = require('./events');
const { reasonText, winLabelsMap } = require('./rulesCopy');
const { shuffle } = require('./roleAssignment');
const {
  buildAnnouncement,
  announceDurationMs,
  extraMorningDeaths,
} = require('./announce');

function normalizeCtx(state, now, ctx = {}) {
  if (!ctx.effects) ctx.effects = [];
  if (!ctx.deathsByRole) ctx.deathsByRole = {};
  if (!ctx.rng) ctx.rng = Math.random;
  if (!ctx.config) ctx.config = {};
  ctx.now = now != null ? now : Date.now();
  ctx.state = state;
  if (!Array.isArray(state.schedule)) state.schedule = [];
  return ctx;
}

function enqueue(state, job) {
  if (!state.schedule) state.schedule = [];
  state.schedule.push(job);
}

function clearSchedule(state) {
  state.schedule = [];
}

function nextDueAt(state) {
  let min = state.endsAt != null ? state.endsAt : null;
  for (const job of state.schedule || []) {
    if (job && job.fireAt != null && (min == null || job.fireAt < min)) {
      min = job.fireAt;
    }
  }
  return min;
}

function takeDueJobs(state, now) {
  const due = [];
  const keep = [];
  for (const job of state.schedule || []) {
    if (job && job.fireAt != null && job.fireAt <= now) due.push(job);
    else keep.push(job);
  }
  state.schedule = keep;
  return due;
}

function effect(ctx, kind, extra = {}) {
  ctx.effects.push({ kind, ...extra });
}

function broadcast(ctx) {
  effect(ctx, 'broadcast');
}

function emitPhase(state, ctx) {
  effect(ctx, 'phaseChange', {
    payload: {
      phase: state.phase,
      endsAt: state.endsAt,
      dayNumber: state.dayNumber,
      announcement: state.announcement || null,
    },
  });
}

function emitEvents(ctx, events) {
  if (!events) return;
  for (const event of events) effect(ctx, 'gameEvent', { event });
}

function emitPrivates(ctx, results) {
  if (!results) return;
  for (const pr of results) {
    effect(ctx, 'privateMessage', {
      playerId: pr.playerId,
      msg: { kind: pr.kind, text: pr.text, data: pr.data },
    });
  }
}

function phaseDurationSec(state, config, kind) {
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

function rememberStand(state, playerId) {
  if (!playerId) return;
  if (!Array.isArray(state.defenseHistory)) state.defenseHistory = [];
  if (!state.defenseHistory.includes(playerId)) state.defenseHistory.push(playerId);
}

function chatPhaseOpen(state) {
  return state.phase === 'day' || state.phase === 'defense';
}

function emitBotChat(state, msg, ctx) {
  if (!msg) return;
  pushChat(state, msg);
  noteChat(state, msg);
  effect(ctx, 'chat', { msg });
  broadcast(ctx);
  scheduleDefenseSwings(state, msg, ctx);
}

function scheduleDefenseSwings(state, msg, ctx) {
  if (state.phase !== 'defense' || !msg) return;
  const swings = planDefenseVoteSwings(state, msg, ctx.rng, ctx.config);
  for (const item of swings) {
    enqueue(state, {
      kind: 'defenseSwing',
      botId: item.botId,
      targetId: item.targetId,
      fireAt: ctx.now + item.delayMs,
    });
  }
}

function fireReactionJob(state, job, ctx, opts = {}) {
  if (!opts.force && !chatPhaseOpen(state)) return;
  const bot = state.players.find((p) => p.id === job.botId);
  const reply = produceReaction(state, bot, job.trigger, ctx.rng, ctx.config);
  if (!reply) return;
  emitBotChat(state, reply, ctx);
  if (!opts.chain && job.trigger && job.trigger.kind === 'insulted' && ctx.rng() < 0.3) {
    scheduleReactions(state, reply, ctx, { chain: true, onlyCounterSwear: true });
  }
}

function flushPendingHumanReactions(state, ctx) {
  const jobs = (state.schedule || []).filter((job) => job && job.kind === 'reaction' && job.humanDirected);
  state.schedule = (state.schedule || []).filter((job) => !(job && job.kind === 'reaction' && job.humanDirected));
  for (const job of jobs) {
    fireReactionJob(state, job, ctx, { force: true, chain: job.chain });
  }
}

function scheduleReactions(state, msg, ctx, opts = {}) {
  if (!msg || !chatPhaseOpen(state)) return;
  const picked = collectReactions(state, msg, ctx.rng, ctx.config, opts);
  for (const item of picked) {
    enqueue(state, {
      kind: 'reaction',
      botId: item.botId,
      trigger: item.trigger,
      humanDirected: msg.fromBot === false && (
        item.trigger.kind === 'insulted'
        || item.trigger.kind === 'accused'
        || item.trigger.kind === 'addressed'
      ),
      chain: !!opts.chain,
      fireAt: ctx.now + item.delayMs,
    });
  }
}

function onPublicChat(state, msg, ctx) {
  ctx = normalizeCtx(state, ctx && ctx.now, ctx);
  scheduleReactions(state, msg, ctx);
  scheduleDefenseSwings(state, msg, ctx);
  return ctx.effects;
}

function scheduleChatWaves(state, dayMs, ctx) {
  const firstMs = 1500;
  const fractions = [Math.min(firstMs / Math.max(dayMs, 1), 0.05), 0.25, 0.5];
  for (let wave = 0; wave < 3; wave++) {
    const base = Math.floor(dayMs * fractions[wave]);
    enqueue(state, { kind: 'chatWave', wave, fireAt: ctx.now + base });
  }
}

function fireChatWave(state, job, ctx) {
  if (state.phase !== 'day') return;
  const bots = shuffle(state.players.filter((p) => p.isBot && p.alive), ctx.rng);
  const forceN = job.wave === 0 ? Math.min(bots.length, 1) : 0;
  let remainingForce = forceN;
  let acc = 0;
  for (const bot of bots) {
    const delay = acc;
    acc += 250 + Math.floor(ctx.rng() * 800);
    const force = remainingForce > 0;
    if (force) remainingForce -= 1;
    enqueue(state, {
      kind: 'chatLine',
      botId: bot.id,
      wave: job.wave,
      force,
      fireAt: ctx.now + delay,
    });
  }
}

function fireChatLine(state, job, ctx) {
  if (state.phase !== 'day') return;
  const bot = state.players.find((p) => p.id === job.botId);
  if (!bot) return;
  const msg = maybeBotLine(state, bot, ctx.rng, ctx.config, job.wave, job.force ? { force: true } : {});
  if (!msg) return;
  emitBotChat(state, msg, ctx);
  scheduleReactions(state, msg, ctx);
}

function scheduleDefenseChat(state, defenseMs, ctx) {
  const accused = getPlayerById(state, state.defenseTargetId);
  const bots = shuffle(state.players.filter((p) => p.isBot && p.alive), ctx.rng);
  const lines = [];
  if (accused && accused.isBot) {
    lines.push({ bot: accused, delay: 400 + Math.floor(ctx.rng() * 400), force: true });
    if (ctx.rng() < 0.55) {
      lines.push({
        bot: accused,
        delay: Math.floor(defenseMs * 0.45) + Math.floor(ctx.rng() * 400),
        force: true,
      });
    }
  }
  const others = bots.filter((b) => !accused || b.id !== accused.id);
  const extra = Math.min(others.length, 1 + Math.floor(ctx.rng() * 2));
  for (let i = 0; i < extra; i++) {
    const span = Math.max(800, defenseMs - 1200);
    lines.push({
      bot: others[i],
      delay: 700 + Math.floor(ctx.rng() * span),
      force: ctx.rng() < 0.3,
    });
  }
  for (const item of lines) {
    enqueue(state, {
      kind: 'defenseChat',
      botId: item.bot.id,
      force: item.force,
      fireAt: ctx.now + item.delay,
    });
  }
}

function fireDefenseChat(state, job, ctx) {
  if (state.phase !== 'defense') return;
  const bot = state.players.find((p) => p.id === job.botId);
  if (!bot) return;
  const msg = maybeBotLine(state, bot, ctx.rng, ctx.config, 'defense', {
    force: job.force,
    mode: 'defense',
  });
  if (!msg) return;
  emitBotChat(state, msg, ctx);
  scheduleReactions(state, msg, ctx);
}

function fireJob(state, job, ctx) {
  if (!job || !job.kind) return;
  if (job.kind === 'chatWave') fireChatWave(state, job, ctx);
  else if (job.kind === 'chatLine') fireChatLine(state, job, ctx);
  else if (job.kind === 'botVote') {
    if (state.phase !== 'day') return;
    ensureBotVotes(state, ctx);
    broadcast(ctx);
    maybeAdvanceDay(state, ctx);
  } else if (job.kind === 'defenseChat') fireDefenseChat(state, job, ctx);
  else if (job.kind === 'reaction') {
    if (!chatPhaseOpen(state)) return;
    fireReactionJob(state, job, ctx, { chain: job.chain });
  } else if (job.kind === 'defenseSwing') {
    if (state.phase !== 'defense') return;
    applyVoteSwing(state, job);
    broadcast(ctx);
  }
}

function processDueSchedule(state, ctx) {
  let guard = 0;
  while (guard++ < 400) {
    const due = takeDueJobs(state, ctx.now);
    if (!due.length) break;
    for (const job of due) fireJob(state, job, ctx);
  }
}

function ensureBotVotes(state, ctx, opts = {}) {
  if (state._botsVoted) return;
  state._botsVoted = true;
  applyBotVotes(state, ctx.rng, opts);
}

function finishAsGameOver(state, winners, reason, ctx) {
  flushPendingHumanReactions(state, ctx);
  state.winners = Array.isArray(winners) ? winners.slice() : [];
  state.winReason = reason || null;
  const announcement = buildAnnouncement('final', {
    winners: state.winners,
    winLabels: winLabelsMap(),
    reason: state.winReason,
    reasonText: reasonText(state.winReason),
  }, ctx.rng);
  beginAnnounce(state, announcement, { step: 'gameover' }, ctx);
}

function finishIfOverOrAbandoned(state, ctx) {
  try {
    const win = checkWin(state);
    if (win.over) {
      finishAsGameOver(state, win.winners, win.reason, ctx);
      return true;
    }
    if (shouldAbandonNoHumans(state)) {
      const before = state.events.length;
      const played = continueAbandonedBots(state, ctx.config, {
        rng: ctx.rng,
        deathsByRole: ctx.deathsByRole,
        heatDecay: ctx.config.botChat && ctx.config.botChat.heatDecay,
      });
      emitEvents(ctx, state.events.slice(before));
      finishAsGameOver(state, played.winners, played.reason, ctx);
      return true;
    }
    return false;
  } catch (err) {
    logError(err, { where: 'finishIfOverOrAbandoned', phase: state.phase, dayNumber: state.dayNumber });
    return false;
  }
}

function beginAnnounce(state, announcement, next, ctx) {
  const extra = announcement && announcement.kind === 'morning'
    ? extraMorningDeaths(announcement.subjects)
    : 0;
  const ms = announcement
    ? announceDurationMs(announcement.kind, ctx.config, extra)
    : 0;
  state.announcement = announcement || null;
  state.announceNext = next || null;
  if (!ms) {
    state.announceNext = null;
    runAnnounceNext(state, next, ctx);
    return;
  }
  state.phase = 'announce';
  state.endsAt = ctx.now + ms;
  emitPhase(state, ctx);
  broadcast(ctx);
}

function runAnnounceNext(state, next, ctx) {
  if (!next) return;
  if (next.step === 'day') {
    beginDay(state, ctx);
  } else if (next.step === 'defense') {
    const accused = getPlayerById(state, next.playerId);
    if (accused) beginDefense(state, accused, ctx);
    else finishDay(state, ctx);
  } else if (next.step === 'nightfall') {
    const nightfall = buildAnnouncement('nightfall', {}, ctx.rng);
    beginAnnounce(state, nightfall, { step: 'night' }, ctx);
  } else if (next.step === 'night') {
    state.dayNumber += 1;
    beginNight(state, ctx);
  } else if (next.step === 'gameover') {
    enterGameOver(state, state.winners, state.winReason);
    effect(ctx, 'gameOver', { payload: gameOverPayload(state) });
    emitEvents(ctx, state.events.slice(-1));
    emitPhase(state, ctx);
    broadcast(ctx);
  }
}

function finishAnnounce(state, ctx) {
  if (state.phase !== 'announce') return;
  const next = state.announceNext;
  state.announceNext = null;
  if (next) runAnnounceNext(state, next, ctx);
}

function beginDay(state, ctx) {
  enterDay(state);
  state._botsVoted = false;
  const dayMs = phaseDurationSec(state, ctx.config, 'day') * 1000;
  const voteWindow = (ctx.config.botVoteWindowSec || 10) * 1000;
  state.endsAt = ctx.now + dayMs;
  emitPhase(state, ctx);
  broadcast(ctx);
  scheduleChatWaves(state, dayMs, ctx);
  enqueue(state, {
    kind: 'botVote',
    fireAt: ctx.now + Math.max(0, dayMs - voteWindow),
  });
}

function beginDefense(state, accused, ctx) {
  state.announcement = null;
  state.phase = 'defense';
  state.defenseTargetId = accused.id;
  rememberStand(state, accused.id);
  const defenseMs = (ctx.config.defenseDurationSec != null ? ctx.config.defenseDurationSec : 25) * 1000;
  state.endsAt = ctx.now + defenseMs;
  emitPhase(state, ctx);
  broadcast(ctx);
  scheduleDefenseChat(state, defenseMs, ctx);
}

function beginNight(state, ctx) {
  enterNight(state);
  state.announcement = null;
  const nightMs = phaseDurationSec(state, ctx.config, 'night') * 1000;
  state.endsAt = ctx.now + nightMs;
  applyBotNightActions(state, ctx.rng, ctx.config);
  const ev = { type: 'night', text: formatNightFall() };
  state.events.push(ev);
  if (state.events.length > 120) state.events.shift();
  emitEvents(ctx, [ev]);
  emitPhase(state, ctx);
  broadcast(ctx);
  maybeAdvanceNight(state, ctx);
}

function completeNight(state, ctx) {
  if (state.phase !== 'night') return;
  flushPendingHumanReactions(state, ctx);
  clearSchedule(state);
  const result = resolveNightPhase(state, { deathsByRole: ctx.deathsByRole });
  emitPrivates(ctx, result.privateResults);
  emitEvents(ctx, result.publicEvents);
  if (finishIfOverOrAbandoned(state, ctx)) return;
  const announcement = buildAnnouncement('morning', {
    subjects: morningSubjects(result.deaths, result.saves),
  }, ctx.rng);
  beginAnnounce(state, announcement, { step: 'day' }, ctx);
}

function lockVotes(state, ctx) {
  if (state.phase !== 'day') return;
  flushPendingHumanReactions(state, ctx);
  clearSchedule(state);
  ensureBotVotes(state, ctx, { force: true });
  const accused = peekLynchTarget(state, state.votes);
  if (!accused) {
    finishDay(state, ctx);
    return;
  }
  const announcement = buildAnnouncement('accused', {
    name: accused.name,
    subjects: [accusedSubject(accused)].filter(Boolean),
    tally: buildVoteTally(state, state.votes),
  }, ctx.rng);
  beginAnnounce(state, announcement, { step: 'defense', playerId: accused.id }, ctx);
}

function endDefense(state, ctx) {
  if (state.phase !== 'defense') return;
  const prev = getPlayerById(state, state.defenseTargetId);
  const leader = peekLynchTarget(state, state.votes);
  if (leader && prev && leader.id !== prev.id && (state.defenseRetargets || 0) === 0) {
    state.defenseRetargets = 1;
    rememberStand(state, prev.id);
    rememberStand(state, leader.id);
    flushPendingHumanReactions(state, ctx);
    clearSchedule(state);
    const announcement = buildAnnouncement('retarget', {
      name: leader.name,
      prev: prev.name,
      subjects: [accusedSubject(leader)].filter(Boolean),
      tally: buildVoteTally(state, state.votes),
    }, ctx.rng);
    beginAnnounce(state, announcement, { step: 'defense', playerId: leader.id }, ctx);
    return;
  }
  finishDay(state, ctx);
}

function finishDay(state, ctx) {
  if (state.phase !== 'day' && state.phase !== 'defense') return;
  flushPendingHumanReactions(state, ctx);
  clearSchedule(state);
  if (state.phase === 'day') ensureBotVotes(state, ctx, { force: true });
  const tally = buildVoteTally(state, state.votes);
  const result = resolveDayPhase(state, {
    deathsByRole: ctx.deathsByRole,
    heatDecay: ctx.config.botChat && ctx.config.botChat.heatDecay,
  });
  state.defenseTargetId = null;
  state.announcement = null;
  emitEvents(ctx, result.publicEvents);
  if (finishIfOverOrAbandoned(state, ctx)) return;

  const kind = result.eliminated ? 'lynch' : 'no_lynch';
  const elim = result.eliminated;
  const judgment = buildAnnouncement(kind, {
    name: elim ? elim.name : '',
    role: elim ? formatRoleLabel(elim.role) : '',
    subjects: elim ? [lynchSubject(elim)] : [],
    tally,
  }, ctx.rng);
  beginAnnounce(state, judgment, { step: 'nightfall' }, ctx);
}

function maybeAdvanceNight(state, ctx) {
  if (state.phase !== 'night') return;
  if (allNightActionsIn(state) && idleHumansReady(state)) {
    completeNight(state, ctx);
  }
}

function maybeAdvanceDay(state, ctx) {
  if (state.phase !== 'day') return;
  if (allAliveVoted(state)) {
    lockVotes(state, ctx);
  }
}

function maybeExpirePhase(state, ctx) {
  if (state.endsAt == null || state.endsAt > ctx.now) return;
  if (state.phase === 'night') completeNight(state, ctx);
  else if (state.phase === 'day') lockVotes(state, ctx);
  else if (state.phase === 'defense') endDefense(state, ctx);
  else if (state.phase === 'announce') finishAnnounce(state, ctx);
}

function tick(state, now, ctx) {
  ctx = normalizeCtx(state, now, ctx);
  processDueSchedule(state, ctx);
  maybeExpirePhase(state, ctx);
  return ctx.effects;
}

function beginLive(state, ctx, opts = {}) {
  ctx = normalizeCtx(state, ctx && ctx.now, ctx);
  if (opts.rng) ctx.rng = opts.rng;
  const { startGame } = require('./gameState');
  const { randomFn } = require('./roleAssignment');
  if (opts.seed != null && !opts.rng) ctx.rng = randomFn(opts.seed);
  const result = startGame(state, { rng: ctx.rng });
  if (!result.ok) return result;
  beginNight(state, ctx);
  return result;
}

function rematchLive(state, ctx) {
  ctx = normalizeCtx(state, ctx && ctx.now, ctx);
  if (state.phase !== 'gameover') {
    return { ok: false, message: 'Rematch doar la final de festival.' };
  }
  clearSchedule(state);
  state.announceNext = null;
  resetToLobby(state);
  emitPhase(state, ctx);
  broadcast(ctx);
  return { ok: true };
}

function submitNightAction(state, playerId, payload, ctx) {
  ctx = normalizeCtx(state, ctx && ctx.now, ctx);
  const player = getPlayerById(state, playerId);
  const error = validateNightAction(state, player, payload || {});
  if (error) return error;
  const action = {};
  if (payload.targetId) action.targetId = payload.targetId;
  if (payload.action) action.action = payload.action;
  state.nightActions[playerId] = action;
  if (player.role === 'bisnitar') {
    followGodfatherTarget(state, action.targetId);
  }
  broadcast(ctx);
  maybeAdvanceNight(state, ctx);
  return null;
}

function submitVote(state, playerId, targetId, ctx) {
  ctx = normalizeCtx(state, ctx && ctx.now, ctx);
  const player = getPlayerById(state, playerId);
  const error = validateVote(state, player, targetId);
  if (error) return error;
  if (targetId == null) {
    delete state.votes[playerId];
  } else {
    state.votes[playerId] = targetId;
  }
  broadcast(ctx);
  if (allLivingHumansVoted(state)) {
    ensureBotVotes(state, ctx, { force: true });
  }
  maybeAdvanceDay(state, ctx);
  return null;
}

function sweepAfk(state, now, ctx) {
  ctx = normalizeCtx(state, now, ctx);
  const timeoutMs = (ctx.config.afkTimeoutSec != null ? ctx.config.afkTimeoutSec : 45) * 1000;
  const marked = sweepAfkPlayers(state, ctx.now, timeoutMs);
  if (!marked.length) return marked;
  const onlyIds = new Set(marked.map((p) => p.id));
  if (state.phase === 'night') {
    applyBotNightActions(state, ctx.rng, ctx.config, { onlyIds });
  } else if (state.phase === 'day' || state.phase === 'defense') {
    applyBotVotes(state, ctx.rng, { onlyIds, force: true });
  }
  broadcast(ctx);
  if (state.phase === 'night') maybeAdvanceNight(state, ctx);
  if (state.phase === 'day') {
    if (allLivingHumansVoted(state)) ensureBotVotes(state, ctx, { force: true });
    maybeAdvanceDay(state, ctx);
  }
  return marked;
}

function skipPhase(state, ctx) {
  ctx = normalizeCtx(state, ctx && ctx.now, ctx);
  if (state.phase === 'lobby' || state.phase === 'gameover') {
    return { ok: false, message: 'Nimic de sărit.' };
  }
  if (state.phase === 'night') {
    completeNight(state, ctx);
    return { ok: true };
  }
  if (state.phase === 'day') {
    lockVotes(state, ctx);
    return { ok: true };
  }
  if (state.phase === 'defense') {
    endDefense(state, ctx);
    return { ok: true };
  }
  if (state.phase === 'announce') {
    finishAnnounce(state, ctx);
    return { ok: true };
  }
  return { ok: false, message: 'Nimic de sărit.' };
}

module.exports = {
  tick,
  nextDueAt,
  enqueue,
  clearSchedule,
  beginLive,
  rematchLive,
  submitNightAction,
  submitVote,
  onPublicChat,
  sweepAfk,
  skipPhase,
  beginNight,
  beginDay,
  completeNight,
  lockVotes,
  normalizeCtx,
};
