'use strict';

const crypto = require('crypto');
const names = require('../config/names.json');

function usedNameSet(players) {
  return new Set(players.map((p) => p.name.toLowerCase()));
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createPlayer({ name, isBot = false, id = null }) {
  return {
    id: id || crypto.randomUUID(),
    name,
    isBot,
    socketId: null,
    connected: false,
    alive: true,
    role: null,
    faction: null,
    revealedRole: null,
  };
}

function createGameState(config) {
  return {
    phase: 'lobby',
    dayNumber: 0,
    endsAt: null,
    playerCount: config.playerCount,
    players: [],
    events: [],
    tvSockets: new Set(),
  };
}

function getPlayerById(state, playerId) {
  if (!playerId) return null;
  return state.players.find((p) => p.id === playerId) || null;
}

function getPlayerBySocketId(state, socketId) {
  if (!socketId) return null;
  return state.players.find((p) => p.socketId === socketId) || null;
}

function isNameAcceptable(proposed, used) {
  if (!proposed) return false;
  const name = String(proposed).trim();
  if (name.length < 2 || name.length > 24) return false;
  if (used.has(name.toLowerCase())) return false;
  const inDictionary = names.some((n) => n.toLowerCase() === name.toLowerCase());
  if (inDictionary) {
    const canonical = names.find((n) => n.toLowerCase() === name.toLowerCase());
    return canonical;
  }
  return name;
}

function allocateName(state, proposed) {
  const used = usedNameSet(state.players);
  const accepted = isNameAcceptable(proposed, used);
  if (accepted) return accepted;

  const available = names.filter((n) => !used.has(n.toLowerCase()));
  if (available.length === 0) {
    return `Invitat ${state.players.length + 1}`;
  }
  return available[Math.floor(Math.random() * available.length)];
}

function humanCount(state) {
  return state.players.filter((p) => !p.isBot).length;
}

/**
 * Join or reconnect. Reconnect with an existing playerId reuses the slot.
 */
function tryRename(state, player, proposed) {
  if (state.phase !== 'lobby' || !proposed) return;
  const used = usedNameSet(state.players);
  used.delete(player.name.toLowerCase());
  const allowed = isNameAcceptable(proposed, used);
  if (allowed) player.name = allowed;
}

function joinPlayer(state, { name, playerId, socketId }) {
  const bySocket = getPlayerBySocketId(state, socketId);
  if (bySocket) {
    tryRename(state, bySocket, name);
    return { ok: true, player: bySocket, reconnected: true };
  }

  const existing = getPlayerById(state, playerId);
  if (existing) {
    existing.socketId = socketId;
    existing.connected = true;
    tryRename(state, existing, name);
    return { ok: true, player: existing, reconnected: true };
  }

  if (state.phase !== 'lobby') {
    return { ok: false, message: 'Jocul a început deja. Nu se mai pot alătura jucători noi.' };
  }

  if (state.players.length >= state.playerCount) {
    return { ok: false, message: 'Lobby-ul e plin (20/20).' };
  }

  const assignedName = allocateName(state, name);
  const player = createPlayer({ name: assignedName, isBot: false });
  player.socketId = socketId;
  player.connected = true;
  state.players.push(player);
  return { ok: true, player, reconnected: false };
}

function markDisconnected(state, socketId) {
  state.tvSockets.delete(socketId);
  const player = getPlayerBySocketId(state, socketId);
  if (player && player.socketId === socketId) {
    player.connected = false;
    player.socketId = null;
    return player;
  }
  return null;
}

function fillBots(state) {
  const needed = state.playerCount - state.players.length;
  if (needed <= 0) return 0;
  const used = usedNameSet(state.players);
  const available = shuffle(names.filter((n) => !used.has(n.toLowerCase())));
  for (let i = 0; i < needed; i++) {
    const botName = available[i] || `Bot ${i + 1}`;
    const bot = createPlayer({ name: botName, isBot: true });
    bot.connected = true;
    state.players.push(bot);
  }
  return needed;
}

function startGame(state) {
  if (state.phase !== 'lobby') {
    return { ok: false, message: 'Jocul a început deja.' };
  }
  fillBots(state);
  state.phase = 'night';
  state.dayNumber = 1;
  state.endsAt = null;
  return { ok: true };
}

module.exports = {
  createGameState,
  getPlayerById,
  getPlayerBySocketId,
  joinPlayer,
  markDisconnected,
  fillBots,
  startGame,
  allocateName,
  humanCount,
};
