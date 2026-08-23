'use strict';

function createMemoryStore() {
  const rooms = new Map();
  const locks = new Map();

  function load(code) {
    if (!code) return null;
    return rooms.get(String(code).toUpperCase()) || null;
  }

  function save(code, state) {
    rooms.set(String(code).toUpperCase(), state);
    return state;
  }

  function has(code) {
    return rooms.has(String(code).toUpperCase());
  }

  function list() {
    return [...rooms.keys()];
  }

  function remove(code) {
    rooms.delete(String(code).toUpperCase());
  }

  async function withLock(code, fn) {
    const key = String(code).toUpperCase();
    const prev = locks.get(key) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => { release = resolve; });
    locks.set(key, prev.then(() => current));
    await prev.catch(() => {});
    try {
      const state = load(key);
      const result = await fn(state);
      return result;
    } finally {
      release();
      if (locks.get(key) === current) locks.delete(key);
    }
  }

  return { load, save, has, list, remove, withLock };
}

module.exports = { createMemoryStore };
