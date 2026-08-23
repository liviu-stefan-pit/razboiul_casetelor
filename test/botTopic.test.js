'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { noteChat, getTopic, getStance, setStance } = require('../src/botMemory');
const { buildContext, maybeBotLine, pickTalkBucket, collectDefenseCandidates, loadChatPack, needsSelfDefense } = require('../src/botChat');
const { pickAccuser } = require('../src/botMemory');

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sheep = {
  archetype: 'sheep',
  talkativeness: 0.8,
  delayBias: 0.3,
  aggression: 0.2,
  loyalty: 0.7,
  sloppiness: 0.1,
  contrarian: 0.1,
};

function P(id, name, extra = {}) {
  return {
    id,
    name,
    alive: extra.alive !== false,
    isBot: extra.isBot !== false,
    role: extra.role || 'chitarist',
    faction: extra.faction || 'brigada',
    persona: extra.persona || sheep,
    memory: extra.memory || {
      lastNight: extra.lastNight || null,
      knowledge: {},
      beliefs: {},
      reactsToday: 0,
      lastReactAt: 0,
      stance: extra.stance || null,
    },
  };
}

function baseState(players, extra = {}) {
  return {
    phase: extra.phase || 'day',
    dayNumber: 1,
    players,
    votes: extra.votes || {},
    chat: { public: extra.chat || [], mafia: [], dead: [] },
    botMemory: {
      daySeen: 1,
      mentions: {},
      accusations: {},
      defenses: {},
      claims: [],
      recentIntents: [],
      wave: 1,
      topic: extra.topic || null,
    },
    defenseTargetId: extra.defenseTargetId || null,
    _botChatCfg: { beliefNoise: 0, styleChance: 0, lieChance: 0 },
    ...extra,
  };
}

