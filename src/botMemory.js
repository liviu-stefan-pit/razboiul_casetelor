'use strict';

const { resolveMentions } = require('./nameResolver');
const { getRole } = require('./roles');

function emptyPlayerMemory() {
  return {
    lastNight: null,
    knowledge: {},
    beliefs: {},
    reactsToday: 0,
    lastReactAt: 0,
    insultReactsToday: 0,
    lastInsultReactAt: 0,
    stance: null,
    defenseSwings: 0,
    postSwapSwings: 0,
    leftTargets: [],
  };
}

function ensurePlayerMemory(player) {
  if (!player.memory) player.memory = emptyPlayerMemory();
  if (!player.memory.knowledge) player.memory.knowledge = {};
  if (player.memory.insultReactsToday == null) player.memory.insultReactsToday = 0;
  if (player.memory.lastInsultReactAt == null) player.memory.lastInsultReactAt = 0;
  return player.memory;
}

function ensureBotMemory(state) {
  if (!state.botMemory) {
    state.botMemory = {
      daySeen: state.dayNumber || 1,
      mentions: {},
      accusations: {},
      defenses: {},
      claims: [],
      recentIntents: [],
      recentSwears: [],
      recentTemplates: [],
      wave: 0,
      topic: null,
    };
  }
  if (!state.botMemory.claims) state.botMemory.claims = [];
  if (!state.botMemory.recentSwears) state.botMemory.recentSwears = [];
  if (!state.botMemory.recentTemplates) state.botMemory.recentTemplates = [];
  if (!state.botMemory.mentions) state.botMemory.mentions = {};
  if (!state.botMemory.accusations) state.botMemory.accusations = {};
  if (!state.botMemory.defenses) state.botMemory.defenses = {};
  if (!state.botMemory.recentIntents) state.botMemory.recentIntents = [];
  if (state.botMemory.topic === undefined) state.botMemory.topic = null;
  if (state.botMemory.daySeen !== (state.dayNumber || 1)) {
    for (const id of Object.keys(state.botMemory.mentions)) {
      state.botMemory.mentions[id] *= 0.5;
    }
    state.botMemory.daySeen = state.dayNumber || 1;
    state.botMemory.topic = null;
    clearStances(state);
  }
  return state.botMemory;
}

function resetBotMemory(state) {
  state.botMemory = {
    daySeen: state.dayNumber || 1,
    mentions: {},
    accusations: {},
    defenses: {},
    claims: [],
    recentIntents: [],
    recentSwears: [],
    recentTemplates: [],
    wave: 0,
    topic: null,
  };
  for (const player of state.players || []) {
    const persona = player.persona;
    player.memory = emptyPlayerMemory();
    if (persona) player.persona = persona;
  }
}

function noteChat(state, msg) {
  if (!msg) return [];
  if (msg.channel && msg.channel !== 'public') return [];
  const mem = ensureBotMemory(state);
  const { classifyMessage, polarityFromIntent } = require('./chatIntent');
  const classified = classifyMessage(msg, state.players, { state });
  msg.classified = classified;
  mem.recentIntents.push({
    fromId: msg.fromId,
    intent: classified.intent,
    targets: classified.targets.slice(),
    at: classified.at,
    day: state.dayNumber,
  });
  if (mem.recentIntents.length > 12) mem.recentIntents.shift();

  updateTopic(state, classified, msg);
  updateStanceFromChat(state, classified, msg);

  const polarity = polarityFromIntent(classified.intent);
  let mentions;
  if (msg.fromBot && Array.isArray(msg.mentions)) {
    mentions = msg.mentions.map((id) => {
      const player = state.players.find((p) => p.id === id);
      return { id, name: player ? player.name : id, weight: 1 };
    });
  } else {
    mentions = resolveMentions(msg.text || '', state.players, { onlyAlive: false });
  }

  const aliveIds = new Set(state.players.filter((p) => p.alive).map((p) => p.id));
  const used = [];
  for (const mention of mentions) {
    if (!mention || mention.id === msg.fromId) continue;
    const alive = aliveIds.has(mention.id);
    const weight = (mention.weight || 1) * (alive ? 1 : 0.15);
    mem.mentions[mention.id] = (mem.mentions[mention.id] || 0) + weight;
    if (polarity === 'accuse' && alive) {
      if (!mem.accusations[mention.id]) mem.accusations[mention.id] = [];
      mem.accusations[mention.id].push({
        fromId: msg.fromId,
        at: msg.at || Date.now(),
        day: state.dayNumber,
        wave: mem.wave || 0,
      });
    }
    if (polarity === 'defend' && alive) {
      mem.mentions[mention.id] = Math.max(0, (mem.mentions[mention.id] || 0) - (mention.weight || 1));
      if (!mem.defenses[mention.id]) mem.defenses[mention.id] = [];
      mem.defenses[mention.id].push({
        fromId: msg.fromId,
        at: msg.at || Date.now(),
        day: state.dayNumber,
      });
    }
    used.push(mention);
  }
  const { applyChatBeliefs } = require('./botBelief');
  applyChatBeliefs(state, classified);
  return used;
}

