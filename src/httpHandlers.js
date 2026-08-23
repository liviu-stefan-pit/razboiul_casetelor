'use strict';

const QRCode = require('qrcode');
const { asObject, asString, asOptionalId, asBool, asChannel } = require('./validate');
const { logError } = require('./errorLog');
const {
  joinPlayer,
  kickPlayer,
  getPlayerById,
  setGameMode,
  pushChat,
  allowedChatChannels,
} = require('./gameState');
const { createRoom, normalizeCode, isValidCode, mintToken } = require('./rooms');
const tickMod = require('./tick');
const { noteChat } = require('./botMemory');
const { mentionsFromText, buildPlayerView, buildTvView } = require('./socketHandlers');
const { publishEffects } = require('./realtime/bus');

const MAX_CHAT = 200;
const qrCache = new Map();

function joinUrlFor(publicUrl, code) {
  const base = String(publicUrl || '').replace(/\/$/, '');
  return `${base}/mobile.html?room=${encodeURIComponent(code)}`;
}

async function qrFor(url) {
  if (qrCache.has(url)) return qrCache.get(url);
  const data = await QRCode.toDataURL(url);
  qrCache.set(url, data);
  return data;
}

function tvMeta(state, deps) {
  const code = state && state.roomCode;
  const joinUrl = code ? joinUrlFor(deps.publicUrl, code) : (deps.joinUrl || '');
  return {
    joinUrl,
    qrDataUrl: deps.qrDataUrl || '',
    ip: deps.ip || '',
    port: deps.port || 0,
    config: deps.config,
  };
}

async function attachQr(state, deps, view) {
  if (!view || !state || !state.roomCode) return view;
  const url = joinUrlFor(deps.publicUrl, state.roomCode);
  view.joinUrl = url;
  view.qrDataUrl = await qrFor(url);
  return view;
}

function playerViews(state) {
  return {
    tv: () => buildTvView(state, { joinUrl: '', qrDataUrl: '', ip: '', port: 0, config: {} }),
    player: (id) => buildPlayerView(state, id),
  };
}

async function persistAndPublish(deps, state, ctx) {
  if (deps.store && state.roomCode) await Promise.resolve(deps.store.save(state.roomCode, state));
  if (deps.bus && ctx && ctx.effects && ctx.effects.length) {
    await publishEffects(deps.bus, state, ctx.effects, playerViews(state));
  }
  if (deps.onMutated) deps.onMutated(state);
}

async function requireRoom(deps, code) {
  const normalized = normalizeCode(code);
  if (!isValidCode(normalized)) {
    return { error: { ok: false, status: 400, message: 'Cod de sală invalid.' } };
  }
  const state = await Promise.resolve(deps.store.load(normalized));
  if (!state) {
    return { error: { ok: false, status: 404, message: 'Sala nu există.' } };
  }
  return { state, code: normalized };
}

function requireHost(state, token) {
  if (!token || !state.hostToken || token !== state.hostToken) {
    return { ok: false, status: 403, message: 'Doar gazda TV poate face asta.' };
  }
  return null;
}

function requirePlayer(state, playerId, token) {
  const player = getPlayerById(state, playerId);
  if (!player) return { ok: false, status: 403, message: 'Nu ești în joc.' };
  if (!token || player.token !== token) {
    return { ok: false, status: 403, message: 'Sesiune invalidă.' };
  }
  return { player };
}

function makeCtx(deps, state, now) {
  return tickMod.normalizeCtx(state, now != null ? now : Date.now(), {
    config: deps.config,
    rng: deps.rng || Math.random,
    effects: [],
    deathsByRole: deps.deathsByRole || {},
  });
}

async function handleCreateRoom(deps, raw) {
  asObject(raw);
  const result = await createRoom(deps.store, deps.config);
  if (!result.ok) return { ok: false, status: 500, message: result.message };
  if (deps.onRoomCreated) deps.onRoomCreated(result.state);
  return { ok: true, room: result.code, hostToken: result.hostToken };
}

async function handleRoomMeta(deps, query) {
  const found = await requireRoom(deps, query && query.code);
  if (found.error) return found.error;
  const humans = found.state.players.filter((p) => !p.isBot).length;
  return {
    ok: true,
    room: found.code,
    phase: found.state.phase,
    playerCount: found.state.playerCount,
    humans,
    gameMode: found.state.gameMode,
    modeLabel: found.state.modeLabel,
  };
}

