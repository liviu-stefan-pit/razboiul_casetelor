'use strict';

const { parseChannel } = require('./bus');

function createMemoryBus(opts = {}) {
  const io = opts.io;
  const getState = opts.getState || (() => null);

  async function publish(channel, event, payload) {
    if (!io) return;
    const parsed = parseChannel(channel);
    if (parsed.kind === 'room' && parsed.code) {
      io.to(parsed.code).emit(event, payload);
      return;
    }
    if (parsed.kind === 'tv' && parsed.code) {
      const state = getState(parsed.code);
      if (!state) return;
      for (const tvId of state.tvIds || []) {
        const sock = io.sockets.sockets.get(tvId);
        if (sock) sock.emit(event, payload);
      }
      return;
    }
    if (parsed.kind === 'player' && parsed.playerId) {
      const code = opts.roomOfPlayer && opts.roomOfPlayer(parsed.playerId);
      const state = code ? getState(code) : null;
      const rooms = state ? [state] : (opts.allStates ? opts.allStates() : []);
      for (const room of rooms) {
        const player = (room.players || []).find((p) => p.id === parsed.playerId);
        if (!player || !player.socketId) continue;
        const sock = io.sockets.sockets.get(player.socketId);
        if (sock) sock.emit(event, payload);
      }
    }
  }

  return { publish, kind: 'memory' };
}

module.exports = { createMemoryBus };
