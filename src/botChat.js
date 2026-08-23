'use strict';

const fs = require('fs');
const path = require('path');
const { ROLES } = require('./roles');
const { shortenName } = require('./nameResolver');
const {
  ensureBotMemory,
  ensurePlayerMemory,
  noteChat,
  wasAccusedToday,
  pickAccuser,
  pickNames,
  getTopic,
  getStance,
} = require('./botMemory');
const { pushChat } = require('./gameState');
const { getPersona } = require('./botPersona');
const { getBelief } = require('./botBelief');
const { applyStyle } = require('./botStyle');
const { hasSwear } = require('./swearLexicon');

const RECENT_RING = 16;

const ROOT = path.join(__dirname, '..', 'config', 'bot_chat');
const TOKEN_RE = /\{([a-z0-9_]+)\}/gi;
const KNOWN_TOKENS = new Set([
  'eu', 'n1', 'n2', 'acuzator', 'tinta', 'mort', 'morti',
  'vizitator', 'vizitatori', 'rezultat', 'rol', 'lider', 'inj',
  'vorbitor', 'aliat', 'salvat', 'ultimaTinta', 'ultimaActiune',
]);

const CLAIMABLE = ['sunetist', 'rocker', 'paznic', 'detector', 'chitarist', 'grupista', 'cenzor'];
const ROLE_LABEL = {
  sunetist: 'ala de la boxe',
  rocker: 'ala cu pletele',
  grupista: 'aia care tine oameni',
  cenzor: 'ala cu votu dublu',
  paznic: 'ala de la usa',
  detector: 'ala cu aparatu',
  chitarist: 'ala cu chitara',
};
const LOW_TALK = new Set(['chitarist', 'cenzor', 'trombonist']);

let cached = null;

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function tokensIn(text) {
  return [...String(text || '').matchAll(TOKEN_RE)].map((m) => m[1]);
}

function normalizeNeed(tpl) {
  const text = tpl.t || tpl.text || '';
  const need = new Set(tpl.need || tpl.needs || []);
  for (const tok of tokensIn(text)) {
    if (['n1', 'n2', 'acuzator', 'tinta', 'mort', 'morti',
      'vizitator', 'vizitatori', 'rezultat', 'rol', 'lider',
      'vorbitor', 'aliat', 'salvat', 'ultimaTinta', 'ultimaActiune'].includes(tok)) {
      need.add(tok);
    }
  }
  const out = { t: text, need: [...need] };
  if (tpl.r) out.r = tpl.r;
  return out;
}

function validateTemplates(pack) {
  const unknown = [];
  const scan = (list, where) => {
    for (const tpl of list) {
      for (const tok of tokensIn(tpl.t)) {
        if (!KNOWN_TOKENS.has(tok)) unknown.push(`${where}: {${tok}}`);
      }
    }
  };
  for (const [cat, list] of Object.entries(pack.general)) scan(list, `general.${cat}`);
  for (const [roleId, groups] of Object.entries(pack.roles)) {
    for (const [group, list] of Object.entries(groups)) {
      scan(list, `roles.${roleId}.${group}`);
    }
  }
  const swearCount = Object.values(pack.swears).reduce((n, a) => n + a.length, 0);
  const generalCount = Object.values(pack.general).reduce((n, a) => n + a.length, 0);
  if (pack.defense) {
    scan(pack.defense.generic || [], 'defense.generic');
    scan(pack.defense.self || [], 'defense.self');
    scan(pack.defense.attack || [], 'defense.attack');
    for (const [roleId, list] of Object.entries(pack.defense.roles || {})) {
      scan(list, `defense.roles.${roleId}`);
    }
    const defCount = (pack.defense.generic || []).length
      + (pack.defense.self || []).length
      + (pack.defense.attack || []).length
      + Object.values(pack.defense.roles || {}).reduce((n, a) => n + a.length, 0);
    if (defCount < 160) throw new Error(`defense.json has only ${defCount} templates`);
    for (const role of ROLES) {
      const n = ((pack.defense.roles && pack.defense.roles[role.id]) || []).length;
      if (n < 8) throw new Error(`defense role ${role.id} has only ${n} templates`);
    }
  }
  if (swearCount < 400) throw new Error(`swears.json has only ${swearCount} swears`);
  if (generalCount < 400) throw new Error(`general.json has only ${generalCount} templates`);
  for (const role of ROLES) {
    const groups = pack.roles[role.id];
    if (!groups) throw new Error(`missing config/bot_chat/roles/${role.id}.json`);
    const n = Object.values(groups).reduce((c, a) => c + a.length, 0);
    if (n < 60) throw new Error(`role ${role.id} has only ${n} templates`);
  }
  if (unknown.length) {
    throw new Error(`tokeni necunoscuti: ${unknown.slice(0, 8).join(', ')}`);
  }
  return pack;
}

