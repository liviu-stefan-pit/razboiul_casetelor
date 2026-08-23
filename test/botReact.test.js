'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { assignPersona } = require('../src/botPersona');
const {
  collectReactions,
  canReact,
  runReactionsSync,
  markReacted,
  produceReaction,
} = require('../src/botReact');
const { initBeliefs } = require('../src/botBelief');
const { ensurePlayerMemory } = require('../src/botMemory');
const { hasSwear } = require('../src/chatIntent');

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function P(id, name, extra = {}) {
  const player = {
    id,
    name,
    alive: extra.alive !== false,
    isBot: extra.isBot !== false,
    role: extra.role || 'chitarist',
    faction: extra.faction || 'brigada',
    memory: { lastNight: null, knowledge: {}, beliefs: {}, reactsToday: 0, lastReactAt: 0 },
  };
  if (extra.persona) player.persona = extra.persona;
  return player;
}

const hothead = {
  archetype: 'hothead',
  talkativeness: 0.8,
  delayBias: 0.1,
  aggression: 0.9,
  loyalty: 0.3,
  sloppiness: 0.2,
  contrarian: 0.2,
};
const lurker = {
  archetype: 'lurker',
  talkativeness: 0.15,
  delayBias: 0.9,
  aggression: 0.1,
  loyalty: 0.3,
  sloppiness: 0.2,
  contrarian: 0.1,
};
const sheep = {
  archetype: 'sheep',
  talkativeness: 0.45,
  delayBias: 0.45,
  aggression: 0.2,
  loyalty: 0.75,
  sloppiness: 0.3,
  contrarian: 0.1,
};

