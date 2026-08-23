'use strict';

const { getRole } = require('./roles');
const { shuffle } = require('./roleAssignment');
const { tallyVotes, peekLynchTarget } = require('./dayResolver');
const { runBotChatWave, maybeBotLine } = require('./botChat');
const { pushChat, isBotControlled } = require('./gameState');
const { noteChat, suspicionScore, weightedPick, lastAccuser } = require('./botMemory');
const { pickBeliefTarget } = require('./botBelief');
const { getPersona } = require('./botPersona');
const { runReactionsSync } = require('./botReact');
const { resetDefenseSwings, planDefenseVoteSwings, applyVoteSwing } = require('./defenseVotes');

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

function beliefNoise(state) {
  const cfg = state && state._botChatCfg;
  if (cfg && cfg.beliefNoise != null) return cfg.beliefNoise;
  return 0.25;
}

function validCandidates(state, actor, opts = {}) {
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
  if (opts.uninvestigated) {
    const knowledge = (actor.memory && actor.memory.knowledge) || {};
    const fresh = candidates.filter((p) => p.id !== actor.id && !knowledge[p.id]);
    if (fresh.length) candidates = fresh;
  }
  return candidates;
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
  const target = pickBeliefTarget(state, actor, pool, rng, 'town', beliefNoise(state)) || pick(pool, rng);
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

  let noise = beliefNoise(state);
  if (state.gameMode === 'concert_mic') {
    if (actor.faction === 'cartel') noise = Math.max(noise, 0.4);
    else if (actor.role === 'sunetist' || actor.role === 'paznic' || actor.role === 'grupista') {
      noise = Math.min(noise, 0.12);
    }
  }
  let kind = 'heat';
  const opts = {
    excludeFaction: meta.nightAction === 'mafia_kill' ? 'cartel' : null,
  };
  if (actor.role === 'sunetist' || actor.role === 'detector') {
    kind = 'heat';
    opts.uninvestigated = true;
    if (actor.role === 'sunetist' && state.gameMode === 'concert_mic' && rng() < 0.4) {
      const guilty = validCandidates(state, actor, opts).filter((p) =>
        p.faction === 'cartel' && p.role !== 'bisnitar');
      if (guilty.length) {
        return { targetId: guilty[Math.floor(rng() * guilty.length)].id };
      }
    }
  } else if (actor.role === 'rocker') {
    kind = 'protect';
    if (state.gameMode === 'concert_mic' && mafiaTarget && rng() < 0.6) {
      const same = mafiaTarget === actor.id;
      if (!same || (meta.canTargetSelf && !actor.selfProtectedLastNight)) {
        return { targetId: mafiaTarget };
      }
    }
    const accused = lastAccuser(state, actor.id);
    if (accused && meta.canTargetSelf && !actor.selfProtectedLastNight && rng() < 0.4) {
      return { targetId: actor.id };
    }
  } else if (actor.role === 'grupista') {
    kind = 'cartel';
  } else if (actor.role === 'paznic') {
    kind = 'heat';
    if (state.gameMode === 'concert_mic' && mafiaTarget && rng() < 0.48) {
      return { targetId: mafiaTarget };
    }
  } else if (meta.nightAction === 'mafia_kill') {
    kind = 'town';
    opts.excludeFaction = 'cartel';
  } else if (actor.role === 'solist') {
    kind = 'heat';
    const accuser = lastAccuser(state, actor.id);
    if (accuser && accuser.alive && accuser.id !== actor.id && rng() < 0.6) {
      return { targetId: accuser.id };
    }
  }

  const candidates = validCandidates(state, actor, opts);
  const target = pickBeliefTarget(state, actor, candidates, rng, kind, noise)
    || randomValidTarget(state, actor, rng, opts);
  if (!target) return {};
  return { targetId: target.id };
}

function followGodfatherTarget(state, targetId) {
  if (!targetId) return;
  for (const player of state.players) {
    if (!isBotControlled(player) || !player.alive || player.faction !== 'cartel') continue;
    if (player.role === 'bisnitar') continue;
    const meta = getRole(player.role);
    if (!meta || !meta.nightAction) continue;
    state.nightActions[player.id] = { targetId };
  }
}

