'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { noteChat, ingestNightKnowledge, ensureBotMemory } = require('../src/botMemory');
const {
  initBeliefs,
  getBelief,
  applyLynchBelief,
  decayHeats,
} = require('../src/botBelief');

function P(id, name, extra = {}) {
  return {
    id,
    name,
    alive: extra.alive !== false,
    isBot: extra.isBot !== false,
    role: extra.role || 'chitarist',
    faction: extra.faction || 'brigada',
    memory: { lastNight: null, knowledge: {}, beliefs: {} },
  };
}

describe('botBelief', () => {
  it('raises heat when someone is accused', () => {
    const gina = P('gina', 'Gina Basistă', { isBot: false });
    const vali = P('vali', 'Vali Playback');
    const bot = P('bot', 'Dan Șlagăr');
    const state = { dayNumber: 1, players: [gina, vali, bot], votes: {} };
    initBeliefs(bot, state);
    const before = getBelief(bot, 'vali').heat;
    noteChat(state, {
      channel: 'public',
      fromId: gina.id,
      text: 'votez Vali, e suspect rau',
      at: 1,
    });
    assert.ok(getBelief(bot, 'vali').heat > before);
  });

  it('decays heat at end of day', () => {
    const bot = P('bot', 'Dan Șlagăr');
    const vali = P('vali', 'Vali Playback');
    const state = { dayNumber: 1, players: [bot, vali], votes: {} };
    initBeliefs(bot, state);
    bot.memory.beliefs.vali.heat = 0.8;
    decayHeats(state, 0.7);
    assert.ok(Math.abs(getBelief(bot, 'vali').heat - 0.56) < 1e-9);
  });

  it('writes investigate results into heat and faction mass', () => {
    const cop = P('cop', 'Gigel Sinteză', { role: 'sunetist' });
    const vali = P('vali', 'Vali Playback');
    const state = { dayNumber: 1, players: [cop, vali], votes: {} };
    initBeliefs(cop, state);
    ingestNightKnowledge(state, [{
      playerId: 'cop',
      kind: 'investigate',
      data: { targetId: 'vali', result: 'Cinstit' },
    }], { cop: { targetId: 'vali' } });
    const belief = getBelief(cop, 'vali');
    assert.equal(cop.memory.knowledge.vali, 'cinstit');
    assert.ok(belief.heat < 0.3);
    assert.ok(belief.town > belief.cartel);
  });

  it('credits accusers when a revealed lynch was Cartel', () => {
    const bot = P('bot', 'Dan Șlagăr');
    const accuser = P('acc', 'Gina Basistă');
    const dead = P('dead', 'Vali Playback', {
      role: 'bisnitar',
      faction: 'cartel',
      alive: false,
    });
    const state = {
      dayNumber: 1,
      players: [bot, accuser, dead],
      votes: {},
    };
    initBeliefs(bot, state);
    ensureBotMemory(state).accusations.dead = [{ fromId: 'acc', day: 1 }];
    bot.memory.beliefs.acc.heat = 0.4;
    applyLynchBelief(state, { playerId: 'dead', role: 'bisnitar' });
    assert.ok(getBelief(bot, 'acc').heat < 0.4);
  });
});
