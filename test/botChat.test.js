'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { ROLES } = require('../src/roles');
const {
  loadChatPack,
  unknownTokensInPack,
  renderTemplate,
  runBotChatWave,
  chatChance,
  hasRealInfo,
  maybeBotLine,
  KNOWN_TOKENS,
  pickSwear,
} = require('../src/botChat');
const { noteChat, suspicionScore } = require('../src/botMemory');

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fakePlayer(i, role, extra = {}) {
  const names = [
    'Gina Basistă', 'Vali Playback', 'Dan Șlagăr', 'Rodica Refren',
    'Doru Magnetofon', 'Gigel Sinteză', 'Rica Voce-Spartă', 'Vali Vobler',
  ];
  return {
    id: extra.id || `p${i}`,
    name: extra.name || names[i % names.length] + (i >= names.length ? ` ${i}` : ''),
    role,
    faction: extra.faction || (['bisnitar', 'impostor', 'bataus', 'samsar', 'trombonist'].includes(role) ? 'cartel' : 'brigada'),
    alive: extra.alive !== false,
    isBot: extra.isBot !== false,
    memory: extra.memory || { lastNight: extra.lastNight || null, knowledge: {} },
    ...extra,
  };
}

describe('botChat pack', () => {
  const pack = loadChatPack();

  it('are destule template-uri și niciun token necunoscut', () => {
    const swears = Object.values(pack.swears).reduce((n, a) => n + a.length, 0);
    const general = Object.values(pack.general).reduce((n, a) => n + a.length, 0);
    assert.ok(swears >= 400, `swears=${swears}`);
    assert.ok(general >= 400, `general=${general}`);
    const defense = pack.defense;
    assert.ok(defense, 'defense pack');
    const defCount = (defense.generic || []).length
      + (defense.self || []).length
      + (defense.attack || []).length
      + Object.values(defense.roles || {}).reduce((n, a) => n + a.length, 0);
    assert.ok(defCount >= 160, `defense=${defCount}`);
    for (const role of ROLES) {
      const groups = pack.roles[role.id];
      assert.ok(groups, role.id);
      const n = Object.values(groups).reduce((c, a) => c + a.length, 0);
      assert.ok(n >= 60, `${role.id} has ${n}`);
      assert.ok((defense.roles[role.id] || []).length >= 8, `defense ${role.id}`);
    }
    assert.deepEqual(unknownTokensInPack(pack), []);
  });

  it('render pe 2000 de iterații nu lasă {token} și nu pune mort pe slot de viu', () => {
    const dead = fakePlayer(0, 'chitarist', { id: 'dead', name: 'Mortu Test', alive: false });
    const liveA = fakePlayer(1, 'chitarist', { id: 'a', name: 'Gina Basistă' });
    const liveB = fakePlayer(2, 'sunetist', { id: 'b', name: 'Vali Playback' });
    const rng = rngFrom(42);
    let leftover = 0;
    let deadOnLiveSlot = 0;
    const templates = [
      ...Object.values(pack.general).flat(),
      ...Object.values(pack.roles).flatMap((g) => Object.values(g).flat()),
    ];
    for (let i = 0; i < 2000; i++) {
      const tpl = templates[Math.floor(rng() * templates.length)];
      const ctx = {
        eu: liveB.name,
        n1: liveA,
        n2: liveB,
        acuzator: liveA,
        tinta: liveA,
        mort: dead.name,
        morti: dead.name,
        vizitator: liveB,
        vizitatori: liveB.name,
        rezultat: 'Cinstit',
        rol: 'Sunetistul',
        lider: liveA,
        salvat: liveA.name,
        ultimaTinta: liveB.name,
        ultimaActiune: `în timp ce îl distragea pe ${liveB.name}`,
        mentions: new Set(),
      };
      const rendered = renderTemplate(tpl, ctx, rng, pack);
      if (/\{[a-z0-9_]+\}/i.test(rendered.text)) leftover += 1;
      const liveSlots = [ctx.n1, ctx.n2, ctx.tinta, ctx.lider, ctx.acuzator];
      if (liveSlots.some((p) => p && p.id === 'dead')) deadOnLiveSlot += 1;
    }
    assert.equal(leftover, 0);
    assert.equal(deadOnLiveSlot, 0);
  });
});