function loadChatPack() {
  if (cached) return cached;
  const swears = readJson('swears.json');
  const generalRaw = readJson('general.json');
  const general = {};
  for (const [cat, list] of Object.entries(generalRaw)) {
    general[cat] = list.map(normalizeNeed);
  }
  const roles = {};
  for (const role of ROLES) {
    const raw = readJson(path.join('roles', `${role.id}.json`));
    roles[role.id] = {};
    for (const [group, list] of Object.entries(raw)) {
      roles[role.id][group] = list.map(normalizeNeed);
    }
  }
  const defenseRaw = readJson('defense.json');
  const defense = {
    generic: (defenseRaw.generic || []).map(normalizeNeed),
    self: (defenseRaw.self || []).map(normalizeNeed),
    attack: (defenseRaw.attack || []).map(normalizeNeed),
    roles: {},
  };
  const roleMap = defenseRaw.roles || defenseRaw;
  for (const role of ROLES) {
    defense.roles[role.id] = (roleMap[role.id] || []).map(normalizeNeed);
  }
  cached = validateTemplates({ swears, general, roles, defense });
  return cached;
}

function pick(list, rng) {
  if (!list || !list.length) return null;
  return list[Math.floor(rng() * list.length)];
}

function rememberRecent(mem, key, value) {
  if (!mem || value == null || value === '') return;
  if (!mem[key]) mem[key] = [];
  mem[key].push(value);
  while (mem[key].length > RECENT_RING) mem[key].shift();
}

function pickFresh(list, rng, recent, keyFn) {
  if (!list || !list.length) return null;
  const used = new Set(recent || []);
  const idOf = keyFn || ((item) => item);
  const fresh = used.size ? list.filter((item) => !used.has(idOf(item))) : list;
  return pick(fresh.length ? fresh : list, rng);
}

function preferRegion(list, region, rng) {
  if (!list || !list.length || !region) return list || [];
  const match = list.filter((tpl) => !tpl.r || tpl.r === region);
  if (!match.length) return list;
  if (!rng || rng() < 0.82) return match;
  return list;
}

function pickSwear(pack, rng, state, opts = {}) {
  const buckets = pack.swears || {};
  let all = Object.values(buckets).flat().filter((s) => typeof s === 'string' && s);
  if (!all.length) return '';
  if (opts.region && Array.isArray(buckets[opts.region]) && buckets[opts.region].length) {
    const regional = buckets[opts.region].filter((s) => typeof s === 'string' && s);
    if (regional.length && rng() < 0.6) {
      all = regional.concat(buckets.exclamatii || []);
    }
  }
  if (opts.hard) {
    const hard = all.filter((s) => hasSwear(s));
    if (hard.length) all = hard;
  }
  const mem = state ? ensureBotMemory(state) : null;
  const chosen = pickFresh(all, rng, mem && mem.recentSwears);
  if (mem && chosen) rememberRecent(mem, 'recentSwears', chosen);
  return chosen || '';
}

function pickUnusedTemplate(list, rng, state) {
  const mem = state ? ensureBotMemory(state) : null;
  const chosen = pickFresh(list, rng, mem && mem.recentTemplates, (tpl) => tpl && tpl.t);
  if (mem && chosen && chosen.t) rememberRecent(mem, 'recentTemplates', chosen.t);
  return chosen;
}

function hasRealInfo(bot) {
  const last = bot.memory && bot.memory.lastNight;
  if (!last) return false;
  if (bot.role === 'sunetist' && last.result) return true;
  if (bot.role === 'detector' && last.targetId) return true;
  if (bot.role === 'paznic' && last.targetId) return true;
  if (bot.role === 'rocker' && last.saved) return true;
  return false;
}

