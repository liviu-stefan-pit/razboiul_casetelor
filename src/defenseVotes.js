'use strict';

const { classifyMessage, polarityFromIntent } = require('./chatIntent');
const { getPersona } = require('./botPersona');
const { getBelief } = require('./botBelief');
const { ensurePlayerMemory, suspicionScore } = require('./botMemory');
const { tallyVotes } = require('./dayResolver');

function resetDefenseSwings(state) {
  for (const player of state.players || []) {
    const mem = ensurePlayerMemory(player);
    mem.defenseSwings = 0;
    mem.postSwapSwings = 0;
    mem.leftTargets = [];
  }
}

function livingTargetId(state, targetId) {
  if (!targetId) return null;
  const target = (state.players || []).find((p) => p.id === targetId && p.alive);
  return target ? target.id : null;
}

function satDownIds(state, accusedId) {
  const out = new Set();
  for (const id of state.defenseHistory || []) {
    if (id && id !== accusedId) out.add(id);
  }
  return out;
}

function secondVoteChoice(state, bot, avoidId) {
  const counts = tallyVotes(state, state.votes || {});
  const blocked = satDownIds(state, avoidId);
  const mem = ensurePlayerMemory(bot);
  const left = new Set(mem.leftTargets || []);
  let best = null;
  let max = 0;
  for (const [id, count] of Object.entries(counts)) {
    if (id === avoidId || id === bot.id) continue;
    if (blocked.has(id) || left.has(id)) continue;
    const player = state.players.find((p) => p.id === id && p.alive);
    if (!player) continue;
    if (count > max) {
      max = count;
      best = id;
    }
  }
  return best;
}

function pickAlternativeTarget(state, bot, avoidId, rng) {
  const runnerUp = secondVoteChoice(state, bot, avoidId);
  if (runnerUp && rng() < 0.55) return runnerUp;
  const blocked = satDownIds(state, avoidId);
  const mem = ensurePlayerMemory(bot);
  const left = new Set(mem.leftTargets || []);
  const others = (state.players || []).filter((p) => (
    p.alive && p.id !== bot.id && p.id !== avoidId && !blocked.has(p.id) && !left.has(p.id)
  ));
  if (!others.length) return null;
  if (bot.faction === 'cartel') {
    const nonCartel = others.filter((p) => p.faction !== 'cartel');
    if (nonCartel.length) {
      others.length = 0;
      others.push(...nonCartel);
    }
  }
  let best = others[0];
  let bestScore = -1;
  for (const player of others) {
    const score = suspicionScore(state, bot, player) + (getBelief(bot, player.id).heat || 0);
    if (score > bestScore) {
      bestScore = score;
      best = player;
    }
  }
  return best ? best.id : null;
}

function readSpeech(state, msg) {
  const classified = classifyMessage(msg, state.players, { state });
  const accusedId = state.defenseTargetId;
  const speakerId = msg && msg.fromId;
  const intent = classified.intent;
  const polarity = polarityFromIntent(intent);
  const targets = classified.targets || [];
  const speakerIsAccused = speakerId === accusedId;
  const otherAccused = targets.find((id) => id && id !== accusedId && id !== speakerId);

  if (otherAccused && (polarity === 'accuse' || intent === 'vote_pressure' || speakerIsAccused)) {
    return { kind: 'hunt', huntId: otherAccused, intensity: classified.intensity };
  }
  if (speakerIsAccused && (intent === 'self_defense' || intent === 'defend' || intent === 'claim')) {
    return { kind: 'spare_accused', huntId: null, intensity: classified.intensity };
  }
  if (polarity === 'defend' && (targets.includes(accusedId) || (targets.length === 0 && speakerIsAccused))) {
    return { kind: 'spare_accused', huntId: null, intensity: classified.intensity };
  }
  if (speakerIsAccused && (intent === 'swear' || intent === 'goof' || intent === 'swear_at')) {
    return { kind: 'pile_accused', huntId: null, intensity: classified.intensity };
  }
  if (polarity === 'accuse' && (targets.includes(accusedId) || targets.length === 0)) {
    return { kind: 'pile_accused', huntId: null, intensity: classified.intensity };
  }
  return null;
}

