'use strict';

const {
  createGameState,
  startGame,
  adoptResolvedState,
  hasNightAction,
  getPlayerById,
  isBotControlled,
  addOneBot,
  removeOneBot,
  forcePlayerRole,
} = require('./gameState');
const { logError } = require('./errorLog');
const { resolveNight } = require('./nightResolver');
const { resolveVotes } = require('./dayResolver');
const { checkWin } = require('./winConditions');
const { applyBotNightActions, applyBotDayChat, applyBotVotes, applyDefenseChat } = require('./bots');
const { ingestNightKnowledge } = require('./botMemory');
const { applyLynchBelief, decayHeats, initBeliefs } = require('./botBelief');
const { assignPersona } = require('./botPersona');
const { resetDayReacts } = require('./botReact');
const { resetDefenseSwings } = require('./defenseVotes');
const { getRole } = require('./roles');
const { formatWin, formatNightFall, formatBotsContinue } = require('./events');
const { randomFn } = require('./roleAssignment');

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
  const tickMod = require('./tick');
  const timers = { due: null, afk: null };
  const deathsByRole = {};
  const ctx = {
    config,
    rng: hooks.rng || Math.random,
    effects: [],
    deathsByRole,
  };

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

  function dispatchEffects(effects) {
    if (!effects) return;
    for (const item of effects) {
      if (item.kind === 'broadcast' && hooks.onBroadcast) hooks.onBroadcast();
      else if (item.kind === 'phaseChange' && hooks.onPhaseChange) hooks.onPhaseChange(item.payload);
      else if (item.kind === 'chat' && hooks.onChat) hooks.onChat(item.msg);
      else if (item.kind === 'gameEvent' && hooks.onGameEvent) hooks.onGameEvent(item.event);
      else if (item.kind === 'privateMessage' && hooks.onPrivateMessage) {
        hooks.onPrivateMessage(item.playerId, item.msg);
      } else if (item.kind === 'gameOver' && hooks.onGameOver) hooks.onGameOver(item.payload);
    }
  }

  function flush() {
    const effects = ctx.effects.splice(0, ctx.effects.length);
    dispatchEffects(effects);
    armTimer();
  }

  function armTimer() {
    if (timers.due) clearTimeout(timers.due);
    timers.due = null;
    const due = tickMod.nextDueAt(state);
    if (due == null) return;
    const wait = Math.max(0, due - Date.now());
    timers.due = setTimeout(guard('tick', () => {
      ctx.now = Date.now();
      tickMod.tick(state, ctx.now, ctx);
      flush();
    }), wait);
  }

  function begin(opts = {}) {
    try {
      if (opts.rng) ctx.rng = opts.rng;
      else if (opts.seed != null) ctx.rng = randomFn(opts.seed);
      ctx.now = Date.now();
      const result = tickMod.beginLive(state, ctx, { rng: ctx.rng, seed: opts.seed });
      flush();
      return result;
    } catch (err) {
      logError(err, { where: 'begin' });
      return { ok: false, message: 'Eroare la pornirea jocului.' };
    }
  }

  function submitNightAction(playerId, payload = {}) {
    ctx.now = Date.now();
    const error = tickMod.submitNightAction(state, playerId, payload, ctx);
    flush();
    return error;
  }

  function submitVote(playerId, targetId) {
    ctx.now = Date.now();
    const error = tickMod.submitVote(state, playerId, targetId, ctx);
    flush();
    return error;
  }

  function rematch() {
    ctx.now = Date.now();
    const result = tickMod.rematchLive(state, ctx);
    flush();
    return result;
  }

  function onPublicChat(msg) {
    ctx.now = Date.now();
    tickMod.onPublicChat(state, msg, ctx);
    flush();
  }

  function sweepAfk(now = Date.now()) {
    ctx.now = now;
    const marked = tickMod.sweepAfk(state, now, ctx);
    flush();
    return marked;
  }

  function skipPhase() {
    ctx.now = Date.now();
    const result = tickMod.skipPhase(state, ctx);
    flush();
    return result;
  }

  function setFastMode(on) {
    state.fastMode = on == null ? !state.fastMode : !!on;
    if (hooks.onBroadcast) hooks.onBroadcast();
    return { ok: true, fastMode: state.fastMode };
  }

  function forceRoleCmd(playerId, roleId) {
    if (state.phase === 'lobby') {
      return { ok: false, message: 'Rolurile se forțează după START.' };
    }
    const result = forcePlayerRole(state, playerId, roleId);
    if (result.ok) {
      if (result.player.memory) initBeliefs(result.player, state);
      if (hooks.onBroadcast) hooks.onBroadcast();
    }
    return result;
  }

  function addBotCmd() {
    const result = addOneBot(state, ctx.rng);
    if (!result.ok) return result;
    if (state.phase !== 'lobby' && result.player) {
      assignPersona(result.player, ctx.rng);
      initBeliefs(result.player, state);
    }
    if (hooks.onBroadcast) hooks.onBroadcast();
    return result;
  }

  function removeBotCmd() {
    const result = removeOneBot(state);
    if (result.ok && hooks.onBroadcast) hooks.onBroadcast();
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
    if (timers.due) clearTimeout(timers.due);
    timers.due = null;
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
  idleHumansReady,
  validateNightAction,
  validateVote,
};
