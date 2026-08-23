'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  fold,
  resolveMentions,
  detectPolarity,
  shortenName,
  mentionAliases,
  findMentionRanges,
} = require('../src/nameResolver');
const { noteChat, suspicionScore } = require('../src/botMemory');
const ChatFormat = require('../public/js/chatFormat');

function P(id, name, extra = {}) {
  return { id, name, alive: extra.alive !== false, ...extra };
}

function roster() {
  return [
    P('gina', 'Gina Basistă'),
    P('vali1', 'Vali Playback'),
    P('vali2', 'Vali Vobler'),
    P('rodica', 'Rodica Refren'),
    P('aurica', 'Aurică Refren'),
    P('dan', 'Dan Șlagăr'),
    P('gigel', 'Gigel Sinteză'),
    P('doru', 'Doru Magnetofon'),
  ];
}

describe('nameResolver', () => {
  it('recunoaște prenume, nume de scenă, fără diacritice și majuscule', () => {
    const players = roster();
    const variants = ['gina', 'Basista', 'basista', 'gina basista', 'GINA BASISTĂ'];
    for (const text of variants) {
      const hits = resolveMentions(text, players);
      assert.equal(hits.length, 1, text);
      assert.equal(hits[0].id, 'gina', text);
    }
    const full = resolveMentions('gina basista', players)[0];
    const first = resolveMentions('gina', players)[0];
    assert.ok(full.weight > first.weight);
  });

  it('prinde typo-uri pe tokeni lungi, dar nu pe dan din dansează', () => {
    const players = roster();
    assert.equal(resolveMentions('bassista', players)[0].id, 'gina');
    assert.equal(resolveMentions('rodika', players)[0].id, 'rodica');
    assert.equal(resolveMentions('magnetofn', players)[0].id, 'doru');
    assert.equal(resolveMentions('dansează', players).length, 0);
    assert.equal(resolveMentions('dan', players)[0].id, 'dan');
  });

  it('împarte mențiunile ambigue și dă totul celui viu', () => {
    const players = roster();
    const vali = resolveMentions('vali e suspect', players);
    assert.equal(vali.length, 2);
    const ids = vali.map((h) => h.id).sort();
    assert.deepEqual(ids, ['vali1', 'vali2']);

    const mixed = [
      P('vali1', 'Vali Playback', { alive: false }),
      P('vali2', 'Vali Vobler'),
    ];
    const only = resolveMentions('vali', mixed);
    assert.equal(only.length, 1);
    assert.equal(only[0].id, 'vali2');

    const refren = resolveMentions('refren', players);
    assert.equal(refren.length, 2);
  });

  it('playback slab nu e acuzație; apărarea nu urcă suspiciunea', () => {
    const players = roster();
    const hits = resolveMentions('ăsta a cantat playback', players);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, 'vali1');
    assert.ok(hits[0].weight < 1.1);
    assert.equal(detectPolarity('ăsta a cantat playback'), 'neutral');

    assert.equal(detectPolarity('lasati-l pe gigel, e curat'), 'defend');
    const state = {
      dayNumber: 1,
      players: players.map((p) => ({ ...p, memory: { lastNight: null, knowledge: {} } })),
      votes: {},
    };
    const bot = { id: 'bot', name: 'Bot', alive: true, memory: { knowledge: {} } };
    noteChat(state, {
      channel: 'public',
      fromId: 'x',
      text: 'lasati-l pe gigel, e curat',
      at: 1,
    });
    assert.equal(suspicionScore(state, bot, state.players.find((p) => p.id === 'gigel')), 0);
  });

  it('mesajul de bot cu mentions nu trece prin parser', () => {
    const players = roster();
    const state = { dayNumber: 1, players, votes: {} };
    noteChat(state, {
      channel: 'public',
      fromBot: true,
      fromId: 'vali1',
      mentions: ['gina'],
      text: 'playback playback playback dan dan',
      at: 1,
    });
    const bot = { id: 'bot', memory: { knowledge: {} } };
    assert.ok(suspicionScore(state, bot, players[0]) > 0);
    assert.equal(suspicionScore(state, bot, players.find((p) => p.id === 'dan')), 0);
    assert.equal(suspicionScore(state, bot, players.find((p) => p.id === 'vali1')), 0);
  });

  it('shortenName întoarce o bucată din nume', () => {
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      seen.add(shortenName('Gina Basistă', () => i / 40));
    }
    assert.ok(seen.has('Gina Basistă'));
    assert.ok([...seen].some((s) => s === 'Gina' || s === 'Basistă' || s === 'gina basista'));
  });

  it('mentionAliases covers full name, first name, stage name and ascii', () => {
    const aliases = mentionAliases('Gina Basistă');
    assert.ok(aliases.includes('Gina Basistă'));
    assert.ok(aliases.includes('Gina'));
    assert.ok(aliases.includes('Basistă'));
    assert.ok(aliases.includes('Basista'));
  });

  it('findMentionRanges bolds mention names without swallowing nearby words', () => {
    const players = roster();
    const text = 'Gina e curată, dar Vali Playback minte.';
    const ranges = findMentionRanges(text, players, ['gina', 'vali1']);
    const bits = ranges.map((r) => text.slice(r.start, r.end));
    assert.deepEqual(bits, ['Gina', 'Vali Playback']);
    assert.equal(findMentionRanges('dansează pe scenă', players).length, 0);
  });

  it('chatFormat marks only the self alias as mention-me', () => {
    const players = roster();
    const text = 'Gina e curată, dar Vali Playback minte.';
    const ranges = ChatFormat.findMentionRanges(text, players, ['gina', 'vali1']);
    assert.equal(ranges.find((r) => r.playerId === 'gina').playerId, 'gina');
    assert.equal(ChatFormat.mentionClass('gina', 'gina'), 'mention mention-me');
    assert.equal(ChatFormat.mentionClass('vali1', 'gina'), 'mention');
    assert.equal(ChatFormat.mentionClass('gina', null), 'mention');
  });

  it('prinde vocativele ionule / popescule / gino', () => {
    const players = [
      P('ion', 'Ion Popescu'),
      P('gina', 'Gina Basistă'),
    ];
    assert.equal(resolveMentions('ionule muie', players)[0].id, 'ion');
    assert.equal(resolveMentions('popescule, iesi', players)[0].id, 'ion');
    assert.equal(resolveMentions('gino, taci', players)[0].id, 'gina');
  });

  it('fold taie diacriticele', () => {
    assert.equal(fold('Șlagăr'), 'slagar');
    assert.equal(fold('Basistă'), 'basista');
  });
});
