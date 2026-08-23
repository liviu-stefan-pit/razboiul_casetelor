'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const ioc = require('socket.io-client');
const { createGameState, joinPlayer } = require('../src/gameState');
const { createPhaseRuntime } = require('../src/phaseMachine');
const { attachSocketHandlers, buildTvView } = require('../src/socketHandlers');
const { ZERO_ANNOUNCE } = require('../src/announce');

function waitFor(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

function debugConfig(extra = {}) {
  return {
    ...require('../config/game_config.json'),
    devMode: true,
    nightDurationSec: 8,
    dayDurationSec: 8,
    defenseDurationSec: 0.2,
    botVoteWindowSec: 1,
    announce: ZERO_ANNOUNCE,
    ...extra,
  };
}

describe('debug tools', () => {
  it('skipPhase, forceRole, fastMode, add/remove bots', () => {
    const config = debugConfig();
    const state = createGameState(config);
    joinPlayer(state, { name: 'Gigel Sinteză', socketId: 'h' });
    const runtime = createPhaseRuntime(state, config, { rng: () => 0.3 });

    const added = runtime.debug('addBot', {});
    assert.equal(added.ok, true);
    assert.equal(state.players.filter((p) => p.isBot).length, 1);
    const removed = runtime.debug('removeBot', {});
    assert.equal(removed.ok, true);
    assert.equal(state.players.filter((p) => p.isBot).length, 0);

    assert.equal(runtime.begin({ seed: 42 }).ok, true);
    assert.equal(state.phase, 'night');
    const human = state.players.find((p) => !p.isBot);
    const forced = runtime.debug('forceRole', { playerId: human.id, role: 'solist' });
    assert.equal(forced.ok, true);
    assert.equal(human.role, 'solist');
    assert.equal(human.faction, 'debusolati');

    const fast = runtime.debug('fastMode', { on: true });
    assert.equal(fast.ok, true);
    assert.equal(state.fastMode, true);

    const skipped = runtime.debug('skipPhase', {});
    assert.equal(skipped.ok, true);
    assert.notEqual(state.phase, 'night');

    const tv = buildTvView(state, { joinUrl: '', qrDataUrl: '', ip: 'x', port: 3000, config });
    assert.equal(tv.devMode, true);
    assert.equal(tv.fastMode, true);
    assert.ok(tv.debugRoles.some((r) => r.id === 'solist'));

    runtime.destroy();
  });

  it('debug is TV-only and requires devMode', async () => {
    const config = {
      ...debugConfig(),
      devMode: false,
    };
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server);
    const state = createGameState(config);
    const runtime = attachSocketHandlers(io, state, {
      joinUrl: 'http://127.0.0.1/',
      qrDataUrl: '',
      ip: '127.0.0.1',
      port: 0,
      config,
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const tv = ioc(url, { transports: ['websocket'] });
    const mobile = ioc(url, { transports: ['websocket'] });
    tv.emit('tvRegister');
    await waitFor(tv, 'stateUpdate');
    mobile.emit('join', { name: 'Gigel Sinteză' });
    await waitFor(mobile, 'joined');

    const off = waitFor(tv, 'error');
    tv.emit('debug', { cmd: 'skipPhase' });
    const offErr = await off;
    assert.match(offErr.message, /devMode/);

    const refused = waitFor(mobile, 'error');
    mobile.emit('debug', { cmd: 'skipPhase' });
    const mobErr = await refused;
    assert.match(mobErr.message, /TV/);

    mobile.disconnect();
    tv.disconnect();
    runtime.destroy();
    io.close();
    server.close();
  });
});
