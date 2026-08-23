'use strict';

const rolesJson = require('../config/roles.json');
const { getRole, formatRoleLabel, getDeckSummary, ROLES } = require('./roles');
const { logError } = require('./errorLog');
const { asObject, asString, asOptionalId, asBool, asChannel } = require('./validate');
const { publicRules, playerWon, reasonText, winLabelsMap, killedByList, formatSaved } = require('./rulesCopy');
const { tallyVotes } = require('./dayResolver');
const { createPhaseRuntime, gameOverPayload } = require('./phaseMachine');
const {
  joinPlayer,
  kickPlayer,
  markDisconnected,
  getPlayerById,
  getPlayerBySocketId,
  pushChat,
  allowedChatChannels,
  setGameMode,
  addTv,
  hasTv,
} = require('./gameState');
const { noteChat } = require('./botMemory');
const { resolveMentions, mentionAliases } = require('./nameResolver');

const ROLE_INFO = Object.fromEntries(rolesJson.map((r) => [r.id, r]));
const MAX_CHAT = 200;

function mentionsFromText(text, players) {
  return resolveMentions(text, players, { onlyAlive: false }).map((hit) => hit.id);
}

function roleDisplayName(roleId) {
  if (!roleId) return null;
  const meta = getRole(roleId);
  if (meta) return formatRoleLabel(roleId);
  const info = ROLE_INFO[roleId];
  if (!info) return roleId;
  return info.alias ? `${info.name} (${info.alias})` : info.name;
}

function defenseTargetView(state) {
  if (!state.defenseTargetId) return null;
  const player = getPlayerById(state, state.defenseTargetId);
  if (!player) return null;
  return { id: player.id, name: player.name };
}

function publicPlayer(p, viewer, state) {
  const base = {
    id: p.id,
    name: p.name,
    alive: p.alive,
    connected: p.connected,
    afk: !!p.afk,
    revealedRole: p.revealedRole || null,
    revealedRoleName: p.revealedRole ? roleDisplayName(p.revealedRole) : null,
    mentionAliases: mentionAliases(p.name),
  };
  if (!p.alive && (p.deathCause || (p.deathCauses && p.deathCauses.length))) {
    base.killedBy = killedByList(p.deathCauses && p.deathCauses.length ? p.deathCauses : [p.deathCause]);
  }
  if (!p.alive && p.lastAction && (p.lastAction.text || p.lastAction.clause)) {
    base.lastAction = {
      text: p.lastAction.text || '',
      targetName: p.lastAction.targetName || '',
      clause: p.lastAction.clause || '',
    };
  }
  const savedLastNight = (state.lastNightSaves || []).some((s) => (
    (s.targetId || s.playerId) === p.id
  ));
  if (p.alive && savedLastNight) {
    base.lastNightSaved = true;
    base.savedHow = formatSaved();
  }
  if (state.phase === 'lobby' || !viewer) {
    base.isBot = !!p.isBot;
  }
  const showSecrets =
    state.phase === 'gameover' ||
    (viewer && !viewer.alive) ||
    (viewer && viewer.alive && viewer.faction === 'cartel' && p.faction === 'cartel');
  if (showSecrets) {
    base.role = p.role;
    base.faction = p.faction;
    base.roleName = roleDisplayName(p.role);
  }
  return base;
}

function visibleChat(state, player) {
  if (!player) return (state.chat.public || []).slice(-40);
  const channels = new Set(allowedChatChannels(state, player));
  if (!player.alive) channels.add('public');
  const out = [];
  for (const ch of channels) {
    for (const msg of state.chat[ch] || []) out.push(msg);
  }
  out.sort((a, b) => (a.at || 0) - (b.at || 0));
  return out.slice(-50);
}

