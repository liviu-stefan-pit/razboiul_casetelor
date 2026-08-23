'use strict';

const { classifyMessage } = require('./chatIntent');
const { getPersona } = require('./botPersona');
const { getBelief } = require('./botBelief');
const { ensurePlayerMemory, ensureBotMemory } = require('./botMemory');

function nowMs() {
  return Date.now();
}

function reactionDelayMs(persona, rng) {
  const t = persona && persona.delayBias != null ? persona.delayBias : 0.4;
  const mid = 300 + (8000 - 300) * t;
  const jitter = 500;
  return Math.max(300, Math.min(8000, Math.floor(mid + (rng() - 0.5) * jitter * 2)));
}

function canReact(state, bot, now, config, opts = {}) {
  const mem = ensurePlayerMemory(bot);
  const cfg = (config && config.botChat) || {};
  if (opts.insulted) {
    const maxInsult = cfg.maxInsultReactsPerDay != null ? cfg.maxInsultReactsPerDay : 6;
    if ((mem.insultReactsToday || 0) >= maxInsult) return false;
    const cooldown = cfg.insultCooldownMs != null ? cfg.insultCooldownMs : 2000;
    if (mem.lastInsultReactAt && now - mem.lastInsultReactAt < cooldown) return false;
    return true;
  }
  const maxPerDay = cfg.maxReactPerDay != null ? cfg.maxReactPerDay : 2;
  if ((mem.reactsToday || 0) >= maxPerDay) return false;
  const cooldown = opts.addressed
    ? (cfg.addressedCooldownMs != null ? cfg.addressedCooldownMs : 4000)
    : 8000;
  if (mem.lastReactAt && now - mem.lastReactAt < cooldown) return false;
  return true;
}

function markReacted(bot, at, opts = {}) {
  const mem = ensurePlayerMemory(bot);
  mem.lastReactAt = at != null ? at : nowMs();
  if (opts.insulted) {
    mem.insultReactsToday = (mem.insultReactsToday || 0) + 1;
    mem.lastInsultReactAt = mem.lastReactAt;
    return;
  }
  mem.reactsToday = (mem.reactsToday || 0) + 1;
}

function resetDayReacts(state) {
  for (const player of state.players || []) {
    const mem = player.memory;
    if (mem) {
      mem.reactsToday = 0;
      mem.insultReactsToday = 0;
    }
  }
}

function isAggressiveSwearBack(persona) {
  const archetype = persona && persona.archetype;
  if (archetype === 'hothead' || archetype === 'paranoid' || archetype === 'clown') return true;
  return !!(persona && persona.aggression >= 0.45);
}

function lastIntentAbout(state, botId) {
  const mem = ensureBotMemory(state);
  const list = mem.recentIntents || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i];
    if (item.targets && item.targets.includes(botId)) return item;
  }
  return null;
}

function pickTrigger(bot, classified, msg, state) {
  const persona = getPersona(bot);
  const targets = classified.targets || [];
  const me = targets.includes(bot.id);
  const intent = classified.intent;

  if (me && classified.hasSwear) {
    return {
      kind: 'insulted',
      score: 1,
      speakerId: msg.fromId,
      forceSwear: isAggressiveSwearBack(persona),
    };
  }
  if (me && (intent === 'accuse' || intent === 'vote_pressure')) {
    return { kind: 'accused', score: 0.55, speakerId: msg.fromId };
  }
  if (me && intent === 'defend') {
    return { kind: 'defended', score: persona.loyalty * 0.3, speakerId: msg.fromId };
  }
  if (me) {
    return { kind: 'addressed', score: 0.7, speakerId: msg.fromId };
  }

  if ((intent === 'accuse' || intent === 'vote_pressure') && targets.length) {
    const targetId = targets[0];
    const target = state.players.find((p) => p.id === targetId);
    const belief = getBelief(bot, targetId);
    const teammate = bot.faction === 'cartel' && target && target.faction === 'cartel';
    if (targetId !== bot.id && (teammate || ((belief.town || 0) > 0.55 && (belief.heat || 0) < 0.4))) {
      return {
        kind: 'ally_accused',
        score: persona.loyalty * 0.4,
        speakerId: msg.fromId,
        allyId: targetId,
      };
    }
  }

  if (intent === 'agree') {
    const aboutMe = lastIntentAbout(state, bot.id);
    if (aboutMe && aboutMe.fromId === bot.id) {
      return { kind: 'agreed_with_me', score: persona.loyalty * 0.25, speakerId: msg.fromId };
    }
  }

  if (classified.hasSwear && !me) {
    if (persona.aggression > 0.6) {
      return { kind: 'join_swear', score: persona.aggression * 0.15, speakerId: msg.fromId };
    }
    return { kind: 'scold', score: (1 - persona.aggression) * 0.12, speakerId: msg.fromId };
  }

  if (intent === 'goof') {
    const clown = persona.archetype === 'clown' ? 0.35 : 0.08;
    return { kind: 'laugh', score: clown, speakerId: msg.fromId };
  }

  if ((intent === 'accuse' || intent === 'vote_pressure') && persona.contrarian > 0.4 && targets.length) {
    return {
      kind: 'disagree',
      score: persona.contrarian * 0.2,
      speakerId: msg.fromId,
      allyId: targets[0],
    };
  }

  return null;
}