function chatChance(bot, state, config) {
  const cfg = (config && config.botChat) || {};
  let chance;
  if (LOW_TALK.has(bot.role)) chance = cfg.townChance != null ? cfg.townChance : 0.18;
  else if (bot.role === 'afon') chance = cfg.jesterChance != null ? cfg.jesterChance : 0.37;
  else if (hasRealInfo(bot)) chance = cfg.infoChance != null ? cfg.infoChance : 0.42;
  else if (bot.faction === 'cartel') chance = cfg.mafiaChance != null ? cfg.mafiaChance : 0.27;
  else chance = cfg.mafiaChance != null ? cfg.mafiaChance : 0.27;
  if (wasAccusedToday(state, bot.id) || (state && state.defenseTargetId === bot.id)) {
    chance = Math.min(1, chance + (cfg.accusedBoost != null ? cfg.accusedBoost : 0.28));
  }
  const talk = getPersona(bot).talkativeness;
  return Math.min(1, chance * (0.55 + 0.45 * talk));
}

function voteLeader(state) {
  if (state.defenseTargetId) {
    return state.players.find((p) => p.id === state.defenseTargetId && p.alive) || null;
  }
  const counts = {};
  for (const targetId of Object.values(state.votes || {})) {
    if (!targetId) continue;
    counts[targetId] = (counts[targetId] || 0) + 1;
  }
  let best = null;
  let max = 0;
  for (const [id, n] of Object.entries(counts)) {
    if (n > max) {
      max = n;
      best = id;
    }
  }
  if (!best) return null;
  return state.players.find((p) => p.id === best && p.alive) || null;
}

function lastNightDeaths(state) {
  return (state.lastNightDeaths || []).map((death) => {
    if (death && death.name) return death;
    const player = state.players.find((p) => p.id === (death.playerId || death.id));
    return {
      name: player ? player.name : (death && death.name) || 'un artist',
      playerId: (death && death.playerId) || (player && player.id),
    };
  });
}

function pickClaimRole(state, rng) {
  const claimed = new Set((ensureBotMemory(state).claims || []).map((c) => c.role));
  const pool = CLAIMABLE.filter((id) => !claimed.has(id));
  return pick(pool.length ? pool : CLAIMABLE, rng);
}

function canFill(tpl, ctx) {
  for (const need of tpl.need || []) {
    if (need === 'n1' && !ctx.n1) return false;
    if (need === 'n2' && !ctx.n2) return false;
    if (need === 'acuzator' && !ctx.acuzator) return false;
    if (need === 'tinta' && !ctx.tinta) return false;
    if (need === 'mort' && !ctx.mort) return false;
    if (need === 'morti' && !ctx.morti) return false;
    if (need === 'vizitator' && !ctx.vizitator) return false;
    if (need === 'vizitatori' && !ctx.vizitatori) return false;
    if (need === 'rezultat' && !ctx.rezultat) return false;
    if (need === 'rol' && !ctx.rol) return false;
    if (need === 'lider' && !ctx.lider) return false;
    if (need === 'vorbitor' && !ctx.vorbitor) return false;
    if (need === 'aliat' && !ctx.aliat) return false;
    if (need === 'salvat' && !ctx.salvat) return false;
    if (need === 'ultimaTinta' && !ctx.ultimaTinta) return false;
    if (need === 'ultimaActiune' && !ctx.ultimaActiune) return false;
  }
  return true;
}

function displayName(player, rng, mentions) {
  if (!player) return '';
  mentions.add(player.id);
  return shortenName(player.name, rng);
}

