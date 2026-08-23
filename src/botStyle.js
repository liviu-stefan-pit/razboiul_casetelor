'use strict';

const { fold } = require('./nameResolver');

function placeholders(text, protect) {
  let out = text;
  const map = [];
  const names = (protect || []).filter(Boolean).sort((a, b) => b.length - a.length);
  names.forEach((name, i) => {
    const key = `\u0000N${i}\u0000`;
    if (out.includes(name)) {
      out = out.split(name).join(key);
      map.push({ key, name });
    }
  });
  return { text: out, map };
}

function restore(text, map) {
  let out = text;
  for (const item of map) out = out.split(item.key).join(item.name);
  return out;
}

function dropDiacritics(text) {
  return fold(text);
}

function shorten(text, rng) {
  const parts = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1 && rng() < 0.7) return parts[0];
  return text;
}

function drunkTrail(text, rng) {
  const raw = String(text || '').trim();
  if (!raw) return raw;
  if (raw.endsWith('...')) return raw;
  if (rng() < 0.55) return `${raw.replace(/[.!]+$/, '')}...`;
  return raw;
}

function typo(text, rng) {
  const chars = [...text];
  if (chars.length < 4) return text;
  const start = Math.max(1, Math.floor(rng() * (chars.length - 2)));
  if (rng() < 0.5 && start + 1 < chars.length && chars[start] !== '\u0000') {
    const tmp = chars[start];
    chars[start] = chars[start + 1];
    chars[start + 1] = tmp;
  } else {
    chars.splice(start, 1);
  }
  return chars.join('');
}

function stripPunct(text) {
  return text.replace(/[.,;:!?]/g, '').toLowerCase();
}

function applyStyle(text, persona, rng, opts = {}) {
  const raw = String(text || '').trim();
  if (!raw) return raw;
  const sloppiness = persona && persona.sloppiness != null ? persona.sloppiness : 0.3;
  const drunkness = persona && persona.drunkness != null ? persona.drunkness : 0.35;
  const styleChance = opts.styleChance != null ? opts.styleChance : 0.28;
  if (rng() > sloppiness * styleChance * 1.4) {
    if (drunkness > 0.62 && rng() < drunkness * 0.18) return drunkTrail(raw, rng);
    return raw;
  }

  const held = placeholders(raw, opts.protect || []);
  let out = held.text;
  const roll = rng();
  if (roll < 0.28) out = dropDiacritics(out);
  else if (roll < 0.48) out = shorten(out, rng);
  else if (roll < 0.72) out = typo(out, rng);
  else if (drunkness > 0.5 && roll < 0.86) out = drunkTrail(out, rng);
  else out = stripPunct(out);

  out = restore(out, held.map).replace(/\s+/g, ' ').trim();
  if (!out || /\{[a-z0-9_]+\}/i.test(out)) return raw;
  const protect = opts.protect || [];
  const lost = protect.some((name) => name && raw.includes(name) && !out.includes(name));
  if (lost) return raw;
  return out;
}

module.exports = {
  applyStyle,
  dropDiacritics,
  shorten,
  typo,
};