function buildPlayerView(state, playerId) {
  const me = getPlayerById(state, playerId);
  if (!me) return null;
  const meta = getRole(me.role);
  const info = ROLE_INFO[me.role] || {};
  const view = {
    phase: state.phase,
    dayNumber: state.dayNumber,
    endsAt: state.endsAt,
    playerCount: state.playerCount,
    gameMode: state.gameMode,
    modeLabel: state.modeLabel,
    roomCode: state.roomCode || null,
    you: {
      id: me.id,
      name: me.name,
      alive: me.alive,
      connected: me.connected,
      afk: !!me.afk,
      isBot: me.isBot,
      role: me.role,
      faction: me.faction,
      roleName: me.role ? formatRoleLabel(me.role) : me.role,
      alias: (meta && meta.alias) || info.alias || '',
      description: info.description || '',
      nightAction: meta ? meta.nightAction : null,
      needsTarget: !!(meta && meta.needsTarget),
      canTargetSelf: !!(meta && meta.canTargetSelf),
      selfProtectedLastNight: !!me.selfProtectedLastNight,
      pendingNightAction: state.nightActions[me.id] || null,
      vote: state.votes[me.id] || null,
      voteCancelled: (state.cancelledVoteIds || []).includes(me.id),
    },
    players: state.players.map((p) => publicPlayer(p, me, state)),
    voteCounts: (state.phase === 'day' || state.phase === 'defense')
      ? tallyVotes(state, state.votes)
      : {},
    defenseTarget: defenseTargetView(state),
    announcement: state.announcement || null,
    chat: visibleChat(state, me),
    allowedChat: allowedChatChannels(state, me),
    privateResults: (state.privateInbox && state.privateInbox[me.id]) || [],
    events: state.events.slice(-30),
    lastNightDeaths: (state.lastNightDeaths || []).map((d) => ({
      name: d.name,
      role: d.role,
      roleName: roleDisplayName(d.role),
      cause: d.cause,
      killedBy: killedByList(d.causes || [d.cause]),
      lastAction: d.lastAction ? {
        text: d.lastAction.text || '',
        targetName: d.lastAction.targetName || '',
        clause: d.lastAction.clause || '',
      } : null,
    })),
    lastNightSaves: (state.lastNightSaves || []).map((s) => ({
      name: s.name,
      playerId: s.playerId || s.targetId || null,
    })),
    lastNightBulletin: (state.lastNightBulletin || []).map((e) => {
      const row = { type: e.type, text: e.text };
      if (e.name) row.name = e.name;
      return row;
    }),
    winners: state.winners || [],
    winReason: state.winReason || null,
    winReasonText: reasonText(state.winReason),
    winLabels: winLabelsMap(),
    rules: publicRules(),
    deck: getDeckSummary(state.gameMode),
  };
  if (state.phase === 'gameover') {
    view.you.won = playerWon(me, state.winners);
    view.you.winReason = state.winReason || null;
  }
  if (me.faction === 'cartel') {
    view.you.teammates = state.players
      .filter((p) => p.faction === 'cartel' && p.id !== me.id)
      .map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        roleName: roleDisplayName(p.role),
        alive: p.alive,
      }));
  }
  return view;
}

function buildTvView(state, meta) {
  return {
    phase: state.phase,
    dayNumber: state.dayNumber,
    endsAt: state.endsAt,
    playerCount: state.playerCount,
    gameMode: state.gameMode,
    modeLabel: state.modeLabel,
    roomCode: state.roomCode || null,
    players: state.players.map((p) => publicPlayer(p, null, state)),
    joinUrl: meta.joinUrl,
    qrDataUrl: meta.qrDataUrl,
    ip: meta.ip,
    port: meta.port,
    events: state.events.slice(),
    chat: (state.chat.public || []).slice(-40),
    voteCounts: (state.phase === 'day' || state.phase === 'defense')
      ? tallyVotes(state, state.votes)
      : {},
    defenseTarget: defenseTargetView(state),
    announcement: state.announcement || null,
    lastNightDeaths: (state.lastNightDeaths || []).map((d) => ({
      name: d.name,
      role: d.role,
      roleName: roleDisplayName(d.role),
      cause: d.cause,
      killedBy: killedByList(d.causes || [d.cause]),
      lastAction: d.lastAction ? {
        text: d.lastAction.text || '',
        targetName: d.lastAction.targetName || '',
        clause: d.lastAction.clause || '',
      } : null,
    })),
    lastNightBulletin: (state.lastNightBulletin || []).map((e) => {
      const row = { type: e.type, text: e.text };
      if (e.name) row.name = e.name;
      return row;
    }),
    winners: state.winners || [],
    winReason: state.winReason || null,
    winReasonText: reasonText(state.winReason),
    winLabels: winLabelsMap(),
    rules: publicRules(),
    deck: getDeckSummary(state.gameMode),
    devMode: !!(meta.config && meta.config.devMode),
    fastMode: !!state.fastMode,
    debugRoles: (meta.config && meta.config.devMode)
      ? ROLES.map((r) => ({ id: r.id, name: r.name }))
      : undefined,
  };
}

function emitView(socket, state, meta) {
  if (hasTv(state, socket.id)) {
    socket.emit('stateUpdate', buildTvView(state, meta));
    return;
  }
  const player = getPlayerBySocketId(state, socket.id);
  if (player) {
    socket.emit('stateUpdate', buildPlayerView(state, player.id));
  }
}

function socketInRoom(socket, state) {
  if (!state.roomCode) return true;
  return socket.rooms && socket.rooms.has(state.roomCode);
}

function emitRoom(io, state, event, payload) {
  if (state.roomCode) io.to(state.roomCode).emit(event, payload);
  else io.emit(event, payload);
}

