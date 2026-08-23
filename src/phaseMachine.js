'use strict';

const { createGameState, startGame, adoptResolvedState, hasNightAction, getPlayerById } = require('./gameState');
const { resolveNight } = require('./nightResolver');
const { resolveVotes } = require('./dayResolver');
const { checkWin } = require('./winConditions');
const { applyBotNightActions, applyBotDayChat, applyBotVotes, followGodfatherTarget } = require('./bots');
const { getRole } = require('./roles');
const { formatWin, formatNightFall } = require('./events');
const { randomFn } = require('./roleAssignment');

const RESOLVE_MS = 2500;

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
}

function enterDay(state) {
  state.phase = 'day';
  state.votes = {};
  state.endsAt = null;
}

function enterGameOver(state, winners) {
  state.phase = 'gameover';
  state.endsAt = null;
  state.winners = Array.isArray(winners) ? winners.slice() : [];
  for (const player of state.players) {
    player.revealedRole = player.role;
  }
  appendEvents(state, [{ type: 'win', text: formatWin(state.winners) }]);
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
  const result = resolveNight(state, state.nightActions || {});
  adoptResolvedState(state, result.newState);
  state.nightActions = {};
  state.lastNightDeaths = result.deaths || [];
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
  if (result.eliminated) recordDeaths(extra.deathsByRole, [result.eliminated]);
  return result;
}

function allNightActionsIn(state) {
  return state.players.filter(hasNightAction).every((p) =>
    Object.prototype.hasOwnProperty.call(state.nightActions, p.id),
  );
}

function idleHumansReady(state) {
  return state.players
    .filter((p) => p.alive && !p.isBot && !hasNightAction(p))
    .every((p) => Object.prototype.hasOwnProperty.call(state.nightActions, p.id));
}

function allLivingHumansVoted(state) {
  const humans = state.players.filter((p) => p.alive && !p.isBot);
  if (humans.length === 0) return false;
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
  if (state.phase !== 'day') return 'Nu e ziua votului.';
  if (!player || !player.alive) return 'Ești spectator.';
  if (targetId == null) return null;
  const target = getPlayerById(state, targetId);
  if (!target || !target.alive) return 'Țintă invalidă.';
  return null;
}

function runHeadlessGame(config, seed) {
  const state = createGameState(config);
  const rng = randomFn(seed);
  const deathsByRole = {};
  const started = startGame(state, { rng });
  if (!started.ok) throw new Error(started.message);

  let steps = 0;
  const cap = (state.maxDays || 20) * 6 + 10;

  while (state.phase !== 'gameover') {
    if (++steps > cap) {
      throw new Error(`Meciul nu s-a terminat (seed=${seed}, zi=${state.dayNumber}, faza=${state.phase})`);
    }
    if (state.phase === 'night') {
      applyBotNightActions(state, rng);
      resolveNightPhase(state, { deathsByRole });
      const win = checkWin(state);
      if (win.over) enterGameOver(state, win.winners);
      else enterDay(state);
    } else if (state.phase === 'day') {
      applyBotDayChat(state, rng, config);
      applyBotVotes(state, rng);
      resolveDayPhase(state, { deathsByRole });
      const win = checkWin(state);
      if (win.over) enterGameOver(state, win.winners);
      else {
        state.dayNumber += 1;
        enterNight(state);
      }
    } else {
      throw new Error(`Fază neașteptată: ${state.phase}`);
    }
  }

  return {
    winners: state.winners.slice(),
    dayNumber: state.dayNumber,
    deathsByRole,
    state,
  };
}