describe('botChat memorie și șanse', () => {
  it('noteChat urcă suspiciunea când un om scrie un nume', () => {
    const gina = fakePlayer(0, 'chitarist', { id: 'gina', name: 'Gina Basistă', isBot: false });
    const vali = fakePlayer(1, 'chitarist', { id: 'vali', name: 'Vali Playback' });
    const bot = fakePlayer(2, 'chitarist', { id: 'bot', name: 'Dan Șlagăr' });
    const state = { dayNumber: 1, players: [gina, vali, bot], votes: {} };
    noteChat(state, {
      channel: 'public',
      fromId: gina.id,
      text: 'votez Vali, e suspect rău',
      at: 1,
    });
    assert.ok(suspicionScore(state, bot, vali) > 0);
  });

  it('town vorbește mai rar decât un rol cu info', () => {
    const town = fakePlayer(0, 'chitarist');
    const cop = fakePlayer(1, 'sunetist', {
      lastNight: { targetId: 'x', result: 'Cinstit', saved: false },
    });
    cop.memory.lastNight = { targetId: 'x', result: 'Cinstit' };
    const state = { dayNumber: 1, players: [town, cop], botMemory: { accusations: {}, mentions: {}, claims: [], daySeen: 1 } };
    assert.ok(hasRealInfo(cop));
    assert.ok(!hasRealInfo(town));
    assert.ok(chatChance(cop, state, {}) > chatChance(town, state, {}));
  });

    it('pe 50 de zile, town e între 8-50% iar rolul informat vorbește des', () => {
    const players = [];
    for (let i = 0; i < 6; i++) players.push(fakePlayer(i, 'chitarist', { id: `t${i}` }));
    players.push(fakePlayer(6, 'sunetist', { id: 'cop' }));
    players.push(fakePlayer(7, 'cenzor', { id: 'cen' }));
    players.push(fakePlayer(8, 'bisnitar', { id: 'gf', faction: 'cartel' }));
    const cop = players.find((p) => p.id === 'cop');
    cop.memory.lastNight = { targetId: players[0].id, targetName: players[0].name, result: 'Cinstit' };

    const rng = rngFrom(20260823);
    let townTried = 0;
    let townSpoke = 0;
    let infoTried = 0;
    let infoSpoke = 0;
    for (let d = 0; d < 50; d++) {
      const state = {
        dayNumber: d + 1,
        players,
        votes: {},
        lastNightDeaths: d % 3 === 0 ? [{ name: 'Mortu X', playerId: 'dead' }] : [],
        chat: { public: [], mafia: [], dead: [] },
        botMemory: { daySeen: d + 1, mentions: {}, accusations: {}, claims: [], wave: 0 },
      };
      for (let w = 0; w < 3; w++) {
        const before = (state.chat.public || []).length;
        runBotChatWave(state, rng, {}, w);
        const after = state.chat.public || [];
        const newMsgs = after.slice(before);
        const townIds = new Set(players.filter((p) => p.role === 'chitarist').map((p) => p.id));
        townTried += players.filter((p) => p.role === 'chitarist' && p.alive).length;
        infoTried += 1;
        townSpoke += newMsgs.filter((m) => townIds.has(m.fromId)).length;
        infoSpoke += newMsgs.filter((m) => m.fromId === 'cop').length;
      }
    }
    const townRate = townSpoke / townTried;
    const infoRate = infoSpoke / infoTried;
    assert.ok(townRate >= 0.08 && townRate <= 0.50, `townRate=${townRate}`);
    assert.ok(infoRate >= 0.25, `infoRate=${infoRate}`);
    void KNOWN_TOKENS;
  });

  it('wave 0 comentează salvarea, nu doar înjură', () => {
    const bot = fakePlayer(0, 'chitarist', { id: 'bot', name: 'Dan Șlagăr' });
    const saved = fakePlayer(1, 'chitarist', { id: 'saved', name: 'Gina Basistă' });
    const hits = [];
    for (let i = 0; i < 24; i++) {
      const state = {
        dayNumber: 1,
        phase: 'day',
        players: [bot, saved],
        votes: {},
        lastNightDeaths: [],
        lastNightSaves: [{ name: 'Gina Basistă', playerId: 'saved', targetId: 'saved' }],
        chat: { public: [], mafia: [], dead: [] },
        botMemory: {
          daySeen: 1, mentions: {}, accusations: {}, claims: [],
          wave: 0, recentTemplates: [], recentSwears: [],
        },
      };
      const msg = maybeBotLine(state, bot, rngFrom(100 + i), { botChat: { townChance: 1 } }, 0, { force: true });
      if (msg && msg.text) hits.push(msg.text);
    }
    assert.ok(hits.length >= 8, `lines=${hits.length}`);
    assert.ok(hits.some((t) => /Gina/i.test(t)), hits.slice(0, 5).join(' | '));
  });

  it('wave 0 leagă moartea grupistei de ținta ei', () => {
    const bot = fakePlayer(0, 'chitarist', { id: 'bot', name: 'Dan Șlagăr' });
    const hits = [];
    for (let i = 0; i < 24; i++) {
      const state = {
        dayNumber: 2,
        phase: 'day',
        players: [bot, fakePlayer(1, 'chitarist', { id: 'vali', name: 'Vali Playback' })],
        votes: {},
        lastNightDeaths: [{
          name: 'Rodica Refren',
          playerId: 'dead',
          role: 'grupista',
          lastAction: {
            targetName: 'Vali Playback',
            clause: 'în timp ce îl distragea pe Vali Playback',
            text: 'A murit în timp ce îl distragea pe Vali Playback.',
          },
        }],
        lastNightSaves: [],
        chat: { public: [], mafia: [], dead: [] },
        botMemory: {
          daySeen: 2, mentions: {}, accusations: {}, claims: [],
          wave: 0, recentTemplates: [], recentSwears: [],
        },
      };
      const msg = maybeBotLine(state, bot, rngFrom(300 + i), { botChat: { townChance: 1 } }, 0, { force: true });
      if (msg && msg.text) hits.push(msg.text);
    }
    assert.ok(hits.some((t) => /Vali|Rodica|distragea/i.test(t)), hits.slice(0, 6).join(' | '));
  });

  it('pickSwear with the recent ring cycles unused swears', () => {
    const pack = loadChatPack();
    const state = {
      dayNumber: 1,
      players: [],
      botMemory: { recentSwears: [], recentTemplates: [], daySeen: 1 },
    };
    const rng = rngFrom(99);
    const seen = new Set();
    for (let i = 0; i < 40; i++) seen.add(pickSwear(pack, rng, state));
    assert.ok(seen.size >= 20, `unique=${seen.size}`);
    assert.ok((state.botMemory.recentSwears || []).length <= 16);
  });
});