function broadcastViews(io, state, meta) {
  for (const socket of io.sockets.sockets.values()) {
    if (!socketInRoom(socket, state)) continue;
    emitView(socket, state, meta);
  }
}

function emitChatBroadcast(io, state, msg) {
  for (const socket of io.sockets.sockets.values()) {
    if (!socketInRoom(socket, state)) continue;
    if (hasTv(state, socket.id)) {
      if (msg.channel === 'public') socket.emit('chatBroadcast', msg);
      continue;
    }
    const player = getPlayerBySocketId(state, socket.id);
    if (!player) continue;
    if (msg.channel === 'public') {
      socket.emit('chatBroadcast', msg);
    } else if (msg.channel === 'mafia' && player.faction === 'cartel' && player.alive) {
      socket.emit('chatBroadcast', msg);
    } else if (msg.channel === 'dead' && !player.alive) {
      socket.emit('chatBroadcast', msg);
    }
  }
}

function emitToPlayer(io, state, playerId, event, payload) {
  const player = getPlayerById(state, playerId);
  if (!player || !player.socketId) return;
  const sock = io.sockets.sockets.get(player.socketId);
  if (sock) sock.emit(event, payload);
}

function makeRuntimeHooks(io, state, meta) {
  return {
    onBroadcast() {
      broadcastViews(io, state, meta);
    },
    onPhaseChange(payload) {
      emitRoom(io, state, 'phaseChange', payload);
    },
    onPrivateMessage(playerId, msg) {
      emitToPlayer(io, state, playerId, 'privateMessage', msg);
    },
    onGameEvent(event) {
      emitRoom(io, state, 'gameEvent', { text: event.text, type: event.type });
    },
    onGameOver(payload) {
      emitRoom(io, state, 'gameOver', payload);
    },
    onChat(msg) {
      emitChatBroadcast(io, state, msg);
    },
  };
}

