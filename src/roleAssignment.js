'use strict';

const { getRole, getRoleDeck } = require('./roles');

function toSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomFn(seed) {
  if (typeof seed === 'function') return seed;
  if (seed === undefined || seed === null) {
    return Math.random;
  }
  return mulberry32(toSeed(seed));
}

function shuffle(list, seed) {
  const rng = randomFn(seed);
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Deals the deck for `mode` (festival = 20, concert_mic = 10).
 * Optional seed makes the shuffle reproducible.
 * Does not mutate the input players; returns new player objects.
 * Deck length must match players.length.
 */
function assignRoles(players, seed, mode) {
  const deck = shuffle(getRoleDeck(mode), seed);
  if (deck.length !== players.length) {
    throw new Error(
      `Role deck length (${deck.length}) does not match player count (${players.length})`,
    );
  }
  return players.map((player, index) => {
    const roleId = deck[index];
    const meta = getRole(roleId);
    return {
      ...player,
      role: roleId,
      faction: meta.faction,
    };
  });
}

module.exports = {
  assignRoles,
  shuffle,
  randomFn,
  mulberry32,
  toSeed,
};
