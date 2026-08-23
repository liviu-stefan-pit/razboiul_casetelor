'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { makePlayer, makeState } = require('./fixtures');
const { buildPlayerView, buildTvView } = require('../src/socketHandlers');
const { getRoleDeck } = require('../src/roles');

function padState(base) {
  return {
    playerCount: base.players.length,
    nightActions: {},
    votes: {},
    chat: { public: [], mafia: [], dead: [] },
    privateInbox: {},
    events: [],
    winners: [],
    lastNightDeaths: [],
    endsAt: Date.now() + 60_000,
    ...base,
  };
}

function deckState(extra = {}) {
  const roles = getRoleDeck();
  const players = roles.map((role, i) =>
    makePlayer(role, {
      id: `id-${role}-${i}`,
      name: `Artist ${i + 1}`,
      isBot: i > 0,
    }),
  );
  return padState(makeState(players, extra));
}

function leakedLivingSecrets(view) {
  if (!view || !view.you || !view.you.alive || view.phase === 'gameover') return [];
  const leaks = [];
  for (const p of view.players) {
    if (p.id === view.you.id) continue;
    if (!p.alive) continue;
    const teammate = view.you.faction === 'cartel' && p.faction === 'cartel';
    if (teammate) continue;
    if (Object.prototype.hasOwnProperty.call(p, 'role') || Object.prototype.hasOwnProperty.call(p, 'faction')) {
      leaks.push({ id: p.id, name: p.name, role: p.role, faction: p.faction });
    }
  }
  return leaks;
}

describe('buildPlayerView / buildTvView', () => {
  it('jucătorul viu din Brigadă nu primește rolurile celorlalți vii', () => {
    const state = deckState({ phase: 'night', dayNumber: 1 });
    const town = state.players.find((p) => p.faction === 'brigada');
    const view = buildPlayerView(state, town.id);
    assert.equal(view.you.role, town.role);
    assert.equal(view.you.roleName.length > 0, true);
    assert.equal(view.you.description.length > 0, true);
    assert.deepEqual(leakedLivingSecrets(view), []);
    const otherLiving = view.players.filter((p) => p.alive && p.id !== town.id);
    assert.equal(otherLiving.length > 0, true);
    for (const p of otherLiving) {
      assert.equal(p.role, undefined);
      assert.equal(p.faction, undefined);
      assert.equal(p.isBot, undefined);
    }
    assert.match(view.you.roleName, / \(.+\)$/);
    assert.ok(view.you.alias);
  });

  it('Cartelul viu își vede colegii, dar nu rolurile Brigăzii / Debusolaților vii', () => {
    const state = deckState({ phase: 'night', dayNumber: 1 });
    const mafioso = state.players.find((p) => p.role === 'bisnitar');
    const view = buildPlayerView(state, mafioso.id);
    assert.ok(view.you.teammates);
    assert.equal(view.you.teammates.length, 4);
    const cartelLiving = view.players.filter((p) => p.alive && p.faction === 'cartel' && p.id !== mafioso.id);
    assert.equal(cartelLiving.length, 4);
    for (const p of cartelLiving) {
      assert.ok(p.role);
    }
    assert.deepEqual(leakedLivingSecrets(view), []);
  });

  it('spectatorul (mort) vede toate cele 20 de roluri', () => {
    const state = deckState({ phase: 'day', dayNumber: 2 });
    const dead = state.players.find((p) => p.role === 'chitarist');
    dead.alive = false;
    dead.revealedRole = dead.role;
    const view = buildPlayerView(state, dead.id);
    assert.equal(view.you.alive, false);
    assert.equal(view.players.length, 20);
    for (const p of view.players) {
      assert.ok(p.role, `lipsește rolul pentru ${p.name}`);
      assert.ok(p.roleName);
    }
  });

  it('TV-ul nu vede rolurile secret ale viilor', () => {
    const state = deckState({ phase: 'day', dayNumber: 1 });
    const tv = buildTvView(state, { joinUrl: 'http://x', qrDataUrl: '', ip: 'x', port: 3000 });
    for (const p of tv.players) {
      if (p.alive) {
        assert.equal(p.role, undefined);
        assert.equal(p.faction, undefined);
      }
      assert.equal(p.isBot, undefined);
    }
  });

  it('rezultatele private apar doar la destinatar', () => {
    const state = deckState({ phase: 'day', dayNumber: 1 });
    const sunetist = state.players.find((p) => p.role === 'sunetist');
    const other = state.players.find((p) => p.role === 'chitarist');
    state.privateInbox[sunetist.id] = [{
      playerId: sunetist.id,
      kind: 'investigate',
      text: 'Gigel Sinteză pare Cinstit',
      data: { result: 'Cinsist' },
    }];
    const mine = buildPlayerView(state, sunetist.id);
    const theirs = buildPlayerView(state, other.id);
    assert.equal(mine.privateResults.length, 1);
    assert.match(mine.privateResults[0].text, /Cinstit/);
    assert.equal(theirs.privateResults.length, 0);
  });

  it('does not leak memory, persona, beliefs or botMemory', () => {
    const state = deckState({ phase: 'day', dayNumber: 1 });
    state.botMemory = { mentions: {}, accusations: {}, claims: [], recentIntents: [] };
    for (const p of state.players) {
      p.memory = { lastNight: null, knowledge: {}, beliefs: { x: { heat: 1 } } };
      p.persona = { archetype: 'hothead', talkativeness: 1 };
    }
    const town = state.players.find((p) => p.faction === 'brigada');
    const view = buildPlayerView(state, town.id);
    const tv = buildTvView(state, { joinUrl: 'http://x', qrDataUrl: '', ip: 'x', port: 3000 });
    const blob = JSON.stringify({ view, tv });
    assert.equal(blob.includes('botMemory'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(view, 'botMemory'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(view.you, 'memory'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(view.you, 'persona'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(view.you, 'beliefs'), false);
    for (const p of view.players) {
      assert.equal(p.memory, undefined);
      assert.equal(p.persona, undefined);
      assert.equal(p.beliefs, undefined);
    }
    for (const p of tv.players) {
      assert.equal(p.memory, undefined);
      assert.equal(p.persona, undefined);
    }
  });

  it('la gameover toată lumea vede rolurile', () => {
    const state = deckState({ phase: 'gameover', dayNumber: 4 });
    state.winners = ['brigada'];
    const town = state.players.find((p) => p.faction === 'brigada');
    const view = buildPlayerView(state, town.id);
    assert.deepEqual(view.winners, ['brigada']);
    for (const p of view.players) {
      assert.ok(p.role);
    }
  });
});
