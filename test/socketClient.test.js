'use strict';

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const ioc = require('socket.io-client');
const path = require('path');
const { createGameState } = require('../src/gameState');
const { attachSocketHandlers } = require('../src/socketHandlers');

function leakedLivingSecrets(view) {
  if (!view || !view.you || !view.you.alive || view.phase === 'gameover') return [];
  const leaks = [];
  for (const p of view.players) {
    if (p.id === view.you.id) continue;
    if (!p.alive) continue;
    const teammate = view.you.faction === 'cartel' && p.faction === 'cartel';
    if (teammate) continue;
    if (Object.prototype.hasOwnProperty.call(p, 'role') || Object.prototype.hasOwnProperty.call(p, 'faction')) {
      leaks.push({ name: p.name, role: p.role, faction: p.faction });
    }
  }
  return leaks;
}

function waitFor(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

describe('socket payload (jucător viu)', () => {
  let server;
  let io;
  let runtime;
  let port;

  after(() => {
    if (runtime) runtime.destroy();
    if (io) io.close();
    if (server) server.close();
  });

  it('stateUpdate pe fir nu conține rolurile secret ale celorlalți vii; reconnect resync', async () => {
    const config = {
      ...require('../config/game_config.json'),
      nightDurationSec: 8,
      dayDurationSec: 8,
      defenseDurationSec: 0.3,
      botVoteWindowSec: 2,
    };
    const app = express();
    app.use(express.static(path.join(__dirname, '../public')));
    server = http.createServer(app);
    io = new Server(server);
    const state = createGameState(config);
    runtime = attachSocketHandlers(io, state, {
      joinUrl: 'http://127.0.0.1/',
      qrDataUrl: '',
      ip: '127.0.0.1',
      port: 0,
      config,
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
    const url = `http://127.0.0.1:${port}`;

    const tv = ioc(url, { transports: ['websocket'] });
    const mobile = ioc(url, { transports: ['websocket'] });

    const firstView = waitFor(mobile, 'stateUpdate');
    tv.emit('tvRegister');
    mobile.emit('join', { name: 'Gigel Sinteză' });
    const joined = await waitFor(mobile, 'joined');
    assert.ok(joined.playerId);
    await firstView;

    const afterStart = waitFor(mobile, 'stateUpdate');
    tv.emit('startGame');
    let view = await afterStart;
    // START can emit more than one update; wait until out of lobby.
    const deadline = Date.now() + 3000;
    while (view.phase === 'lobby' && Date.now() < deadline) {
      view = await waitFor(mobile, 'stateUpdate');
    }
    assert.notEqual(view.phase, 'lobby');
    assert.ok(view.you.role);
    assert.ok(view.you.roleName);
    assert.ok(view.you.description);
    assert.equal(view.players.length, 20);
    assert.deepEqual(leakedLivingSecrets(view), []);

    if (view.you.faction === 'cartel') {
      assert.ok(Array.isArray(view.you.teammates));
    } else {
      assert.equal(view.you.teammates, undefined);
      for (const p of view.players) {
        if (p.alive && p.id !== view.you.id) {
          assert.equal(p.role, undefined);
        }
      }
    }

    const playerId = joined.playerId;
    const role = view.you.role;
    const name = view.you.name;
    mobile.disconnect();

    const mobile2 = ioc(url, { transports: ['websocket'] });
    const reViewP = waitFor(mobile2, 'stateUpdate');
    mobile2.emit('join', { playerId });
    const reJoined = await waitFor(mobile2, 'joined');
    assert.equal(reJoined.playerId, playerId);
    let reView = await reViewP;
    const reDeadline = Date.now() + 2000;
    while ((!reView.you || reView.you.id !== playerId) && Date.now() < reDeadline) {
      reView = await waitFor(mobile2, 'stateUpdate');
    }
    assert.equal(reView.you.id, playerId);
    assert.equal(reView.you.name, name);
    assert.equal(reView.you.role, role);
    assert.deepEqual(leakedLivingSecrets(reView), []);

    mobile2.disconnect();
    tv.disconnect();
  });
});

describe('rematch is TV-only', () => {
  it('player rematch is refused; TV rematch returns to lobby', async () => {
    const config = {
      ...require('../config/game_config.json'),
      nightDurationSec: 0.2,
      dayDurationSec: 0.2,
      defenseDurationSec: 0.1,
      botVoteWindowSec: 0.05,
    };
    const app = express();
    app.use(express.static(path.join(__dirname, '../public')));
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

    const tvReady = waitFor(tv, 'stateUpdate');
    tv.emit('tvRegister');
    await tvReady;
    mobile.emit('join', { name: 'Gigel Sinteză' });
    await waitFor(mobile, 'joined');
    tv.emit('startGame');
    let started = await waitFor(mobile, 'stateUpdate');
    const deadline = Date.now() + 3000;
    while (started.phase === 'lobby' && Date.now() < deadline) {
      started = await waitFor(mobile, 'stateUpdate');
    }
    assert.notEqual(started.phase, 'lobby');

    state.phase = 'gameover';
    state.winners = ['cartel'];

    const refused = waitFor(mobile, 'error');
    mobile.emit('rematch');
    const err = await refused;
    assert.match(err.message, /TV/);
    assert.equal(state.phase, 'gameover');

    const back = waitFor(tv, 'stateUpdate');
    tv.emit('rematch');
    const lobby = await back;
    assert.equal(state.phase, 'lobby');
    assert.equal(lobby.phase, 'lobby');

    mobile.disconnect();
    tv.disconnect();
    runtime.destroy();
    io.close();
    server.close();
  });
});
