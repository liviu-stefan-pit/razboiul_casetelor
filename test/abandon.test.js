'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const configJson = require('../config/game_config.json');
const { createGameState, joinPlayer, startGame } = require('../src/gameState');
const {
  createPhaseRuntime,
  runHeadlessGame,
  continueAbandonedBots,
  resolveNightPhase,
} = require('../src/phaseMachine');
const { applyBotNightActions } = require('../src/bots');
const { checkWin } = require('../src/winConditions');
const { formatBotsContinue } = require('../src/events');
const { randomFn } = require('../src/roleAssignment');
const { ZERO_ANNOUNCE } = require('../src/announce');

function shortConfig() {
  return {
    ...configJson,
    nightDurationSec: 0.2,
    dayDurationSec: 0.4,
    defenseDurationSec: 0.15,
    botVoteWindowSec: 0.1,
    announce: ZERO_ANNOUNCE,
  };
}

function remainderEvents(events) {
  const mark = formatBotsContinue();
  const idx = events.findIndex((e) => e.text === mark);
  return idx === -1 ? [] : events.slice(idx + 1);
}

describe('abandon when last human dies', () => {
  it('live: ultimul om mort închide jocul, dar boții joacă restul în jurnal', async () => {
    const config = shortConfig();
    const state = createGameState(config);
    const joined = joinPlayer(state, {
      name: 'Gigel Sinteză',
      socketId: 'human-abandon',
    });
    assert.equal(joined.ok, true);
    const humanId = joined.player.id;

    const runtime = createPhaseRuntime(state, config, {});
    const started = runtime.begin({ seed: 19800823 });
    assert.equal(started.ok, true);
    assert.equal(state.phase, 'night');

    const human = state.players.find((p) => p.id === humanId);
    human.alive = false;

    const deadline = Date.now() + 8000;
    while (state.phase !== 'gameover') {
      if (Date.now() > deadline) {
        runtime.destroy();
        throw new Error(`nu s-a închis (fază=${state.phase}, zi=${state.dayNumber})`);
      }
      await new Promise((r) => setTimeout(r, 25));
    }

    runtime.destroy();
    assert.equal(state.phase, 'gameover');
    assert.ok(state.winners.length > 0);
    assert.equal(state.players.some((p) => p.alive && !p.isBot), false);
    assert.notEqual(state.winReason, 'abandoned');
    assert.ok(state.events.some((e) => e.text === formatBotsContinue()));
    const after = remainderEvents(state.events);
    assert.ok(after.some((e) => (
      e.type === 'death' || e.type === 'lynch' || e.type === 'morning'
      || e.type === 'no_lynch' || e.type === 'night' || e.type === 'win'
    )));
    const final = checkWin(state);
    assert.equal(final.over, true);
    assert.deepEqual(state.winners.slice().sort(), final.winners.slice().sort());
    assert.equal(state.winReason, final.reason);
  });

  it('headless: după noaptea în care dispare omul, boții joacă restul', () => {
    const state = createGameState(configJson);
    const joined = joinPlayer(state, {
      name: 'Gigel Sinteză',
      socketId: 'human-remainder',
    });
    assert.equal(joined.ok, true);
    const rng = randomFn(19800823);
    const started = startGame(state, { rng });
    assert.equal(started.ok, true);

    const human = state.players.find((p) => p.id === joined.player.id);
    human.alive = false;

    applyBotNightActions(state, rng, configJson);
    resolveNightPhase(state);
    assert.equal(checkWin(state).over, false);

    const before = state.events.length;
    const played = continueAbandonedBots(state, configJson, { rng, seed: 19800823 });
    assert.equal(played.over, true);
    assert.notEqual(played.reason, 'abandoned');
    assert.ok(played.winners.length > 0);
    assert.ok(state.events.length > before);
    assert.equal(state.events[before].text, formatBotsContinue());
    const after = remainderEvents(state.events);
    assert.ok(after.some((e) => (
      e.type === 'death' || e.type === 'lynch' || e.type === 'morning'
      || e.type === 'no_lynch' || e.type === 'night'
    )));
    assert.equal(checkWin(state).over, true);
    assert.deepEqual(played.winners, checkWin(state).winners);
  });

  it('headless all-bot nu se abandonează; meciul se termină normal', () => {
    const result = runHeadlessGame(configJson, 19800823);
    assert.equal(result.state.phase, 'gameover');
    assert.ok(result.winners.length > 0);
    assert.ok(result.dayNumber >= 1);
    assert.equal(result.state.players.some((p) => !p.isBot), false);
    assert.equal(result.state.events.some((e) => e.text === formatBotsContinue()), false);
  });
});

describe('rematch', () => {
  it('gameover → lobby, oamenii rămân, boții dispar, al doilea START merge', () => {
    const config = shortConfig();
    const state = createGameState(config);
    const joined = joinPlayer(state, {
      name: 'Gigel Sinteză',
      socketId: 'human-rematch',
    });
    const humanId = joined.player.id;
    const runtime = createPhaseRuntime(state, config, {});
    assert.equal(runtime.begin({ seed: 11 }).ok, true);
    assert.equal(state.players.length, 20);

    const refused = runtime.rematch();
    assert.equal(refused.ok, false);

    state.phase = 'gameover';
    state.winners = ['cartel'];
    const ok = runtime.rematch();
    assert.equal(ok.ok, true);
    assert.equal(state.phase, 'lobby');
    assert.equal(state.players.length, 1);
    assert.equal(state.players[0].id, humanId);
    assert.equal(state.players[0].isBot, false);
    assert.equal(state.players[0].role, null);
    assert.equal(state.players[0].alive, true);
    assert.deepEqual(state.winners, []);
    assert.equal(state.dayNumber, 0);

    const again = runtime.begin({ seed: 22 });
    assert.equal(again.ok, true);
    assert.equal(state.phase, 'night');
    assert.equal(state.players.length, 20);
    assert.equal(state.players.filter((p) => !p.isBot).length, 1);
    assert.equal(state.players.find((p) => p.id === humanId).role != null, true);

    runtime.destroy();
  });
});
