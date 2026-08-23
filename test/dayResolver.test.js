'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { resolveVotes, buildVoteTally } = require('../src/dayResolver');
const { checkWin } = require('../src/winConditions');
const { makePlayer, makeState, pid } = require('./fixtures');

describe('dayResolver', () => {
  it('Cenzorul (Primar) valorează 2 voturi', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const state = makeState([a, b, 'cenzor']);
    const result = resolveVotes(state, {
      [pid(state, 'cenzor')]: a.id,
      [b.id]: b.id,
    });
    assert.equal(result.voteCounts[a.id], 2);
    assert.equal(result.eliminated.playerId, a.id);
    assert.equal(result.newState.players.find((p) => p.id === 'a').alive, false);
    assert.equal(result.newState.players.find((p) => p.id === 'a').revealedRole, 'chitarist');
  });

  it('vot anulat de Samsar = 0', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const voter = makePlayer('chitarist', { id: 'voter', name: 'Votant' });
    const state = makeState([a, b, voter], { cancelledVoteIds: [voter.id] });
    const result = resolveVotes(state, {
      [voter.id]: a.id,
      [b.id]: b.id,
    });
    assert.equal(result.voteCounts[a.id], undefined);
    assert.equal(result.eliminated.playerId, b.id);
  });

  it('votul Cenzorului anulat de Samsar e 0, nu 2', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const state = makeState([a, b, 'cenzor'], {
      cancelledVoteIds: [pid(makeState(['cenzor']), 'cenzor')],
    });
    const cenzorId = pid(state, 'cenzor');
    state.cancelledVoteIds = [cenzorId];
    const result = resolveVotes(state, {
      [cenzorId]: a.id,
      [b.id]: b.id,
    });
    assert.equal(result.voteCounts[a.id], undefined);
    assert.equal(result.eliminated.playerId, b.id);
  });

  it('egalitate la maxim => nimeni eliminat', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const c = makePlayer('chitarist', { id: 'c', name: 'Cora' });
    const state = makeState([a, b, c]);
    const result = resolveVotes(state, {
      [a.id]: b.id,
      [b.id]: a.id,
    });
    assert.equal(result.eliminated, null);
    assert.equal(result.tied, true);
    assert.equal(result.newState.players.every((p) => p.alive), true);
  });

  it('Afon votat afară e marcat câștigător individual; jocul continuă', () => {
    const afon = makePlayer('afon', { id: 'jester', name: 'Afonu' });
    const town = makePlayer('chitarist', { id: 'town', name: 'Gigel' });
    const town2 = makePlayer('chitarist', { id: 'town2', name: 'Rodica' });
    const gf = makePlayer('bisnitar', { id: 'gf', name: 'Șefu' });
    const state = makeState([afon, town, town2, gf]);
    const result = resolveVotes(state, {
      [town.id]: afon.id,
      [gf.id]: afon.id,
    });
    assert.equal(result.eliminated.role, 'afon');
    assert.equal(result.newState.afonWon, true);
    const win = checkWin(result.newState);
    assert.deepEqual(win.winners, ['afon']);
    assert.equal(win.over, false);
  });

  it('buildVoteTally sortează descrescător și marchează acuzatul', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const c = makePlayer('cenzor', { id: 'c', name: 'Cora' });
    const state = makeState([a, b, c]);
    const tally = buildVoteTally(state, { a: 'b', b: 'c', c: 'b' });
    assert.equal(tally[0].id, 'b');
    assert.equal(tally[0].count, 3);
    assert.equal(tally[0].accused, true);
    assert.equal(tally[1].id, 'c');
    assert.equal(tally[1].count, 1);
    assert.equal(tally[1].accused, false);
  });

  it('consumă anulările de vot după zi', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const state = makeState([a, b], { cancelledVoteIds: [a.id] });
    const result = resolveVotes(state, { [a.id]: b.id, [b.id]: a.id });
    assert.deepEqual(result.newState.cancelledVoteIds, []);
  });
});