async function handleJoin(deps, raw) {
  const body = asObject(raw);
  const found = await requireRoom(deps, body.room);
  if (found.error) return found.error;
  return deps.store.withLock(found.code, async (state) => {
    if (!state) return { ok: false, status: 404, message: 'Sala nu există.' };
    const playerId = asOptionalId(body.playerId);
    const token = asString(body.token, 80);
    if (playerId) {
      const existing = getPlayerById(state, playerId);
      if (existing) {
        if (token && existing.token && existing.token !== token) {
          return { ok: false, status: 403, message: 'Sesiune invalidă.' };
        }
      }
    }
    const result = joinPlayer(state, {
      name: asString(body.name, 24) || undefined,
      playerId,
      socketId: asString(body.socketId, 80) || null,
    });
    if (!result.ok) return { ok: false, status: 400, message: result.message };
    if (!result.player.token) result.player.token = mintToken();
    const ctx = makeCtx(deps, state);
    ctx.effects.push({ kind: 'broadcast' });
    await persistAndPublish(deps, state, ctx);
    return {
      ok: true,
      playerId: result.player.id,
      name: result.player.name,
      token: result.player.token,
      room: state.roomCode,
      reconnected: !!result.reconnected,
    };
  });
}

async function handleAction(deps, raw) {
  const body = asObject(raw);
  const found = await requireRoom(deps, body.room);
  if (found.error) return found.error;
  const cmd = asString(body.cmd, 40);
  return deps.store.withLock(found.code, async (state) => {
    if (!state) return { ok: false, status: 404, message: 'Sala nu există.' };
    const ctx = makeCtx(deps, state);
    const hostToken = asString(body.hostToken, 80);
    const playerId = asOptionalId(body.playerId);
    const token = asString(body.token, 80);

    if (cmd === 'startGame') {
      const denied = requireHost(state, hostToken);
      if (denied) return denied;
      const result = tickMod.beginLive(state, ctx, {});
      if (!result.ok) return { ok: false, status: 400, message: result.message };
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    if (cmd === 'rematch') {
      const denied = requireHost(state, hostToken);
      if (denied) return denied;
      const result = tickMod.rematchLive(state, ctx);
      if (!result.ok) return { ok: false, status: 400, message: result.message };
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    if (cmd === 'setGameMode') {
      const denied = requireHost(state, hostToken);
      if (denied) return denied;
      const result = setGameMode(state, asString(body.mode, 32) || null, deps.config);
      if (!result.ok) return { ok: false, status: 400, message: result.message };
      ctx.effects.push({ kind: 'broadcast' });
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    if (cmd === 'kickPlayer') {
      const denied = requireHost(state, hostToken);
      if (denied) return denied;
      const result = kickPlayer(state, asOptionalId(body.targetId || body.playerId));
      if (!result.ok) return { ok: false, status: 400, message: result.message };
      ctx.effects.push({ kind: 'broadcast' });
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    if (cmd === 'debug') {
      const denied = requireHost(state, hostToken);
      if (denied) return denied;
      if (!deps.config.devMode) return { ok: false, status: 403, message: 'devMode e oprit.' };
      const { createPhaseRuntime } = require('./phaseMachine');
      const runtime = createPhaseRuntime(state, deps.config, {});
      const result = runtime.debug(asString(body.debugCmd || body.sub, 40), {
        playerId: asOptionalId(body.targetId),
        role: asString(body.role, 40),
        on: body.on == null ? undefined : asBool(body.on),
      });
      runtime.destroy();
      if (!result || !result.ok) {
        return { ok: false, status: 400, message: (result && result.message) || 'Comandă debug eșuată.' };
      }
      ctx.effects.push({ kind: 'broadcast' });
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    const auth = requirePlayer(state, playerId, token);
    if (auth.ok === false) return auth;
    const player = auth.player;

    if (cmd === 'nightAction') {
      const error = tickMod.submitNightAction(state, player.id, {
        targetId: asOptionalId(body.targetId),
        action: asString(body.action, 24) || undefined,
      }, ctx);
      if (error) return { ok: false, status: 400, message: error };
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    if (cmd === 'vote') {
      const rawTarget = body.targetId;
      const targetId = rawTarget === null || rawTarget === undefined ? null : asOptionalId(rawTarget);
      const error = tickMod.submitVote(state, player.id, targetId, ctx);
      if (error) return { ok: false, status: 400, message: error };
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    if (cmd === 'chatMessage') {
      const channel = asChannel(body.channel);
      const text = asString(body.text, MAX_CHAT);
      if (!text || !channel) return { ok: false, status: 400, message: 'Mesaj invalid.' };
      const allowed = allowedChatChannels(state, player);
      if (!allowed.includes(channel)) {
        return { ok: false, status: 400, message: 'Canal de chat nepermis acum.' };
      }
      const msg = {
        channel,
        from: player.name,
        fromId: player.id,
        text,
        mentions: mentionsFromText(text, state.players),
        at: Date.now(),
      };
      pushChat(state, msg);
      if (channel === 'public') {
        noteChat(state, msg);
        tickMod.onPublicChat(state, msg, ctx);
      }
      ctx.effects.push({ kind: 'chat', msg });
      ctx.effects.push({ kind: 'broadcast' });
      await persistAndPublish(deps, state, ctx);
      return { ok: true };
    }

    return { ok: false, status: 400, message: 'Comandă necunoscută.' };
  });
}

async function handleTick(deps, raw) {
  const body = asObject(raw);
  const found = await requireRoom(deps, body.room || (raw && raw.code));
  if (found.error) return found.error;
  return deps.store.withLock(found.code, async (state) => {
    if (!state) return { ok: false, status: 404, message: 'Sala nu există.' };
    const ctx = makeCtx(deps, state);
    tickMod.tick(state, ctx.now, ctx);
    tickMod.sweepAfk(state, ctx.now, ctx);
    await persistAndPublish(deps, state, ctx);
    return { ok: true, phase: state.phase, endsAt: state.endsAt };
  });
}

async function handleView(deps, query) {
  const q = asObject(query);
  const found = await requireRoom(deps, q.room || q.code);
  if (found.error) return found.error;
  const state = found.state;
  const hostToken = asString(q.hostToken, 80);
  const playerId = asOptionalId(q.playerId);
  const token = asString(q.token, 80);
  if (hostToken) {
    const denied = requireHost(state, hostToken);
    if (denied) return denied;
    const view = await attachQr(state, deps, buildTvView(state, tvMeta(state, deps)));
    return { ok: true, kind: 'tv', view };
  }
  const auth = requirePlayer(state, playerId, token);
  if (auth.ok === false) return auth;
  return { ok: true, kind: 'player', view: buildPlayerView(state, auth.player.id) };
}

function handleClientConfig(deps) {
  const realtime = deps.realtime || process.env.REALTIME || 'memory';
  const pusher = require('./realtime/pusherBus').pusherConfig(deps.env || process.env);
  return {
    ok: true,
    realtime: realtime === 'pusher' ? 'pusher' : 'socket',
    pusherKey: realtime === 'pusher' ? pusher.key : '',
    pusherCluster: realtime === 'pusher' ? pusher.cluster : '',
    publicUrl: deps.publicUrl || '',
  };
}

async function handlePusherAuth(deps, raw) {
  const body = asObject(raw);
  const socketId = asString(body.socket_id, 80);
  const channel = asString(body.channel_name, 80);
  if (!socketId || !channel) return { ok: false, status: 400, message: 'Auth invalid.' };
  const found = await requireRoom(deps, body.room);
  if (found.error) return found.error;
  const { parseChannel } = require('./realtime/bus');
  const parsed = parseChannel(channel);
  if (parsed.kind === 'tv') {
    const denied = requireHost(found.state, asString(body.hostToken, 80));
    if (denied) return denied;
    if (parsed.code !== found.code) return { ok: false, status: 403, message: 'Canal greșit.' };
  } else if (parsed.kind === 'player') {
    const auth = requirePlayer(found.state, parsed.playerId, asString(body.token, 80));
    if (auth.ok === false) return auth;
  } else {
    return { ok: false, status: 403, message: 'Canal nepermis.' };
  }
  const bus = deps.bus;
  if (!bus || typeof bus.authorize !== 'function') {
    return { ok: false, status: 400, message: 'Pusher nu e activ.' };
  }
  return { ok: true, ...bus.authorize(socketId, channel) };
}

function sendJson(res, payload) {
  const status = payload && payload.status ? payload.status : (payload && payload.ok === false ? 400 : 200);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

async function wrap(res, fn) {
  try {
    const payload = await fn();
    sendJson(res, payload);
  } catch (err) {
    logError(err, { where: 'http' });
    sendJson(res, { ok: false, status: 500, message: 'Eroare de server.' });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 200000) {
        reject(new Error('body too large'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function mountApi(app, deps) {
  app.use('/api', (req, res, next) => {
    if (req.method === 'POST' || req.method === 'PUT') {
      if (req.body) return next();
      readBody(req).then((body) => {
        req.body = body;
        next();
      }).catch(() => {
        sendJson(res, { ok: false, status: 400, message: 'JSON invalid.' });
      });
    } else {
      next();
    }
  });

  app.get('/api/config', (req, res) => wrap(res, () => handleClientConfig(deps)));
  app.get('/api/room', (req, res) => wrap(res, () => handleRoomMeta(deps, req.query)));
  app.post('/api/room', (req, res) => wrap(res, () => handleCreateRoom(deps, req.body)));
  app.post('/api/join', (req, res) => wrap(res, () => handleJoin(deps, req.body)));
  app.post('/api/action', (req, res) => wrap(res, () => handleAction(deps, req.body)));
  app.post('/api/tick', (req, res) => wrap(res, () => handleTick(deps, req.body)));
  app.get('/api/view', (req, res) => wrap(res, () => handleView(deps, req.query)));
  app.post('/api/pusher-auth', (req, res) => wrap(res, () => handlePusherAuth(deps, req.body)));
}

module.exports = {
  handleCreateRoom,
  handleRoomMeta,
  handleJoin,
  handleAction,
  handleTick,
  handleView,
  handleClientConfig,
  handlePusherAuth,
  mountApi,
  joinUrlFor,
  qrFor,
  sendJson,
  wrap,
  readBody,
};
