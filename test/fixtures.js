'use strict';

const { getRole } = require('../src/roles');

let seq = 0;

function makePlayer(role, opts = {}) {
  const meta = getRole(role);
  seq += 1;
  return {
    id: opts.id || `p-${role}-${seq}`,
    name: opts.name || (meta ? meta.name : role),
    alive: opts.alive !== false,
    role,
    faction: meta ? meta.faction : null,
    revealedRole: opts.revealedRole || null,
    doused: !!opts.doused,
    blocked: false,
    framed: false,
    protected: false,
    selfProtectedLastNight: !!opts.selfProtectedLastNight,
    isBot: !!opts.isBot,
  };
}

function makeState(rolesOrPlayers, extra = {}) {
  const players = rolesOrPlayers.map((item) =>
    typeof item === 'string' ? makePlayer(item) : item,
  );
  return {
    phase: extra.phase || 'night',
    dayNumber: extra.dayNumber ?? 1,
    maxDays: extra.maxDays ?? 20,
    players,
    cancelledVoteIds: extra.cancelledVoteIds ? extra.cancelledVoteIds.slice() : [],
    afonWon: !!extra.afonWon,
    visits: {},
  };
}

function pid(state, role) {
  const player = state.players.find((p) => p.role === role);
  return player ? player.id : null;
}

function player(state, role) {
  return state.players.find((p) => p.role === role);
}

function playerById(state, id) {
  return state.players.find((p) => p.id === id);
}

function actionsFrom(state, map) {
  const out = {};
  for (const [role, payload] of Object.entries(map)) {
    const id = pid(state, role);
    if (id) out[id] = payload;
  }
  return out;
}

module.exports = {
  makePlayer,
  makeState,
  pid,
  player,
  playerById,
  actionsFrom,
};
