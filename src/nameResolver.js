'use strict';

const STOP = new Set(['de', 'la', 'din', 'cel', 'cea', 'lui', 'cu', 'si', 'al', 'a', 'ai', 'ale', 'pe', 'un', 'o']);

function fold(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ș|ş/g, 's')
    .replace(/ț|ţ/g, 't')
    .replace(/sh/g, 's')
    .replace(/t[sz]/g, 't');
}

function splitWords(folded) {
  return folded
    .replace(/[-']/g, ' ')
    .split(/[^a-z0-9]+/)
    .map((w) => w.trim())
    .filter((w) => w && !STOP.has(w));
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) row[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return row[b.length];
}

function nameParts(name) {
  const folded = fold(name);
  const rawWords = folded.split(/\s+/).filter(Boolean);
  const prenume = [];
  const scena = [];
  const extras = [];

  for (let i = 0; i < rawWords.length; i++) {
    const word = rawWords[i];
    if (STOP.has(word)) continue;
    const pieces = word.split('-').filter(Boolean);
    const joined = pieces.join('');
    if (prenume.length === 0) {
      prenume.push(joined);
      if (pieces.length > 1) prenume.push(...pieces);
    } else {
      scena.push(joined);
      if (pieces.length > 1) scena.push(...pieces);
    }
  }

  const full = splitWords(folded).join('');
  if (full) extras.push(full);
  return {
    prenume: [...new Set(prenume.filter(Boolean))],
    scena: [...new Set(scena.filter(Boolean))],
    extras: [...new Set(extras.filter(Boolean))],
  };
}

function buildNameIndex(players) {
  const tokenMap = new Map(); // token -> [{ id, weight }]
  const byId = new Map();

  function addToken(token, playerId, weight) {
    if (!token) return;
    if (!tokenMap.has(token)) tokenMap.set(token, []);
    const list = tokenMap.get(token);
    const existing = list.find((x) => x.id === playerId);
    if (existing) {
      if (weight > existing.weight) existing.weight = weight;
    } else {
      list.push({ id: playerId, weight });
    }
  }

  for (const player of players || []) {
    if (!player || !player.id || !player.name) continue;
    const parts = nameParts(player.name);
    byId.set(player.id, { player, parts });
    for (const tok of parts.prenume) {
      for (const form of vocativeVariants(tok)) addToken(form, player.id, 1);
    }
    for (const tok of parts.scena) {
      for (const form of vocativeVariants(tok)) addToken(form, player.id, 0.5);
    }
    for (const tok of parts.extras) addToken(tok, player.id, 2);
  }

  return { tokenMap, byId, players: players.slice() };
}

function detectPolarity(text) {
  const { classifyIntent, polarityFromIntent } = require('./chatIntent');
  return polarityFromIntent(classifyIntent(text).intent);
}

const VOCATIVE_SUFFIXES = ['oaica', 'ilor', 'ului', 'ule', 'ul', 'le'];

function stripVocative(token) {
  const word = String(token || '');
  for (const suf of VOCATIVE_SUFFIXES) {
    if (word.length - suf.length >= 3 && word.endsWith(suf)) {
      return word.slice(0, -suf.length);
    }
  }
  if (word.length >= 4 && word.endsWith('o')) {
    return `${word.slice(0, -1)}a`;
  }
  return null;
}

function vocativeVariants(token) {
  const word = String(token || '');
  const out = [word];
  if (word.length < 3) return out;
  out.push(`${word}ule`, `${word}le`);
  if (word.endsWith('a') && word.length >= 4) out.push(`${word.slice(0, -1)}o`);
  if (word.endsWith('u')) out.push(`${word}le`);
  return [...new Set(out)];
}

function lookupToken(index, token) {
  if (index.tokenMap.has(token)) return index.tokenMap.get(token);
  const stripped = stripVocative(token);
  if (stripped && index.tokenMap.has(stripped)) return index.tokenMap.get(stripped);
  if (token.length < 4) return [];
  const fuzzy = [];
  for (const [key, list] of index.tokenMap) {
    if (key.length < 4) continue;
    if (Math.abs(key.length - token.length) > 1) continue;
    if (levenshtein(key, token) === 1) fuzzy.push(...list);
  }
  return fuzzy;
}

function resolveMentions(text, players, opts = {}) {
  const index = opts.index || buildNameIndex(players);
  const folded = fold(text);
  const tokens = splitWords(folded);
  const scores = new Map();

  function bump(id, weight) {
    scores.set(id, (scores.get(id) || 0) + weight);
  }

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.length <= 2) continue;
    const hits = lookupToken(index, tok);
    for (const hit of hits) bump(hit.id, hit.weight);

    if (i + 1 < tokens.length) {
      const pair = tok + tokens[i + 1];
      const pairHits = lookupToken(index, pair);
      for (const hit of pairHits) bump(hit.id, hit.weight);
    }
  }

  const onlyAlive = opts.onlyAlive !== false;
  const results = [];
  for (const [id, weight] of scores) {
    const entry = index.byId.get(id);
    if (!entry) continue;
    if (onlyAlive && entry.player.alive === false) continue;
    results.push({
      id,
      name: entry.player.name,
      weight,
      alive: entry.player.alive !== false,
    });
  }

  // If a token was ambiguous and one candidate is dead, the alive filter already
  // dropped them so the living one keeps the full bump from that token.
  results.sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name, 'ro'));
  return results;
}