function renderTemplate(tpl, ctx, rng, pack, state) {
  const mentions = ctx.mentions || new Set();
  const text = tpl.t.replace(TOKEN_RE, (_, tok) => {
    switch (tok) {
      case 'eu': return ctx.eu || '';
      case 'n1': return ctx.n1 ? displayName(ctx.n1, rng, mentions) : '';
      case 'n2': return ctx.n2 ? displayName(ctx.n2, rng, mentions) : '';
      case 'acuzator': return ctx.acuzator ? displayName(ctx.acuzator, rng, mentions) : '';
      case 'tinta': return ctx.tinta ? displayName(ctx.tinta, rng, mentions) : '';
      case 'mort': return ctx.mort || '';
      case 'morti': return ctx.morti || '';
      case 'vizitator': return ctx.vizitator ? displayName(ctx.vizitator, rng, mentions) : '';
      case 'vizitatori': return ctx.vizitatori || '';
      case 'rezultat': return ctx.rezultat || '';
      case 'rol': return ctx.rol || '';
      case 'lider': return ctx.lider ? displayName(ctx.lider, rng, mentions) : '';
      case 'vorbitor': return ctx.vorbitor ? displayName(ctx.vorbitor, rng, mentions) : '';
      case 'aliat': return ctx.aliat ? displayName(ctx.aliat, rng, mentions) : '';
      case 'salvat': return ctx.salvat || '';
      case 'ultimaTinta': return ctx.ultimaTinta || '';
      case 'ultimaActiune': return ctx.ultimaActiune || '';
      case 'inj': return pickSwear(pack, rng, state, {
        hard: !!(ctx && ctx.forceSwear),
        region: ctx && ctx.region,
      });
      default: return '';
    }
  }).replace(/\s+/g, ' ').trim();
  return { text, mentions: [...mentions] };
}

function lastSpeaker(state, bot) {
  const list = (state.chat && state.chat.public) || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const msg = list[i];
    if (msg.fromId && msg.fromId !== bot.id) {
      return state.players.find((p) => p.id === msg.fromId) || null;
    }
  }
  return null;
}

function pickFocusPlayer(state, bot, rng, leader, excludeFaction) {
  const cfg = (state && state._botChatCfg) || {};
  const noise = cfg.beliefNoise != null ? cfg.beliefNoise : 0.25;
  const persona = getPersona(bot);
  const day = state.dayNumber || 1;
  let stance = getStance(bot, day);
  if (stance && persona.contrarian > 0.4 && rng() < persona.contrarian * 0.35) {
    stance = null;
  }

  const resolve = (id) => {
    if (!id || id === bot.id) return null;
    const player = state.players.find((p) => p.id === id && p.alive);
    if (!player) return null;
    if (excludeFaction && player.faction === excludeFaction) return null;
    return player;
  };

  if (rng() >= noise) {
    const fromStance = stance && resolve(stance.targetId);
    if (fromStance) return fromStance;
    const topic = getTopic(state);
    const fromTopic = topic && resolve(topic.subjectId);
    if (fromTopic) return fromTopic;
    if (leader && leader.id !== bot.id) {
      if (!(excludeFaction && leader.faction === excludeFaction)) return leader;
    }
  }
  const names = pickNames(state, bot, rng, 1, { excludeFaction });
  return names[0] || null;
}

function needsSelfDefense(state, bot) {
  if (!state || !bot) return false;
  if (state.defenseTargetId === bot.id) return true;
  const leader = voteLeader(state);
  if (leader && leader.id === bot.id && state.phase !== 'defense') return true;
  if (wasAccusedToday(state, bot.id)) {
    const topic = getTopic(state);
    if (!topic || topic.subjectId === bot.id) return true;
  }
  return false;
}

function pickTalkBucket(bot, state, wave, ctx, rng) {
  const persona = getPersona(bot);
  const topic = getTopic(state);
  const stance = getStance(bot, state.dayNumber || 1);
  if (needsSelfDefense(state, bot)) return 'self_defend';
  if (wave === 0 && (ctx.mort || ctx.salvat || ctx.ultimaActiune)) return 'open';
  if (wave === 0 && !topic) return 'open';
  const clown = persona.archetype === 'clown' || bot.role === 'afon';
  if (clown && rng() < 0.10) return 'haos';
  if (wave === 1 && ctx.vorbitor && rng() < 0.2) return 'reply';
  if (stance && stance.kind === 'defend') return 'defend';
  if (stance && stance.kind === 'accuse') return wave === 2 ? 'pressure' : 'accuse';
  if (persona.archetype === 'lawyer' || persona.contrarian > 0.45) {
    if (topic && topic.kind === 'accuse') return 'defend';
  }
  if (topic && topic.kind === 'defend') return 'defend';
  if (topic && topic.kind === 'accuse') return wave === 2 ? 'pressure' : 'accuse';
  if (wave === 0) return 'open';
  if (wave === 2) return 'pressure';
  return 'accuse';
}

