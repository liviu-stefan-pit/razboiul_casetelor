'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { makePlayer, makeState } = require('./fixtures');
const { createPhaseRuntime, enterDay } = require('../src/phaseMachine');
const { planDefenseVoteSwings, readSpeech } = require('../src/defenseVotes');

function lawyer(id, name, extra = {}) {
  return makePlayer('sunetist', {
    id,
    name,
    isBot: extra.isBot !== false,
    persona: {
      archetype: 'lawyer',
      talkativeness: 0.7,
      delayBias: 0.3,
      aggression: 0.1,
      loyalty: 0.85,
      sloppiness: 0.1,
      contrarian: 0.1,
    },
    ...extra,
  });
}

describe('defense vote swings', () => {
  it('reads a self-defense as spare and an accusation as hunt', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const other = lawyer('oth', 'Dan Șlagăr');
    const state = makeState([accused, other], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    const spare = readSpeech(state, {
      fromId: 'acc',
      text: 'Pe mine? Io n-am omorât pe nimeni. Nu sunt eu.',
    });
    assert.equal(spare.kind, 'spare_accused');
    const hunt = readSpeech(state, {
      fromBot: true,
      fromId: 'acc',
      text: 'Nu eu, e Dan, votez Dan, e cartel',
      mentions: ['oth'],
    });
    assert.equal(hunt.kind, 'hunt');
    assert.equal(hunt.huntId, 'oth');
  });

  it('bots leave the accused after a strong self-defense', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const botA = lawyer('a', 'Vali Playback');
    const other = lawyer('oth', 'Dan Șlagăr', { isBot: false });
    const state = makeState([accused, botA, other], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    state.votes = { acc: 'oth', a: 'acc', oth: 'acc' };
    const swings = planDefenseVoteSwings(state, {
      fromId: 'acc',
      text: 'Pe mine? Io n-am omorât pe nimeni. Nu sunt eu, e curat la mine.',
    }, () => 0);
    assert.ok(swings.some((s) => s.botId === 'a' && s.targetId !== 'acc'));
  });

  it('bots can switch onto someone newly incriminated', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const botA = lawyer('a', 'Vali Playback');
    const marked = lawyer('oth', 'Dan Șlagăr', { isBot: false });
    const state = makeState([accused, botA, marked], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    state.votes = { acc: 'a', a: 'acc', oth: 'acc' };
    const swings = planDefenseVoteSwings(state, {
      fromBot: true,
      fromId: 'acc',
      text: 'Nu eu. Votez Dan, e cartel, e vinovat.',
      mentions: ['oth'],
    }, () => 0);
    assert.ok(swings.some((s) => s.botId === 'a' && s.targetId === 'oth'));
  });

  it('humans can still change their vote during defense', () => {
    const human = makePlayer('chitarist', { id: 'h', name: 'Om Test', isBot: false });
    const bot1 = makePlayer('sunetist', { id: 'b1', name: 'Bot Unu', isBot: true });
    const bot2 = makePlayer('bisnitar', { id: 'b2', name: 'Bot Doi', isBot: true });
    const state = makeState([human, bot1, bot2], { phase: 'day', dayNumber: 1 });
    state.votes = {};
    state.events = [];
    enterDay(state);
    const runtime = createPhaseRuntime(state, {
      dayDurationSec: 120,
      defenseDurationSec: 30,
      botVoteWindowSec: 10,
    }, { rng: () => 0.02 });
    assert.equal(runtime.submitVote('h', 'b1'), null);
    assert.equal(state.phase, 'defense');
    assert.equal(runtime.submitVote('h', 'b2'), null);
    assert.equal(state.votes.h, 'b2');
    assert.equal(state.phase, 'defense');
    runtime.destroy();
  });
});
