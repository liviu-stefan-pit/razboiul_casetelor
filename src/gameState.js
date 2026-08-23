'use strict';

const crypto = require('crypto');
const names = require('../config/names.json');
const { assignRoles, randomFn } = require('./roleAssignment');
const { getRole } = require('./roles');
const { resetBotMemory } = require('./botMemory');
const { assignPersona } = require('./botPersona');
const { initBeliefs } = require('./botBelief');

function usedNameSet(players) {
  return new Set(players.map((p) => p.name.toLowerCase()));
}

function shuffle(list, rng = Math.random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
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
    blocked: false,
    framed: false,
    protected: false,
    doused: false,
    selfProtectedLastNight: false,
    memory: { lastNight: null, knowledge: {} },
  };
}

function createGameState(config) {
  return {
    phase: 'lobby',
    dayNumber: 0,
    endsAt: null,
    playerCount: config.playerCount,
    maxDays: config.maxDays != null ? config.maxDays : 20,
    players: [],
    events: [],
    tvSockets: new Set(),
    nightActions: {},
    votes: {},
    chat: { public: [], mafia: [], dead: [] },
    privateInbox: {},
    winners: [],
    lastNightDeaths: [],
    lastNightBulletin: [],
    defenseTargetId: null,
    cancelledVoteIds: [],
    visits: {},
    afonWon: false,
    botMemory: null,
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

function hadHuman(state) {
  return (state.players || []).some((p) => !p.isBot);
}

function hasLivingHuman(state) {
  return (state.players || []).some((p) => p.alive && !p.isBot);
}

function shouldAbandonNoHumans(state) {
  return hadHuman(state) && !hasLivingHuman(state);
}

function alivePlayers(state) {
  return state.players.filter((p) => p.alive);
}

function hasNightAction(player) {
  if (!player || !player.alive) return false;
  const meta = getRole(player.role);
  return !!(meta && meta.nightAction);
}

function eligibleNightActors(state) {
  return state.players.filter(hasNightAction);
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

function fillBots(state, rng = Math.random) {
  const needed = state.playerCount - state.players.length;
  if (needed <= 0) return 0;
  const used = usedNameSet(state.players);
  const available = shuffle(names.filter((n) => !used.has(n.toLowerCase())), rng);
  for (let i = 0; i < needed; i++) {
    const botName = available[i] || `Bot ${i + 1}`;
    const bot = createPlayer({ name: botName, isBot: true });
    bot.connected = true;
    state.players.push(bot);
  }
  return needed;
}

function resetLoopFields(state) {
  state.nightActions = {};
  state.votes = {};
  state.chat = { public: [], mafia: [], dead: [] };
  state.privateInbox = {};
  state.winners = [];
  state.lastNightDeaths = [];
  state.lastNightBulletin = [];
  state.defenseTargetId = null;
  state.cancelledVoteIds = [];
  state.visits = {};
  state.afonWon = false;
  state.events = [];
  delete state._botsVoted;
}

function resetToLobby(state) {
  state.players = state.players.filter((p) => !p.isBot);
  for (const player of state.players) {
    player.alive = true;
    player.role = null;
    player.faction = null;
    player.revealedRole = null;
    player.blocked = false;
    player.framed = false;
    player.protected = false;
    player.doused = false;
    player.selfProtectedLastNight = false;
    player.memory = { lastNight: null, knowledge: {} };
    player.persona = null;
  }
  state.phase = 'lobby';
  state.dayNumber = 0;
  state.endsAt = null;
  state.botMemory = null;
  resetLoopFields(state);
}

function startGame(state, opts = {}) {
  if (state.phase !== 'lobby') {
    return { ok: false, message: 'Jocul a început deja.' };
  }
  const rng = randomFn(opts.rng || opts.seed);
  fillBots(state, rng);
  state.players = assignRoles(state.players, rng);
  for (const player of state.players) {
    player.alive = true;
    player.blocked = false;
    player.framed = false;
    player.protected = false;
    player.doused = false;
    player.selfProtectedLastNight = false;
    player.revealedRole = null;
    player.memory = { lastNight: null, knowledge: {}, beliefs: {}, reactsToday: 0, lastReactAt: 0, stance: null };
    assignPersona(player, rng);
  }
  resetLoopFields(state);
  resetBotMemory(state);
  for (const player of state.players) {
    if (!player.persona) assignPersona(player, rng);
    initBeliefs(player, state);
  }
  state.phase = 'night';
  state.dayNumber = 1;
  state.endsAt = null;
  return { ok: true };
}

function adoptResolvedState(state, newState) {
  state.players = newState.players;
  state.cancelledVoteIds = newState.cancelledVoteIds || [];
  state.visits = newState.visits || {};
  state.afonWon = !!newState.afonWon;
}

function pushChat(state, msg) {
  if (!state.chat) state.chat = { public: [], mafia: [], dead: [] };
  const channel = msg.channel;
  if (!state.chat[channel]) state.chat[channel] = [];
  state.chat[channel].push(msg);
  if (state.chat[channel].length > 80) state.chat[channel].shift();
}

function allowedChatChannels(state, player) {
  if (!player) return [];
  if (!player.alive) return ['dead'];
  const channels = [];
  if (state.phase === 'day' || state.phase === 'defense') channels.push('public');
  if (state.phase === 'night' && player.faction === 'cartel') channels.push('mafia');
  return channels;
}

module.exports = {
  createGameState,
  createPlayer,
  getPlayerById,
  getPlayerBySocketId,
  joinPlayer,
  markDisconnected,
  fillBots,
  startGame,
  allocateName,
  humanCount,
  hadHuman,
  hasLivingHuman,
  shouldAbandonNoHumans,
  resetToLobby,
  alivePlayers,
  hasNightAction,
  eligibleNightActors,
  adoptResolvedState,
  pushChat,
  allowedChatChannels,
  resetLoopFields,
};
