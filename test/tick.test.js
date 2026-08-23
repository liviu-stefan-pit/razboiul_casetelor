'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const configJson = require('../config/game_config.json');
const { createGameState, joinPlayer } = require('../src/gameState');
const { ZERO_ANNOUNCE } = require('../src/announce');
const { tick, nextDueAt, beginLive, normalizeCtx } = require('../src/tick');

function shortConfig() {
  return {
    ...configJson,
    nightDurationSec: 2,
    dayDurationSec: 2,
    defenseDurationSec: 1,
    botVoteWindowSec: 0.5,
    announce: ZERO_ANNOUNCE,
  };
}

describe('tick scheduler', () => {
  it('completes night and day when ticked at endsAt, without setTimeout', () => {
    const config = shortConfig();
    const state = createGameState(config);
    joinPlayer(state, { name: 'Gigel Sinteză', socketId: 'h' });
    const ctx = normalizeCtx(state, 10_000, { config, rng: () => 0.35, effects: [] });
    const started = beginLive(state, ctx, { rng: ctx.rng });
    assert.equal(started.ok, true);
    assert.equal(state.phase, 'night');
    assert.ok(state.endsAt);
    assert.ok(Array.isArray(state.schedule));

    const nightEnd = state.endsAt;
    tick(state, nightEnd - 1, ctx);
    assert.equal(state.phase, 'night');

    tick(state, nightEnd, ctx);
    assert.notEqual(state.phase, 'night');
    assert.ok(state.phase === 'day' || state.phase === 'gameover' || state.phase === 'announce');
  });

  it('is idempotent at the same now', () => {
    const config = shortConfig();
    const state = createGameState(config);
    joinPlayer(state, { name: 'Gigel Sinteză', socketId: 'h' });
    const ctx = normalizeCtx(state, 20_000, { config, rng: () => 0.4, effects: [] });
    beginLive(state, ctx, { rng: ctx.rng });
    const due = state.endsAt;
    tick(state, due, ctx);
    const phase = state.phase;
    const endsAt = state.endsAt;
    const scheduleLen = (state.schedule || []).length;
    ctx.effects = [];
    tick(state, due, ctx);
    assert.equal(state.phase, phase);
    assert.equal(state.endsAt, endsAt);
    assert.equal((state.schedule || []).length, scheduleLen);
  });

  it('survives a JSON round-trip and still ticks', () => {
    const config = shortConfig();
    const state = createGameState(config);
    state.roomCode = 'TEST';
    joinPlayer(state, { name: 'Gigel Sinteză', socketId: 'h' });
    const ctx = normalizeCtx(state, 30_000, { config, rng: () => 0.2, effects: [] });
    beginLive(state, ctx, { rng: ctx.rng });
    const raw = JSON.parse(JSON.stringify(state));
    assert.ok(!raw.tvSockets);
    assert.ok(Array.isArray(raw.tvIds));
    assert.ok(Array.isArray(raw.schedule));
    const restored = raw;
    const nightEnd = restored.endsAt;
    const ctx2 = normalizeCtx(restored, nightEnd, { config, rng: () => 0.2, effects: [] });
    tick(restored, nightEnd, ctx2);
    assert.notEqual(restored.phase, 'night');
    assert.ok(nextDueAt(restored) == null || nextDueAt(restored) >= nightEnd);
  });
});
