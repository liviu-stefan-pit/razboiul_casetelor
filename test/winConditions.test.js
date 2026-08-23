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

  it('cartel NU câștigă la 2v1 (un vot diferență — se mai joacă ziua)', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('chitarist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('cartel câștigă la 3v1 (două voturi peste sală), fără SK/Pirotehnist', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('chitarist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['cartel']);
    assert.equal(win.over, true);
    assert.equal(win.reason, 'cartel_majority');
  });

  it('cartel NU câștigă la 3v3 capete dacă Cenzorul și Afonul încă țin votul', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('cenzor'),
      makePlayer('sunetist'),
      makePlayer('afon'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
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

  it('afon vs trombonist: remiză (egal la vot, fără kill de noapte)', () => {
    const state = makeState([
      makePlayer('afon'),
      makePlayer('trombonist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['draw']);
    assert.equal(win.over, true);
  });

  it('doar Afonul rămas, fără să fi fost votat: remiză, nu Brigada', () => {
    const state = makeState([
      makePlayer('afon'),
      makePlayer('chitarist', { alive: false }),
      makePlayer('bisnitar', { alive: false }),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['draw']);
    assert.equal(win.over, true);
  });

  it('1 Cartel cu kill vs 1 town: jocul continuă (vot 1 = 1, noaptea se joacă)', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('chitarist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('1 Cartel cu kill vs Cenzor: jocul continuă (vot 1 < 2)', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('cenzor'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('2 Cartel vs Cenzor: huiduiala e 2/2, jocul continuă noaptea', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('impostor'),
      makePlayer('cenzor'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('după ce Cenzorul moare noaptea, 2 Cartel închid', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('impostor'),
      makePlayer('cenzor', { alive: false }),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['cartel']);
    assert.equal(win.over, true);
  });

  it('3 Cartel vs Cenzor + town: vot 3 = 3, jocul continuă', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('cenzor'),
      makePlayer('sunetist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('3 town vs 3 Cartel: se joacă ziua, Cartelul nu închide', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('chitarist'),
      makePlayer('sunetist'),
      makePlayer('paznic'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('3 Cartel vs 2 town (Rocker + Grupista): un vot diferență, noaptea încă contează', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('rocker'),
      makePlayer('grupista'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('2 Cartel vs Rocker: 2v1 se joacă (scutul mai ține o noapte)', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('impostor'),
      makePlayer('rocker'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('Samsar anulează un vot la 3v3: tot nu închide (anularea e pe o zi)', () => {
    const town = makePlayer('chitarist');
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('samsar'),
      town,
      makePlayer('sunetist'),
      makePlayer('paznic'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ], { cancelledVoteIds: [town.id] });
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('4 Cartel vs 2 town: două voturi diferență, Cartelul închide', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('trombonist'),
      makePlayer('chitarist'),
      makePlayer('sunetist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['cartel']);
    assert.equal(win.over, true);
  });

  it('3 Cartel vs Cenzor singur: vot 3-2, un vot diferență, se joacă', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('impostor'),
      makePlayer('cenzor'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, []);
    assert.equal(win.over, false);
  });

  it('Cartel fără kill vs town 1v1: remiză, nu victorie pe capete', () => {
    const state = makeState([
      makePlayer('impostor'),
      makePlayer('chitarist'),
      makePlayer('solist', { alive: false }),
      makePlayer('pirotehnist', { alive: false }),
    ]);
    const win = checkWin(state);
    assert.deepEqual(win.winners, ['draw']);
    assert.equal(win.over, true);
  });

  it('Cartel + SK vs town: jocul continuă (SK blochează Cartelul)', () => {
    const state = makeState([
      makePlayer('bisnitar'),
      makePlayer('bataus'),
      makePlayer('chitarist'),
      makePlayer('solist'),
    ]);
    const win = checkWin(state);
    assert.equal(win.over, false);
  });

  it('SK vs 1 town: continuă (kill de noapte)', () => {
    const state = makeState([
      makePlayer('solist'),
      makePlayer('chitarist'),
    ]);
    assert.equal(checkWin(state).over, false);
  });

  it('Pirotehnist vs 1 town: continuă', () => {
    const state = makeState([
      makePlayer('pirotehnist'),
      makePlayer('chitarist'),
    ]);
    assert.equal(checkWin(state).over, false);
  });

  it('SK vs Pirotehnist vs 1 town: continuă', () => {
    const state = makeState([
      makePlayer('solist'),
      makePlayer('pirotehnist'),
      makePlayer('chitarist'),
    ]);
    assert.equal(checkWin(state).over, false);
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

  it('every closing path has a reason code with copy', () => {
    const rules = require('../config/rules.json');
    const cases = [
      {
        reason: 'town_cleared',
        state: makeState([
          makePlayer('chitarist'),
          makePlayer('bisnitar', { alive: false }),
          makePlayer('solist', { alive: false }),
          makePlayer('pirotehnist', { alive: false }),
        ]),
      },
      {
        reason: 'cartel_majority',
        state: makeState([
          makePlayer('bisnitar'),
          makePlayer('bataus'),
          makePlayer('impostor'),
          makePlayer('chitarist'),
          makePlayer('solist', { alive: false }),
          makePlayer('pirotehnist', { alive: false }),
        ]),
      },
      {
        reason: 'last_alive',
        state: makeState([
          makePlayer('solist'),
          makePlayer('chitarist', { alive: false }),
        ]),
      },
      {
        reason: 'duo_solo',
        state: makeState([
          makePlayer('afon'),
          makePlayer('solist'),
        ]),
      },
      {
        reason: 'stalemate',
        state: makeState([
          makePlayer('afon'),
          makePlayer('trombonist'),
          makePlayer('solist', { alive: false }),
          makePlayer('pirotehnist', { alive: false }),
        ]),
      },
      {
        reason: 'max_days',
        state: makeState([
          makePlayer('chitarist'),
          makePlayer('bisnitar'),
          makePlayer('solist'),
        ], { dayNumber: 20, maxDays: 20 }),
      },
      {
        reason: 'no_survivors',
        state: makeState([
          makePlayer('solist', { alive: false }),
          makePlayer('pirotehnist', { alive: false }),
          makePlayer('chitarist', { alive: false }),
        ]),
      },
    ];
    for (const item of cases) {
      const win = checkWin(item.state);
      assert.equal(win.reason, item.reason);
      assert.ok(rules.motive[win.reason], win.reason);
    }
    const mid = checkWin(makeState([
      makePlayer('chitarist'),
      makePlayer('chitarist'),
      makePlayer('bisnitar'),
      makePlayer('afon', { alive: false }),
    ], { afonWon: true }));
    assert.equal(mid.over, false);
    assert.equal(mid.reason, 'afon_lynched');
  });
});
