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
  lastAccuser,
  pickNames,
} = require('./botMemory');
const { pushChat } = require('./gameState');
const { getPersona } = require('./botPersona');
const { getBelief } = require('./botBelief');
const { applyStyle } = require('./botStyle');

const ROOT = path.join(__dirname, '..', 'config', 'bot_chat');
const TOKEN_RE = /\{([a-z0-9_]+)\}/gi;
const KNOWN_TOKENS = new Set([
  'eu', 'n1', 'n2', 'acuzator', 'tinta', 'mort', 'morti',
  'vizitator', 'vizitatori', 'rezultat', 'rol', 'lider', 'inj',
  'vorbitor', 'aliat',
]);

const CLAIMABLE = ['sunetist', 'rocker', 'paznic', 'detector', 'chitarist', 'grupista', 'cenzor'];
const ROLE_LABEL = {
  sunetist: 'Sunetistul',
  rocker: 'Rockerul',
  grupista: 'Grupista',
  cenzor: 'Cenzorul',
  paznic: 'Paznicul',
  detector: 'Detectorul',
  chitarist: 'Chitarist',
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
      'vorbitor', 'aliat'].includes(tok)) {
      need.add(tok);
    }
  }
  return { t: text, need: [...need] };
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
  if (swearCount < 250) throw new Error(`swears.json has only ${swearCount} swears`);
  if (generalCount < 240) throw new Error(`general.json has only ${generalCount} templates`);
  for (const role of ROLES) {
    const groups = pack.roles[role.id];
    if (!groups) throw new Error(`missing config/bot_chat/roles/${role.id}.json`);
    const n = Object.values(groups).reduce((c, a) => c + a.length, 0);
    if (n < 40) throw new Error(`role ${role.id} has only ${n} templates`);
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
  cached = validateTemplates({ swears, general, roles });
  return cached;
}

function pick(list, rng) {
  if (!list || !list.length) return null;
  return list[Math.floor(rng() * list.length)];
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
  if (LOW_TALK.has(bot.role)) chance = cfg.townChance != null ? cfg.townChance : 0.25;
  else if (bot.role === 'afon') chance = cfg.jesterChance != null ? cfg.jesterChance : 0.45;
  else if (hasRealInfo(bot)) chance = cfg.infoChance != null ? cfg.infoChance : 0.5;
  else if (bot.faction === 'cartel') chance = cfg.mafiaChance != null ? cfg.mafiaChance : 0.35;
  else chance = cfg.mafiaChance != null ? cfg.mafiaChance : 0.35;
  if (wasAccusedToday(state, bot.id)) {
    chance = Math.min(1, chance + (cfg.accusedBoost != null ? cfg.accusedBoost : 0.35));
  }
  const talk = getPersona(bot).talkativeness;
  return Math.min(1, chance * (0.55 + 0.45 * talk));
}

function voteLeader(state) {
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

function pickSwear(pack, rng) {
  const cats = Object.keys(pack.swears);
  const cat = pick(cats, rng);
  return pick(pack.swears[cat], rng) || '';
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
  }
  return true;
}

function displayName(player, rng, mentions) {
  if (!player) return '';
  mentions.add(player.id);
  return shortenName(player.name, rng);
}

