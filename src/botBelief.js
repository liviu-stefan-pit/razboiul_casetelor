'use strict';

const { ensurePlayerMemory, ensureBotMemory } = require('./botMemory');

const DUMB_TOWN = new Set(['chitarist', 'cenzor', 'trombonist']);

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function emptyBelief(prior) {
  return {
    cartel: prior ? prior.cartel : 0.26,
    town: prior ? prior.town : 0.63,
    solo: prior ? prior.solo : 0.11,
    heat: 0,
  };
}

function remainingCounts(observer, state) {
  let cartel = 0;
  let town = 0;
  let solo = 0;
  for (const p of state.players || []) {
    if (!p.alive) continue;
    if (p.faction === 'cartel') cartel += 1;
    else if (p.faction === 'brigada') town += 1;
    else solo += 1;
  }
  if (observer.alive) {
    if (observer.faction === 'cartel') cartel = Math.max(0, cartel - 1);
    else if (observer.faction === 'brigada') town = Math.max(0, town - 1);
    else solo = Math.max(0, solo - 1);
  }
  const others = Math.max(1, cartel + town + solo);
  return {
    cartel: cartel / others,
    town: town / others,
    solo: solo / others,
  };
}

function getBelief(bot, targetId) {
  const mem = bot && bot.memory;
  if (!mem || !mem.beliefs || !mem.beliefs[targetId]) return emptyBelief();
  return mem.beliefs[targetId];
}

function initBeliefs(bot, state) {
  const mem = ensurePlayerMemory(bot);
  if (!mem.beliefs) mem.beliefs = {};
  const prior = remainingCounts(bot, state);
  for (const other of state.players || []) {
    if (other.id === bot.id) continue;
    if (!mem.beliefs[other.id]) mem.beliefs[other.id] = emptyBelief(prior);
    if (bot.faction === 'cartel' && other.faction === 'cartel') {
      mem.beliefs[other.id] = { cartel: 1, town: 0, solo: 0, heat: 0 };
    }
  }
  return mem.beliefs;
}

function initAllBeliefs(state) {
  for (const player of state.players || []) initBeliefs(player, state);
}

function bump(belief, field, delta) {
  if (!belief) return;
  belief[field] = clamp01((belief[field] || 0) + delta);
}

function normalizeFaction(belief) {
  const sum = (belief.cartel || 0) + (belief.town || 0) + (belief.solo || 0);
  if (sum <= 0) return;
  belief.cartel /= sum;
  belief.town /= sum;
  belief.solo /= sum;
}

function todayAccuseCount(state, fromId) {
  const mem = ensureBotMemory(state);
  let n = 0;
  for (const list of Object.values(mem.accusations || {})) {
    for (const item of list) {
      if (item.fromId === fromId && item.day === state.dayNumber) n += 1;
    }
  }
  return n;
}

function applyChatBelief(state, bot, classified) {
  if (!bot || !classified || classified.fromId === bot.id) return;
  initBeliefs(bot, state);
  const speaker = classified.fromId;
  const speakerBelief = getBelief(bot, speaker);
  const targets = classified.targets || [];
  const intent = classified.intent;

  if (intent === 'accuse' || intent === 'vote_pressure') {
    const scatter = todayAccuseCount(state, speaker) >= 3;
    if (scatter) bump(speakerBelief, 'heat', 0.05);
    else bump(speakerBelief, 'heat', -0.02);
    for (const id of targets) {
      if (id === speaker || id === bot.id) continue;
      bump(getBelief(bot, id), 'heat', 0.08);
      bump(getBelief(bot, id), 'cartel', 0.04);
    }
  } else if (intent === 'defend' || intent === 'self_defense') {
    for (const id of targets) {
      if (id === speaker) continue;
      const targetBelief = getBelief(bot, id);
      bump(targetBelief, 'heat', -0.04);
      if ((targetBelief.heat || 0) > 0.45) {
        bump(speakerBelief, 'cartel', 0.08);
        bump(targetBelief, 'cartel', 0.08);
        bump(speakerBelief, 'heat', 0.03);
      }
    }
  } else if (intent === 'swear_at') {
    for (const id of targets) bump(getBelief(bot, id), 'heat', 0.03);
  } else if (intent === 'goof') {
    bump(speakerBelief, 'heat', 0);
    speakerBelief.lowTrust = true;
  } else if (intent === 'claim') {
    const mem = ensureBotMemory(state);
    const claims = (mem.claims || []).filter((c) => {
      const p = state.players.find((x) => x.id === c.playerId);
      return p && p.alive;
    });
    const role = classified.claimRole;
    if (role) {
      const others = claims.filter((c) => c.role === role && c.playerId !== speaker);
      if (others.length) {
        bump(speakerBelief, 'heat', 0.12);
        for (const c of others) bump(getBelief(bot, c.playerId), 'heat', 0.12);
      }
    }
  }

  normalizeFaction(speakerBelief);
  for (const id of targets) normalizeFaction(getBelief(bot, id));
}

function applyChatBeliefs(state, classified) {
  if (!classified) return;
  for (const bot of state.players || []) {
    if (!bot.isBot || !bot.alive) continue;
    applyChatBelief(state, bot, classified);
  }
}