describe('bot topic and stance', () => {
  it('sets room topic when someone is accused', () => {
    const gina = P('gina', 'Gina Basistă', { isBot: false });
    const vali = P('vali', 'Vali Playback');
    const dan = P('dan', 'Dan Șlagăr');
    const state = baseState([gina, vali, dan]);
    noteChat(state, {
      channel: 'public',
      fromId: gina.id,
      fromBot: false,
      text: 'votez Vali, e suspect rău',
      at: 1,
    });
    const topic = getTopic(state);
    assert.ok(topic);
    assert.equal(topic.subjectId, 'vali');
    assert.equal(topic.kind, 'accuse');
    assert.equal(getStance(gina, 1).targetId, 'vali');
  });

  it('uses the topic subject as n1 on later waves', () => {
    const gina = P('gina', 'Gina Basistă', { isBot: false });
    const vali = P('vali', 'Vali Playback');
    const dan = P('dan', 'Dan Șlagăr');
    const rodica = P('rodica', 'Rodica Refren');
    const state = baseState([gina, vali, dan, rodica]);
    noteChat(state, {
      channel: 'public',
      fromId: gina.id,
      text: 'votez Vali, e suspect rău',
    });
    const ctx = buildContext(state, dan, () => 0.5, null, {});
    assert.equal(ctx.n1.id, 'vali');
  });

  it('keeps a bot on the person they already accused', () => {
    const gina = P('gina', 'Gina Basistă');
    const vali = P('vali', 'Vali Playback');
    const dan = P('dan', 'Dan Șlagăr');
    const state = baseState([gina, vali, dan], {
      topic: { subjectId: 'gina', speakerId: 'vali', kind: 'accuse', day: 1 },
    });
    setStance(dan, 'vali', 'accuse', 1);
    const ctx = buildContext(state, dan, () => 0.5, null, {});
    assert.equal(ctx.n1.id, 'vali');
    const bucket = pickTalkBucket(dan, state, 1, ctx, () => 0.9);
    assert.equal(bucket, 'accuse');
  });

  it('defense tinta is the lynch candidate, not last night target', () => {
    const accused = P('gina', 'Gina Basistă');
    const night = P('dan', 'Dan Șlagăr');
    const speaker = P('vali', 'Vali Playback', {
      lastNight: { targetId: 'dan', targetName: 'Dan Șlagăr', result: 'Cinstit' },
    });
    speaker.memory.lastNight = { targetId: 'dan', targetName: 'Dan Șlagăr', result: 'Cinstit' };
    const state = baseState([accused, night, speaker], {
      phase: 'defense',
      defenseTargetId: 'gina',
    });
    const ctx = buildContext(state, speaker, () => 0.5, null, { mode: 'defense' });
    assert.equal(ctx.tinta.id, 'gina');
    assert.notEqual(ctx.tinta.id, 'dan');

    const line = maybeBotLine(state, speaker, rngFrom(11), {
      botChat: { beliefNoise: 0, styleChance: 0, lieChance: 0 },
    }, 'defense', { force: true, mode: 'defense' });
    assert.ok(line);
    assert.ok(!line.mentions.includes('dan'));
    if (line.mentions.length) {
      assert.ok(line.mentions.includes('gina') || /gina|basist/i.test(line.text));
    }
  });

  it('accused bot uses the self-defense pool', () => {
    const accused = P('gina', 'Gina Basistă', {
      lastNight: { targetId: 'dan', result: 'Cinstit' },
    });
    accused.memory.lastNight = { targetId: 'dan', targetName: 'Dan Șlagăr', result: 'Cinstit' };
    const other = P('vali', 'Vali Playback');
    const night = P('dan', 'Dan Șlagăr');
    const state = baseState([accused, other, night], {
      phase: 'defense',
      defenseTargetId: 'gina',
    });
    const line = maybeBotLine(state, accused, rngFrom(3), {
      botChat: { beliefNoise: 0, styleChance: 0, lieChance: 0 },
    }, 'defense', { force: true, mode: 'defense' });
    assert.ok(line);
    assert.equal(line.fromId, 'gina');
  });

  it('accused bot names a voter as acuzator and swears back', () => {
    const accused = P('gina', 'Gina Basistă');
    const voter = P('vali', 'Vali Playback', { isBot: false });
    const other = P('dan', 'Dan Șlagăr');
    const state = baseState([accused, voter, other], {
      phase: 'defense',
      defenseTargetId: 'gina',
      votes: { vali: 'gina', dan: 'gina' },
    });
    assert.equal(pickAccuser(state, 'gina').id, 'vali');
    assert.equal(needsSelfDefense(state, accused), true);
    const ctx = buildContext(state, accused, () => 0.5, null, { mode: 'defense' });
    assert.equal(ctx.acuzator.id, 'vali');
    assert.equal(ctx.n1.id, 'vali');
    assert.equal(ctx.vorbitor.id, 'vali');

    const pack = loadChatPack();
    const pool = collectDefenseCandidates(pack, accused, ctx, state);
    assert.ok(pool.length);
    const genericTs = new Set((pack.defense.generic || []).map((tpl) => tpl.t));
    assert.equal(pool.some((tpl) => genericTs.has(tpl.t)), false);

    let named = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const line = maybeBotLine(state, accused, rngFrom(seed * 17), {
        botChat: { beliefNoise: 0, styleChance: 0, lieChance: 0 },
      }, 'defense', { force: true, mode: 'defense' });
      assert.ok(line);
      if ((line.mentions || []).includes('vali') || /vali/i.test(line.text)) named += 1;
    }
    assert.ok(named >= 6, `named voter in ${named}/12 lines`);
  });

  it('vote leader uses self_defend during the day', () => {
    const accused = P('gina', 'Gina Basistă');
    const voter = P('vali', 'Vali Playback', { isBot: false });
    const other = P('dan', 'Dan Șlagăr');
    const state = baseState([accused, voter, other], {
      phase: 'day',
      votes: { vali: 'gina' },
    });
    const ctx = buildContext(state, accused, () => 0.5, null, {});
    assert.equal(ctx.acuzator.id, 'vali');
    assert.equal(pickTalkBucket(accused, state, 1, ctx, () => 0.9), 'self_defend');
    assert.equal(pickTalkBucket(other, state, 1, ctx, () => 0.9), 'accuse');
  });
});
