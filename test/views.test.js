'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { makePlayer, makeState } = require('./fixtures');
const { buildPlayerView, buildTvView, mentionsFromText } = require('../src/socketHandlers');
const { resolveNightPhase } = require('../src/phaseMachine');
const ChatFormat = require('../public/js/chatFormat');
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
    lastNightSaves: [],
    lastNightBulletin: [],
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
      assert.equal(typeof p.isBot, 'boolean');
      assert.equal(p.afk, false);
    }
  });

  it('voteCancelled is only on the cancelled voter', () => {
    const state = deckState({ phase: 'day', dayNumber: 2 });
    const victim = state.players.find((p) => p.role === 'chitarist');
    const other = state.players.find((p) => p.role === 'sunetist');
    state.cancelledVoteIds = [victim.id];
    const mine = buildPlayerView(state, victim.id);
    const theirs = buildPlayerView(state, other.id);
    assert.equal(mine.you.voteCancelled, true);
    assert.equal(theirs.you.voteCancelled, false);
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
    state.botMemory = {
      mentions: {},
      accusations: {},
      claims: [],
      recentIntents: [],
      topic: { subjectId: 'x', speakerId: 'y', kind: 'accuse', day: 1 },
    };
    for (const p of state.players) {
      p.memory = {
        lastNight: null,
        knowledge: {},
        beliefs: { x: { heat: 1 } },
        stance: { targetId: 'x', kind: 'accuse', day: 1 },
      };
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
    assert.equal(Object.prototype.hasOwnProperty.call(view, 'topic'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(view.you, 'stance'), false);
    for (const p of view.players) {
      assert.equal(p.memory, undefined);
      assert.equal(p.persona, undefined);
      assert.equal(p.beliefs, undefined);
      assert.equal(p.stance, undefined);
    }
    for (const p of tv.players) {
      assert.equal(p.memory, undefined);
      assert.equal(p.persona, undefined);
    }
  });

  it('lastNightBulletin is only last night, not the full journal', () => {
    const state = deckState({ phase: 'day', dayNumber: 2 });
    state.events = [
      { type: 'death', text: 'Noaptea trecută a căzut altcineva.' },
      { type: 'morning', text: 'Dimineață veche fără victime.' },
      { type: 'lynch', text: 'Huiduiala de ieri.' },
      { type: 'death', text: 'Ultima noapte: victimă.' },
    ];
    state.lastNightBulletin = [{ type: 'death', text: 'Ultima noapte: victimă.' }];
    const town = state.players.find((p) => p.faction === 'brigada');
    const view = buildPlayerView(state, town.id);
    assert.deepEqual(view.lastNightBulletin, [{ type: 'death', text: 'Ultima noapte: victimă.' }]);
    assert.ok(view.events.some((e) => e.text === 'Noaptea trecută a căzut altcineva.'));
  });

  it('TV view carries lastNightBulletin and hides living roles', () => {
    const state = deckState({ phase: 'day', dayNumber: 2 });
    const dead = state.players.find((p) => p.role === 'chitarist');
    dead.alive = false;
    dead.revealedRole = dead.role;
    dead.deathCause = 'mafia';
    dead.deathCauses = ['mafia'];
    state.lastNightBulletin = [{ type: 'death', text: 'Ultima noapte: victimă.' }];
    state.lastNightDeaths = [{
      name: dead.name,
      role: dead.role,
      cause: 'mafia',
      causes: ['mafia'],
    }];
    const tv = buildTvView(state, { joinUrl: 'http://x', qrDataUrl: '', ip: 'x', port: 3000 });
    assert.deepEqual(tv.lastNightBulletin, [{ type: 'death', text: 'Ultima noapte: victimă.' }]);
    assert.equal(tv.lastNightDeaths[0].name, dead.name);
    assert.equal(tv.lastNightDeaths[0].killedBy[0].plain, 'Mafia');
    for (const p of tv.players) {
      if (p.alive) {
        assert.equal(p.role, undefined);
        assert.equal(p.faction, undefined);
      }
    }
  });

  it('resolveNightPhase replaces lastNightBulletin with that night only', () => {
    const state = deckState({ phase: 'night', dayNumber: 2 });
    state.events = [{ type: 'death', text: 'Moarte din noaptea trecută.' }];
    state.lastNightBulletin = [{ type: 'death', text: 'Moarte din noaptea trecută.' }];
    resolveNightPhase(state);
    assert.ok(state.lastNightBulletin.length > 0);
    assert.equal(state.lastNightBulletin.some((e) => e.text === 'Moarte din noaptea trecută.'), false);
    for (const ev of state.lastNightBulletin) {
      assert.ok(ev.type === 'death' || ev.type === 'morning');
      assert.ok(ev.text);
    }
    const view = buildPlayerView(state, state.players[0].id);
    assert.deepEqual(view.lastNightBulletin, state.lastNightBulletin);
  });

  it('human chat text resolves mention ids', () => {
    const players = [
      { id: 'gina', name: 'Gina Basistă', alive: true },
      { id: 'dan', name: 'Dan Șlagăr', alive: true },
    ];
    assert.deepEqual(mentionsFromText('gina e suspectă', players), ['gina']);
    assert.deepEqual(mentionsFromText('nimeni nu zice nimic', players), []);
    const text = 'Gina e curată, Dan minte';
    const ranges = ChatFormat.findMentionRanges(text, players, ['gina', 'dan']);
    assert.deepEqual(ranges.map((r) => text.slice(r.start, r.end)), ['Gina', 'Dan']);
    assert.equal(ranges[0].playerId, 'gina');
    assert.equal(ranges[1].playerId, 'dan');
    assert.equal(ChatFormat.mentionClass('gina', 'gina'), 'mention mention-me');
    assert.equal(ChatFormat.mentionClass('dan', 'gina'), 'mention');
  });

  it('accused and retarget announcements omit living roles', () => {
    const state = deckState({ phase: 'announce', dayNumber: 1 });
    const town = state.players.find((p) => p.faction === 'brigada');
    const other = state.players.find((p) => p.id !== town.id);
    state.announcement = {
      kind: 'accused',
      title: 'La bară',
      line: `${other.name} urcă la microfon.`,
      prevName: null,
      subjects: [{ id: other.id, name: other.name }],
    };
    const view = buildPlayerView(state, town.id);
    assert.equal(view.announcement.kind, 'accused');
    assert.equal(view.announcement.subjects[0].role, undefined);
    assert.deepEqual(leakedLivingSecrets(view), []);
    state.announcement = {
      kind: 'retarget',
      title: 'Schimb de bară',
      line: `${town.name} coboară. ${other.name} urcă.`,
      prevName: town.name,
      subjects: [{ id: other.id, name: other.name }],
    };
    const tv = buildTvView(state, { joinUrl: 'http://x', qrDataUrl: '', ip: 'x', port: 3000 });
    assert.equal(tv.announcement.kind, 'retarget');
    assert.equal(tv.announcement.subjects[0].role, undefined);
  });

  it('lynch announcement keeps the revealed role', () => {
    const state = deckState({ phase: 'announce', dayNumber: 1 });
    const dead = state.players.find((p) => p.role === 'chitarist');
    dead.alive = false;
    dead.revealedRole = dead.role;
    state.announcement = {
      kind: 'lynch',
      title: 'Huiduit de pe scenă',
      line: `${dead.name} e dat afară.`,
      subjects: [{
        id: dead.id,
        name: dead.name,
        role: dead.role,
        roleName: 'Chitarist de Acompaniament (Vanilla)',
        cause: 'lynch',
      }],
    };
    const town = state.players.find((p) => p.faction === 'brigada' && p.alive);
    const view = buildPlayerView(state, town.id);
    assert.equal(view.announcement.subjects[0].role, 'chitarist');
  });

  it('dead players carry a public killed-by gloss, living players do not', () => {
    const state = deckState({ phase: 'day', dayNumber: 2 });
    const dead = state.players.find((p) => p.role === 'chitarist');
    const living = state.players.find((p) => p.role === 'sunetist');
    dead.alive = false;
    dead.revealedRole = dead.role;
    dead.deathCause = 'mafia';
    dead.deathCauses = ['mafia'];
    const view = buildPlayerView(state, living.id);
    const deadRow = view.players.find((p) => p.id === dead.id);
    const liveRow = view.players.find((p) => p.id === living.id);
    assert.equal(deadRow.killedBy[0].plain, 'Mafia');
    assert.equal(liveRow.killedBy, undefined);
    assert.equal(view.lastNightDeaths.length, 0);
    state.lastNightDeaths = [{
      name: dead.name,
      role: dead.role,
      cause: 'sk',
      causes: ['sk'],
    }];
    const morning = buildPlayerView(state, living.id);
    assert.equal(morning.lastNightDeaths[0].killedBy[0].plain, 'Serial Killer');
  });

  it('public view carries lastAction on the dead and lastNightSaved on the living', () => {
    const state = deckState({ phase: 'day', dayNumber: 2 });
    const dead = state.players.find((p) => p.role === 'grupista');
    const living = state.players.find((p) => p.role === 'chitarist');
    const viewer = state.players.find((p) => p.role === 'sunetist');
    dead.alive = false;
    dead.revealedRole = dead.role;
    dead.deathCause = 'mafia';
    dead.deathCauses = ['mafia'];
    dead.lastAction = {
      text: 'A murit în timp ce îl distragea pe Gigel.',
      targetName: 'Gigel',
      clause: 'în timp ce îl distragea pe Gigel',
    };
    state.lastNightSaves = [{ name: living.name, playerId: living.id, targetId: living.id }];
    const view = buildPlayerView(state, viewer.id);
    const deadRow = view.players.find((p) => p.id === dead.id);
    const liveRow = view.players.find((p) => p.id === living.id);
    assert.match(deadRow.lastAction.text, /Gigel/);
    assert.equal(liveRow.lastNightSaved, true);
    assert.match(liveRow.savedHow, /scutul|Healed/i);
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
    assert.ok(view.deck && view.deck.length);
    assert.ok(view.rules && view.rules.cumSeJoaca);
    assert.ok(view.winLabels.brigada.plain);
    assert.equal(view.you.won, true);
  });

  it('you.won is false for Cartel when town wins, true when Cartel wins', () => {
    const townWin = deckState({ phase: 'gameover', dayNumber: 4 });
    townWin.winners = ['brigada'];
    const maf = townWin.players.find((p) => p.faction === 'cartel');
    const town = townWin.players.find((p) => p.faction === 'brigada');
    assert.equal(buildPlayerView(townWin, maf.id).you.won, false);
    assert.equal(buildPlayerView(townWin, town.id).you.won, true);

    const cartelWin = deckState({ phase: 'gameover', dayNumber: 3 });
    cartelWin.winners = ['cartel'];
    assert.equal(buildPlayerView(cartelWin, maf.id).you.won, true);

    const afonWin = deckState({ phase: 'gameover', dayNumber: 2 });
    afonWin.winners = ['afon', 'brigada'];
    const afon = afonWin.players.find((p) => p.role === 'afon');
    const afonTown = afonWin.players.find((p) => p.faction === 'brigada');
    assert.equal(buildPlayerView(afonWin, afon.id).you.won, true);
    assert.equal(buildPlayerView(afonWin, afonTown.id).you.won, true);
    assert.ok(buildTvView(townWin, { joinUrl: 'http://x', qrDataUrl: '', ip: 'x', port: 3000 }).deck.length);
  });
});
