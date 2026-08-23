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
  }
}

function secondVoteChoice(state, bot, avoidId) {
  const counts = tallyVotes(state, state.votes || {});
  let best = null;
  let max = 0;
  for (const [id, count] of Object.entries(counts)) {
    if (id === avoidId || id === bot.id) continue;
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
  const others = (state.players || []).filter((p) => p.alive && p.id !== bot.id && p.id !== avoidId);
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
  const classified = classifyMessage(msg, state.players);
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
  const maxSwings = (config && config.botChat && config.botChat.maxDefenseSwings) || 2;
  const swings = [];

  for (const bot of state.players || []) {
    if (!bot.isBot || !bot.alive || bot.id === speakerId) continue;
    const mem = ensurePlayerMemory(bot);
    if ((mem.defenseSwings || 0) >= maxSwings) continue;

    const current = state.votes[bot.id];
    let nextId = null;
    if (speech.kind === 'spare_accused') {
      if (current !== accusedId) continue;
      nextId = pickAlternativeTarget(state, bot, accusedId, rng);
    } else if (speech.kind === 'pile_accused') {
      if (bot.id === accusedId || current === accusedId) continue;
      nextId = accusedId;
    } else if (speech.kind === 'hunt') {
      if (!speech.huntId || bot.id === speech.huntId || current === speech.huntId) continue;
      nextId = speech.huntId;
    }
    if (nextId === bot.id) continue;

    if (bot.faction === 'cartel' && nextId) {
      const target = state.players.find((p) => p.id === nextId);
      if (target && target.faction === 'cartel' && rng() > 0.12) continue;
    }

    if (rng() >= swingChance(speech.kind, bot, speech.intensity)) continue;
    mem.defenseSwings = (mem.defenseSwings || 0) + 1;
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
  if (swing.targetId) state.votes[swing.botId] = swing.targetId;
  else delete state.votes[swing.botId];
  return true;
}

module.exports = {
  resetDefenseSwings,
  planDefenseVoteSwings,
  applyVoteSwing,
  pickAlternativeTarget,
  readSpeech,
};
