'use strict';

const { getRole } = require('./roles');
const {
  formatDeath,
  formatNoDeaths,
  formatInvestigate,
  formatDetect,
  formatLookout,
  formatProtectSuccess,
  formatAttackSaved,
  formatVoteCancelled,
  formatLastAction,
  TOWN_VISIT_ROLES,
} = require('./events');

const RESULT_INNOCENT = 'Cinstit';
const RESULT_SUSPECT = 'Suspect/Playbackist';

function cloneState(state) {
  const { tvSockets, ...rest } = state;
  const cloned = structuredClone(rest);
  if (tvSockets !== undefined) {
    cloned.tvSockets = tvSockets;
  }
  return cloned;
}

function byId(state, id) {
  if (!id) return null;
  return state.players.find((p) => p.id === id) || null;
}

function byRole(state, roleId) {
  return state.players.find((p) => p.role === roleId) || null;
}

function getAct(actions, playerId) {
  if (actions == null || playerId == null) return null;
  if (Array.isArray(actions)) {
    return actions.find((a) => (a.playerId || a.actorId) === playerId) || null;
  }
  return actions[playerId] || null;
}

function isAlive(player) {
  return !!(player && player.alive);
}

function isUnavailable(player) {
  return !player || !player.alive || player.blocked;
}

function recordVisit(state, actorId, targetId) {
  if (!actorId || !targetId) return;
  if (!state.visits[targetId]) state.visits[targetId] = [];
  if (!state.visits[targetId].includes(actorId)) {
    state.visits[targetId].push(actorId);
  }
}

function lastVisitTarget(state, actorId) {
  if (!actorId) return null;
  for (const [targetId, actors] of Object.entries(state.visits || {})) {
    if (Array.isArray(actors) && actors.includes(actorId)) {
      return byId(state, targetId);
    }
  }
  return null;
}

function validTarget(actor, target) {
  if (!actor || !isAlive(target)) return false;
  const meta = getRole(actor.role);
  if (target.id === actor.id && meta && meta.canTargetSelf === false) {
    return false;
  }
  return true;
}

function investigationResult(target) {
  if (target.framed) return RESULT_SUSPECT;
  const meta = getRole(target.role);
  if (meta && meta.appearsInnocent) return RESULT_INNOCENT;
  if (meta && meta.faction === 'cartel') return RESULT_SUSPECT;
  if (target.role === 'solist' || target.role === 'pirotehnist') return RESULT_SUSPECT;
  return RESULT_INNOCENT;
}

function resetNightFlags(state) {
  state.visits = {};
  state.cancelledVoteIds = [];
  for (const player of state.players) {
    player.blocked = false;
    player.framed = false;
    player.protected = false;
    if (player.doused == null) player.doused = false;
    if (player.selfProtectedLastNight == null) player.selfProtectedLastNight = false;
  }
}

/**
 * Pure night resolution. Order matches SPEC.md §6.
 * @returns {{ deaths: object[], saves: object[], privateResults: object[], publicEvents: object[], newState: object }}
 */
