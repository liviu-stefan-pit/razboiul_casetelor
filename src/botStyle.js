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
  const parts = text.split(/[.!?]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1 && rng() < 0.6) return parts[0];
  const words = text.split(/\s+/);
  if (words.length > 6) return words.slice(0, 3 + Math.floor(rng() * 3)).join(' ');
  return text;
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
  const styleChance = opts.styleChance != null ? opts.styleChance : 0.35;
  if (rng() > sloppiness * styleChance * 1.5) return raw;

  const held = placeholders(raw, opts.protect || []);
  let out = held.text;
  const roll = rng();
  if (roll < 0.3) out = dropDiacritics(out);
  else if (roll < 0.5) out = shorten(out, rng);
  else if (roll < 0.7) out = typo(out, rng);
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
