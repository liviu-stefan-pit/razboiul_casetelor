'use strict';

const botLines = require('../config/bot_lines.json');
const { getRole } = require('./roles');
const { shuffle } = require('./roleAssignment');
const { tallyVotes } = require('./dayResolver');
const { pushChat } = require('./gameState');

function pick(list, rng) {
  if (!list || list.length === 0) return null;
  return list[Math.floor(rng() * list.length)];
}

function randomValidTarget(state, actor, rng, opts = {}) {
  const meta = getRole(actor.role);
  let candidates = state.players.filter((p) => p.alive);
  if (!meta || meta.canTargetSelf === false) {
    candidates = candidates.filter((p) => p.id !== actor.id);
  }
  if (actor.role === 'rocker' && actor.selfProtectedLastNight) {
    candidates = candidates.filter((p) => p.id !== actor.id);
  }
  if (opts.excludeFaction) {
    const filtered = candidates.filter((p) => p.faction !== opts.excludeFaction);
    if (filtered.length) candidates = filtered;
  }
  if (opts.excludeIds) {
    const skip = new Set(opts.excludeIds);
    const filtered = candidates.filter((p) => !skip.has(p.id));
    if (filtered.length) candidates = filtered;
  }
  return pick(candidates, rng);
}

function choosePyroAction(state, actor, rng) {
  const alive = state.players.filter((p) => p.alive);
  const dousedOthers = alive.filter((p) => p.doused && p.id !== actor.id);
  if (dousedOthers.length >= 2 || (dousedOthers.length >= 1 && alive.length <= 6)) {
    return { action: 'ignite' };
  }
  const undoused = alive.filter((p) => p.id !== actor.id && !p.doused);
  const pool = undoused.length ? undoused : alive.filter((p) => p.id !== actor.id);
  if (!pool.length) return { action: 'ignite' };
  const target = pick(pool, rng);
  return { action: 'douse', targetId: target.id };
}

function chooseNightAction(state, actor, rng, { mafiaTarget } = {}) {
  const meta = getRole(actor.role);
  if (!meta || !meta.nightAction) return null;

  if (actor.faction === 'cartel' && actor.role !== 'bisnitar' && mafiaTarget) {
    const target = state.players.find((p) => p.id === mafiaTarget);
    const canSelf = meta.canTargetSelf !== false;
    if (target && target.alive && (target.id !== actor.id || canSelf)) {
      return { targetId: mafiaTarget };
    }
  }

  if (actor.role === 'pirotehnist') {
    return choosePyroAction(state, actor, rng);
  }

  const target = randomValidTarget(state, actor, rng, {
    excludeFaction: meta.nightAction === 'mafia_kill' ? 'cartel' : null,
  });
  if (!target) return {};
  return { targetId: target.id };
}

function followGodfatherTarget(state, targetId) {
  if (!targetId) return;
  for (const player of state.players) {
    if (!player.isBot || !player.alive || player.faction !== 'cartel') continue;
    if (player.role === 'bisnitar') continue;
    const meta = getRole(player.role);
    if (!meta || !meta.nightAction) continue;
    state.nightActions[player.id] = { targetId };
  }
}

function applyBotNightActions(state, rng) {
  const gf = state.players.find((p) => p.role === 'bisnitar');
  let mafiaTarget = null;

  if (gf && gf.alive && state.nightActions[gf.id] && state.nightActions[gf.id].targetId) {
    mafiaTarget = state.nightActions[gf.id].targetId;
  } else if (gf && gf.alive && gf.isBot) {
    const action = chooseNightAction(state, gf, rng, { mafiaTarget: null });
    if (action) {
      state.nightActions[gf.id] = action;
      mafiaTarget = action.targetId || null;
    }
  }

  for (const bot of state.players) {
    if (!bot.isBot || !bot.alive) continue;
    if (bot.role === 'bisnitar') continue;
    const action = chooseNightAction(state, bot, rng, { mafiaTarget });
    if (action) state.nightActions[bot.id] = action;
  }
}

function pickChatCategory(state, rng) {
  if (state.lastNightDeaths && state.lastNightDeaths.length > 0) return 'D';
  return pick(['A', 'B', 'C'], rng);
}

function applyBotDayChat(state, rng, config = {}) {
  const chance = config.botChatChance != null ? config.botChatChance : 0.3;
  const messages = [];
  const now = Date.now();
  for (const bot of state.players) {
    if (!bot.isBot || !bot.alive) continue;
    if (rng() >= chance) continue;
    const category = pickChatCategory(state, rng);
    const lines = botLines[category] || botLines.C;
    const text = pick(lines, rng);
    if (!text) continue;
    const msg = {
      channel: 'public',
      from: bot.name,
      fromId: bot.id,
      text,
      at: now,
    };
    pushChat(state, msg);
    messages.push(msg);
  }
  return messages;
}

function voteLeaderId(state) {
  const counts = tallyVotes(state, state.votes || {});
  let max = 0;
  const leaders = [];
  for (const [id, count] of Object.entries(counts)) {
    if (count > max) {
      max = count;
      leaders.length = 0;
      leaders.push(id);
    } else if (count === max) {
      leaders.push(id);
    }
  }
  if (leaders.length === 1 && max > 0) return leaders[0];
  return null;
}

function applyBotVotes(state, rng) {
  const bots = shuffle(state.players.filter((p) => p.isBot && p.alive), rng);
  for (const bot of bots) {
    const roll = rng();
    if (roll < 0.1) continue;
    const others = state.players.filter((p) => p.alive && p.id !== bot.id);
    if (others.length === 0) continue;
    if (roll < 0.7) {
      const leader = voteLeaderId(state);
      if (leader && leader !== bot.id) {
        const living = state.players.find((p) => p.id === leader && p.alive);
        if (living) {
          state.votes[bot.id] = leader;
          continue;
        }
      }
    }
    const target = pick(others, rng);
    if (target) state.votes[bot.id] = target.id;
  }
}

module.exports = {
  chooseNightAction,
  applyBotNightActions,
  applyBotDayChat,
  applyBotVotes,
  followGodfatherTarget,
  voteLeaderId,
};
