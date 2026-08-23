'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const ioc = require('socket.io-client');
const { createMemoryStore } = require('../src/store/roomStore');
const {
  CODE_ALPHABET,
  randomCode,
  normalizeCode,
  isValidCode,
  createRoom,
} = require('../src/rooms');
const { joinPlayer, startGame } = require('../src/gameState');
const { handleCreateRoom, handleJoin, handleAction } = require('../src/httpHandlers');
const { attachSocketHandlers } = require('../src/socketHandlers');
const { createPhaseRuntime } = require('../src/phaseMachine');
const { makeRuntimeHooks } = require('../src/socketHandlers');

const config = require('../config/game_config.json');

function waitFor(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

describe('room codes', () => {
  it('uses a 4-char alphabet without 0/O/1/I', () => {
    for (const ch of ['0', 'O', '1', 'I']) {
      assert.equal(CODE_ALPHABET.includes(ch), false);
    }
    for (let i = 0; i < 40; i++) {
      const code = randomCode();
      assert.equal(code.length, 4);
      for (const ch of code) assert.ok(CODE_ALPHABET.includes(ch));
    }
    assert.equal(normalizeCode('ab-cd'), 'ABCD');
    assert.equal(isValidCode('ABCD'), true);
    assert.equal(isValidCode('AB0D'), false);
  });

  it('retries when a generated code is already taken', async () => {
    const store = createMemoryStore();
    await createRoom(store, config, { code: 'WXYZ' });
    const origHas = store.has.bind(store);
    let calls = 0;
    store.has = (code) => {
      calls += 1;
      if (calls === 1) return true;
      return origHas(code);
    };
    const second = await createRoom(store, config);
    assert.equal(second.ok, true);
    assert.notEqual(second.code, 'WXYZ');
    assert.ok(calls >= 2);
  });
});

describe('room isolation', () => {
  it('two rooms never share players, chat, votes, or bots', async () => {
    const store = createMemoryStore();
    const a = await createRoom(store, config, { code: 'ROOM' });
    const b = await createRoom(store, config, { code: 'OTHR' });
    joinPlayer(a.state, { name: 'Gigel Sinteză', socketId: 'sa' });
    joinPlayer(b.state, { name: 'Gina Basistă', socketId: 'sb' });
    startGame(a.state, { seed: 11 });
    startGame(b.state, { seed: 22 });

    assert.equal(a.state.players.length, 20);
    assert.equal(b.state.players.length, 20);
    const idsA = new Set(a.state.players.map((p) => p.id));
    for (const p of b.state.players) {
      assert.equal(idsA.has(p.id), false);
    }
    a.state.chat.public.push({ from: 'Gigel Sinteză', text: 'doar A', at: 1 });
    a.state.votes[a.state.players[0].id] = a.state.players[1].id;
    assert.equal((b.state.chat.public || []).length, 0);
    assert.deepEqual(b.state.votes, {});
    assert.notEqual(a.state.hostToken, b.state.hostToken);
  });

  it('HTTP create/join keeps rooms isolated', async () => {
    const store = createMemoryStore();
    const deps = { store, config, publicUrl: 'http://x', bus: { publish: async () => {} } };
    const createdA = await handleCreateRoom(deps, {});
    const createdB = await handleCreateRoom(deps, {});
    assert.ok(createdA.ok && createdB.ok);
    assert.notEqual(createdA.room, createdB.room);

    const joinA = await handleJoin(deps, { room: createdA.room, name: 'Gigel Sinteză' });
    const joinB = await handleJoin(deps, { room: createdB.room, name: 'Gina Basistă' });
    assert.equal(joinA.ok, true);
    assert.equal(joinB.ok, true);

    const startA = await handleAction(deps, {
      room: createdA.room,
      cmd: 'startGame',
      hostToken: createdA.hostToken,
    });
    assert.equal(startA.ok, true);
    const stateA = store.load(createdA.room);
    const stateB = store.load(createdB.room);
    assert.notEqual(stateA.phase, 'lobby');
    assert.equal(stateB.phase, 'lobby');
    assert.equal(stateB.players.length, 1);
    assert.equal(stateA.players.some((p) => p.id === joinB.playerId), false);
  });

  it('two socket rooms on one server do not leak views', async () => {
    const store = createMemoryStore();
    const a = await createRoom(store, config, { code: 'SOCK' });
    const b = await createRoom(store, config, { code: 'OTHR' });
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server);
    const runtimes = new Map();
    function metaFor(state) {
      return { joinUrl: '', qrDataUrl: '', ip: '127.0.0.1', port: 0, config };
    }
    function runtimeFor(state) {
      if (runtimes.has(state.roomCode)) return runtimes.get(state.roomCode);
      const rt = createPhaseRuntime(state, config, makeRuntimeHooks(io, state, metaFor(state)));
      runtimes.set(state.roomCode, rt);
      return rt;
    }
    runtimeFor(a.state);
    runtimeFor(b.state);
    attachSocketHandlers(io, a.state, metaFor(a.state), {
      runtime: runtimes.get('SOCK'),
      resolveContext(socket) {
        const code = String((socket.handshake.query && socket.handshake.query.room) || '').toUpperCase();
        const state = store.load(code);
        return { state, runtime: runtimeFor(state), meta: metaFor(state) };
      },
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const tvA = ioc(url, { transports: ['websocket'], query: { room: 'SOCK' } });
    const tvB = ioc(url, { transports: ['websocket'], query: { room: 'OTHR' } });
    const mobA = ioc(url, { transports: ['websocket'], query: { room: 'SOCK' } });
    const mobB = ioc(url, { transports: ['websocket'], query: { room: 'OTHR' } });

    tvA.emit('tvRegister');
    tvB.emit('tvRegister');
    await waitFor(tvA, 'stateUpdate');
    await waitFor(tvB, 'stateUpdate');

    const joinedA = waitFor(mobA, 'joined');
    mobA.emit('join', { name: 'Gigel Sinteză' });
    await joinedA;

    let leaked = false;
    tvB.on('stateUpdate', (view) => {
      if ((view.players || []).some((p) => p.name === 'Gigel Sinteză')) leaked = true;
    });
    await waitFor(tvA, 'stateUpdate');
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(leaked, false);
    assert.equal(b.state.players.length, 0);
    assert.equal(a.state.players.length, 1);

    mobA.disconnect();
    mobB.disconnect();
    tvA.disconnect();
    tvB.disconnect();
    for (const rt of runtimes.values()) rt.destroy();
    io.close();
    server.close();
  });
});
