'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { resolveNight, RESULT_INNOCENT, RESULT_SUSPECT } = require('../src/nightResolver');
const { makePlayer, makeState, pid, player, actionsFrom } = require('./fixtures');

function privateOf(result, state, role) {
  const id = pid(state, role);
  return result.privateResults.find((r) => r.playerId === id);
}

describe('nightResolver', () => {
  it('Rockerul salvează de la atacul de bază al Cartelului', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([
      victim,
      'rocker',
      'bisnitar',
      'bataus',
    ]);
    const result = resolveNight(state, actionsFrom(state, {
      rocker: { targetId: victim.id },
      bisnitar: { targetId: victim.id },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'victim').alive, true);
    assert.equal(result.deaths.length, 0);
    const priv = privateOf(result, state, 'rocker');
    assert.ok(priv);
    assert.equal(priv.kind, 'protect_success');
    assert.equal(priv.data.saved, true);
    assert.equal(priv.data.targetId, 'victim');
    const saved = result.publicEvents.find((e) => e.type === 'saved');
    assert.ok(saved);
    assert.match(saved.text, /Gigel/);
    assert.match(saved.text, /scăpat|ținut|atacat/i);
    assert.equal(result.saves.length, 1);
    assert.equal(result.saves[0].name, 'Gigel');
    assert.equal(result.publicEvents.some((e) => e.type === 'morning'), false);
  });

  it('Rockerul salvează de la atacul de bază al Solistului', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([victim, 'rocker', 'solist']);
    const result = resolveNight(state, actionsFrom(state, {
      rocker: { targetId: victim.id },
      solist: { targetId: victim.id },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'victim').alive, true);
  });

  it('Rockerul NU salvează de la Scânteia', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel', doused: true });
    const state = makeState([victim, 'rocker', 'pirotehnist']);
    const result = resolveNight(state, actionsFrom(state, {
      rocker: { targetId: victim.id },
      pirotehnist: { action: 'ignite' },
    }));
    const dead = result.newState.players.find((p) => p.id === 'victim');
    assert.equal(dead.alive, false);
    assert.equal(dead.revealedRole, 'chitarist');
    assert.equal(result.deaths[0].cause, 'ignite');
  });

  it('Rockerul nu se poate autoproteja două nopți la rând', () => {
    const state = makeState(['rocker', 'bisnitar', 'bataus']);
    const rockerId = pid(state, 'rocker');
    const night1 = resolveNight(state, actionsFrom(state, {
      rocker: { targetId: rockerId },
      bisnitar: { targetId: rockerId },
    }));
    assert.equal(player(night1.newState, 'rocker').alive, true);

    const night2 = resolveNight(night1.newState, {
      [rockerId]: { targetId: rockerId },
      [pid(night1.newState, 'bisnitar')]: { targetId: rockerId },
    });
    assert.equal(player(night2.newState, 'rocker').alive, false);
  });

  it('Rockerul poate autoproteja din nou după o noapte pe altcineva', () => {
    const other = makePlayer('chitarist', { id: 'other', name: 'Rodica' });
    const state = makeState([other, 'rocker', 'bisnitar']);
    const rockerId = pid(state, 'rocker');
    const gf = pid(state, 'bisnitar');

    const night1 = resolveNight(state, {
      [rockerId]: { targetId: rockerId },
      [gf]: { targetId: other.id },
    });
    const night2 = resolveNight(night1.newState, {
      [rockerId]: { targetId: other.id },
      [gf]: { targetId: rockerId },
    });
    assert.equal(player(night2.newState, 'rocker').alive, false);

    const stateB = makeState([
      makePlayer('chitarist', { id: 'other', name: 'Rodica' }),
      'rocker',
      'bisnitar',
    ]);
    const r = pid(stateB, 'rocker');
    const g = pid(stateB, 'bisnitar');
    const n1 = resolveNight(stateB, {
      [r]: { targetId: r },
      [g]: { targetId: 'other' },
    });
    const n2 = resolveNight(n1.newState, {
      [r]: { targetId: 'other' },
      [g]: { targetId: 'other' },
    });
    const n3 = resolveNight(n2.newState, {
      [r]: { targetId: r },
      [g]: { targetId: r },
    });
    assert.equal(player(n3.newState, 'rocker').alive, true);
  });

  it('Bișnițar blocat => Bătăușul execută atacul', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([victim, 'bisnitar', 'bataus', 'grupista', 'paznic']);
    const result = resolveNight(state, actionsFrom(state, {
      grupista: { targetId: pid(state, 'bisnitar') },
      bisnitar: { targetId: victim.id },
      paznic: { targetId: victim.id },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'victim').alive, false);
    const lookout = privateOf(result, state, 'paznic');
    assert.ok(lookout.data.visitorIds.includes(pid(state, 'bataus')));
    assert.equal(lookout.data.visitorIds.includes(pid(state, 'bisnitar')), false);
  });

  it('Bișnițar mort și Bătăuș blocat => nicio moarte de Cartel', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const gf = makePlayer('bisnitar', { id: 'gf', name: 'Șefu', alive: false });
    const state = makeState([victim, gf, 'bataus', 'grupista']);
    const result = resolveNight(state, actionsFrom(state, {
      grupista: { targetId: pid(state, 'bataus') },
      bataus: { targetId: victim.id },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'victim').alive, true);
    assert.equal(result.deaths.length, 0);
  });

  it('Bișnițar blocat și Bătăuș mort => nicio moarte de Cartel', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const bataus = makePlayer('bataus', { id: 'thug', name: 'Gogu', alive: false });
    const state = makeState([victim, 'bisnitar', bataus, 'grupista']);
    const result = resolveNight(state, actionsFrom(state, {
      grupista: { targetId: pid(state, 'bisnitar') },
      bisnitar: { targetId: victim.id },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'victim').alive, true);
  });

  it('SK e imun la atac de bază (Cartel)', () => {
    const state = makeState(['solist', 'bisnitar', 'bataus']);
    const result = resolveNight(state, actionsFrom(state, {
      bisnitar: { targetId: pid(state, 'solist') },
    }));
    assert.equal(player(result.newState, 'solist').alive, true);
    assert.equal(result.deaths.length, 0);
  });

  it('SK e imun la roleblock și tot își face uciderea', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([victim, 'solist', 'grupista']);
    const result = resolveNight(state, actionsFrom(state, {
      grupista: { targetId: pid(state, 'solist') },
      solist: { targetId: victim.id },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'victim').alive, false);
    assert.equal(player(result.newState, 'solist').blocked, false);
  });

  it('framing-ul schimbă rezultatul Sunetistului', () => {
    const town = makePlayer('chitarist', { id: 'town', name: 'Gigel' });
    const state = makeState([town, 'sunetist', 'impostor']);
    const framed = resolveNight(state, actionsFrom(state, {
      sunetist: { targetId: town.id },
      impostor: { targetId: town.id },
    }));
    assert.equal(privateOf(framed, state, 'sunetist').data.result, RESULT_SUSPECT);

    const clean = resolveNight(state, actionsFrom(state, {
      sunetist: { targetId: town.id },
    }));
    assert.equal(privateOf(clean, state, 'sunetist').data.result, RESULT_INNOCENT);
  });

  it('Bișnițarul apare Cinstit la Sunetist', () => {
    const state = makeState(['sunetist', 'bisnitar', 'bataus']);
    const result = resolveNight(state, actionsFrom(state, {
      sunetist: { targetId: pid(state, 'bisnitar') },
    }));
    assert.equal(privateOf(result, state, 'sunetist').data.result, RESULT_INNOCENT);
  });

  it('restul Cartelului, SK și Pirotehnistul apar Suspect/Playbackist', () => {
    const state = makeState(['sunetist', 'bataus', 'solist', 'pirotehnist', 'chitarist']);
    const r1 = resolveNight(state, actionsFrom(state, {
      sunetist: { targetId: pid(state, 'bataus') },
    }));
    assert.equal(privateOf(r1, state, 'sunetist').data.result, RESULT_SUSPECT);

    const r2 = resolveNight(state, actionsFrom(state, {
      sunetist: { targetId: pid(state, 'solist') },
    }));
    assert.equal(privateOf(r2, state, 'sunetist').data.result, RESULT_SUSPECT);

    const r3 = resolveNight(state, actionsFrom(state, {
      sunetist: { targetId: pid(state, 'pirotehnist') },
    }));
    assert.equal(privateOf(r3, state, 'sunetist').data.result, RESULT_SUSPECT);
  });

  it('Paznicul nu vede vizitatorii blocați', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([victim, 'paznic', 'impostor', 'grupista', 'rocker']);
    const result = resolveNight(state, actionsFrom(state, {
      paznic: { targetId: victim.id },
      impostor: { targetId: victim.id },
      grupista: { targetId: pid(state, 'impostor') },
      rocker: { targetId: victim.id },
    }));
    const lookout = privateOf(result, state, 'paznic');
    assert.equal(lookout.data.visitorIds.includes(pid(state, 'impostor')), false);
    assert.ok(lookout.data.visitorIds.includes(pid(state, 'rocker')));
  });

  it('jucătorul blocat nu își execută acțiunea (Sunetist fără rezultat)', () => {
    const state = makeState(['sunetist', 'grupista', 'chitarist']);
    const result = resolveNight(state, actionsFrom(state, {
      grupista: { targetId: pid(state, 'sunetist') },
      sunetist: { targetId: pid(state, 'chitarist') },
    }));
    assert.equal(privateOf(result, state, 'sunetist'), undefined);
  });

  it('Detectorul identifică doar Debusolații', () => {
    const state = makeState(['detector', 'afon', 'solist', 'pirotehnist', 'chitarist', 'bisnitar']);
    const onAfon = resolveNight(state, actionsFrom(state, {
      detector: { targetId: pid(state, 'afon') },
    }));
    assert.equal(privateOf(onAfon, state, 'detector').data.isDebusolat, true);

    const onTown = resolveNight(state, actionsFrom(state, {
      detector: { targetId: pid(state, 'chitarist') },
    }));
    assert.equal(privateOf(onTown, state, 'detector').data.isDebusolat, false);

    const onMafia = resolveNight(state, actionsFrom(state, {
      detector: { targetId: pid(state, 'bisnitar') },
    }));
    assert.equal(privateOf(onMafia, state, 'detector').data.isDebusolat, false);

    const onSk = resolveNight(state, actionsFrom(state, {
      detector: { targetId: pid(state, 'solist') },
    }));
    assert.equal(privateOf(onSk, state, 'detector').data.isDebusolat, true);
  });

  it('morți simultane: Cartel, SK și Scânteia pe ținte diferite', () => {
    const a = makePlayer('chitarist', { id: 'a', name: 'Ana' });
    const b = makePlayer('chitarist', { id: 'b', name: 'Barbu' });
    const c = makePlayer('chitarist', { id: 'c', name: 'Cora', doused: true });
    const state = makeState([a, b, c, 'bisnitar', 'solist', 'pirotehnist']);
    const result = resolveNight(state, actionsFrom(state, {
      bisnitar: { targetId: a.id },
      solist: { targetId: b.id },
      pirotehnist: { action: 'ignite' },
    }));
    assert.equal(result.deaths.length, 3);
    assert.equal(result.newState.players.find((p) => p.id === 'a').alive, false);
    assert.equal(result.newState.players.find((p) => p.id === 'b').alive, false);
    assert.equal(result.newState.players.find((p) => p.id === 'c').alive, false);
    assert.ok(result.newState.players.find((p) => p.id === 'a').revealedRole);
  });

  it('douse noaptea curentă nu aprinde; ignite omoară stropiții din nopțile anterioare', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([victim, 'pirotehnist']);
    const doused = resolveNight(state, actionsFrom(state, {
      pirotehnist: { action: 'douse', targetId: victim.id },
    }));
    assert.equal(doused.newState.players.find((p) => p.id === 'victim').alive, true);
    assert.equal(doused.newState.players.find((p) => p.id === 'victim').doused, true);

    const burned = resolveNight(doused.newState, actionsFrom(doused.newState, {
      pirotehnist: { action: 'ignite' },
    }));
    assert.equal(burned.newState.players.find((p) => p.id === 'victim').alive, false);
  });

  it('SK nu e imun la Scânteia', () => {
    const sk = makePlayer('solist', { id: 'sk', name: 'Solistul', doused: true });
    const state = makeState([sk, 'pirotehnist', 'chitarist']);
    const result = resolveNight(state, actionsFrom(state, {
      pirotehnist: { action: 'ignite' },
    }));
    assert.equal(result.newState.players.find((p) => p.id === 'sk').alive, false);
  });

  it('Bișnițarul nu e imun la atac (SK îl omoară)', () => {
    const state = makeState(['bisnitar', 'solist', 'bataus']);
    const result = resolveNight(state, actionsFrom(state, {
      solist: { targetId: pid(state, 'bisnitar') },
    }));
    assert.equal(player(result.newState, 'bisnitar').alive, false);
  });

  it('starea de intrare nu e mutată (funcție pură)', () => {
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([victim, 'bisnitar']);
    const snapshot = structuredClone(state);
    resolveNight(state, actionsFrom(state, { bisnitar: { targetId: victim.id } }));
    assert.deepEqual(state, snapshot);
  });

  it('noapte lină fără salvare rămâne fără victime', () => {
    const state = makeState(['chitarist', 'rocker']);
    const result = resolveNight(state, {});
    assert.equal(result.deaths.length, 0);
    assert.equal(result.saves.length, 0);
    assert.match(result.publicEvents[0].text, /fără victime|picioare/i);
  });

  it('Grupista moartă primește ultima țintă, fără leak de rol viu', () => {
    const escort = makePlayer('grupista', { id: 'esc', name: 'Gina Basistă' });
    const mark = makePlayer('chitarist', { id: 'mark', name: 'Gigel' });
    const state = makeState([escort, mark, 'solist']);
    const result = resolveNight(state, actionsFrom(state, {
      grupista: { targetId: mark.id },
      solist: { targetId: escort.id },
    }));
    const death = result.deaths.find((d) => d.playerId === 'esc');
    assert.ok(death.lastAction);
    assert.equal(death.lastAction.targetName, 'Gigel');
    assert.match(death.lastAction.text, /distragea/);
    const ev = result.publicEvents.find((e) => e.type === 'death' && e.playerId === 'esc');
    assert.match(ev.text, /Gigel/);
    assert.equal(player(result.newState, 'chitarist').alive, true);
  });

  it('Cartel mort nu scurge ținta atacului', () => {
    const gf = makePlayer('bisnitar', { id: 'gf', name: 'Șefu' });
    const victim = makePlayer('chitarist', { id: 'victim', name: 'Gigel' });
    const state = makeState([gf, victim, 'solist']);
    const result = resolveNight(state, actionsFrom(state, {
      bisnitar: { targetId: victim.id },
      solist: { targetId: gf.id },
    }));
    const gfDeath = result.deaths.find((d) => d.playerId === 'gf');
    assert.equal(gfDeath.lastAction, null);
    const ev = result.publicEvents.find((e) => e.playerId === 'gf');
    assert.equal(/Gigel/.test(ev.text), false);
  });

  it('Samsarul înregistrează anularea votului pentru ziua următoare', () => {
    const town = makePlayer('chitarist', { id: 'town', name: 'Gigel' });
    const state = makeState([town, 'samsar']);
    const result = resolveNight(state, actionsFrom(state, {
      samsar: { targetId: town.id },
    }));
    assert.deepEqual(result.newState.cancelledVoteIds, [town.id]);
    const note = result.privateResults.find((r) => r.playerId === town.id);
    assert.ok(note);
    assert.equal(note.kind, 'vote_cancelled');
    assert.match(note.text, /anulat/);
    assert.equal(/samsar/i.test(note.text), false);
  });
});