function pickAlly(state, bot, preferredId) {
  if (preferredId) {
    const chosen = state.players.find((p) => p.id === preferredId && p.alive);
    if (chosen) return chosen;
  }
  if (bot.faction === 'cartel') {
    const mate = state.players.find((p) => p.alive && p.faction === 'cartel' && p.id !== bot.id);
    if (mate) return mate;
  }
  const others = state.players.filter((p) => p.alive && p.id !== bot.id);
  others.sort((a, b) => (getBelief(bot, a.id).heat || 0) - (getBelief(bot, b.id).heat || 0));
  return others[0] || null;
}

function buildContext(state, bot, rng, trigger, opts = {}) {
  const excludeFaction = bot.faction === 'cartel' ? 'cartel' : null;
  const deaths = lastNightDeaths(state);
  const last = (bot.memory && bot.memory.lastNight) || {};
  const defenseMode = opts.mode === 'defense' || state.phase === 'defense';
  const nightTarget = last.targetId ? state.players.find((p) => p.id === last.targetId) : null;
  const defenseTarget = state.defenseTargetId
    ? state.players.find((p) => p.id === state.defenseTargetId)
    : null;
  const tinta = defenseMode && defenseTarget ? defenseTarget : nightTarget;
  const visitors = (last.visitorIds || [])
    .map((id) => state.players.find((p) => p.id === id))
    .filter(Boolean);
  const accuser = pickAccuser(state, bot.id);
  const leader = voteLeader(state);
  const selfDefense = needsSelfDefense(state, bot);
  let n1 = pickFocusPlayer(state, bot, rng, leader, excludeFaction);
  const extras = pickNames(state, bot, rng, 2, {
    excludeFaction,
    excludeIds: n1 ? [n1.id] : [],
  });
  if (!n1) n1 = extras.shift() || null;
  let rol = null;
  let claimId = null;
  if (bot.faction === 'cartel' || bot.role === 'afon' || bot.role === 'pirotehnist' || bot.role === 'solist') {
    claimId = pickClaimRole(state, rng);
    rol = ROLE_LABEL[claimId] || claimId;
  }
  const speakerId = trigger && trigger.speakerId;
  let vorbitor = speakerId
    ? state.players.find((p) => p.id === speakerId)
    : lastSpeaker(state, bot);
  if (trigger && vorbitor && vorbitor.id !== bot.id) {
    n1 = vorbitor;
  } else if (selfDefense && accuser && accuser.id !== bot.id) {
    n1 = accuser;
    if (!speakerId) vorbitor = accuser;
  }
  const aliat = pickAlly(state, bot, trigger && trigger.allyId);
  const saves = lastNightSaves(state);
  const actionDeath = (state.lastNightDeaths || []).find((d) => d && d.lastAction && (d.lastAction.clause || d.lastAction.text || d.lastAction.targetName));
  const lastAction = actionDeath && actionDeath.lastAction;
  return {
    eu: bot.name,
    n1: n1 || null,
    n2: extras[0] || extras[1] || null,
    acuzator: accuser && accuser.id !== bot.id ? accuser : null,
    tinta: tinta || null,
    mort: deaths[0] ? deaths[0].name : '',
    morti: deaths.map((d) => d.name).join(' și '),
    vizitator: visitors[0] || null,
    vizitatori: visitors.map((p) => p.name).join(', '),
    rezultat: last.result || '',
    rol,
    lider: leader && leader.id !== bot.id ? leader : null,
    vorbitor: vorbitor && vorbitor.id !== bot.id ? vorbitor : null,
    aliat: aliat && aliat.id !== bot.id ? aliat : null,
    salvat: saves[0] ? (saves[0].name || '') : '',
    ultimaTinta: lastAction ? (lastAction.targetName || '') : '',
    ultimaActiune: lastAction
      ? (lastAction.clause || lastAction.text || '')
      : '',
    claimId,
    mentions: new Set(),
    forceSwear: !!(trigger && trigger.forceSwear),
    region: getPersona(bot).region,
  };
}

function lastNightSaves(state) {
  if (state.lastNightSaves && state.lastNightSaves.length) return state.lastNightSaves;
  return (state.lastNightBulletin || [])
    .filter((event) => event && event.type === 'saved')
    .map((event) => ({ name: event.name || '', playerId: event.playerId }));
}

function preferDirectedLines(list, ctx, rng, chance = 0.75) {
  if (!list.length) return list;
  const directed = list.filter((tpl) => {
    const need = tpl.need || [];
    return need.includes('acuzator') || need.includes('vorbitor') || need.includes('n1');
  });
  if (!directed.length) return list;
  if (rng && rng() >= chance) return list;
  return directed;
}

