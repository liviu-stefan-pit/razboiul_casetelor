'use strict';

const { getRole } = require('./roles');
const { formatDeath, formatNoLynch } = require('./events');

function cloneState(state) {
  const { tvSockets, ...rest } = state;
  const cloned = structuredClone(rest);
  if (tvSockets !== undefined) {
    cloned.tvSockets = tvSockets;
  }
  return cloned;
}

function lynchLeaders(voteCounts) {
  let max = 0;
  const leaders = [];
  for (const [id, count] of Object.entries(voteCounts || {})) {
    if (count > max) {
      max = count;
      leaders.length = 0;
      leaders.push(id);
    } else if (count === max) {
      leaders.push(id);
    }
  }
  return { max, leaders };
}

function peekLynchTarget(state, votes) {
  const voteCounts = tallyVotes(state, votes != null ? votes : state.votes);
  const { max, leaders } = lynchLeaders(voteCounts);
  if (leaders.length !== 1 || max <= 0) return null;
  return state.players.find((p) => p.id === leaders[0] && p.alive) || null;
}

function buildVoteTally(state, votes) {
  const source = votes != null ? votes : state.votes;
  const voteCounts = tallyVotes(state, source);
  const accused = peekLynchTarget(state, source);
  const accusedId = accused ? accused.id : null;
  const rows = [];
  for (const [id, count] of Object.entries(voteCounts)) {
    if (!(count > 0)) continue;
    const player = (state.players || []).find((p) => p.id === id);
    rows.push({
      id,
      name: player ? player.name : id,
      count,
      accused: id === accusedId,
    });
  }
  rows.sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), 'ro'));
  return rows;
}

function tallyVotes(state, votes = {}) {
  const voteCounts = {};
  const cancelled = new Set(state.cancelledVoteIds || []);
  const alive = state.players.filter((p) => p.alive);

  for (const voter of alive) {
    const targetId = votes[voter.id];
    if (!targetId) continue;
    const target = alive.find((p) => p.id === targetId);
    if (!target) continue;
    const meta = getRole(voter.role);
    let weight = meta && meta.voteWeight != null ? meta.voteWeight : 1;
    if (cancelled.has(voter.id)) weight = 0;
    if (weight === 0) continue;
    voteCounts[targetId] = (voteCounts[targetId] || 0) + weight;
  }
  return voteCounts;
}

/**
 * Pure vote resolution.
 * Cenzor voteWeight = 2; Samsar-cancelled vote = 0; tie at max → nobody eliminated.
 * @returns {{ eliminated: object|null, voteCounts: object, tied: boolean, publicEvents: object[], newState: object }}
 */
function resolveVotes(state, votes = {}) {
  const newState = cloneState(state);
  const voteCounts = tallyVotes(newState, votes);
  const { max, leaders } = lynchLeaders(voteCounts);

  const tied = leaders.length > 1;
  let eliminated = null;
  const publicEvents = [];

  if (leaders.length === 1 && max > 0) {
    const player = newState.players.find((p) => p.id === leaders[0]);
    player.alive = false;
    player.revealedRole = player.role;
    player.deathCause = 'lynch';
    player.deathCauses = ['lynch'];
    eliminated = {
      playerId: player.id,
      name: player.name,
      role: player.role,
    };
    if (player.role === 'afon') {
      newState.afonWon = true;
    }
    publicEvents.push({
      type: 'lynch',
      text: formatDeath(player, 'lynch'),
      playerId: player.id,
      role: player.role,
    });
  } else {
    publicEvents.push({ type: 'no_lynch', text: formatNoLynch() });
  }

  newState.cancelledVoteIds = [];

  return { eliminated, voteCounts, tied, publicEvents, newState };
}

module.exports = {
  resolveVotes,
  tallyVotes,
  peekLynchTarget,
  buildVoteTally,
};
