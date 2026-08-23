'use strict';

const ARCHETYPES = {
  hothead: {
    talkativeness: 0.75,
    delayBias: 0.15,
    aggression: 0.85,
    loyalty: 0.35,
    sloppiness: 0.55,
    contrarian: 0.4,
  },
  sheep: {
    talkativeness: 0.45,
    delayBias: 0.45,
    aggression: 0.2,
    loyalty: 0.75,
    sloppiness: 0.3,
    contrarian: 0.1,
  },
  lurker: {
    talkativeness: 0.2,
    delayBias: 0.85,
    aggression: 0.15,
    loyalty: 0.4,
    sloppiness: 0.45,
    contrarian: 0.2,
  },
  lawyer: {
    talkativeness: 0.65,
    delayBias: 0.4,
    aggression: 0.15,
    loyalty: 0.7,
    sloppiness: 0.1,
    contrarian: 0.25,
  },
  clown: {
    talkativeness: 0.7,
    delayBias: 0.25,
    aggression: 0.35,
    loyalty: 0.3,
    sloppiness: 0.6,
    contrarian: 0.55,
  },
  paranoid: {
    talkativeness: 0.6,
    delayBias: 0.35,
    aggression: 0.5,
    loyalty: 0.35,
    sloppiness: 0.35,
    contrarian: 0.45,
  },
  quiet: {
    talkativeness: 0.3,
    delayBias: 0.7,
    aggression: 0.2,
    loyalty: 0.55,
    sloppiness: 0.25,
    contrarian: 0.15,
  },
};

const ARCHETYPE_KEYS = Object.keys(ARCHETYPES);

const REGIONS = {
  moldova_ro: {
    label: 'moldovean',
    talk: 'io, măi, păi — Moldova din România',
  },
  basarabia: {
    label: 'basarabean',
    talk: 'băi, da da, ce tu — de peste Prut',
  },
  ardeal: {
    label: 'ardelean',
    talk: 'no, tăt, măi — Ardeal',
  },
  sud: {
    label: 'sudist',
    talk: 'bă, mă, bre — Muntenia / Oltenia',
  },
};

const REGION_KEYS = Object.keys(REGIONS);

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function regionFromName(name) {
  const s = String(name || '');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return REGION_KEYS[Math.abs(h) % REGION_KEYS.length];
}

function jitter(base, rng) {
  return clamp01(base + (rng() - 0.5) * 0.2);
}

function defaultPersona() {
  return {
    archetype: 'sheep',
    region: 'sud',
    talkativeness: 0.5,
    delayBias: 0.4,
    aggression: 0.35,
    loyalty: 0.45,
    sloppiness: 0.3,
    contrarian: 0.2,
    drunkness: 0.4,
  };
}

function assignPersona(player, rng = Math.random) {
  const key = ARCHETYPE_KEYS[Math.floor(rng() * ARCHETYPE_KEYS.length)];
  const base = ARCHETYPES[key];
  player.persona = {
    archetype: key,
    region: regionFromName(player && player.name),
    talkativeness: jitter(base.talkativeness, rng),
    delayBias: jitter(base.delayBias, rng),
    aggression: jitter(base.aggression, rng),
    loyalty: jitter(base.loyalty, rng),
    sloppiness: jitter(base.sloppiness, rng),
    contrarian: jitter(base.contrarian, rng),
    drunkness: clamp01(0.28 + rng() * 0.55),
  };
  return player.persona;
}

function getPersona(player) {
  return (player && player.persona) || defaultPersona();
}

function assignAllPersonas(state, rng = Math.random) {
  for (const player of state.players || []) {
    if (!player.persona) assignPersona(player, rng);
  }
}

module.exports = {
  ARCHETYPES,
  REGIONS,
  REGION_KEYS,
  assignPersona,
  assignAllPersonas,
  getPersona,
  defaultPersona,
  regionFromName,
};