function collectDefenseCandidates(pack, bot, ctx, state) {
  const def = pack.defense || {};
  const accused = !!(state && state.defenseTargetId === bot.id);
  const list = [];
  if (accused) {
    list.push(...(def.self || []));
    list.push(...((def.roles && def.roles[bot.role]) || []));
    if (pack.roles[bot.role] && pack.roles[bot.role].apara) {
      list.push(...pack.roles[bot.role].apara);
    }
    list.push(...(pack.general.apara || []));
  } else {
    list.push(...(def.attack || []));
    list.push(...(def.generic || []));
    list.push(...(pack.general.defend_other || []));
    list.push(...(pack.general.acuza || []));
  }
  return list.filter((tpl) => canFill(tpl, ctx));
}

function pushBucket(list, pack, bot, wave, ctx, bucket) {
  const g = pack.general;
  const rolePack = pack.roles[bot.role] || {};
  if (bucket === 'open') {
    const hasNews = !!(ctx.mort || ctx.salvat || ctx.ultimaActiune);
    if (ctx.salvat) list.push(...(g.salvare || []));
    if (ctx.ultimaActiune) list.push(...(g.ultima_actiune || []));
    if (ctx.mort) list.push(...(g.bocet || []));
    if (!hasNews) {
      list.push(...(g.deschidere || []));
      list.push(...(g.short || []));
      if (rolePack.filler) list.push(...rolePack.filler);
    } else {
      list.push(...(g.deschidere || []));
    }
    return;
  }
  if (bucket === 'accuse') {
    list.push(...(g.acuza || []));
    list.push(...(g.paranoia || []));
    if (wave === 2) list.push(...(g.presiune_vot || []));
    return;
  }
  if (bucket === 'defend') {
    list.push(...(g.defend_other || []));
    list.push(...(g.disagree || []));
    if (!ctx.acuzator) list.push(...(g.apara || []));
    return;
  }
  if (bucket === 'reply') {
    list.push(...(g.agree || []));
    list.push(...(g.disagree || []));
    list.push(...(g.question || []));
    return;
  }
  if (bucket === 'pressure') {
    list.push(...(g.presiune_vot || []));
    list.push(...(g.acuza || []));
    list.push(...(g.short || []));
    return;
  }
  if (bucket === 'haos') {
    list.push(...(g.haos || []));
    list.push(...(g.short || []));
    return;
  }
  if (bucket === 'self_defend') {
    list.push(...(g.apara || []));
  }
}

const NAME_NEEDS = new Set(['n1', 'n2', 'vorbitor', 'aliat', 'lider', 'acuzator']);

function needsPlayerName(tpl) {
  return (tpl.need || []).some((tok) => NAME_NEEDS.has(tok));
}

function needsTwoNames(tpl) {
  const need = tpl.need || [];
  return need.includes('n1') && need.includes('n2');
}

function preferContextLines(list, pack, ctx, rng, cfg, bucket) {
  if (!list.length) return list;
  const contextNeed = new Set([
    'mort', 'morti', 'salvat', 'ultimaTinta', 'ultimaActiune',
    'rezultat', 'tinta', 'vizitator', 'vizitatori',
  ]);
  const withContext = list.filter((tpl) => (tpl.need || []).some((tok) => contextNeed.has(tok)));
  const hasNews = !!(ctx.salvat || ctx.mort || ctx.ultimaActiune);
  if (withContext.length && (bucket === 'open' || hasNews)) {
    if (rng() < 0.8) return withContext;
  }
  const mentionChance = cfg && cfg.mentionChance != null ? cfg.mentionChance : 0.72;
  if (rng() < mentionChance) {
    const named = list.filter((tpl) => needsPlayerName(tpl) || (tpl.need || []).some((tok) => contextNeed.has(tok)));
    if (named.length) {
      const one = named.filter((tpl) => !needsTwoNames(tpl));
      return one.length ? one : named;
    }
  }
  return list;
}

