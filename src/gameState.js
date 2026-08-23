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
    token: crypto.randomBytes(16).toString('hex'),
    socketId: null,
    connected: false,
    afk: false,
    disconnectedAt: null,
    alive: true,
    role: null,
    faction: null,
    revealedRole: null,
    deathCause: null,
    deathCauses: [],
    lastAction: null,
    blocked: false,
    framed: false,
    protected: false,
    doused: false,
    selfProtectedLastNight: false,
    memory: { lastNight: null, knowledge: {} },
  };
}

function resolveGameMode(config, mode) {
  const cfg = config || {};
  const modes = cfg.modes || {};
  const requested = mode || cfg.defaultMode || 'festival';
  if (modes[requested]) {
    return {
      gameMode: requested,
      playerCount: modes[requested].playerCount,
      label: modes[requested].label,
    };
  }
  if (requested === 'concert_mic') {
    return { gameMode: 'concert_mic', playerCount: 10, label: 'Concert mic (10)' };
  }
  return {
    gameMode: 'festival',
    playerCount: cfg.playerCount != null ? cfg.playerCount : 20,
    label: 'Festival (20)',
  };
}

function applyGameMode(state, resolved) {
  state.gameMode = resolved.gameMode;
  state.playerCount = resolved.playerCount;
  state.modeLabel = resolved.label;
}

function isKnownMode(config, mode) {
  if (!mode) return false;
  const modes = (config && config.modes) || {};
  if (modes[mode]) return true;
  return mode === 'festival' || mode === 'concert_mic';
}

/**
 * Lobby-only. Stores gameMode + playerCount together.
 * Refuses a smaller cap when human players already exceed it.
 */
function setGameMode(state, mode, config) {
  if (state.phase !== 'lobby') {
    return { ok: false, message: 'Modul se alege doar în lobby.' };
  }
  if (!isKnownMode(config, mode)) {
    return { ok: false, message: 'Mod necunoscut.' };
  }
  const resolved = resolveGameMode(config, mode);
  if (resolved.gameMode !== mode) {
    return { ok: false, message: 'Mod necunoscut.' };
  }
  const humans = humanCount(state);
  if (humans > resolved.playerCount) {
    return {
      ok: false,
      message: `Sunt deja ${humans} jucători. Nu poți alege ${resolved.label} (maximum ${resolved.playerCount}).`,
    };
  }
  applyGameMode(state, resolved);
  return { ok: true };
}

function createGameState(config) {
  const resolved = resolveGameMode(config, config && config.defaultMode);
  return {
    phase: 'lobby',
    dayNumber: 0,
    endsAt: null,
    gameMode: resolved.gameMode,
    playerCount: resolved.playerCount,
    modeLabel: resolved.label,
    maxDays: config.maxDays != null ? config.maxDays : 20,
    players: [],
    events: [],
    tvIds: [],
    roomCode: null,
    hostToken: null,
    schedule: [],
    announceNext: null,
    nightActions: {},
    votes: {},
    chat: { public: [], mafia: [], dead: [] },
    privateInbox: {},
    winners: [],
    winReason: null,
    lastNightDeaths: [],
    lastNightSaves: [],
    lastNightBulletin: [],
    defenseTargetId: null,
    defenseRetargets: 0,
    defenseHistory: [],
    announcement: null,
    cancelledVoteIds: [],
    visits: {},
    afonWon: false,
    botMemory: null,
    fastMode: false,
  };
}

function ensureTvIds(state) {
  if (!Array.isArray(state.tvIds)) state.tvIds = [];
  return state.tvIds;
}

function addTv(state, tvId) {
  if (!tvId) return;
  const list = ensureTvIds(state);
  if (!list.includes(tvId)) list.push(tvId);
}

function hasTv(state, tvId) {
  if (!tvId) return false;
  return ensureTvIds(state).includes(tvId);
}

function removeTv(state, tvId) {
  if (!tvId || !Array.isArray(state.tvIds)) return;
  const idx = state.tvIds.indexOf(tvId);
  if (idx >= 0) state.tvIds.splice(idx, 1);
}

function isBotControlled(player) {
  return !!(player && (player.isBot || player.afk));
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
    bySocket.connected = true;
    bySocket.afk = false;
    bySocket.disconnectedAt = null;
    tryRename(state, bySocket, name);
    return { ok: true, player: bySocket, reconnected: true };
  }

  const existing = getPlayerById(state, playerId);
  if (existing) {
    existing.socketId = socketId;
    existing.connected = true;
    existing.afk = false;
    existing.disconnectedAt = null;
    tryRename(state, existing, name);
    return { ok: true, player: existing, reconnected: true };
  }

  if (state.phase !== 'lobby') {
    return { ok: false, message: 'Jocul a început deja. Nu se mai pot alătura jucători noi.' };
  }

  if (state.players.length >= state.playerCount) {
    const n = state.playerCount;
    return { ok: false, message: `Lobby-ul e plin (${n}/${n}).` };
  }

  const assignedName = allocateName(state, name);
  const player = createPlayer({ name: assignedName, isBot: false });
  player.socketId = socketId;
  player.connected = true;
  state.players.push(player);
  return { ok: true, player, reconnected: false };
}