function resolveNight(state, actions = {}) {
  const newState = cloneState(state);
  const deaths = [];
  const saves = [];
  const privateResults = [];
  const publicEvents = [];

  resetNightFlags(newState);

  const grupista = byRole(newState, 'grupista');
  const impostor = byRole(newState, 'impostor');
  const rocker = byRole(newState, 'rocker');
  const pyro = byRole(newState, 'pirotehnist');
  const gf = byRole(newState, 'bisnitar');
  const bataus = byRole(newState, 'bataus');
  const solist = byRole(newState, 'solist');
  const sunetist = byRole(newState, 'sunetist');
  const detector = byRole(newState, 'detector');
  const paznic = byRole(newState, 'paznic');
  const samsar = byRole(newState, 'samsar');

  // 1. Roleblock — Grupista
  if (isAlive(grupista)) {
    const act = getAct(actions, grupista.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(grupista, target)) {
      recordVisit(newState, grupista.id, target.id);
      const meta = getRole(target.role);
      if (!meta || !meta.immunities.roleblock) {
        target.blocked = true;
      }
    }
  }

  // 2. Framing — Impostorul
  if (isAlive(impostor) && !impostor.blocked) {
    const act = getAct(actions, impostor.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(impostor, target)) {
      target.framed = true;
      recordVisit(newState, impostor.id, target.id);
    }
  }

  // 3. Protecție — Rockerul
  let rockerSelfThisNight = false;
  if (isAlive(rocker) && !rocker.blocked) {
    const act = getAct(actions, rocker.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(rocker, target)) {
      const self = target.id === rocker.id;
      if (self && rocker.selfProtectedLastNight) {
        // Consecutive self-protect is illegal: no shield, no visit.
      } else {
        target.protected = true;
        recordVisit(newState, rocker.id, target.id);
        rockerSelfThisNight = self;
      }
    }
  }
  if (rocker) {
    rocker.selfProtectedLastNight = rockerSelfThisNight;
  }

  // 4. Stropire SAU Scânteia — Pirotehnistul
  let ignite = false;
  if (isAlive(pyro) && !pyro.blocked) {
    const act = getAct(actions, pyro.id) || {};
    if (act.action === 'ignite') {
      ignite = true;
    } else if (act.action === 'douse' || act.targetId) {
      const target = act.targetId ? byId(newState, act.targetId) : null;
      if (validTarget(pyro, target)) {
        target.doused = true;
        recordVisit(newState, pyro.id, target.id);
      }
    }
  }

  // 5. Atacuri simultane — Cartel, SK, Scânteia
  const deathMap = new Map();

  function addDeath(target, cause) {
    if (!target || !target.alive) return;
    if (deathMap.has(target.id)) {
      deathMap.get(target.id).causes.push(cause);
      return;
    }
    deathMap.set(target.id, {
      playerId: target.id,
      name: target.name,
      role: target.role,
      cause,
      causes: [cause],
    });
  }

  const blockedSaves = [];

  function applyBasicAttack(target, cause) {
    if (!target || !target.alive) return;
    const meta = getRole(target.role);
    if (meta && meta.immunities.basicAttack) return;
    if (target.protected) {
      blockedSaves.push({ targetId: target.id, name: target.name, cause });
      return;
    }
    addDeath(target, cause);
  }

  const gfAvailable = isAlive(gf) && !gf.blocked;
  const batausAvailable = isAlive(bataus) && !bataus.blocked;
  let mafiaAttacker = null;
  let mafiaTargetId = null;
  if (gfAvailable) {
    mafiaAttacker = gf;
    mafiaTargetId = getAct(actions, gf.id) && getAct(actions, gf.id).targetId;
  } else if (batausAvailable) {
    mafiaAttacker = bataus;
    const gfTarget = gf && getAct(actions, gf.id) && getAct(actions, gf.id).targetId;
    const batausTarget = getAct(actions, bataus.id) && getAct(actions, bataus.id).targetId;
    mafiaTargetId = gfTarget || batausTarget;
  }
  if (mafiaAttacker && mafiaTargetId) {
    const target = byId(newState, mafiaTargetId);
    if (validTarget(mafiaAttacker, target)) {
      recordVisit(newState, mafiaAttacker.id, target.id);
      applyBasicAttack(target, 'mafia');
    }
  }

  if (isAlive(solist)) {
    const act = getAct(actions, solist.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(solist, target)) {
      recordVisit(newState, solist.id, target.id);
      applyBasicAttack(target, 'sk');
    }
  }

  if (ignite) {
    for (const player of newState.players) {
      if (player.alive && player.doused) {
        addDeath(player, 'ignite');
      }
    }
  }

  if (isAlive(rocker) && blockedSaves.length) {
    const act = getAct(actions, rocker.id);
    const saved = blockedSaves.filter((s) => act && s.targetId === act.targetId);
    if (saved.length) {
      privateResults.push({
        playerId: rocker.id,
        kind: 'protect_success',
        text: formatProtectSuccess(saved[0].name),
        data: { targetId: saved[0].targetId, saved: true },
      });
      for (const row of saved) {
        saves.push({
          playerId: row.targetId,
          targetId: row.targetId,
          name: row.name,
          cause: row.cause,
        });
        publicEvents.push({
          type: 'saved',
          text: formatAttackSaved(row.name),
          playerId: row.targetId,
          name: row.name,
          cause: row.cause,
        });
      }
    }
  }

  // 6. Rezultate info — Sunetist, Detector
  if (isAlive(sunetist) && !sunetist.blocked) {
    const act = getAct(actions, sunetist.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(sunetist, target)) {
      recordVisit(newState, sunetist.id, target.id);
      const result = investigationResult(target);
      privateResults.push({
        playerId: sunetist.id,
        kind: 'investigate',
        text: formatInvestigate(target.name, result),
        data: { targetId: target.id, result },
      });
    }
  }

  if (isAlive(detector) && !detector.blocked) {
    const act = getAct(actions, detector.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(detector, target)) {
      recordVisit(newState, detector.id, target.id);
      const meta = getRole(target.role);
      const isDebusolat = !!(meta && meta.faction === 'debusolati');
      privateResults.push({
        playerId: detector.id,
        kind: 'detect_neutral',
        text: formatDetect(target.name, isDebusolat),
        data: { targetId: target.id, isDebusolat },
      });
    }
  }

  // 7. Lista vizitatori — Paznicul
  if (isAlive(paznic) && !paznic.blocked) {
    const act = getAct(actions, paznic.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(paznic, target)) {
      recordVisit(newState, paznic.id, target.id);
      const visitorIds = (newState.visits[target.id] || []).filter((id) => id !== paznic.id);
      const visitorNames = visitorIds.map((id) => {
        const visitor = byId(newState, id);
        return visitor ? visitor.name : id;
      });
      privateResults.push({
        playerId: paznic.id,
        kind: 'lookout',
        text: formatLookout(target.name, visitorNames),
        data: { targetId: target.id, visitorIds, visitorNames },
      });
    }
  }

  // 8. Înregistrare anulare vot — Samsarul
  if (isAlive(samsar) && !samsar.blocked) {
    const act = getAct(actions, samsar.id);
    const target = act && act.targetId ? byId(newState, act.targetId) : null;
    if (validTarget(samsar, target)) {
      recordVisit(newState, samsar.id, target.id);
      newState.cancelledVoteIds.push(target.id);
      privateResults.push({
        playerId: target.id,
        kind: 'vote_cancelled',
        text: formatVoteCancelled(),
      });
    }
  }

  // Morțile se aplică simultan la final.
  for (const death of deathMap.values()) {
    const player = byId(newState, death.playerId);
    player.alive = false;
    player.revealedRole = player.role;
    player.deathCause = death.cause;
    player.deathCauses = death.causes.slice();
    let lastAction = null;
    if (TOWN_VISIT_ROLES.has(player.role)) {
      const visited = lastVisitTarget(newState, player.id);
      lastAction = formatLastAction(player.role, visited && visited.name);
    }
    player.lastAction = lastAction;
    death.lastAction = lastAction;
    deaths.push(death);
    publicEvents.push({
      type: 'death',
      text: formatDeath(player, death.cause, death.causes, lastAction),
      playerId: player.id,
      role: player.role,
      cause: death.cause,
      lastAction,
    });
  }
  if (deaths.length === 0 && saves.length === 0) {
    publicEvents.push({ type: 'morning', text: formatNoDeaths() });
  }

  return { deaths, saves, privateResults, publicEvents, newState };
}

module.exports = {
  resolveNight,
  RESULT_INNOCENT,
  RESULT_SUSPECT,
  cloneState,
};