function collectCandidates(pack, bot, wave, ctx, lying, state, rng) {
  const rolePack = pack.roles[bot.role] || {};
  const list = [];
  const accused = !!ctx.acuzator;
  if (accused && rolePack.apara) list.push(...rolePack.apara);
  if (accused && pack.general.apara) list.push(...pack.general.apara);
  if (hasRealInfo(bot) && !lying && rolePack.info) list.push(...rolePack.info);
  if (lying && rolePack.lie) list.push(...rolePack.lie);

  const bucket = pickTalkBucket(bot, state || {}, wave, ctx, rng || (() => 0.5));
  pushBucket(list, pack, bot, wave, ctx, bucket);
  if (bucket !== 'haos' && bucket !== 'open' && rng && rng() < 0.08) {
    list.push(...(pack.general.haos || []));
  }
  let filled = list.filter((tpl) => canFill(tpl, ctx));
  if (!filled.length) {
    const fallback = [];
    if (wave === 0) {
      fallback.push(...(pack.general.deschidere || []), ...(pack.general.short || []));
    } else if (wave === 1) {
      fallback.push(...(pack.general.acuza || []), ...(pack.general.question || []));
    } else {
      fallback.push(...(pack.general.presiune_vot || []), ...(pack.general.short || []));
    }
    if (rolePack.filler) fallback.push(...rolePack.filler);
    filled = fallback.filter((tpl) => canFill(tpl, ctx));
  }
  const cfg = (state && state._botChatCfg) || {};
  if (bucket === 'self_defend') {
    return preferDirectedLines(filled, ctx, rng || (() => 0), 0.75);
  }
  return preferContextLines(filled, pack, ctx, rng || (() => 0.5), cfg, bucket);
}

function collectReactionCandidates(pack, trigger, ctx) {
  const g = pack.general;
  const list = [];
  const kind = trigger && trigger.kind;
  if (kind === 'insulted') {
    if (trigger.forceSwear) {
      list.push(...(g.swear_back || []));
    } else {
      list.push(...(g.scold || []), ...(g.swear_back || []));
    }
  } else if (kind === 'accused') {
    list.push(...(g.apara || []), ...(g.swear_back || []));
  } else if (kind === 'ally_accused' || kind === 'disagree') {
    list.push(...(g.defend_other || []), ...(g.disagree || []), ...(g.apara || []));
  } else if (kind === 'join_swear') {
    list.push(...(g.react_swear || []), ...(g.swear_back || []));
  } else if (kind === 'scold') {
    list.push(...(g.scold || []));
  } else if (kind === 'agreed_with_me' || kind === 'defended') {
    list.push(...(g.agree || []), ...(g.short || []));
  } else if (kind === 'laugh') {
    list.push(...(g.haos || []), ...(g.short || []));
  } else if (kind === 'addressed') {
    list.push(...(g.question || []), ...(g.agree || []), ...(g.short || []), ...(g.scold || []));
  } else {
    list.push(...(g.short || []), ...(g.haos || []));
  }
  let filled = list.filter((tpl) => canFill(tpl, ctx));
  if (ctx.vorbitor) {
    const directed = filled.filter((tpl) => (tpl.need || []).includes('vorbitor'));
    if (directed.length) filled = directed;
  }
  return filled;
}