function swingChance(kind, bot, classifiedIntensity) {
  const persona = getPersona(bot);
  let chance = 0.18;
  if (kind === 'spare_accused') {
    chance = 0.16 + persona.loyalty * 0.32 + (1 - persona.aggression) * 0.2;
    if (persona.archetype === 'lawyer') chance += 0.16;
    if (persona.archetype === 'hothead') chance -= 0.14;
  } else if (kind === 'pile_accused') {
    chance = 0.2 + persona.aggression * 0.32 + (1 - persona.contrarian) * 0.14;
    if (persona.archetype === 'sheep') chance += 0.12;
  } else if (kind === 'hunt') {
    chance = 0.16 + (classifiedIntensity || 0.4) * 0.28 + persona.aggression * 0.14;
    if (persona.archetype === 'paranoid') chance += 0.14;
    if (persona.archetype === 'lawyer') chance += 0.08;
  }
  if (persona.archetype === 'lurker') chance *= 0.45;
  return Math.max(0.04, Math.min(0.78, chance));
}

function planDefenseVoteSwings(state, msg, rng, config) {
  if (!state || state.phase !== 'defense' || !state.defenseTargetId || !msg) return [];
  const speech = readSpeech(state, msg);
  if (!speech) return [];
  const accusedId = state.defenseTargetId;
  const speakerId = msg.fromId;
  const swapped = (state.defenseRetargets || 0) >= 1;
  if (swapped && speech.kind !== 'spare_accused') return [];

  const maxSwings = (config && config.botChat && config.botChat.maxDefenseSwings) || 2;
  const blocked = satDownIds(state, accusedId);
  const swings = [];

  for (const bot of state.players || []) {
    if (!bot.isBot || !bot.alive || bot.id === speakerId) continue;
    const mem = ensurePlayerMemory(bot);
    if (swapped) {
      if ((mem.postSwapSwings || 0) >= 1) continue;
    } else if ((mem.defenseSwings || 0) >= maxSwings) {
      continue;
    }

    const current = state.votes[bot.id];
    const left = mem.leftTargets || [];
    let nextId = null;
    if (speech.kind === 'spare_accused') {
      if (current !== accusedId) continue;
      nextId = pickAlternativeTarget(state, bot, accusedId, rng);
    } else if (speech.kind === 'pile_accused') {
      if (bot.id === accusedId || current === accusedId) continue;
      nextId = accusedId;
    } else if (speech.kind === 'hunt') {
      const huntId = livingTargetId(state, speech.huntId);
      if (!huntId || bot.id === huntId || current === huntId) continue;
      nextId = huntId;
    }
    nextId = livingTargetId(state, nextId);
    if (!nextId || nextId === bot.id) continue;
    if (left.includes(nextId)) continue;
    if (blocked.has(nextId)) continue;

    if (bot.faction === 'cartel') {
      const target = state.players.find((p) => p.id === nextId);
      if (target && target.faction === 'cartel' && rng() > 0.12) continue;
    }

    if (rng() >= swingChance(speech.kind, bot, speech.intensity)) continue;
    if (current && current !== nextId) {
      mem.leftTargets = left.concat(current);
    }
    if (swapped) mem.postSwapSwings = (mem.postSwapSwings || 0) + 1;
    else mem.defenseSwings = (mem.defenseSwings || 0) + 1;
    swings.push({
      botId: bot.id,
      targetId: nextId,
      delayMs: 350 + Math.floor(rng() * 1700),
    });
  }
  return swings;
}

function applyVoteSwing(state, swing) {
  if (!swing || !swing.botId) return false;
  const bot = (state.players || []).find((p) => p.id === swing.botId && p.alive);
  if (!bot) return false;
  if (swing.targetId) {
    const targetId = livingTargetId(state, swing.targetId);
    if (!targetId || targetId === bot.id) return false;
    state.votes[swing.botId] = targetId;
  } else {
    delete state.votes[swing.botId];
  }
  return true;
}

module.exports = {
  resetDefenseSwings,
  planDefenseVoteSwings,
  applyVoteSwing,
  pickAlternativeTarget,
  readSpeech,
};