function attachSocketHandlers(io, state, meta, extra = {}) {
  const config = meta.config;
  const runtime = extra.runtime || createPhaseRuntime(state, config, makeRuntimeHooks(io, state, meta));

  function contextFor(socket) {
    if (typeof extra.resolveContext === 'function') {
      return extra.resolveContext(socket) || { state, runtime, meta };
    }
    return { state, runtime, meta };
  }

  function attachHandler(socket, event, fn) {
    socket.on(event, (payload) => {
      try {
        fn(payload);
      } catch (err) {
        logError(err, { event, socketId: socket.id });
        socket.emit('error', { message: 'Cerere invalidă.' });
      }
    });
  }

  io.on('connection', (socket) => {
    const boot = contextFor(socket);
    if (boot.state && boot.state.roomCode) socket.join(boot.state.roomCode);

    attachHandler(socket, 'tvRegister', () => {
      const ctx = contextFor(socket);
      if (!ctx.state) {
        socket.emit('error', { message: 'Sala nu există.' });
        return;
      }
      addTv(ctx.state, socket.id);
      emitView(socket, ctx.state, ctx.meta);
    });

    attachHandler(socket, 'join', (raw) => {
      const ctx = contextFor(socket);
      if (!ctx.state) {
        socket.emit('error', { message: 'Sala nu există.' });
        return;
      }
      const payload = asObject(raw);
      const result = joinPlayer(ctx.state, {
        name: asString(payload.name, 24) || undefined,
        playerId: asOptionalId(payload.playerId),
        socketId: socket.id,
      });
      if (!result.ok) {
        socket.emit('error', { message: result.message });
        return;
      }
      socket.emit('joined', {
        playerId: result.player.id,
        name: result.player.name,
        token: result.player.token,
      });
      broadcastViews(io, ctx.state, ctx.meta);
    });

    attachHandler(socket, 'setGameMode', (raw) => {
      const ctx = contextFor(socket);
      if (!ctx.state || !hasTv(ctx.state, socket.id)) {
        socket.emit('error', { message: 'Doar TV-ul poate schimba modul.' });
        return;
      }
      const mode = asString(asObject(raw).mode, 32);
      const result = setGameMode(ctx.state, mode || null, ctx.meta.config);
      if (!result.ok) {
        socket.emit('error', { message: result.message });
        return;
      }
      broadcastViews(io, ctx.state, ctx.meta);
    });

    attachHandler(socket, 'kickPlayer', (raw) => {
      const ctx = contextFor(socket);
      if (!ctx.state || !hasTv(ctx.state, socket.id)) {
        socket.emit('error', { message: 'Doar TV-ul poate scoate jucători.' });
        return;
      }
      const playerId = asOptionalId(asObject(raw).playerId);
      const result = kickPlayer(ctx.state, playerId);
      if (!result.ok) {
        socket.emit('error', { message: result.message });
        return;
      }
      const sock = result.player.socketId
        ? io.sockets.sockets.get(result.player.socketId)
        : null;
      if (sock) {
        sock.emit('kicked', { message: 'Ai fost scos din lobby.' });
      }
      broadcastViews(io, ctx.state, ctx.meta);
    });

    attachHandler(socket, 'startGame', () => {
      const ctx = contextFor(socket);
      if (!ctx.state || !hasTv(ctx.state, socket.id)) {
        socket.emit('error', { message: 'Doar TV-ul poate porni jocul.' });
        return;
      }
      const result = ctx.runtime.begin();
      if (!result.ok) {
        socket.emit('error', { message: result.message });
      }
    });

    attachHandler(socket, 'rematch', () => {
      const ctx = contextFor(socket);
      if (!ctx.state || !hasTv(ctx.state, socket.id)) {
        socket.emit('error', { message: 'Doar TV-ul poate da rematch.' });
        return;
      }
      const result = ctx.runtime.rematch();
      if (!result.ok) {
        socket.emit('error', { message: result.message });
      }
    });

    attachHandler(socket, 'debug', (raw) => {
      const ctx = contextFor(socket);
      if (!ctx.state || !hasTv(ctx.state, socket.id)) {
        socket.emit('error', { message: 'Doar TV-ul poate folosi debug.' });
        return;
      }
      if (!ctx.meta.config.devMode) {
        socket.emit('error', { message: 'devMode e oprit.' });
        return;
      }
      const payload = asObject(raw);
      const cmd = asString(payload.cmd, 40);
      const result = ctx.runtime.debug(cmd, {
        playerId: asOptionalId(payload.playerId),
        role: asString(payload.role || payload.roleId, 40),
        on: payload.on == null ? undefined : asBool(payload.on),
      });
      if (!result || !result.ok) {
        socket.emit('error', { message: (result && result.message) || 'Comandă debug eșuată.' });
      }
    });

    attachHandler(socket, 'nightAction', (raw) => {
      const ctx = contextFor(socket);
      const player = ctx.state ? getPlayerBySocketId(ctx.state, socket.id) : null;
      if (!player) {
        socket.emit('error', { message: 'Nu ești în joc.' });
        return;
      }
      const data = asObject(raw);
      const error = ctx.runtime.submitNightAction(player.id, {
        targetId: asOptionalId(data.targetId),
        action: asString(data.action, 24) || undefined,
      });
      if (error) socket.emit('error', { message: error });
    });

    attachHandler(socket, 'vote', (raw) => {
      const ctx = contextFor(socket);
      const player = ctx.state ? getPlayerBySocketId(ctx.state, socket.id) : null;
      if (!player) {
        socket.emit('error', { message: 'Nu ești în joc.' });
        return;
      }
      const data = asObject(raw);
      const rawTarget = data.targetId;
      const targetId = rawTarget === null || rawTarget === undefined
        ? null
        : asOptionalId(rawTarget);
      const error = ctx.runtime.submitVote(player.id, targetId);
      if (error) socket.emit('error', { message: error });
    });

    attachHandler(socket, 'chatMessage', (raw) => {
      const ctx = contextFor(socket);
      const player = ctx.state ? getPlayerBySocketId(ctx.state, socket.id) : null;
      if (!player) {
        socket.emit('error', { message: 'Nu ești în joc.' });
        return;
      }
      const data = asObject(raw);
      const channel = asChannel(data.channel);
      const text = asString(data.text, MAX_CHAT);
      if (!text || !channel) return;
      const allowed = allowedChatChannels(ctx.state, player);
      if (!allowed.includes(channel)) {
        socket.emit('error', { message: 'Canal de chat nepermis acum.' });
        return;
      }
      const msg = {
        channel,
        from: player.name,
        fromId: player.id,
        text,
        mentions: mentionsFromText(text, ctx.state.players),
        at: Date.now(),
      };
      pushChat(ctx.state, msg);
      if (channel === 'public') {
        noteChat(ctx.state, msg);
        ctx.runtime.onPublicChat(msg);
      }
      emitChatBroadcast(io, ctx.state, msg);
      broadcastViews(io, ctx.state, ctx.meta);
    });

    socket.on('disconnect', () => {
      try {
        const ctx = contextFor(socket);
        if (!ctx.state) return;
        markDisconnected(ctx.state, socket.id);
        broadcastViews(io, ctx.state, ctx.meta);
      } catch (err) {
        logError(err, { event: 'disconnect', socketId: socket.id });
      }
    });
  });

  return runtime;
}

module.exports = {
  attachSocketHandlers,
  buildPlayerView,
  buildTvView,
  broadcastViews,
  makeRuntimeHooks,
  gameOverPayload,
  mentionsFromText,
};