function collectReactions(state, msg, rng, config, opts = {}) {
  if (!msg || (msg.channel && msg.channel !== 'public')) return [];
  if (state.phase && state.phase !== 'day' && state.phase !== 'defense') return [];
  const classified = msg.classified || classifyMessage(msg, state.players, { state });
  const chain = !!opts.chain;
  const onlyCounter = !!opts.onlyCounterSwear;
  const now = opts.now != null ? opts.now : nowMs();
  const cfg = (config && config.botChat) || {};
  const reactChance = cfg.reactChance != null ? cfg.reactChance : 0.85;
  const maxPerMsg = 4;
  const scored = [];

  for (const bot of state.players || []) {
    if (!bot.isBot || !bot.alive || bot.id === msg.fromId) continue;
    const trigger = pickTrigger(bot, classified, msg, state);
    if (!trigger) continue;
    if (chain && trigger.kind !== 'insulted') continue;
    if (onlyCounter && trigger.kind !== 'insulted') continue;
    const insulted = trigger.kind === 'insulted';
    if (!canReact(state, bot, now, config, {
      addressed: trigger.kind === 'addressed',
      insulted,
    })) continue;
    if (!insulted && rng() >= trigger.score * reactChance) continue;
    scored.push({
      botId: bot.id,
      trigger,
      delayMs: reactionDelayMs(getPersona(bot), rng),
    });
  }

  scored.sort((a, b) => b.trigger.score - a.trigger.score || a.delayMs - b.delayMs);
  return scored.slice(0, maxPerMsg);
}

function produceReaction(state, bot, trigger, rng, config) {
  if (!bot || !bot.isBot || !bot.alive) return null;
  const { maybeBotLine } = require('./botChat');
  const msg = maybeBotLine(state, bot, rng, config, 1, { force: true, trigger });
  if (!msg) return null;
  msg.reactive = true;
  markReacted(bot, undefined, { insulted: trigger.kind === 'insulted' });
  return msg;
}

function runReactionsSync(state, messages, rng, config) {
  const { pushChat } = require('./gameState');
  const { noteChat } = require('./botMemory');
  const extra = [];
  const queue = (messages || []).slice();
  let hops = 0;
  while (queue.length) {
    const msg = queue.shift();
    const chain = !!msg.reactive;
    const picked = collectReactions(state, msg, rng, config, {
      chain,
      onlyCounterSwear: chain,
      now: 0,
    });
    for (const item of picked) {
      const bot = state.players.find((p) => p.id === item.botId);
      if (!bot) continue;
      const reply = produceReaction(state, bot, item.trigger, rng, config);
      if (!reply) continue;
      pushChat(state, reply);
      noteChat(state, reply);
      extra.push(reply);
      if (!chain && hops < 1 && item.trigger.kind === 'insulted' && rng() < 0.3) {
        hops += 1;
        queue.push(reply);
      }
    }
  }
  return extra;
}

module.exports = {
  reactionDelayMs,
  canReact,
  markReacted,
  resetDayReacts,
  pickTrigger,
  collectReactions,
  produceReaction,
  runReactionsSync,
  isAggressiveSwearBack,
};