function maybeBotLine(state, bot, rng, config, wave, opts = {}) {
  if (!bot || !bot.isBot || !bot.alive) return null;
  ensurePlayerMemory(bot);
  if (!opts.force && rng() >= chatChance(bot, state, config)) return null;

  const pack = loadChatPack();
  const cfg = (config && config.botChat) || {};
  if (config && config.botChat) state._botChatCfg = config.botChat;
  const lieChance = cfg.lieChance != null ? cfg.lieChance : 0.28;
  const lying = hasRealInfo(bot) && rng() < lieChance;
  const ctx = buildContext(state, bot, rng, opts.trigger, opts);
  const trigger = opts.trigger;
  const insulted = trigger && trigger.kind === 'insulted';
  let candidates;
  if (trigger) {
    candidates = collectReactionCandidates(pack, trigger, ctx);
    if (insulted && trigger.forceSwear) {
      const withInj = candidates.filter((tpl) => tokensIn(tpl.t).includes('inj'));
      if (withInj.length) candidates = withInj;
    }
  } else if (opts.mode === 'defense' || wave === 'defense') {
    candidates = collectDefenseCandidates(pack, bot, ctx, state);
    if (state.defenseTargetId === bot.id && ctx.acuzator) {
      candidates = preferDirectedLines(candidates, ctx, rng, 1);
    }
  } else {
    candidates = collectCandidates(pack, bot, wave, ctx, lying, state, rng);
  }
  const onStand = state.defenseTargetId === bot.id;
  if (!candidates.length) {
    if (onStand) {
      candidates = ((pack.defense || {}).self || []).filter((tpl) => canFill(tpl, ctx));
    } else {
      candidates = (pack.general.haos || []).filter((tpl) => canFill(tpl, ctx));
    }
  }
  if (!insulted && !onStand && !ctx.mort && !ctx.salvat && !ctx.ultimaActiune
    && getPersona(bot).sloppiness > 0.7 && pack.general.short) {
    const shorts = pack.general.short.filter((tpl) => canFill(tpl, ctx) && !needsPlayerName(tpl));
    if (shorts.length && rng() < 0.15) candidates = candidates.concat(shorts);
  }
  const region = getPersona(bot).region;
  const pool = preferRegion(candidates, region, rng);
  const tpl = insulted
    ? pickUnusedTemplate(pool, rng, state)
    : pick(pool, rng);
  if (!tpl) return null;
  const rendered = renderTemplate(tpl, ctx, rng, pack, state);
  if (insulted && trigger.forceSwear && rendered.text && !hasSwear(rendered.text)
    && !tokensIn(tpl.t).includes('inj')) {
    const inj = pickSwear(pack, rng, state, { hard: true });
    if (inj) rendered.text = `${inj} ${rendered.text}`.trim();
  }
  if (!rendered.text || /\{[a-z0-9_]+\}/i.test(rendered.text)) return null;
  const protect = [];
  for (const id of rendered.mentions) {
    const named = state.players.find((p) => p.id === id);
    if (named) {
      protect.push(named.name);
      protect.push(String(named.name).trim().split(/\s+/)[0]);
    }
  }
  const text = applyStyle(rendered.text, getPersona(bot), rng, {
    styleChance: cfg.styleChance,
    protect,
  });
  if (!text || /\{[a-z0-9_]+\}/i.test(text)) return null;
  if (ctx.claimId && ctx.rol && text.includes(ctx.rol)) {
    ensureBotMemory(state).claims.push({
      playerId: bot.id,
      role: ctx.claimId,
      day: state.dayNumber,
    });
  }
  return {
    channel: 'public',
    from: bot.name,
    fromId: bot.id,
    fromBot: true,
    text,
    mentions: rendered.mentions,
    at: Date.now(),
  };
}

function runBotChatWave(state, rng, config, waveIndex) {
  loadChatPack();
  ensureBotMemory(state).wave = waveIndex;
  const messages = [];
  for (const bot of state.players) {
    if (!bot.isBot || !bot.alive) continue;
    const msg = maybeBotLine(state, bot, rng, config, waveIndex);
    if (!msg) continue;
    pushChat(state, msg);
    noteChat(state, msg);
    messages.push(msg);
  }
  return messages;
}

function unknownTokensInPack(pack) {
  const unknown = [];
  const scan = (list, where) => {
    for (const tpl of list) {
      for (const tok of tokensIn(tpl.t)) {
        if (!KNOWN_TOKENS.has(tok)) unknown.push(`${where}:{${tok}}`);
      }
    }
  };
  for (const [cat, list] of Object.entries(pack.general)) scan(list, cat);
  for (const [id, groups] of Object.entries(pack.roles)) {
    for (const [group, list] of Object.entries(groups)) scan(list, `${id}.${group}`);
  }
  if (pack.defense) {
    scan(pack.defense.generic || [], 'defense.generic');
    scan(pack.defense.self || [], 'defense.self');
    scan(pack.defense.attack || [], 'defense.attack');
    for (const [id, list] of Object.entries(pack.defense.roles || {})) {
      scan(list, `defense.${id}`);
    }
  }
  return unknown;
}

module.exports = {
  loadChatPack,
  validateTemplates,
  chatChance,
  hasRealInfo,
  maybeBotLine,
  runBotChatWave,
  collectReactionCandidates,
  collectCandidates,
  renderTemplate,
  buildContext,
  pickFocusPlayer,
  pickTalkBucket,
  needsSelfDefense,
  collectDefenseCandidates,
  pickSwear,
  preferRegion,
  KNOWN_TOKENS,
  unknownTokensInPack,
  CLAIMABLE,
};
