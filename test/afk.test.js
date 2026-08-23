'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createGameState, joinPlayer, markDisconnected } = require('../src/gameState');
const { createPhaseRuntime, allLivingHumansVoted } = require('../src/phaseMachine');
const { buildTvView, buildPlayerView } = require('../src/socketHandlers');
const { ZERO_ANNOUNCE } = require('../src/announce');
const { makePlayer, makeState } = require('./fixtures');

function shortConfig() {
  return {
    ...require('../config/game_config.json'),
    afkTimeoutSec: 0.05,
    nightDurationSec: 8,
    dayDurationSec: 8,
    defenseDurationSec: 0.2,
    botVoteWindowSec: 1,
    announce: ZERO_ANNOUNCE,
  };
}

describe('AFK takeover', () => {
  it('marks a disconnected human AFK after the timeout and bots play the night', () => {
    const config = shortConfig();
    const state = createGameState(config);
    const joined = joinPlayer(state, { name: 'Gigel Sinteză', socketId: 'sock-h' });
    const humanId = joined.player.id;
    const runtime = createPhaseRuntime(state, config, { rng: () => 0.4 });
    assert.equal(runtime.begin({ seed: 19800823 }).ok, true);
    assert.equal(state.phase, 'night');

    function person() {
      return state.players.find((p) => p.id === humanId);
    }

    markDisconnected(state, 'sock-h');
    assert.equal(person().connected, false);
    assert.equal(person().afk, false);

    runtime.sweepAfk(Date.now());
    assert.equal(person().afk, false, 'still inside the grace window');

    runtime.sweepAfk(Date.now() + 80);
    assert.equal(person().afk, true);
    const { getRole } = require('../src/roles');
    const meta = getRole(person().role);
    if (meta && meta.nightAction && state.phase === 'night') {
      assert.ok(state.nightActions[humanId], 'bot filled the AFK night action');
    }

    const tv = buildTvView(state, { joinUrl: '', qrDataUrl: '', ip: 'x', port: 3000, config });
    const row = tv.players.find((p) => p.id === humanId);
    assert.equal(row.connected, false);
    assert.equal(row.afk, true);
    assert.equal(row.isBot, false);

    joinPlayer(state, { playerId: humanId, socketId: 'sock-h2' });
    assert.equal(person().connected, true);
    assert.equal(person().afk, false);
    assert.equal(person().disconnectedAt, null);
    const you = buildPlayerView(state, humanId);
    assert.equal(you.you.afk, false);
    assert.equal(you.you.connected, true);

    runtime.destroy();
  });

  it('AFK humans do not block the day vote wait', () => {
    const human = makePlayer('chitarist', { id: 'h', name: 'Om', isBot: false });
    human.afk = true;
    const bot = makePlayer('sunetist', { id: 'b', name: 'Bot', isBot: true });
    const state = makeState([human, bot], { phase: 'day' });
    state.votes = {};
    assert.equal(allLivingHumansVoted(state), true);
  });

  it('reconnect before the timeout never marks AFK', () => {
    const config = shortConfig();
    const state = createGameState(config);
    const joined = joinPlayer(state, { name: 'Gina Basistă', socketId: 's1' });
    const runtime = createPhaseRuntime(state, config, {});
    runtime.begin({ seed: 11 });
    markDisconnected(state, 's1');
    joinPlayer(state, { playerId: joined.player.id, socketId: 's2' });
    runtime.sweepAfk(Date.now() + 5000);
    assert.equal(joined.player.afk, false);
    assert.equal(joined.player.connected, true);
    runtime.destroy();
  });
});
