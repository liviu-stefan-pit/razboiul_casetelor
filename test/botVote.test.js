'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { makePlayer, makeState } = require('./fixtures');
const {
  createPhaseRuntime,
  enterDay,
  allLivingHumansVoted,
} = require('../src/phaseMachine');
const { ZERO_ANNOUNCE } = require('../src/announce');

describe('day votes when humans are done', () => {
  it('allLivingHumansVoted is true only after every living human voted', () => {
    const human = makePlayer('chitarist', { id: 'h', name: 'Om', isBot: false });
    const bot = makePlayer('sunetist', { id: 'b', name: 'Bot', isBot: true });
    const state = makeState([human, bot], { phase: 'day' });
    state.votes = {};
    assert.equal(allLivingHumansVoted(state), false);
    state.votes.h = 'b';
    assert.equal(allLivingHumansVoted(state), true);
  });

  it('bots vote as soon as the last human votes', () => {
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
    const err = runtime.submitVote('h', 'b1');
    assert.equal(err, null);
    assert.equal(state.votes.h, 'b1');
    assert.ok(state._botsVoted);
    const botVotes = [state.votes.b1, state.votes.b2].filter(Boolean);
    assert.equal(botVotes.length, 2);
    assert.equal(state.phase, 'defense');
    assert.ok(state.defenseTargetId);
    runtime.destroy();
  });
});