function asciiName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ș|ş/g, 's')
    .replace(/ț|ţ/g, 't');
}

function mentionAliases(name) {
  const raw = String(name || '').trim();
  if (!raw) return [];
  const aliases = [];
  function add(value) {
    const text = String(value || '').trim();
    if (!text || aliases.includes(text)) return;
    aliases.push(text);
    const ascii = asciiName(text);
    if (ascii && ascii !== text && !aliases.includes(ascii)) aliases.push(ascii);
  }
  add(raw);
  const words = raw.split(/\s+/).filter(Boolean);
  if (words[0]) add(words[0]);
  const stage = words.filter((word) => !STOP.has(fold(word))).slice(1).join(' ');
  if (stage) add(stage);
  return aliases;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMentionRanges(text, players, mentionIds) {
  const src = String(text || '');
  if (!src) return [];
  const want = mentionIds && mentionIds.length ? new Set(mentionIds) : null;
  const aliases = [];
  for (const player of players || []) {
    if (!player || !player.name) continue;
    if (want && !want.has(player.id)) continue;
    const list = player.mentionAliases && player.mentionAliases.length
      ? player.mentionAliases
      : mentionAliases(player.name);
    for (const alias of list) {
      if (alias) aliases.push(alias);
    }
  }
  aliases.sort((a, b) => b.length - a.length || a.localeCompare(b, 'ro'));
  const taken = new Array(src.length).fill(false);
  const ranges = [];
  for (const alias of aliases) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${escapeRegExp(alias)})(?=[^\\p{L}\\p{N}]|$)`, 'giu');
    let match;
    while ((match = re.exec(src))) {
      const start = match[1] ? match.index + match[1].length : match.index;
      const end = start + match[2].length;
      let overlap = false;
      for (let i = start; i < end; i++) {
        if (taken[i]) {
          overlap = true;
          break;
        }
      }
      if (overlap) continue;
      for (let i = start; i < end; i++) taken[i] = true;
      ranges.push({ start, end });
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}

function stripDiacritics(name) {
  return fold(name);
}

function shortenName(name, rng) {
  const roll = rng();
  const parts = nameParts(name);
  const first = parts.prenume[0];
  const stage = parts.scena[0];
  if (roll < 0.4) return name;
  if (roll < 0.75 && first) {
    // Restore original capitalization from the real name's first word.
    return String(name).trim().split(/\s+/)[0];
  }
  if (roll < 0.9 && stage) {
    const words = String(name).trim().split(/\s+/).filter((w) => !STOP.has(fold(w)));
    return words.slice(1).join(' ') || name;
  }
  return stripDiacritics(name);
}

module.exports = {
  fold,
  splitWords,
  stripVocative,
  vocativeVariants,
  levenshtein,
  nameParts,
  buildNameIndex,
  detectPolarity,
  resolveMentions,
  mentionAliases,
  findMentionRanges,
  shortenName,
  stripDiacritics,
};
