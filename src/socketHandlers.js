'use strict';

const {
  joinPlayer,
  startGame,
  markDisconnected,
  getPlayerById,
  getPlayerBySocketId,
} = require('./gameState');

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    alive: p.alive,
    connected: p.connected,
    isBot: p.isBot,
    revealedRole: p.revealedRole,
  };
}

function buildPlayerView(state, playerId) {
  const me = getPlayerById(state, playerId);
  if (!me) return null;
  return {
    phase: state.phase,
    dayNumber: state.dayNumber,
    endsAt: state.endsAt,
    playerCount: state.playerCount,
    you: {
      id: me.id,
      name: me.name,
      alive: me.alive,
      connected: me.connected,
      isBot: me.isBot,
      role: me.role,
      faction: me.faction,
    },
    players: state.players.map(publicPlayer),
  };
}

function buildTvView(state, meta) {
  return {
    phase: state.phase,
    dayNumber: state.dayNumber,
    endsAt: state.endsAt,
    playerCount: state.playerCount,
    players: state.players.map(publicPlayer),
    joinUrl: meta.joinUrl,
    qrDataUrl: meta.qrDataUrl,
    ip: meta.ip,
    port: meta.port,
    events: state.events.slice(),
  };
}

function emitView(socket, state, meta) {
  if (state.tvSockets.has(socket.id)) {
    socket.emit('stateUpdate', buildTvView(state, meta));
    return;
  }
  const player = getPlayerBySocketId(state, socket.id);
  if (player) {
    socket.emit('stateUpdate', buildPlayerView(state, player.id));
  }
}

function broadcastViews(io, state, meta) {
  for (const socket of io.sockets.sockets.values()) {
    emitView(socket, state, meta);
  }
}

function attachSocketHandlers(io, state, meta) {
  io.on('connection', (socket) => {
    socket.on('tvRegister', () => {
      state.tvSockets.add(socket.id);
      emitView(socket, state, meta);
    });

    socket.on('join', (payload = {}) => {
      const result = joinPlayer(state, {
        name: payload.name,
        playerId: payload.playerId,
        socketId: socket.id,
      });
      if (!result.ok) {
        socket.emit('error', { message: result.message });
        return;
      }
      socket.emit('joined', {
        playerId: result.player.id,
        name: result.player.name,
      });
      broadcastViews(io, state, meta);
    });

    socket.on('startGame', () => {
      if (!state.tvSockets.has(socket.id)) {
        socket.emit('error', { message: 'Doar TV-ul poate porni jocul.' });
        return;
      }
      const result = startGame(state);
      if (!result.ok) {
        socket.emit('error', { message: result.message });
        return;
      }
      io.emit('phaseChange', {
        phase: state.phase,
        endsAt: state.endsAt,
        dayNumber: state.dayNumber,
      });
      broadcastViews(io, state, meta);
    });

    socket.on('disconnect', () => {
      markDisconnected(state, socket.id);
      broadcastViews(io, state, meta);
    });
  });
}

module.exports = {
  attachSocketHandlers,
  buildPlayerView,
  buildTvView,
  broadcastViews,
};
