'use strict';

const crypto = require('crypto');
const { createGameState } = require('./gameState');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LEN = 4;
const MAX_ATTEMPTS = 40;

function randomCode(rng) {
  let out = '';
  if (typeof rng === 'function') {
    for (let i = 0; i < CODE_LEN; i++) {
      out += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
    }
    return out;
  }
  const bytes = crypto.randomBytes(CODE_LEN);
  for (let i = 0; i < CODE_LEN; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function normalizeCode(raw) {
  if (raw == null) return '';
  return String(raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
}

function isValidCode(code) {
  if (!code || code.length !== CODE_LEN) return false;
  for (const ch of code) {
    if (!CODE_ALPHABET.includes(ch)) return false;
  }
  return true;
}

function mintToken() {
  return crypto.randomBytes(16).toString('hex');
}

function createRoomRecord(config, opts = {}) {
  const state = createGameState(config);
  const code = opts.code || randomCode(opts.rng);
  const hostToken = opts.hostToken || mintToken();
  state.roomCode = code;
  state.hostToken = hostToken;
  return { code, hostToken, state };
}

async function createRoom(store, config, opts = {}) {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const code = opts.code || randomCode(opts.rng);
    const existing = await Promise.resolve(
      store.has ? store.has(code) : store.load(code),
    );
    if (existing) continue;
    const record = createRoomRecord(config, { ...opts, code });
    await Promise.resolve(store.save(code, record.state));
    return { ok: true, code: record.code, hostToken: record.hostToken, state: record.state };
  }
  return { ok: false, message: 'Nu s-a putut genera un cod de sală.' };
}

function getRoom(store, code) {
  const normalized = normalizeCode(code);
  if (!isValidCode(normalized)) return null;
  return store.load(normalized);
}

function listRooms(store) {
  if (typeof store.list === 'function') return store.list();
  return [];
}

module.exports = {
  CODE_ALPHABET,
  CODE_LEN,
  randomCode,
  normalizeCode,
  isValidCode,
  mintToken,
  createRoomRecord,
  createRoom,
  getRoom,
  listRooms,
};