function ingestNightKnowledge(state, privateResults, nightActions) {
  for (const player of state.players) {
    const mem = ensurePlayerMemory(player);
    mem.lastNight = null;
    const act = nightActions && nightActions[player.id];
    if (act) {
      const target = state.players.find((p) => p.id === act.targetId);
      const meta = getRole(player.role);
      mem.lastNight = {
        action: act.action || (meta && meta.nightAction) || null,
        targetId: act.targetId || null,
        targetName: target ? target.name : null,
        ignite: act.action === 'ignite',
      };
    }
  }

  for (const pr of privateResults || []) {
    const player = state.players.find((p) => p.id === pr.playerId);
    if (!player) continue;
    const mem = ensurePlayerMemory(player);
    if (!mem.lastNight) mem.lastNight = {};
    const data = pr.data || {};
    mem.lastNight.kind = pr.kind;
    mem.lastNight.text = pr.text;
    Object.assign(mem.lastNight, data);
    if (data.targetId && !mem.lastNight.targetName) {
      const target = state.players.find((p) => p.id === data.targetId);
      if (target) mem.lastNight.targetName = target.name;
    }
    if (pr.kind === 'investigate' && data.targetId) {
      mem.knowledge[data.targetId] = data.result === 'Cinstit' ? 'cinstit' : 'suspect';
      const { applyNightBelief } = require('./botBelief');
      applyNightBelief(player, data.targetId, data.result === 'Cinstit' ? 'cinstit' : 'suspect');
    }
    if (pr.kind === 'detect_neutral' && data.targetId) {
      mem.knowledge[data.targetId] = data.isDebusolat ? 'debusolat' : 'cinstit';
      mem.lastNight.result = data.isDebusolat ? 'debusolat rău' : 'cuminte, nu e de la Melody';
      const { applyNightBelief } = require('./botBelief');
      applyNightBelief(player, data.targetId, data.isDebusolat ? 'debusolat' : 'cinstit');
    }
    if (pr.kind === 'lookout') {
      mem.lastNight.visitorNames = data.visitorNames || [];
      mem.lastNight.visitorIds = data.visitorIds || [];
      const { applyNightBelief } = require('./botBelief');
      applyNightBelief(player, data.targetId, 'lookout', data.visitorIds || []);
      if (state.gameMode === 'concert_mic') {
        for (const vid of data.visitorIds || []) {
          if (!mem.knowledge[vid]) mem.knowledge[vid] = 'suspect';
        }
      }
    }
    if (pr.kind === 'protect_success') {
      mem.lastNight.saved = true;
    }
  }
  shareConcertMicTownIntel(state);
}

/** Concert mic only: town bots share last night's checks so the 6-town table can lynch as a bloc. */
function shareConcertMicTownIntel(state) {
  if (!state || state.gameMode !== 'concert_mic') return;
  const town = (state.players || []).filter((p) => p.faction === 'brigada' && p.alive && p.isBot);
  if (!town.length) return;
  const shared = {};
  for (const p of town) {
    const knowledge = (p.memory && p.memory.knowledge) || {};
    for (const [id, tag] of Object.entries(knowledge)) {
      if (tag === 'suspect' || tag === 'debusolat') shared[id] = tag;
      else if (tag === 'cinstit' && shared[id] !== 'suspect' && shared[id] !== 'debusolat') {
        shared[id] = 'cinstit';
      }
    }
  }
  if (!Object.keys(shared).length) return;
  const { applyNightBelief } = require('./botBelief');
  for (const p of town) {
    const mem = ensurePlayerMemory(p);
    for (const [id, tag] of Object.entries(shared)) {
      if (mem.knowledge[id] === tag) continue;
      mem.knowledge[id] = tag;
      applyNightBelief(p, id, tag);
    }
  }
}

function wasAccusedToday(state, playerId) {
  const mem = ensureBotMemory(state);
  const list = mem.accusations[playerId] || [];
  return list.some((item) => item.day === state.dayNumber);
}

function livingPlayer(state, id) {
  if (!id) return null;
  return state.players.find((p) => p.id === id && p.alive) || null;
}

function firstLivingTarget(state, targets, excludeId) {
  for (const id of targets || []) {
    if (!id || id === excludeId) continue;
    const player = livingPlayer(state, id);
    if (player) return player;
  }
  return null;
}