function renderTemplate(tpl, ctx, rng, pack) {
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
      case 'inj': return pickSwear(pack, rng);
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

function buildContext(state, bot, rng, trigger) {
  const excludeFaction = bot.faction === 'cartel' ? 'cartel' : null;
  const names = pickNames(state, bot, rng, 2, { excludeFaction });
  const deaths = lastNightDeaths(state);
  const last = (bot.memory && bot.memory.lastNight) || {};
  const tinta = last.targetId ? state.players.find((p) => p.id === last.targetId) : null;
  const visitors = (last.visitorIds || [])
    .map((id) => state.players.find((p) => p.id === id))
    .filter(Boolean);
  const accuser = lastAccuser(state, bot.id);
  const leader = voteLeader(state);
  let rol = null;
  let claimId = null;
  if (bot.faction === 'cartel' || bot.role === 'afon' || bot.role === 'pirotehnist' || bot.role === 'solist') {
    claimId = pickClaimRole(state, rng);
    rol = ROLE_LABEL[claimId] || claimId;
  }
  const speakerId = trigger && trigger.speakerId;
  const vorbitor = speakerId
    ? state.players.find((p) => p.id === speakerId)
    : lastSpeaker(state, bot);
  const aliat = pickAlly(state, bot, trigger && trigger.allyId);
  return {
    eu: bot.name,
    n1: names[0] || null,
    n2: names[1] || null,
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
    claimId,
    mentions: new Set(),
  };
}

function collectCandidates(pack, bot, wave, ctx, lying) {
  const rolePack = pack.roles[bot.role] || {};
  const list = [];
  const accused = !!ctx.acuzator;
  if (accused && rolePack.apara) list.push(...rolePack.apara);
  if (accused && pack.general.apara) list.push(...pack.general.apara);
  if (hasRealInfo(bot) && !lying && rolePack.info) list.push(...rolePack.info);
  if (lying && rolePack.lie) list.push(...rolePack.lie);
  if (rolePack.filler) list.push(...rolePack.filler);

  if (wave === 0) {
    list.push(...(pack.general.deschidere || []));
    if (ctx.mort) list.push(...(pack.general.bocet || []));
    list.push(...(pack.general.short || []));
  } else if (wave === 1) {
    list.push(...(pack.general.acuza || []));
    list.push(...(pack.general.paranoia || []));
    if (!accused) list.push(...(pack.general.apara || []), ...(pack.general.defend_other || []));
    list.push(...(pack.general.haos || []));
    list.push(...(pack.general.agree || []));
    list.push(...(pack.general.disagree || []));
    list.push(...(pack.general.question || []));
  } else {
    list.push(...(pack.general.presiune_vot || []));
    list.push(...(pack.general.acuza || []));
    list.push(...(pack.general.short || []));
    list.push(...(pack.general.question || []));
  }
  return list.filter((tpl) => canFill(tpl, ctx));
}

function collectReactionCandidates(pack, trigger, ctx) {
  const g = pack.general;
  const list = [];
  const kind = trigger && trigger.kind;
  if (kind === 'insulted') {
    list.push(...(g.swear_back || []), ...(g.apara || []));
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
  } else {
    list.push(...(g.short || []), ...(g.haos || []));
  }
  return list.filter((tpl) => canFill(tpl, ctx));
}

function maybeBotLine(state, bot, rng, config, wave, opts = {}) {
  if (!bot || !bot.isBot || !bot.alive) return null;
  ensurePlayerMemory(bot);
  if (!opts.force && rng() >= chatChance(bot, state, config)) return null;

  const pack = loadChatPack();
  const cfg = (config && config.botChat) || {};
  const lieChance = cfg.lieChance != null ? cfg.lieChance : 0.28;
  const lying = hasRealInfo(bot) && rng() < lieChance;
  const ctx = buildContext(state, bot, rng, opts.trigger);
  let candidates = opts.trigger
    ? collectReactionCandidates(pack, opts.trigger, ctx)
    : collectCandidates(pack, bot, wave, ctx, lying);
  if (!candidates.length) {
    candidates = (pack.general.haos || []).filter((tpl) => canFill(tpl, ctx));
  }
  if (getPersona(bot).sloppiness > 0.5 && pack.general.short) {
    candidates = candidates.concat(pack.general.short.filter((tpl) => canFill(tpl, ctx)));
  }
  const tpl = pick(candidates, rng);
  if (!tpl) return null;
  const rendered = renderTemplate(tpl, ctx, rng, pack);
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
  renderTemplate,
  KNOWN_TOKENS,
  unknownTokensInPack,
  CLAIMABLE,
};
