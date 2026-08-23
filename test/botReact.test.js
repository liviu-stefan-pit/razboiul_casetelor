'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { assignPersona } = require('../src/botPersona');
const {
  collectReactions,
  canReact,
  runReactionsSync,
  markReacted,
} = require('../src/botReact');
const { initBeliefs } = require('../src/botBelief');
const { ensurePlayerMemory } = require('../src/botMemory');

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

  it('assignPersona sticks an archetype', () => {
    const p = P('x', 'Rodica Refren', { persona: null });
    delete p.persona;
    assignPersona(p, rngFrom(1));
    assert.ok(p.persona.archetype);
    assert.ok(p.persona.talkativeness >= 0 && p.persona.talkativeness <= 1);
  });
});