function clearStances(state) {
  for (const player of state.players || []) {
    if (player.memory) player.memory.stance = null;
  }
}

function setStance(player, targetId, kind, day) {
  if (!player || !targetId) return null;
  const mem = ensurePlayerMemory(player);
  mem.stance = { targetId, kind, day };
  return mem.stance;
}

function getStance(player, day) {
  const stance = player && player.memory && player.memory.stance;
  if (!stance) return null;
  if (day != null && stance.day !== day) return null;
  return stance;
}

function getTopic(state) {
  const mem = ensureBotMemory(state);
  if (!mem.topic) return null;
  if (mem.topic.day !== (state.dayNumber || 1)) return null;
  return mem.topic;
}

function updateTopic(state, classified, msg) {
  const mem = ensureBotMemory(state);
  const intent = classified && classified.intent;
  if (intent !== 'accuse' && intent !== 'vote_pressure' && intent !== 'defend') return null;
  const subject = firstLivingTarget(state, classified.targets, msg && msg.fromId);
  if (!subject) return null;
  mem.topic = {
    subjectId: subject.id,
    speakerId: msg && msg.fromId,
    kind: intent === 'defend' ? 'defend' : 'accuse',
    day: state.dayNumber || 1,
  };
  return mem.topic;
}

function updateStanceFromChat(state, classified, msg) {
  if (!msg || !msg.fromId) return null;
  const { polarityFromIntent } = require('./chatIntent');
  const polarity = polarityFromIntent(classified && classified.intent);
  if (polarity !== 'accuse' && polarity !== 'defend') return null;
  const speaker = state.players.find((p) => p.id === msg.fromId);
  if (!speaker) return null;
  const target = firstLivingTarget(state, classified.targets, msg.fromId);
  if (!target) return null;
  return setStance(speaker, target.id, polarity === 'defend' ? 'defend' : 'accuse', state.dayNumber || 1);
}

function lastAccuser(state, playerId) {
  const mem = ensureBotMemory(state);
  const list = (mem.accusations[playerId] || []).filter((item) => item.day === state.dayNumber);
  if (!list.length) return null;
  const last = list[list.length - 1];
  return state.players.find((p) => p.id === last.fromId) || null;
}

function votersOn(state, playerId) {
  if (!state || !playerId) return [];
  const out = [];
  for (const [fromId, targetId] of Object.entries(state.votes || {})) {
    if (targetId !== playerId || fromId === playerId) continue;
    const voter = livingPlayer(state, fromId);
    if (voter) out.push(voter);
  }
  return out;
}

function pickAccuser(state, playerId) {
  const fromChat = lastAccuser(state, playerId);
  if (fromChat && fromChat.alive && fromChat.id !== playerId) return fromChat;
  const voters = votersOn(state, playerId);
  if (!voters.length) return null;
  return voters.find((p) => !p.isBot) || voters[voters.length - 1];
}

function suspicionScore(state, bot, target) {
  const { suspicionFromBelief } = require('./botBelief');
  return suspicionFromBelief(state, bot, target);
}

function weightedPick(items, weights, rng) {
  if (!items.length) return null;
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return items[Math.floor(rng() * items.length)];
  let roll = rng() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

function pickNames(state, bot, rng, count, opts = {}) {
  let pool = state.players.filter((p) => p.alive && p.id !== bot.id);
  if (opts.excludeFaction) {
    const filtered = pool.filter((p) => p.faction !== opts.excludeFaction);
    if (filtered.length) pool = filtered;
  }
  if (opts.excludeIds) {
    const skip = new Set(opts.excludeIds);
    const filtered = pool.filter((p) => !skip.has(p.id));
    if (filtered.length) pool = filtered;
  }
  const picked = [];
  const used = new Set();
  for (let i = 0; i < count; i++) {
    const candidates = pool.filter((p) => !used.has(p.id));
    if (!candidates.length) break;
    const weights = candidates.map((p) => Math.max(0.2, suspicionScore(state, bot, p)));
    const choice = weightedPick(candidates, weights, rng);
    if (!choice) break;
    used.add(choice.id);
    picked.push(choice);
  }
  return picked;
}

module.exports = {
  emptyPlayerMemory,
  ensurePlayerMemory,
  ensureBotMemory,
  resetBotMemory,
  noteChat,
  ingestNightKnowledge,
  wasAccusedToday,
  lastAccuser,
  votersOn,
  pickAccuser,
  suspicionScore,
  weightedPick,
  pickNames,
  getTopic,
  getStance,
  setStance,
  updateTopic,
  updateStanceFromChat,
  clearStances,
};
