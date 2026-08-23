'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const configJson = require('../config/game_config.json');
const { createGameState, joinPlayer, hasNightAction } = require('../src/gameState');
const { createPhaseRuntime } = require('../src/phaseMachine');
const { ZERO_ANNOUNCE } = require('../src/announce');
const { buildPlayerView, buildTvView } = require('../src/socketHandlers');

function leakedLivingSecrets(view) {
  if (!view || !view.you || !view.you.alive || view.phase === 'gameover') return [];
  const leaks = [];
  for (const p of view.players) {
    if (p.id === view.you.id) continue;
    if (!p.alive) continue;
    const teammate = view.you.faction === 'cartel' && p.faction === 'cartel';
    if (teammate) continue;
    if (Object.prototype.hasOwnProperty.call(p, 'role') || Object.prototype.hasOwnProperty.call(p, 'faction')) {
      leaks.push({ name: p.name, role: p.role, faction: p.faction });
    }
  }
  return leaks;
}

function firstOtherAlive(state, human) {
  const other = state.players.find((p) => p.alive && p.id !== human.id);
  return other ? other.id : null;
}

function nightPayload(state, human) {
  if (!human.alive || !hasNightAction(human)) return null;
  if (human.role === 'pirotehnist') {
    const targetId = firstOtherAlive(state, human);
    return targetId ? { action: 'douse', targetId } : { action: 'ignite' };
  }
  const targetId = firstOtherAlive(state, human);
  if (!targetId) return null;
  return { targetId };
}

describe('playthrough 1 om + 19 boți', () => {
  it('termină un meci fără restart, fără scurgeri de roluri, spectatorul vede tot', async () => {
    const config = {
      ...configJson,
      nightDurationSec: 0.25,
      dayDurationSec: 0.4,
      defenseDurationSec: 0.2,
      botVoteWindowSec: 0.15,
      announce: ZERO_ANNOUNCE,
    };
    const state = createGameState(config);
    const joined = joinPlayer(state, {
      name: 'Gigel Sinteză',
      socketId: 'human-socket',
    });
    assert.equal(joined.ok, true);
    const humanId = joined.player.id;
    const views = [];
    let spectatorSawAll = false;

    const runtime = createPhaseRuntime(state, config, {
      onBroadcast() {
        const v = buildPlayerView(state, humanId);
        if (!v) return;
        views.push({ phase: v.phase, alive: v.you.alive });
        const leaks = leakedLivingSecrets(v);
        assert.deepEqual(leaks, [], `scurgere de roluri în ${v.phase}: ${JSON.stringify(leaks)}`);
        if (!v.you.alive && v.phase !== 'lobby') {
          const missing = v.players.filter((p) => !p.role);
          assert.equal(missing.length, 0, 'spectatorul trebuie să vadă toate rolurile');
          assert.equal(v.players.length, 20);
          spectatorSawAll = true;
        }
        if (state.phase !== 'gameover') {
          const tv = buildTvView(state, { joinUrl: '', qrDataUrl: '', ip: '127.0.0.1', port: 3000 });
          for (const p of tv.players) {
            if (p.alive) {
              assert.equal(p.role, undefined, 'TV-ul nu trebuie să vadă roluri vii');
            }
          }
        }
      },
    });

    const started = runtime.begin({ seed: 19800823 });
    assert.equal(started.ok, true);
    assert.equal(state.players.length, 20);
    assert.equal(state.players.filter((p) => !p.isBot).length, 1);

    const deadline = Date.now() + 55_000;
    while (state.phase !== 'gameover') {
      if (Date.now() > deadline) {
        runtime.destroy();
        throw new Error(`meciul nu s-a terminat (fază=${state.phase}, zi=${state.dayNumber})`);
      }
      const human = state.players.find((p) => p.id === humanId);
      if (state.phase === 'night' && human.alive && !state.nightActions[human.id]) {
        if (hasNightAction(human)) {
          const payload = nightPayload(state, human);
          if (payload) {
            const err = runtime.submitNightAction(humanId, payload);
            assert.equal(err, null, err);
          }
        } else {
          const err = runtime.submitNightAction(humanId, { action: 'wait' });
          assert.equal(err, null, err);
        }
      }
      const still = state.players.find((p) => p.id === humanId);
      if (state.phase === 'day' && still.alive && !state.votes[humanId]) {
        const targetId = firstOtherAlive(state, still);
        if (targetId) {
          const err = runtime.submitVote(humanId, targetId);
          assert.equal(err, null, err);
        }
      }
      await new Promise((r) => setTimeout(r, 25));
    }

    runtime.destroy();
    assert.equal(state.phase, 'gameover');
    assert.ok(Array.isArray(state.winners));
    const finalView = buildPlayerView(state, humanId);
    assert.equal(finalView.phase, 'gameover');
    assert.equal(finalView.players.length, 20);
    for (const p of finalView.players) {
      assert.ok(p.role, `rol lipsă la final pentru ${p.name}`);
    }
    assert.ok(views.some((v) => v.phase === 'night'));
    assert.ok(views.some((v) => v.phase === 'day') || finalView.winners.length > 0);

    const died = views.some((v) => v.alive === false);
    if (died) assert.equal(spectatorSawAll, true);

    const resync = buildPlayerView(state, humanId);
    assert.deepEqual(resync.winners, finalView.winners);
    assert.equal(resync.you.id, humanId);
  });

  it('noaptea nu sare până umanul fără acțiune confirmă; apoi trece imediat', async () => {
    const config = {
      ...configJson,
      nightDurationSec: 2,
      dayDurationSec: 8,
      defenseDurationSec: 0.3,
      botVoteWindowSec: 1,
      announce: ZERO_ANNOUNCE,
    };
    const state = createGameState(config);
    const joined = joinPlayer(state, {
      name: 'Gigel Sinteză',
      socketId: 'human-socket-2',
    });
    assert.equal(joined.ok, true);
    const humanId = joined.player.id;
    const runtime = createPhaseRuntime(state, config, {});
    const started = runtime.begin({ seed: 7 });
    assert.equal(started.ok, true);
    assert.equal(state.phase, 'night');
    const human = state.players.find((p) => p.id === humanId);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(state.phase, 'night', 'noaptea nu sare imediat doar pentru că boții au acționat');
    if (hasNightAction(human)) {
      const payload = nightPayload(state, human);
      assert.equal(runtime.submitNightAction(humanId, payload), null);
    } else {
      assert.equal(runtime.submitNightAction(humanId, { action: 'wait' }), null);
    }
    assert.notEqual(state.phase, 'night', 'după ce umanul e gata, noaptea se încheie');
    runtime.destroy();
  });
});
