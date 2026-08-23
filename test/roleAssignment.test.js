'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROLES, getRole, getRoleDeck, FACTIONS, formatRoleLabel } = require('../src/roles');
const { assignRoles } = require('../src/roleAssignment');

describe('roles + roleAssignment', () => {
  it('pachetul are 20 de roluri: 12 brigada / 5 cartel / 3 debusolați', () => {
    const deck = getRoleDeck();
    assert.equal(deck.length, 20);
    const factions = deck.map((id) => getRole(id).faction);
    assert.equal(factions.filter((f) => f === FACTIONS.BRIGADA).length, 12);
    assert.equal(factions.filter((f) => f === FACTIONS.CARTEL).length, 5);
    assert.equal(factions.filter((f) => f === FACTIONS.DEBUSOLATI).length, 3);
    assert.equal(deck.filter((id) => id === 'chitarist').length, 6);
  });

  it('fiecare rol are metadata cerută', () => {
    for (const role of ROLES) {
      assert.ok(role.id);
      assert.ok(role.alias);
      assert.ok(Object.values(FACTIONS).includes(role.faction));
      assert.equal(typeof role.needsTarget, 'boolean');
      assert.equal(typeof role.canTargetSelf, 'boolean');
      assert.equal(typeof role.immunities.basicAttack, 'boolean');
      assert.equal(typeof role.immunities.roleblock, 'boolean');
    }
    assert.equal(getRole('solist').immunities.basicAttack, true);
    assert.equal(getRole('solist').immunities.roleblock, true);
    assert.equal(getRole('bisnitar').appearsInnocent, true);
    assert.equal(getRole('cenzor').voteWeight, 2);
    assert.match(formatRoleLabel('solist'), /Serial Killer/);
    assert.match(formatRoleLabel('bisnitar'), /Mafia \/ Godfather/);
  });

  it('același seed produce aceeași distribuție', () => {
    const players = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
    const a = assignRoles(players, 42);
    const b = assignRoles(players, 42);
    assert.deepEqual(a.map((p) => p.role), b.map((p) => p.role));
    const c = assignRoles(players, 99);
    assert.notDeepEqual(a.map((p) => p.role), c.map((p) => p.role));
  });

  it('assignRoles pune facțiunea corectă și nu mută inputul', () => {
    const players = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
    const frozen = structuredClone(players);
    const assigned = assignRoles(players, 7);
    assert.deepEqual(players, frozen);
    assert.equal(assigned.filter((p) => p.faction === 'brigada').length, 12);
    assert.equal(assigned.filter((p) => p.faction === 'cartel').length, 5);
    assert.equal(assigned.filter((p) => p.faction === 'debusolati').length, 3);
    assert.ok(assigned.every((p) => getRole(p.role).faction === p.faction));
  });

  it('concert_mic deck is 6 brigada / 3 cartel / 1 afon', () => {
    const deck = getRoleDeck('concert_mic');
    assert.equal(deck.length, 10);
    const expected = [
      'sunetist', 'rocker', 'grupista', 'paznic', 'cenzor', 'chitarist',
      'bisnitar', 'bataus', 'impostor',
      'afon',
    ];
    assert.deepEqual([...deck].sort(), [...expected].sort());
    assert.equal(deck.filter((id) => id === 'chitarist').length, 1);
    const factions = deck.map((id) => getRole(id).faction);
    assert.equal(factions.filter((f) => f === FACTIONS.BRIGADA).length, 6);
    assert.equal(factions.filter((f) => f === FACTIONS.CARTEL).length, 3);
    assert.equal(factions.filter((f) => f === FACTIONS.DEBUSOLATI).length, 1);
    for (const dropped of ['detector', 'samsar', 'trombonist', 'pirotehnist', 'solist']) {
      assert.equal(deck.includes(dropped), false, dropped);
    }
  });

  it('assignRoles concert_mic deals the 10-deck and rejects a length mismatch', () => {
    const players = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
    const assigned = assignRoles(players, 3, 'concert_mic');
    assert.equal(assigned.length, 10);
    assert.equal(assigned.filter((p) => p.faction === 'brigada').length, 6);
    assert.equal(assigned.filter((p) => p.faction === 'cartel').length, 3);
    assert.equal(assigned.filter((p) => p.role === 'afon').length, 1);
    const eleven = Array.from({ length: 11 }, (_, i) => ({ id: `q${i}`, name: `Q${i}` }));
    assert.throws(
      () => assignRoles(eleven, 3, 'concert_mic'),
      /does not match player count/,
    );
  });
});

describe('izolare Faza 2', () => {
  it('modulele fazei nu importă socket.io sau express', () => {
    const files = [
      'roles.js',
      'roleAssignment.js',
      'nightResolver.js',
      'dayResolver.js',
      'winConditions.js',
      'events.js',
    ];
    for (const file of files) {
      const src = fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');
      assert.equal(/socket\.io|require\(['"]express['"]\)|require\(['"]socket\.io['"]\)/.test(src), false, file);
    }
  });
});
