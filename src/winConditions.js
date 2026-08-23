'use strict';

const { getRole } = require('./roles');

function livingPlayers(state) {
  return (state.players || []).filter((p) => p.alive);
}

function voteWeight(player) {
  const meta = getRole(player && player.role);
  return meta && meta.voteWeight != null ? meta.voteWeight : 1;
}

function effectiveVoteWeight(player, cancelled) {
  let weight = voteWeight(player);
  if (cancelled.has(player.id)) weight = 0;
  return weight;
}

function votePower(players) {
  return (players || []).reduce((n, p) => n + voteWeight(p), 0);
}

function lynchPossible(alive, cancelledVoteIds) {
  if (alive.length === 0) return false;
  const cancelled = new Set(cancelledVoteIds || []);
  const weights = alive.map((p) => effectiveVoteWeight(p, cancelled));
  const max = Math.max(...weights);
  const atMax = weights.filter((w) => w === max).length;
  return max > 0 && atMax === 1;
}

function hasLethalNight(alive) {
  if (alive.some((p) => p.role === 'solist')) return true;
  if (alive.some((p) => p.role === 'pirotehnist')) return true;
  const hasMafiaKill = alive.some((p) => p.role === 'bisnitar' || p.role === 'bataus');
  const onlyOtherIsSk = alive.length === 2 && alive.some((p) => p.role === 'solist');
  return hasMafiaKill && !onlyOtherIsSk;
}

function stalemateWinners(prior) {
  const winners = prior.slice();
  if (!winners.includes('draw')) winners.push('draw');
  return winners;
}

function cartelCanClose(alive, cartelAlive, rest) {
  const cartelVotes = votePower(cartelAlive);
  const restVotes = votePower(rest);
  if (cartelVotes > restVotes) return true;
  return cartelVotes >= restVotes && hasLethalNight(alive);
}

/**
 * @returns {{ winners: string[], over: boolean }}
 */
function checkWin(state) {
  const winners = [];
  if (state.afonWon) {
    winners.push('afon');
  }

  const alive = livingPlayers(state);
  const cartelAlive = alive.filter((p) => p.faction === 'cartel');
  const solistAlive = alive.filter((p) => p.role === 'solist');
  const pyroAlive = alive.filter((p) => p.role === 'pirotehnist');

  if (alive.length === 0) {
    winners.push('draw');
    return { winners, over: true };
  }

  if (alive.length === 1 && alive[0].role === 'solist') {
    winners.push('solist');
    return { winners, over: true };
  }
  if (alive.length === 1 && alive[0].role === 'pirotehnist') {
    winners.push('pirotehnist');
    return { winners, over: true };
  }

  const noSk = solistAlive.length === 0;
  const noPyro = pyroAlive.length === 0;

  const townAlive = alive.filter((p) => p.faction === 'brigada');
  if (cartelAlive.length === 0 && noSk && noPyro) {
    winners.push(townAlive.length ? 'brigada' : 'draw');
    return { winners, over: true };
  }

  const rest = alive.filter((p) => p.faction !== 'cartel');
  if (noSk && noPyro && cartelCanClose(alive, cartelAlive, rest)) {
    winners.push('cartel');
    return { winners, over: true };
  }

  if (alive.length === 2) {
    const afon = alive.find((p) => p.role === 'afon');
    const other = afon ? alive.find((p) => p.id !== afon.id) : null;
    if (afon && other && (other.role === 'solist' || other.role === 'pirotehnist')) {
      winners.push(other.role);
      return { winners, over: true };
    }
    if (!lynchPossible(alive, state.cancelledVoteIds) && !hasLethalNight(alive)) {
      return { winners: stalemateWinners(winners), over: true };
    }
  }

  const maxDays = state.maxDays;
  const dayNumber = state.dayNumber || 0;
  if (maxDays != null && dayNumber >= maxDays) {
    winners.push('draw');
    return { winners, over: true };
  }

  return { winners, over: winners.some((w) => w !== 'afon') };
}

function abandonWinners(state) {
  const current = checkWin(state);
  if (current.over) return current.winners.slice();

  const winners = current.winners.filter((w) => w === 'afon');
  const alive = livingPlayers(state);
  const townN = alive.filter((p) => p.faction === 'brigada').length;
  const cartelN = alive.filter((p) => p.faction === 'cartel').length;
  const solistN = alive.filter((p) => p.role === 'solist').length;
  const pyroN = alive.filter((p) => p.role === 'pirotehnist').length;

  const qualified = [];
  if (solistN > 0 && solistN >= townN) qualified.push('solist');
  if (pyroN > 0 && pyroN >= townN) qualified.push('pirotehnist');
  if (cartelN > 0 && cartelN >= townN) qualified.push('cartel');

  if (qualified.length === 1) winners.push(qualified[0]);
  else winners.push('cartel');
  return winners;
}

module.exports = {
  checkWin,
  abandonWinners,
  lynchPossible,
  hasLethalNight,
};