describe('botReact', () => {
  it('lets an insulted hothead reply', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'suka blyat Vali, pizdec',
      mentions: ['b'],
    }, () => 0, { botChat: { reactChance: 1, maxReactPerDay: 2 } });
    assert.ok(picked.length >= 1);
    assert.equal(picked[0].botId, 'b');
    assert.equal(picked[0].trigger.kind, 'insulted');
  });

  it('lurker usually skips a room swear', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Dan Șlagăr', { persona: lurker });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      text: 'pizdec ce cacat de sala',
    }, () => 0.9, { botChat: { reactChance: 1, maxReactPerDay: 2 } });
    assert.equal(picked.length, 0);
  });

  it('enforces cooldown', () => {
    const bot = P('b', 'Vali Playback', { persona: hothead });
    ensurePlayerMemory(bot).lastReactAt = 10_000;
    const ok = canReact({ dayNumber: 1 }, bot, 12_000, { botChat: { maxReactPerDay: 2 } });
    assert.equal(ok, false);
    const later = canReact({ dayNumber: 1 }, bot, 20_000, { botChat: { maxReactPerDay: 2 } });
    assert.equal(later, true);
  });

  it('does not chain reactions forever', () => {
    const a = P('a', 'Gina Basistă', { persona: hothead });
    const b = P('b', 'Vali Playback', { persona: hothead });
    const state = {
      phase: 'day',
      dayNumber: 1,
      players: [a, b],
      chat: { public: [], mafia: [], dead: [] },
      botMemory: { mentions: {}, accusations: {}, defenses: {}, claims: [], recentIntents: [], daySeen: 1 },
    };
    initBeliefs(a, state);
    initBeliefs(b, state);
    const first = {
      channel: 'public',
      fromId: 'a',
      fromBot: true,
      text: 'suka blyat Vali',
      mentions: ['b'],
      reactive: true,
    };
    const extra = runReactionsSync(state, [first], rngFrom(7), {
      botChat: { reactChance: 1, maxReactPerDay: 8, styleChance: 0 },
    });
    assert.ok(extra.length <= 2);
  });

  it('names a bot without insult and gets an addressed reply', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'ce zici Vali Playback?',
    }, () => 0, { botChat: { reactChance: 1, maxReactPerDay: 3 } });
    assert.ok(picked.length >= 1);
    assert.equal(picked[0].botId, 'b');
    assert.equal(picked[0].trigger.kind, 'addressed');
  });

  it('keeps insult path when the named line is a swear', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'suka blyat Vali, pizdec',
      mentions: ['b'],
    }, () => 0, { botChat: { reactChance: 1, maxReactPerDay: 3 } });
    assert.equal(picked[0].trigger.kind, 'insulted');
  });

  it('uses a shorter cooldown when the bot was addressed', () => {
    const bot = P('b', 'Vali Playback', { persona: hothead });
    ensurePlayerMemory(bot).lastReactAt = 10_000;
    const normal = canReact({ dayNumber: 1 }, bot, 13_500, { botChat: { maxReactPerDay: 3 } });
    assert.equal(normal, false);
    const named = canReact({ dayNumber: 1 }, bot, 14_500, { botChat: { maxReactPerDay: 3, addressedCooldownMs: 4000 } }, { addressed: true });
    assert.equal(named, true);
  });

  it('lets an insulted sheep reply even when the score roll would fail', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: sheep });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'suka blyat Vali, pizdec',
      mentions: ['b'],
    }, () => 0.99, { botChat: { reactChance: 1, maxReactPerDay: 2 } });
    assert.equal(picked.length, 1);
    assert.equal(picked[0].trigger.kind, 'insulted');
    assert.equal(picked[0].trigger.forceSwear, false);
  });

  it('hothead swear-back uses a pack swear', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = {
      phase: 'day',
      dayNumber: 1,
      players: [human, bot],
      chat: { public: [] },
      botMemory: { mentions: {}, accusations: {}, defenses: {}, claims: [], recentIntents: [], daySeen: 1 },
    };
    initBeliefs(bot, state);
    const reply = produceReaction(state, bot, {
      kind: 'insulted',
      score: 1,
      speakerId: 'h',
      forceSwear: true,
    }, rngFrom(21), { botChat: { styleChance: 0 } });
    assert.ok(reply);
    assert.ok(hasSwear(reply.text), `expected swear in: ${reply.text}`);
  });

  it('insult budget is independent of maxReactPerDay', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: sheep });
    ensurePlayerMemory(bot).reactsToday = 2;
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'muie Vali',
      mentions: ['b'],
    }, () => 0.99, { botChat: { reactChance: 1, maxReactPerDay: 2 } });
    assert.equal(picked.length, 1);
    assert.equal(picked[0].trigger.kind, 'insulted');

    const spent = canReact({ dayNumber: 1 }, bot, 50_000, { botChat: { maxReactPerDay: 2 } });
    assert.equal(spent, false);
    const insultOk = canReact({ dayNumber: 1 }, bot, 50_000, { botChat: { maxInsultReactsPerDay: 6 } }, { insulted: true });
    assert.equal(insultOk, true);
  });

  it('plain Romanian insult at a named bot is insulted', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'Vali esti un prost',
    }, () => 0, { botChat: { reactChance: 1, maxReactPerDay: 2 } });
    assert.equal(picked.length, 1);
    assert.equal(picked[0].trigger.kind, 'insulted');
    assert.equal(picked[0].botId, 'b');
  });

  it('nameless swear still finds a taker', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'muie',
    }, () => 0, { botChat: { reactChance: 1, maxReactPerDay: 4 } });
    assert.ok(picked.length >= 1);
    assert.ok(picked[0].trigger.kind === 'join_swear' || picked[0].trigger.kind === 'scold');
  });

  it('human replies are not blocked by a spent bot-wave budget', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    ensurePlayerMemory(bot).reactsToday = 4;
    const state = { phase: 'day', dayNumber: 1, players: [human, bot], chat: { public: [] } };
    initBeliefs(bot, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'h',
      fromBot: false,
      text: 'ce zici Vali?',
    }, () => 0, { botChat: { reactChance: 1, maxReactPerDay: 2, maxHumanReactsPerDay: 6 } });
    assert.equal(picked.length, 1);
    assert.equal(picked[0].trigger.kind, 'addressed');
  });

  it('addressed replies name the human speaker', () => {
    const human = P('h', 'Gina Basistă', { isBot: false });
    const bot = P('b', 'Vali Playback', { persona: hothead });
    const state = {
      phase: 'day',
      dayNumber: 1,
      players: [human, bot],
      chat: { public: [] },
      botMemory: { mentions: {}, accusations: {}, defenses: {}, claims: [], recentIntents: [], daySeen: 1 },
    };
    initBeliefs(bot, state);
    const reply = produceReaction(state, bot, {
      kind: 'addressed',
      score: 0.7,
      speakerId: 'h',
      humanSpeaker: true,
    }, rngFrom(3), { botChat: { styleChance: 0 } });
    assert.ok(reply);
    assert.ok(reply.mentions.includes('h'), `expected speaker mention in: ${reply.text}`);
  });

  it('caps bot-to-bot reactions at one', () => {
    const speaker = P('a', 'Gina Basistă', { persona: hothead });
    const vali = P('b', 'Vali Playback', { persona: hothead });
    const dan = P('c', 'Dan Șlagăr', { persona: hothead });
    const state = { phase: 'day', dayNumber: 1, players: [speaker, vali, dan], chat: { public: [] } };
    initBeliefs(vali, state);
    initBeliefs(dan, state);
    const picked = collectReactions(state, {
      channel: 'public',
      fromId: 'a',
      fromBot: true,
      text: 'suka blyat Vali',
      mentions: ['b'],
    }, () => 0, { botChat: { reactChance: 1, botReactChance: 1, maxReactPerDay: 8 } });
    assert.ok(picked.length <= 1);
  });

  it('assignPersona sticks an archetype', () => {
    const p = P('x', 'Rodica Refren', { persona: null });
    delete p.persona;
    assignPersona(p, rngFrom(1));
    assert.ok(p.persona.archetype);
    assert.ok(p.persona.region);
    assert.ok(p.persona.talkativeness >= 0 && p.persona.talkativeness <= 1);
  });
});