function createPhaseRuntime(state, config, hooks = {}) {
  const timers = { phase: null, botVote: null, chat: [] };
  let rng = hooks.rng || Math.random;
  const deathsByRole = {};

  function clearTimers() {
    if (timers.phase) clearTimeout(timers.phase);
    if (timers.botVote) clearTimeout(timers.botVote);
    for (const t of timers.chat) clearTimeout(t);
    timers.phase = null;
    timers.botVote = null;
    timers.chat = [];
  }

  function emitPhase() {
    if (hooks.onPhaseChange) {
      hooks.onPhaseChange({
        phase: state.phase,
        endsAt: state.endsAt,
        dayNumber: state.dayNumber,
      });
    }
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

  function finishAsGameOver(winners) {
    clearTimers();
    enterGameOver(state, winners);
    if (hooks.onGameOver) hooks.onGameOver(gameOverPayload(state));
    emitEvents(state.events.slice(-1));
    emitPhase();
    broadcast();
  }

  function enterDayLive() {
    enterDay(state);
    state._botsVoted = false;
    const dayMs = (config.dayDurationSec || 120) * 1000;
    const voteWindow = (config.botVoteWindowSec || 10) * 1000;
    state.endsAt = Date.now() + dayMs;
    emitPhase();
    const chats = applyBotDayChat(state, rng, config);
    if (hooks.onChat) {
      for (const msg of chats) hooks.onChat(msg);
    }
    broadcast();

    const untilVote = Math.max(0, dayMs - voteWindow);
    timers.botVote = setTimeout(() => {
      if (state.phase !== 'day') return;
      ensureBotVotes();
      broadcast();
      maybeAdvanceDay();
    }, untilVote);

    timers.phase = setTimeout(() => {
      if (state.phase !== 'day') return;
      completeDayLive();
    }, dayMs);
  }

  function enterNightLive() {
    enterNight(state);
    const nightMs = (config.nightDurationSec || 60) * 1000;
    state.endsAt = Date.now() + nightMs;
    applyBotNightActions(state, rng);
    appendEvents(state, [{ type: 'night', text: formatNightFall() }]);
    emitEvents([{ type: 'night', text: formatNightFall() }]);
    emitPhase();
    broadcast();
    timers.phase = setTimeout(() => {
      if (state.phase === 'night') completeNightLive();
    }, nightMs);
    maybeAdvanceNight();
  }

  function completeNightLive() {
    if (state.phase !== 'night') return;
    clearTimers();
    const result = resolveNightPhase(state, { deathsByRole });
    emitPrivates(result.privateResults);
    emitEvents(result.publicEvents);
    const win = checkWin(state);
    if (win.over) {
      finishAsGameOver(win.winners);
      return;
    }
    enterDayLive();
  }

  function completeDayLive() {
    if (state.phase !== 'day') return;
    clearTimers();
    ensureBotVotes();
    const result = resolveDayPhase(state, { deathsByRole });
    emitEvents(result.publicEvents);
    const win = checkWin(state);
    if (win.over) {
      finishAsGameOver(win.winners);
      return;
    }

    state.phase = 'resolve';
    state.endsAt = Date.now() + RESOLVE_MS;
    emitPhase();
    broadcast();
    timers.phase = setTimeout(() => {
      if (state.phase !== 'resolve') return;
      state.dayNumber += 1;
      enterNightLive();
    }, RESOLVE_MS);
  }

  function ensureBotVotes() {
    if (state._botsVoted) return;
    state._botsVoted = true;
    applyBotVotes(state, rng);
  }

  function maybeAdvanceNight() {
    if (state.phase !== 'night') return;
    if (allNightActionsIn(state) && idleHumansReady(state)) {
      completeNightLive();
    }
  }

  function maybeAdvanceDay() {
    if (state.phase !== 'day') return;
    if (allLivingHumansVoted(state) || allAliveVoted(state)) {
      completeDayLive();
    }
  }

  function begin(opts = {}) {
    if (opts.rng) rng = opts.rng;
    else if (opts.seed != null) rng = randomFn(opts.seed);
    const result = startGame(state, { rng });
    if (!result.ok) return result;
    enterNightLive();
    return result;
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
    maybeAdvanceDay();
    return null;
  }

  function destroy() {
    clearTimers();
  }

  return {
    begin,
    submitNightAction,
    submitVote,
    destroy,
    deathsByRole,
  };
}

module.exports = {
  createPhaseRuntime,
  runHeadlessGame,
  gameOverPayload,
  enterNight,
  enterDay,
  enterGameOver,
  resolveNightPhase,
  resolveDayPhase,
  allNightActionsIn,
  allAliveVoted,
};