function applyNightBelief(player, targetId, kind, extra) {
  if (!player || !targetId) return;
  const mem = ensurePlayerMemory(player);
  if (!mem.beliefs) mem.beliefs = {};
  if (!mem.beliefs[targetId]) mem.beliefs[targetId] = emptyBelief();
  const belief = mem.beliefs[targetId];
  if (kind === 'cinstit') {
    bump(belief, 'heat', -0.3);
    bump(belief, 'cartel', -0.4);
    bump(belief, 'town', 0.35);
  } else if (kind === 'suspect') {
    bump(belief, 'heat', 0.3);
    bump(belief, 'cartel', 0.4);
    bump(belief, 'town', -0.25);
  } else if (kind === 'debusolat') {
    bump(belief, 'heat', 0.35);
    bump(belief, 'solo', 0.5);
    bump(belief, 'town', -0.2);
  } else if (kind === 'lookout') {
    for (const id of extra || []) {
      if (!mem.beliefs[id]) mem.beliefs[id] = emptyBelief();
      bump(mem.beliefs[id], 'heat', 0.1);
    }
  }
  normalizeFaction(belief);
}

function applyLynchBelief(state, eliminated) {
  if (!eliminated || !eliminated.playerId) return;
  const id = eliminated.playerId;
  const role = eliminated.role;
  const wasCartel = role && ['bisnitar', 'impostor', 'bataus', 'samsar', 'trombonist'].includes(role);
  const wasTown = role && ['sunetist', 'rocker', 'grupista', 'cenzor', 'paznic', 'detector', 'chitarist'].includes(role);
  const mem = ensureBotMemory(state);
  const accusers = (mem.accusations[id] || []).map((a) => a.fromId);
  const defenders = (mem.defenses[id] || []).map((a) => a.fromId);

  for (const bot of state.players || []) {
    if (!bot.isBot || !bot.alive) continue;
    initBeliefs(bot, state);
    const right = (wasCartel && accusers.includes(bot.id)) || (wasTown && defenders.includes(bot.id));
    void right;
    for (const accuserId of accusers) {
      if (accuserId === bot.id) continue;
      const b = getBelief(bot, accuserId);
      if (wasCartel) bump(b, 'heat', -0.1);
      else if (wasTown) bump(b, 'heat', 0.1);
      normalizeFaction(b);
    }
    for (const defenderId of defenders) {
      if (defenderId === bot.id) continue;
      const b = getBelief(bot, defenderId);
      if (wasCartel) bump(b, 'heat', 0.15);
      else if (wasTown) bump(b, 'heat', -0.08);
      normalizeFaction(b);
    }
  }
}

function decayHeats(state, factor) {
  const f = factor != null ? factor : 0.7;
  for (const bot of state.players || []) {
    const beliefs = bot.memory && bot.memory.beliefs;
    if (!beliefs) continue;
    for (const belief of Object.values(beliefs)) {
      belief.heat = clamp01((belief.heat || 0) * f);
    }
  }
}

function beliefFactor(bot) {
  if (!bot) return 1;
  if (DUMB_TOWN.has(bot.role)) return 0.3;
  return 1;
}

function suspicionFromBelief(state, bot, target) {
  if (!target || !target.alive || !bot || target.id === bot.id) return 0;
  const mem = ensureBotMemory(state);
  let score = mem.mentions[target.id] || 0;
  const belief = getBelief(bot, target.id);
  score += (belief.heat || 0) * 4 * beliefFactor(bot);
  for (const votedId of Object.values(state.votes || {})) {
    if (votedId === target.id) score += 1.5;
  }
  const knowledge = (bot.memory && bot.memory.knowledge) || {};
  if (knowledge[target.id] === 'suspect') score += 3;
  if (knowledge[target.id] === 'cinstit') score -= 3;
  if (knowledge[target.id] === 'debusolat') score += 4;
  return Math.max(0, score);
}

function pickBeliefTarget(state, actor, candidates, rng, kind, noise) {
  if (!candidates || !candidates.length) return null;
  const n = noise != null ? noise : 0.25;
  if (rng() < n) return candidates[Math.floor(rng() * candidates.length)];
  const factor = beliefFactor(actor);
  const { weightedPick } = require('./botMemory');
  const weights = candidates.map((p) => {
    const b = getBelief(actor, p.id);
    let w = 0.3;
    if (kind === 'heat') w += (b.heat || 0) * factor;
    else if (kind === 'cartel') w += (b.cartel || 0) * factor;
    else if (kind === 'town') w += (b.town || 0) * factor;
    else if (kind === 'protect') w += ((1 - (b.heat || 0)) + (b.town || 0)) * factor;
    return Math.max(0.05, w);
  });
  return weightedPick(candidates, weights, rng);
}

module.exports = {
  emptyBelief,
  remainingCounts,
  getBelief,
  initBeliefs,
  initAllBeliefs,
  applyChatBelief,
  applyChatBeliefs,
  applyNightBelief,
  applyLynchBelief,
  decayHeats,
  suspicionFromBelief,
  pickBeliefTarget,
  DUMB_TOWN,
};
