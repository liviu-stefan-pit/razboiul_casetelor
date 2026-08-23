'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { makePlayer, makeState } = require('./fixtures');
const { createPhaseRuntime, enterDay } = require('../src/phaseMachine');
const { planDefenseVoteSwings, readSpeech, applyVoteSwing } = require('../src/defenseVotes');
const { ZERO_ANNOUNCE } = require('../src/announce');
const { ensurePlayerMemory } = require('../src/botMemory');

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

  it('hunt does not swing onto a dead player', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const botA = lawyer('a', 'Vali Playback');
    const dead = lawyer('dead', 'Dan Șlagăr', { isBot: false });
    dead.alive = false;
    const extra = lawyer('x', 'Nicu Refren', { isBot: false });
    const state = makeState([accused, botA, dead, extra], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    state.votes = { acc: 'a', a: 'acc', x: 'acc' };
    const swings = planDefenseVoteSwings(state, {
      fromBot: true,
      fromId: 'acc',
      text: 'Nu eu. Votez Dan, e cartel, e vinovat.',
      mentions: ['dead'],
    }, () => 0);
    assert.equal(swings.some((s) => s.targetId === 'dead'), false);
    assert.equal(applyVoteSwing(state, { botId: 'a', targetId: 'dead' }), false);
    assert.equal(state.votes.a, 'acc');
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
      announce: ZERO_ANNOUNCE,
    }, { rng: () => 0.02 });
    assert.equal(runtime.submitVote('h', 'b1'), null);
    assert.equal(state.phase, 'defense');
    assert.equal(runtime.submitVote('h', 'b2'), null);
    assert.equal(state.votes.h, 'b2');
    assert.equal(state.phase, 'defense');
    runtime.destroy();
  });

  it('after a retarget, pile and hunt yield no swings', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const botA = lawyer('a', 'Vali Playback');
    const marked = lawyer('oth', 'Dan Șlagăr', { isBot: false });
    const state = makeState([accused, botA, marked], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    state.defenseRetargets = 1;
    state.defenseHistory = ['oth', 'acc'];
    state.votes = { acc: 'a', a: 'oth', oth: 'acc' };
    const pile = planDefenseVoteSwings(state, {
      fromId: 'oth',
      text: 'E Gina, e vinovată, e cartel.',
      mentions: ['acc'],
    }, () => 0);
    assert.equal(pile.length, 0);
    const hunt = planDefenseVoteSwings(state, {
      fromBot: true,
      fromId: 'acc',
      text: 'Nu eu. Votez Dan, e cartel, e vinovat.',
      mentions: ['oth'],
    }, () => 0);
    assert.equal(hunt.length, 0);
  });

  it('spare after swap is allowed once and does not reverse', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const botA = lawyer('a', 'Vali Playback');
    const sat = lawyer('oth', 'Dan Șlagăr', { isBot: false });
    const extra = lawyer('x', 'Nicu Refren', { isBot: false });
    const state = makeState([accused, botA, sat, extra], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    state.defenseRetargets = 1;
    state.defenseHistory = ['oth', 'acc'];
    state.votes = { acc: 'oth', a: 'acc', oth: 'acc', x: 'acc' };
    const first = planDefenseVoteSwings(state, {
      fromId: 'acc',
      text: 'Pe mine? Io n-am omorât pe nimeni. Nu sunt eu, e curat la mine.',
    }, () => 0);
    assert.ok(first.some((s) => s.botId === 'a' && s.targetId !== 'acc'));
    const mem = ensurePlayerMemory(botA);
    assert.equal(mem.postSwapSwings, 1);
    assert.ok(mem.leftTargets.includes('acc'));
    state.votes.a = first.find((s) => s.botId === 'a').targetId;
    const second = planDefenseVoteSwings(state, {
      fromId: 'acc',
      text: 'Pe mine? Io n-am omorât pe nimeni. Nu sunt eu, e curat la mine.',
    }, () => 0);
    assert.equal(second.length, 0);
  });

  it('bots do not pile onto someone who already sat down', () => {
    const accused = lawyer('acc', 'Gina Basistă');
    const botA = lawyer('a', 'Vali Playback');
    const sat = lawyer('oth', 'Dan Șlagăr', { isBot: false });
    const state = makeState([accused, botA, sat], { phase: 'defense' });
    state.defenseTargetId = 'acc';
    state.defenseHistory = ['oth', 'acc'];
    state.votes = { acc: 'a', a: 'acc', oth: 'acc' };
    const swings = planDefenseVoteSwings(state, {
      fromBot: true,
      fromId: 'acc',
      text: 'Nu eu. Votez Dan, e cartel, e vinovat.',
      mentions: ['oth'],
    }, () => 0);
    assert.equal(swings.some((s) => s.targetId === 'oth'), false);
  });

  it('end of first defense swaps the stand once, then goes to night', async () => {
    const human = makePlayer('chitarist', { id: 'h', name: 'Om Test', isBot: false });
    const bot1 = makePlayer('sunetist', { id: 'b1', name: 'Bot Unu', isBot: true });
    const bot2 = makePlayer('bisnitar', { id: 'b2', name: 'Bot Doi', isBot: true });
    const bot3 = makePlayer('cenzor', { id: 'b3', name: 'Bot Trei', isBot: true });
    const state = makeState([human, bot1, bot2, bot3], { phase: 'day', dayNumber: 1 });
    state.votes = {};
    state.events = [];
    enterDay(state);
    const runtime = createPhaseRuntime(state, {
      dayDurationSec: 60,
      defenseDurationSec: 0.12,
      botVoteWindowSec: 10,
      announce: ZERO_ANNOUNCE,
    }, { rng: () => 0.02 });
    assert.equal(runtime.submitVote('h', 'b1'), null);
    assert.equal(state.phase, 'defense');
    const first = state.defenseTargetId;
    const second = ['b1', 'b2', 'b3'].find((id) => id !== first);
    const third = ['b1', 'b2', 'b3'].find((id) => id !== first && id !== second);
    for (const p of state.players) {
      if (p.alive && p.id !== second) state.votes[p.id] = second;
    }
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(state.defenseRetargets, 1);
    assert.equal(state.defenseTargetId, second);
    assert.equal(state.phase, 'defense');
    for (const p of state.players) {
      if (p.alive && p.id !== third) state.votes[p.id] = third;
    }
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(state.defenseRetargets, 1);
    assert.notEqual(state.phase, 'defense');
    runtime.destroy();
  });
});
