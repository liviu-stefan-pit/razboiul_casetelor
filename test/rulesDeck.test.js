'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../config/rules.json');
const { getDeckSummary, MODE_CONCERT_MIC } = require('../src/roles');
const { publicRules, playerWon, reasonText, formatKilledBy } = require('../src/rulesCopy');

describe('rules and deck summary', () => {
  it('rules.json has the player-facing sections', () => {
    assert.ok(rules.cumSeJoaca.length >= 4);
    assert.ok(rules.cumCastigi.length >= 4);
    assert.ok(rules.glosar.length >= 4);
    for (const id of ['brigada', 'cartel', 'solist', 'pirotehnist', 'afon', 'draw']) {
      assert.ok(rules.winLabels[id].themed);
      assert.ok(rules.winLabels[id].plain);
      assert.ok(rules.winLabels[id].how);
    }
    for (const reason of [
      'town_cleared', 'cartel_majority', 'last_alive', 'duo_solo',
      'afon_lynched', 'stalemate', 'max_days', 'no_survivors', 'abandoned',
    ]) {
      assert.ok(rules.motive[reason], reason);
    }
    const pub = publicRules();
    assert.equal(pub.cumSeJoaca.length, rules.cumSeJoaca.length);
    assert.ok(reasonText('cartel_majority').includes('Cartelul'));
    for (const cause of ['mafia', 'sk', 'ignite', 'lynch']) {
      assert.ok(rules.deathCauses[cause].plain, cause);
      assert.ok(rules.deathCauses[cause].how, cause);
    }
    assert.match(formatKilledBy('mafia'), /Mafia/);
    assert.match(formatKilledBy(['mafia', 'ignite']), /Arsonist/);
  });

  it('festival deck is 12/5/3 and every role has a description', () => {
    const deck = getDeckSummary('festival');
    const byFaction = { brigada: 0, cartel: 0, debusolati: 0 };
    for (const row of deck) {
      byFaction[row.faction] += row.count;
      assert.ok(row.description, row.roleId);
      assert.ok(row.name);
    }
    assert.equal(byFaction.brigada, 12);
    assert.equal(byFaction.cartel, 5);
    assert.equal(byFaction.debusolati, 3);
    assert.equal(deck.reduce((n, r) => n + r.count, 0), 20);
  });

  it('concert mic deck is 6/3/1', () => {
    const deck = getDeckSummary(MODE_CONCERT_MIC);
    const byFaction = { brigada: 0, cartel: 0, debusolati: 0 };
    for (const row of deck) byFaction[row.faction] += row.count;
    assert.equal(byFaction.brigada, 6);
    assert.equal(byFaction.cartel, 3);
    assert.equal(byFaction.debusolati, 1);
    assert.equal(deck.some((r) => r.roleId === 'solist'), false);
    assert.equal(deck.some((r) => r.roleId === 'afon'), true);
  });

  it('playerWon follows role then faction', () => {
    const town = { role: 'chitarist', faction: 'brigada' };
    const maf = { role: 'bisnitar', faction: 'cartel' };
    const jester = { role: 'afon', faction: 'debusolati' };
    assert.equal(playerWon(town, ['brigada']), true);
    assert.equal(playerWon(maf, ['brigada']), false);
    assert.equal(playerWon(jester, ['afon', 'brigada']), true);
    assert.equal(playerWon(town, ['afon', 'brigada']), true);
    assert.equal(playerWon(jester, ['brigada']), false);
    assert.equal(playerWon(town, ['draw']), false);
  });
});
