'use strict';

const fs = require('fs');
const path = require('path');
const { formatRoleLabel } = require('./roles');
const { deathCauseLabel, killedByList } = require('./rulesCopy');

const PACK_PATH = path.join(__dirname, '..', 'config', 'announce_lines.json');
const TOKEN_RE = /\{(name|prev|role|cause)\}/g;
const KNOWN_TOKENS = new Set(['name', 'prev', 'role', 'cause']);

const ZERO_ANNOUNCE = Object.freeze({
  accusedSec: 0,
  retargetSec: 0,
  judgmentSec: 0,
  morningSec: 0,
  nightfallSec: 0,
  finalSec: 0,
  extraDeathSec: 0,
});

const DEFAULT_SECS = Object.freeze({
  accused: 4,
  retarget: 4,
  lynch: 5,
  no_lynch: 5,
  morning: 5,
  nightfall: 3,
  final: 6,
});

function causeLabel(cause) {
  const entry = deathCauseLabel(cause);
  return (entry && entry.themed) || cause || '';
}

const SIMPLE_KINDS = ['accused', 'retarget', 'lynch', 'no_lynch', 'nightfall', 'final'];
const MORNING_CAUSES = ['mafia', 'sk', 'ignite', 'none', 'saved'];

let cached = null;

function tokensIn(text) {
  return [...String(text || '').matchAll(TOKEN_RE)].map((m) => m[1]);
}

function requireBucket(bucket, where) {
  if (!bucket || !Array.isArray(bucket.titles) || bucket.titles.length === 0) {
    throw new Error(`announce_lines: empty titles in ${where}`);
  }
  if (!Array.isArray(bucket.lines) || bucket.lines.length === 0) {
    throw new Error(`announce_lines: empty lines in ${where}`);
  }
  const unknown = [];
  for (const text of bucket.titles.concat(bucket.lines)) {
    for (const tok of tokensIn(text)) {
      if (!KNOWN_TOKENS.has(tok)) unknown.push(`${where}: {${tok}}`);
    }
  }
  if (unknown.length) {
    throw new Error(`announce_lines: unknown tokens: ${unknown.join(', ')}`);
  }
  return bucket;
}

function validatePack(pack) {
  if (!pack || typeof pack !== 'object') {
    throw new Error('announce_lines: pack missing');
  }
  for (const kind of SIMPLE_KINDS) {
    requireBucket(pack[kind], kind);
  }
  if (!pack.morning || typeof pack.morning !== 'object') {
    throw new Error('announce_lines: morning missing');
  }
  for (const cause of MORNING_CAUSES) {
    requireBucket(pack.morning[cause], `morning.${cause}`);
  }
  return pack;
}

function loadPack() {
  if (cached) return cached;
  const raw = JSON.parse(fs.readFileSync(PACK_PATH, 'utf8'));
  cached = validatePack(raw);
  return cached;
}

function pick(list, rng) {
  if (!list || !list.length) return '';
  const fn = typeof rng === 'function' ? rng : Math.random;
  return list[Math.floor(fn() * list.length) % list.length];
}

function fillTokens(text, tokens) {
  return String(text || '').replace(TOKEN_RE, (_, key) => {
    const value = tokens[key];
    return value == null ? '' : String(value);
  });
}

function pickFrom(bucket, rng) {
  return {
    title: pick(bucket.titles, rng),
    line: pick(bucket.lines, rng),
  };
}

function subjectTokens(subject) {
  const roleName = subject.roleName || (subject.role ? formatRoleLabel(subject.role) : '');
  return {
    name: subject.name || '',
    prev: '',
    role: roleName,
    cause: causeLabel(subject.cause),
  };
}

function publicLastAction(action) {
  if (!action) return null;
  if (typeof action === 'string') return { text: action };
  const text = action.text || '';
  if (!text && !action.targetName) return null;
  return {
    text,
    targetName: action.targetName || '',
    role: action.role || null,
    clause: action.clause || '',
  };
}

function isSavedSubject(subject) {
  return !!(subject && (subject.kind === 'saved' || subject.cause === 'saved'));
}

function morningBucketKey(subject) {
  if (isSavedSubject(subject)) return 'saved';
  return (subject && subject.cause) || 'mafia';
}

