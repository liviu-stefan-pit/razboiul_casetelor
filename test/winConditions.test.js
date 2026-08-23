'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { checkWin, abandonWinners } = require('../src/winConditions');
const { makePlayer, makeState } = require('./fixtures');

describe('winConditions', () => {
  it('brigada câștigă când Cartelul, SK și Pirotehnistul sunt eliminați', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('cenzor'),
      makePlayer('bisnitar', { alive: false }),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['brigada']);
    assert.equal(win.over, true);
  });

  it('cartel câștigă la mafia_vii >= restul_viilor, fără SK/Pirotehnist', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('chitarist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['cartel']);
    assert.equal(win.over, true);
  });

  it('cartel NU câștigă cât timp SK e viu', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('chitarist'),
      makePlayer('solist'),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('solist câștigă dacă e singurul viu', () => {
    const state = makeState([
      makePlayer('solist'),
      makePlayer('chitarist', { alive: false }),
      makePlayer('bisnitar', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['solist']);
    assert.equal(win.over, true);
  });

  it('pirotehnist câștigă dacă e singurul viu', () => {
    const state = makeState([
      makePlayer('pirotehnist'),
      makePlayer('chitarist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['pirotehnist']);
    assert.equal(win.over, true);
  });

  it('afon + brigada pot câștiga împreună', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('afon', { alive: false }),
      makePlayer('bisnitar', { alive: false }),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ], { afonWon: true });
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['afon', 'brigada']);
    assert.equal(win.over, true);
  });

  it('remiză când dayNumber >= maxDays fără alt câștigător', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('bisnitar'),
      makePlayer('solist'),
    ], { dayNumber: 20, maxDays: 20 });
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['draw']);
    assert.equal(win.over, true);
  });

  it('nu e remiză pe maxDays dacă o facțiune a câștigat deja', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('bisnitar', { alive: false }),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ], { dayNumber: 20, maxDays: 20 });
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['brigada']);
  });

  it('SK și Pirotehnist morți simultan, nimeni rămas => remiză', () => {
    const state = makeState([
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
      makePlayer('chitarist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.ok(win.winners.includes('draw'));
    assert.equal(win.over, true);
  });

  it('SK și Pirotehnist morți simultan, Brigada rămâne => brigada', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
      makePlayer('bisnitar', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['brigada']);
  });

  it('ultimii doi SK vs Pirotehnist: jocul continuă', () => {
    const state = makeState([
      makePlayer('solist'),
      makePlayer('pirotehnist'),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('afon votat nu închide jocul singur', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('chitarist'),
      makePlayer('bisnitar'),
      makePlayer('afon', { alive: false }),
    ], { afonWon: true });
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['afon']);
    assert.equal(win.over, false);
  });

  it('solist vs town 1v1: jocul continuă (poate ucide noaptea)', () => {
    const state = makeState([
      makePlayer('solist'),
      makePlayer('chitarist'),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('afon vs solist 1v1: solistul câștigă acum (afon nu poate rupe egalitatea)', () => {
    const state = makeState([
      makePlayer('afon'),
      makePlayer('solist'),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['solist']);
    assert.equal(win.over, true);
  });

  it('afon vs pirotehnist 1v1: pirotehnistul câștigă acum', () => {
    const state = makeState([
      makePlayer('afon'),
      makePlayer('pirotehnist'),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['pirotehnist']);
    assert.equal(win.over, true);
  });

  it('afon deja câștigător + 1v1 cu solist: afon + solist', () => {
    const state = makeState([
      makePlayer('afon'),
      makePlayer('solist'),
    ], { afonWon: true });
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['afon', 'solist']);
    assert.equal(win.over, true);
  });

  it('afon vs trombonist: cartel (majoritate), niciodată afon', () => {
    const state = makeState([
      makePlayer('afon'),
      makePlayer('trombonist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['cartel']);
    assert.ok(!win.winners.includes('afon'));
    assert.equal(win.over, true);
  });

  it('abandon: solist 1v1 cu town → solist', () => {
    const state = makeState([
      makePlayer('solist', { isBot: true }),
      makePlayer('chitarist', { isBot: true }),
    ]);
    assert.equal(checkWin(state).over, false);
    assert.deepEqual(abandonWinners(state), ['solist']);
  });

  it('abandon: pirotehnist 1v1 cu town → pirotehnist', () => {
    const state = makeState([
      makePlayer('pirotehnist', { isBot: true }),
      makePlayer('chitarist', { isBot: true }),
    ]);
    assert.deepEqual(abandonWinners(state), ['pirotehnist']);
  });

  it('abandon: mai mulți calificați / nimeni clar → cartel implicit', () => {
    const state = makeState([
      makePlayer('bisnitar', { isBot: true }),
      makePlayer('bataus', { isBot: true }),
      makePlayer('chitarist', { isBot: true }),
      makePlayer('chitarist', { isBot: true }),
      makePlayer('chitarist', { isBot: true }),
      makePlayer('solist', { isBot: true }),
    ]);
    assert.equal(checkWin(state).over, false);
    assert.deepEqual(abandonWinners(state), ['cartel']);
  });

  it('abandon: dacă checkWin e deja gata, păstrează câștigătorii', () => {
    const state = makeState([
      makePlayer('chitarist'),
      makePlayer('bisnitar', { alive: false }),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    assert.deepEqual(abandonWinners(state), ['brigada']);
  });

  it('abandon: păstrează afon dacă a câștigat deja', () => {
    const state = makeState([
      makePlayer('solist', { isBot: true }),
      makePlayer('chitarist', { isBot: true }),
      makePlayer('afon', { alive: false }),
    ], { afonWon: true });
    assert.deepEqual(abandonWinners(state), ['afon', 'solist']);
  });
});