function applyBotNightActions(state, rng, config, opts = {}) {
  if (config && config.botChat) state._botChatCfg = config.botChat;
  const onlyIds = opts.onlyIds || null;
  const allow = (p) => {
    if (!p || !p.alive || !isBotControlled(p)) return false;
    if (onlyIds && !onlyIds.has(p.id)) return false;
    return true;
  };
  const gf = state.players.find((p) => p.role === 'bisnitar');
  let mafiaTarget = null;

  if (gf && gf.alive && state.nightActions[gf.id] && state.nightActions[gf.id].targetId) {
    mafiaTarget = state.nightActions[gf.id].targetId;
  } else if (gf && allow(gf)) {
    const action = chooseNightAction(state, gf, rng, { mafiaTarget: null });
    if (action) {
      state.nightActions[gf.id] = action;
      mafiaTarget = action.targetId || null;
    }
  }

  for (const bot of state.players) {
    if (!allow(bot)) continue;
    if (bot.role === 'bisnitar') continue;
    if (state.nightActions[bot.id]) continue;
    const action = chooseNightAction(state, bot, rng, { mafiaTarget });
    if (action) state.nightActions[bot.id] = action;
  }
}

function applyBotDayChat(state, rng, config = {}, waveIndex = 0) {
  const messages = runBotChatWave(state, rng, config, waveIndex);
  const extra = runReactionsSync(state, messages, rng, config);
  return messages.concat(extra);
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

/**
 * Festival keeps the Phase 4.5–4.7 vote mix.
 * Concert mic (3 Cartel / 6 town, no SK) was ~90% Cartel with that mix;
 * town uses night info harder and Cartel piles on less.
 */
function voteKnobs(state) {
  if (state && state.gameMode === 'concert_mic') {
    return {
      pileOn: 0.64,
      cartelPileOn: 0,
      cartelAvoid: 0,
      suspicionWeight: 0.72,
      infoBeatsPileOn: true,
      smartTown: true,
      townCaucus: true,
    };
  }
  return {
    pileOn: 0.6,
    cartelPileOn: 0.6,
    cartelAvoid: 0.3,
    suspicionWeight: 0.15,
    infoBeatsPileOn: false,
    smartTown: false,
    townCaucus: false,
  };
}

function concertMicTownCaucusTarget(state, rng) {
  const alive = state.players.filter((p) => p.alive);
  const townBots = alive.filter((p) => p.isBot && p.faction === 'brigada');
  if (!townBots.length) return null;
  const knowledge = {};
  for (const bot of townBots) {
    Object.assign(knowledge, (bot.memory && bot.memory.knowledge) || {});
  }
  const marked = alive.filter((p) =>
    knowledge[p.id] === 'suspect' || knowledge[p.id] === 'debusolat');
  if (marked.length === 1) return marked[0];
  if (marked.length > 1) return marked[Math.floor(rng() * marked.length)];
  const scored = [];
  for (const p of alive) {
    if (knowledge[p.id] === 'cinstit') continue;
    let score = 0;
    let voters = 0;
    for (const bot of townBots) {
      if (p.id === bot.id) continue;
      score += suspicionScore(state, bot, p);
      voters += 1;
    }
    scored.push({ player: p, avg: voters ? score / voters : 0 });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.avg - a.avg);
  const top = scored[0].avg;
  const tied = scored.filter((row) => Math.abs(row.avg - top) < 0.2);
  return tied[Math.floor(rng() * tied.length)].player;
}

function applyBotVotes(state, rng, opts = {}) {
  const knobs = voteKnobs(state);
  const caucus = knobs.townCaucus ? concertMicTownCaucusTarget(state, rng) : null;
  const onlyIds = opts.onlyIds || null;
  const bots = shuffle(state.players.filter((p) => {
    if (!p.alive || !isBotControlled(p)) return false;
    if (onlyIds && !onlyIds.has(p.id)) return false;
    if (state.votes[p.id]) return false;
    return true;
  }), rng);
  for (const bot of bots) {
    const roll = rng();
    if (!opts.force && roll < 0.1) continue;
    let others = state.players.filter((p) => p.alive && p.id !== bot.id);
    if (others.length === 0) continue;
    const knowledge = (bot.memory && bot.memory.knowledge) || {};
    const persona = getPersona(bot);
    if (caucus && bot.faction === 'brigada' && caucus.id !== bot.id && caucus.alive && rng() < 0.82) {
      state.votes[bot.id] = caucus.id;
      continue;
    }
    if (knobs.infoBeatsPileOn && bot.faction === 'brigada') {
      const marked = others.find((p) =>
        knowledge[p.id] === 'suspect' || knowledge[p.id] === 'debusolat');
      if (marked) {
        state.votes[bot.id] = marked.id;
        continue;
      }
    }
    const pileOn = bot.faction === 'cartel' ? knobs.cartelPileOn : knobs.pileOn;
    if (roll < 0.1 + pileOn && rng() >= persona.contrarian * 0.5) {
      const leader = voteLeaderId(state);
      if (leader && leader !== bot.id && knowledge[leader] !== 'cinstit') {
        const living = others.find((p) => p.id === leader);
        if (living) {
          state.votes[bot.id] = leader;
          continue;
        }
      }
    }
    if (bot.faction === 'cartel' && rng() < knobs.cartelAvoid) {
      const nonCartel = others.filter((p) => p.faction !== 'cartel');
      if (nonCartel.length) others = nonCartel;
    }
    const dumbTown = !knobs.smartTown
      && (bot.role === 'chitarist' || bot.role === 'cenzor' || bot.role === 'trombonist');
    const weights = others.map((p) => {
      if (knowledge[p.id] === 'cinstit') return 0.1;
      if (knowledge[p.id] === 'suspect' || knowledge[p.id] === 'debusolat') return 5;
      if (dumbTown) return 1;
      return 1 + suspicionScore(state, bot, p) * knobs.suspicionWeight;
    });
    const target = weightedPick(others, weights, rng);
    if (target) state.votes[bot.id] = target.id;
  }
}

function applyDefenseChat(state, rng, config = {}) {
  const first = peekLynchTarget(state, state.votes);
  if (!first) return [];
  state.phase = 'defense';
  state.defenseTargetId = first.id;
  if (!Array.isArray(state.defenseHistory)) state.defenseHistory = [];
  if (!state.defenseHistory.includes(first.id)) state.defenseHistory.push(first.id);
  if (!(state.defenseRetargets >= 1)) resetDefenseSwings(state);
  const messages = [];

  function burst(accused) {
    function speak(bot, force) {
      const msg = maybeBotLine(state, bot, rng, config, 'defense', {
        force: !!force,
        mode: 'defense',
      });
      if (!msg) return;
      pushChat(state, msg);
      noteChat(state, msg);
      messages.push(msg);
      for (const swing of planDefenseVoteSwings(state, msg, rng, config)) {
        applyVoteSwing(state, swing);
      }
    }
    if (accused.isBot) speak(accused, true);
    const others = shuffle(state.players.filter((p) => p.isBot && p.alive && p.id !== accused.id), rng);
    const n = Math.min(others.length, 1 + Math.floor(rng() * 2));
    for (let i = 0; i < n; i++) speak(others[i], rng() < 0.3);
    const extra = runReactionsSync(state, messages, rng, config);
    for (const msg of extra) {
      for (const swing of planDefenseVoteSwings(state, msg, rng, config)) {
        applyVoteSwing(state, swing);
      }
    }
  }

  burst(first);
  const leader = peekLynchTarget(state, state.votes);
  if (leader && leader.id !== first.id && !(state.defenseRetargets >= 1)) {
    state.defenseRetargets = 1;
    if (!state.defenseHistory.includes(leader.id)) state.defenseHistory.push(leader.id);
    state.defenseTargetId = leader.id;
    burst(leader);
  }
  state.defenseTargetId = null;
  state.phase = 'day';
  return messages;
}

module.exports = {
  chooseNightAction,
  applyBotNightActions,
  applyBotDayChat,
  applyBotVotes,
  applyDefenseChat,
  followGodfatherTarget,
  voteLeaderId,
};