function publicSubjects(kind, subjects) {
  const reveal = kind === 'lynch' || kind === 'morning';
  return (subjects || []).map((s) => {
    const saved = isSavedSubject(s);
    const out = {
      id: s.id || null,
      name: s.name || '',
      cause: s.cause || null,
    };
    if (saved) {
      out.kind = 'saved';
      out.saved = true;
      return out;
    }
    if (reveal) {
      out.killedBy = killedByList(s.causes || [s.cause]);
      if (s.role) {
        out.role = s.role;
        out.roleName = s.roleName || formatRoleLabel(s.role);
      }
      const lastAction = publicLastAction(s.lastAction);
      if (lastAction) out.lastAction = lastAction;
    }
    return out;
  });
}

/**
 * Build a synced announcement payload. Roles only appear on lynch / morning.
 * @param {string} kind
 * @param {{ name?: string, prev?: string, role?: string, cause?: string, subjects?: object[], tally?: object[] }} ctx
 * @param {function} [rng]
 */
function buildAnnouncement(kind, ctx = {}, rng = Math.random) {
  const pack = loadPack();
  const subjects = ctx.subjects || [];
  const first = subjects[0] || {};
  const tokens = {
    name: ctx.name || first.name || '',
    prev: ctx.prev || '',
    role: ctx.role || first.roleName || (first.role ? formatRoleLabel(first.role) : ''),
    cause: causeLabel(ctx.cause || first.cause),
  };

  let title = '';
  let line = '';

  if (kind === 'morning') {
    if (subjects.length === 0) {
      const picked = pickFrom(pack.morning.none, rng);
      title = fillTokens(picked.title, tokens);
      line = fillTokens(picked.line, tokens);
    } else {
      const firstKey = morningBucketKey(first);
      const firstBucket = pack.morning[firstKey] || pack.morning.mafia;
      title = fillTokens(pickFrom(firstBucket, rng).title, subjectTokens(first));
      line = subjects.map((subject) => {
        const bucket = pack.morning[morningBucketKey(subject)] || pack.morning.mafia;
        return fillTokens(pickFrom(bucket, rng).line, subjectTokens(subject));
      }).join(' ');
    }
  } else {
    const bucket = pack[kind];
    if (!bucket) throw new Error(`announce: unknown kind ${kind}`);
    const picked = pickFrom(bucket, rng);
    title = fillTokens(picked.title, tokens);
    line = fillTokens(picked.line, tokens);
  }

  const payload = {
    kind,
    title,
    line,
    prevName: ctx.prev || null,
    subjects: publicSubjects(kind, subjects),
    tally: Array.isArray(ctx.tally) ? ctx.tally.map((row) => ({
      id: row.id || null,
      name: row.name || '',
      count: Number(row.count) || 0,
      accused: !!row.accused,
    })) : [],
  };
  if (ctx.winners) payload.winners = ctx.winners.slice();
  if (ctx.winLabels) payload.winLabels = ctx.winLabels;
  if (ctx.reason) payload.reason = ctx.reason;
  if (ctx.reasonText) payload.reasonText = ctx.reasonText;
  return payload;
}

function announceDurationMs(kind, config, extraDeaths = 0) {
  const block = (config && config.announce) || {};
  const key = kind === 'lynch' || kind === 'no_lynch' ? 'judgmentSec' : `${kind}Sec`;
  let sec = block[key];
  if (sec == null) sec = DEFAULT_SECS[kind] != null ? DEFAULT_SECS[kind] : 4;
  const n = Number(sec);
  let ms = (Number.isFinite(n) ? Math.max(0, n) : 0) * 1000;
  if (kind === 'morning' && extraDeaths > 0) {
    const extra = block.extraDeathSec != null ? Number(block.extraDeathSec) : 1.5;
    ms += (Number.isFinite(extra) ? Math.max(0, extra) : 0) * extraDeaths * 1000;
  }
  return ms;
}

function extraMorningDeaths(subjects) {
  return Math.max(0, (subjects || []).length - 1);
}

module.exports = {
  ZERO_ANNOUNCE,
  loadPack,
  validatePack,
  buildAnnouncement,
  announceDurationMs,
  extraMorningDeaths,
  fillTokens,
  causeLabel,
};
