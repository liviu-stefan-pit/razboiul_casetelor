'use strict';

const http = require('http');
const path = require('path');
const os = require('os');
const express = require('express');
const { Server } = require('socket.io');

const config = require('./config/game_config.json');
const { createGameState } = require('./src/gameState');
const { attachSocketHandlers, makeRuntimeHooks } = require('./src/socketHandlers');
const { createPhaseRuntime } = require('./src/phaseMachine');
const { createMemoryStore } = require('./src/store/roomStore');
const { createMemoryBus } = require('./src/realtime/memoryBus');
const { createRoomRecord, normalizeCode, isValidCode } = require('./src/rooms');
const { mountApi, joinUrlFor, qrFor } = require('./src/httpHandlers');
const { publicUrlFrom, realtimeMode } = require('./src/cloudDeps');

const DEFAULT_ROOM = 'LOCL';

function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const family = net.family === 'IPv4' || net.family === 4;
      if (!family || net.internal) continue;
      candidates.push({ name, address: net.address });
    }
  }

  function score(c) {
    if (/^docker|^br-|virbr|veth|tun|tap/i.test(c.name)) return -1;
    if (c.address.startsWith('192.168.')) return 3;
    if (c.address.startsWith('10.')) return 2;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(c.address)) return 1;
    return 0;
  }

  candidates.sort((a, b) => score(b) - score(a));
  return (candidates[0] && candidates[0].address) || '127.0.0.1';
}

async function boot() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);

  app.use(express.json({ limit: '200kb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  const port = config.port;
  const ip = getLanIp();
  const publicUrl = publicUrlFrom(process.env) || `http://${ip}:${port}`;
  const store = createMemoryStore();
  const runtimes = new Map();
  const qrByCode = new Map();

  function roomMeta(state) {
    const code = state && state.roomCode;
    const cached = (code && qrByCode.get(code)) || {};
    return {
      joinUrl: cached.joinUrl || (code ? joinUrlFor(publicUrl, code) : `${publicUrl}/mobile.html`),
      qrDataUrl: cached.qrDataUrl || '',
      ip,
      port,
      config,
    };
  }

  async function fillQr(state) {
    if (!state || !state.roomCode) return;
    const url = joinUrlFor(publicUrl, state.roomCode);
    const data = await qrFor(url);
    qrByCode.set(state.roomCode, { joinUrl: url, qrDataUrl: data });
  }

  function ensureRuntime(state) {
    if (!state || !state.roomCode) return null;
    if (runtimes.has(state.roomCode)) return runtimes.get(state.roomCode);
    const runtime = createPhaseRuntime(state, config, makeRuntimeHooks(io, state, roomMeta(state)));
    runtimes.set(state.roomCode, runtime);
    return runtime;
  }

  const local = createRoomRecord(config, { code: DEFAULT_ROOM, hostToken: 'local-host' });
  store.save(DEFAULT_ROOM, local.state);
  ensureRuntime(local.state);
  await fillQr(local.state);

  const bus = createMemoryBus({
    io,
    getState: (code) => store.load(code),
    allStates: () => store.list().map((code) => store.load(code)).filter(Boolean),
  });

  const deps = {
    store,
    bus,
    config,
    publicUrl,
    realtime: realtimeMode(),
    ip,
    port,
    onRoomCreated(state) {
      ensureRuntime(state);
      fillQr(state);
    },
    onMutated() {},
  };

  mountApi(app, deps);

  attachSocketHandlers(io, local.state, roomMeta(local.state), {
    runtime: runtimes.get(DEFAULT_ROOM),
    resolveContext(socket) {
      const raw = (socket.handshake.query && socket.handshake.query.room) || DEFAULT_ROOM;
      const code = isValidCode(normalizeCode(raw)) ? normalizeCode(raw) : DEFAULT_ROOM;
      const state = store.load(code);
      if (!state) return { state: local.state, runtime: runtimes.get(DEFAULT_ROOM), meta: roomMeta(local.state) };
      return {
        state,
        runtime: ensureRuntime(state),
        meta: roomMeta(state),
      };
    },
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`Războiul Casetelor — ${publicUrl}/`);
    console.log(`TV:        ${publicUrl}/tv.html?room=${DEFAULT_ROOM}`);
    console.log(`Join URL:  ${joinUrlFor(publicUrl, DEFAULT_ROOM)}`);
  });
}

boot().catch((err) => {
  console.error(err);
  process.exit(1);
});