function kickPlayer(state, playerId) {
  if (state.phase !== 'lobby') {
    return { ok: false, message: 'Poți scoate jucători doar din lobby.' };
  }
  if (!playerId) return { ok: false, message: 'Jucător inexistent.' };
  const idx = state.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { ok: false, message: 'Jucător inexistent.' };
  const player = state.players[idx];
  if (player.isBot) {
    return { ok: false, message: 'Nu poți scoate un bot din lobby.' };
  }
  state.players.splice(idx, 1);
  return { ok: true, player };
}

function markDisconnected(state, socketId) {
  removeTv(state, socketId);
  const player = getPlayerBySocketId(state, socketId);
  if (player && player.socketId === socketId) {
    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();
    return player;
  }
  return null;
}

/**
 * Mark disconnected humans AFK after timeoutMs. Does not play actions.
 */
function sweepAfkPlayers(state, now = Date.now(), timeoutMs = 45000) {
  const marked = [];
  const limit = timeoutMs != null ? Number(timeoutMs) : 45000;
  const t = now != null ? now : Date.now();
  for (const player of state.players) {
    if (player.isBot || player.afk || player.connected) continue;
    if (player.disconnectedAt == null) continue;
    if (t - player.disconnectedAt >= limit) {
      player.afk = true;
      marked.push(player);
    }
  }
  return marked;
}

function addOneBot(state, rng = Math.random) {
  if (state.players.length >= state.playerCount) {
    return { ok: false, message: 'Masa e plină.' };
  }
  const used = usedNameSet(state.players);
  const available = shuffle(names.filter((n) => !used.has(n.toLowerCase())), rng);
  const botName = available[0] || `Bot ${state.players.length + 1}`;
  const bot = createPlayer({ name: botName, isBot: true });
  bot.connected = true;
  if (state.phase !== 'lobby') {
    bot.role = 'chitarist';
    bot.faction = 'brigada';
    bot.memory = {
      lastNight: null,
      knowledge: {},
      beliefs: {},
      reactsToday: 0,
      lastReactAt: 0,
      stance: null,
    };
  }
  state.players.push(bot);
  return { ok: true, player: bot };
}

function removeOneBot(state) {
  let idx = -1;
  for (let i = state.players.length - 1; i >= 0; i--) {
    if (state.players[i].isBot) {
      idx = i;
      break;
    }
  }
  if (idx < 0) return { ok: false, message: 'Niciun bot de scos.' };
  const [bot] = state.players.splice(idx, 1);
  if (state.nightActions) delete state.nightActions[bot.id];
  if (state.votes) delete state.votes[bot.id];
  return { ok: true, player: bot };
}

function forcePlayerRole(state, playerId, roleId) {
  const player = getPlayerById(state, playerId);
  if (!player) return { ok: false, message: 'Jucător inexistent.' };
  const meta = getRole(roleId);
  if (!meta) return { ok: false, message: 'Rol necunoscut.' };
  player.role = roleId;
  player.faction = meta.faction;
  if (!player.alive) player.revealedRole = roleId;
  return { ok: true, player };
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
  state.winReason = null;
  state.lastNightDeaths = [];
  state.lastNightSaves = [];
  state.lastNightBulletin = [];
  state.defenseTargetId = null;
  state.defenseRetargets = 0;
  state.defenseHistory = [];
  state.announcement = null;
  state.cancelledVoteIds = [];
  state.visits = {};
  state.afonWon = false;
  state.events = [];
  state.schedule = [];
  state.announceNext = null;
  delete state._botsVoted;
}

function resetToLobby(state) {
  state.players = state.players.filter((p) => !p.isBot);
  for (const player of state.players) {
    player.alive = true;
    player.role = null;
    player.faction = null;
    player.revealedRole = null;
    player.deathCause = null;
    player.deathCauses = [];
    player.lastAction = null;
    player.blocked = false;
    player.framed = false;
    player.protected = false;
    player.doused = false;
    player.selfProtectedLastNight = false;
    player.memory = { lastNight: null, knowledge: {} };
    player.persona = null;
    player.afk = false;
    if (player.connected) player.disconnectedAt = null;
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
  state.players = assignRoles(state.players, rng, state.gameMode);
  for (const player of state.players) {
    player.alive = true;
    player.blocked = false;
    player.framed = false;
    player.protected = false;
    player.doused = false;
    player.selfProtectedLastNight = false;
    player.revealedRole = null;
    player.deathCause = null;
    player.deathCauses = [];
    player.lastAction = null;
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
  resolveGameMode,
  setGameMode,
  getPlayerById,
  getPlayerBySocketId,
  joinPlayer,
  kickPlayer,
  markDisconnected,
  sweepAfkPlayers,
  isBotControlled,
  addOneBot,
  removeOneBot,
  forcePlayerRole,
  fillBots,
  startGame,
  addTv,
  hasTv,
  removeTv,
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
