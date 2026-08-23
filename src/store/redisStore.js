'use strict';

const IDLE_TTL_SEC = 6 * 60 * 60;
const GAMEOVER_TTL_SEC = 60 * 60;
const LOCK_MS = 5000;
const LOCK_RETRIES = 8;
const LOCK_WAIT_MS = 40;

function redisConfig(env = process.env) {
  return {
    url: env.UPSTASH_REDIS_REST_URL || '',
    token: env.UPSTASH_REDIS_REST_TOKEN || '',
  };
}

function roomKey(code) {
  return `room:${String(code).toUpperCase()}`;
}

function lockKey(code) {
  return `lock:${String(code).toUpperCase()}`;
}

function ttlFor(state) {
  if (state && state.phase === 'gameover') return GAMEOVER_TTL_SEC;
  return IDLE_TTL_SEC;
}

function createRedisStore(opts = {}) {
  const url = (opts.url || redisConfig().url).replace(/\/$/, '');
  const token = opts.token || redisConfig().token;
  const fetchFn = opts.fetch || globalThis.fetch;

  async function command(args) {
    if (!url || !token) {
      throw new Error('Upstash Redis is not configured.');
    }
    const res = await fetchFn(`${url}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Upstash error ${res.status}: ${text}`);
    }
    const body = await res.json();
    return body.result;
  }

  async function load(code) {
    const raw = await command(['GET', roomKey(code)]);
    if (raw == null) return null;
    if (typeof raw === 'string') return JSON.parse(raw);
    return raw;
  }

  async function save(code, state) {
    const json = JSON.stringify(state);
    await command(['SET', roomKey(code), json, 'EX', String(ttlFor(state))]);
    return state;
  }

  async function acquireLock(code) {
    for (let i = 0; i < LOCK_RETRIES; i++) {
      const got = await command(['SET', lockKey(code), '1', 'NX', 'PX', String(LOCK_MS)]);
      if (got === 'OK') return true;
      await new Promise((r) => setTimeout(r, LOCK_WAIT_MS * (i + 1)));
    }
    return false;
  }

  async function releaseLock(code) {
    try {
      await command(['DEL', lockKey(code)]);
    } catch {
      /* lock expires on its own */
    }
  }

  async function withLock(code, fn) {
    const locked = await acquireLock(code);
    if (!locked) throw new Error('Sala e ocupată. Încearcă din nou.');
    try {
      const state = await load(code);
      return await fn(state);
    } finally {
      await releaseLock(code);
    }
  }

  return { load, save, withLock, command };
}

module.exports = {
  createRedisStore,
  redisConfig,
  IDLE_TTL_SEC,
  GAMEOVER_TTL_SEC,
};
