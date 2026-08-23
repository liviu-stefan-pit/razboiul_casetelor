'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildAnnouncement,
  announceDurationMs,
  extraMorningDeaths,
  loadPack,
  ZERO_ANNOUNCE,
} = require('../src/announce');

const lock = () => 0;

describe('announce picker', () => {
  it('loads a pack with every required bucket', () => {
    const pack = loadPack();
    assert.ok(pack.accused.titles.length >= 6);
    assert.ok(pack.retarget.lines.length >= 6);
    assert.ok(pack.morning.none.lines.length >= 6);
  });

  it('fills {name} on accused and never leaks a role', () => {
    const a = buildAnnouncement('accused', {
      name: 'Gina Basistă',
      subjects: [{ id: 'gina', name: 'Gina Basistă', role: 'bisnitar' }],
    }, lock);
    assert.equal(a.kind, 'accused');
    assert.match(a.line, /Gina Basistă/);
    assert.equal(a.subjects[0].name, 'Gina Basistă');
    assert.equal(a.subjects[0].role, undefined);
    assert.equal(a.subjects[0].roleName, undefined);
    assert.deepEqual(a.tally, []);
  });

  it('păstrează tally-ul public fără roluri', () => {
    const a = buildAnnouncement('no_lynch', {
      tally: [
        { id: 'gina', name: 'Gina Basistă', count: 4, accused: true, role: 'bisnitar' },
        { id: 'dan', name: 'Dan Șlagăr', count: 4, accused: false },
      ],
    }, lock);
    assert.equal(a.tally.length, 2);
    assert.equal(a.tally[0].name, 'Gina Basistă');
    assert.equal(a.tally[0].count, 4);
    assert.equal(a.tally[0].accused, true);
    assert.equal(Object.prototype.hasOwnProperty.call(a.tally[0], 'role'), false);
  });

  it('fills {prev} and {name} on retarget without roles', () => {
    const a = buildAnnouncement('retarget', {
      name: 'Dan Șlagăr',
      prev: 'Gina Basistă',
      subjects: [{ id: 'dan', name: 'Dan Șlagăr', role: 'solist' }],
    }, lock);
    assert.match(a.line, /Gina Basistă/);
    assert.match(a.line, /Dan Șlagăr/);
    assert.equal(a.prevName, 'Gina Basistă');
    assert.equal(a.subjects[0].role, undefined);
  });

  it('lynch includes the role punchline', () => {
    const a = buildAnnouncement('lynch', {
      name: 'Vali Playback',
      role: 'Bisnițarul (Godfather)',
      subjects: [{
        id: 'vali',
        name: 'Vali Playback',
        role: 'bisnitar',
        roleName: 'Bisnițarul (Godfather)',
        cause: 'lynch',
      }],
    }, lock);
    assert.match(a.line, /Vali Playback/);
    assert.match(a.line, /Bisnițarul/);
    assert.equal(a.subjects[0].role, 'bisnitar');
    assert.ok(a.subjects[0].roleName);
  });

  it('morning none vs cause buckets', () => {
    const none = buildAnnouncement('morning', { subjects: [] }, lock);
    assert.match(none.line, /picioare|victim|cabin|program|fețe|fum/i);
    assert.equal(none.subjects.length, 0);

    const death = buildAnnouncement('morning', {
      subjects: [{
        id: 'x',
        name: 'Doru Magnetofon',
        role: 'chitarist',
        roleName: 'Chitarist de Acompaniament (Vanilla)',
        cause: 'mafia',
      }],
    }, lock);
    assert.match(death.line, /Doru Magnetofon/);
    assert.equal(death.subjects[0].role, 'chitarist');
    assert.equal(death.subjects[0].killedBy[0].plain, 'Mafia');
    assert.match(death.subjects[0].killedBy[0].how, /Cartel/);

    const both = buildAnnouncement('morning', {
      subjects: [{
        id: 'y',
        name: 'Gina Basistă',
        role: 'chitarist',
        roleName: 'Chitarist',
        cause: 'mafia',
        causes: ['mafia', 'ignite'],
      }],
    }, lock);
    assert.equal(both.subjects[0].killedBy.length, 2);
    assert.equal(both.subjects[0].killedBy[1].plain, 'Arsonist');

    const hung = buildAnnouncement('lynch', {
      name: 'Vali Playback',
      subjects: [{
        id: 'vali',
        name: 'Vali Playback',
        role: 'afon',
        roleName: 'Cântărețul Afon',
        cause: 'lynch',
      }],
    }, lock);
    assert.equal(hung.subjects[0].killedBy[0].plain, 'Lynch');
  });

  it('morning saved bucket, fără rol', () => {
    const a = buildAnnouncement('morning', {
      subjects: [{ id: 'gina', name: 'Gina Basistă', cause: 'saved', kind: 'saved' }],
    }, lock);
    assert.match(a.line, /Gina Basistă/);
    assert.equal(a.subjects[0].saved, true);
    assert.equal(a.subjects[0].role, undefined);
    assert.equal(a.subjects[0].killedBy, undefined);
  });

  it('morning death carries lastAction', () => {
    const a = buildAnnouncement('morning', {
      subjects: [{
        id: 'gina',
        name: 'Gina Basistă',
        role: 'grupista',
        roleName: 'Grupista Agasantă',
        cause: 'mafia',
        lastAction: {
          text: 'A murit în timp ce îl distragea pe Gigel.',
          targetName: 'Gigel',
          clause: 'în timp ce îl distragea pe Gigel',
        },
      }],
    }, lock);
    assert.equal(a.subjects[0].role, 'grupista');
    assert.equal(a.subjects[0].lastAction.targetName, 'Gigel');
    assert.match(a.subjects[0].lastAction.text, /Gigel/);
  });

  it('duration 0 skips; extra deaths add time', () => {
    assert.equal(announceDurationMs('accused', { announce: ZERO_ANNOUNCE }), 0);
    assert.equal(announceDurationMs('lynch', { announce: { judgmentSec: 5 } }), 5000);
    assert.equal(announceDurationMs('morning', { announce: { morningSec: 5, extraDeathSec: 1.5 } }, 2), 8000);
    assert.equal(extraMorningDeaths([{}, {}, {}]), 2);
  });

  it('final kind carries winners, gloss and reason', () => {
    const a = buildAnnouncement('final', {
      winners: ['cartel'],
      winLabels: { cartel: { themed: 'Cartelul', plain: 'Mafia' } },
      reason: 'cartel_majority',
      reasonText: 'Cartelul a rămas majoritar.',
    }, lock);
    assert.equal(a.kind, 'final');
    assert.ok(a.title);
    assert.ok(a.line);
    assert.deepEqual(a.winners, ['cartel']);
    assert.equal(a.winLabels.cartel.plain, 'Mafia');
    assert.equal(a.reason, 'cartel_majority');
    assert.equal(announceDurationMs('final', { announce: { finalSec: 6 } }), 6000);
    assert.equal(announceDurationMs('final', { announce: ZERO_ANNOUNCE }), 0);
  });
});
