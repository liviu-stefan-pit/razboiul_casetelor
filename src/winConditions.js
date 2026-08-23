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

function outcome(winners, over, reason) {
  return { winners, over, reason: reason || null };
}

function cartelVoteLead(cartelAlive, rest) {
  return votePower(cartelAlive) - votePower(rest);
}

/**
 * Cartelul închide doar când sala nu mai are nici vot, nici o întoarcere
 * realistă. Un singur vot diferență (3v3, 3v2, 2v1, Cenzor 2 vs 2 Cartel)
 * se joacă: Brigada mai poate huidui un Cartel, Rockerul / Grupista mai țin
 * noaptea. Anularea de vot a Samsarului e pe o zi, nu închide festivalul.
 */
function cartelCanClose(cartelAlive, rest) {
  if (!cartelAlive.length) return false;
  if (!rest.length) return true;
  return cartelVoteLead(cartelAlive, rest) >= 2;
}

/**
 * @returns {{ winners: string[], over: boolean, reason: string|null }}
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
    return outcome(winners, true, 'no_survivors');
  }

  if (alive.length === 1 && alive[0].role === 'solist') {
    winners.push('solist');
    return outcome(winners, true, 'last_alive');
  }
  if (alive.length === 1 && alive[0].role === 'pirotehnist') {
    winners.push('pirotehnist');
    return outcome(winners, true, 'last_alive');
  }

  const noSk = solistAlive.length === 0;
  const noPyro = pyroAlive.length === 0;

  const townAlive = alive.filter((p) => p.faction === 'brigada');
  if (cartelAlive.length === 0 && noSk && noPyro) {
    winners.push(townAlive.length ? 'brigada' : 'draw');
    return outcome(winners, true, townAlive.length ? 'town_cleared' : 'no_survivors');
  }

  const rest = alive.filter((p) => p.faction !== 'cartel');
  if (noSk && noPyro && cartelCanClose(cartelAlive, rest)) {
    winners.push('cartel');
    return outcome(winners, true, 'cartel_majority');
  }

  if (alive.length === 2) {
    const afon = alive.find((p) => p.role === 'afon');
    const other = afon ? alive.find((p) => p.id !== afon.id) : null;
    if (afon && other && (other.role === 'solist' || other.role === 'pirotehnist')) {
      winners.push(other.role);
      return outcome(winners, true, 'duo_solo');
    }
    if (!lynchPossible(alive, state.cancelledVoteIds) && !hasLethalNight(alive)) {
      return outcome(stalemateWinners(winners), true, 'stalemate');
    }
  }

  const maxDays = state.maxDays;
  const dayNumber = state.dayNumber || 0;
  if (maxDays != null && dayNumber >= maxDays) {
    winners.push('draw');
    return outcome(winners, true, 'max_days');
  }

  const over = winners.some((w) => w !== 'afon');
  return outcome(winners, over, winners.includes('afon') ? 'afon_lynched' : null);
}

/**
 * Snapshot guess if the room closed without playing further.
 * Live path no longer uses this: bots fast-forward the remaining days
 * and winners come from checkWin.
 */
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
  cartelVoteLead,
  cartelCanClose,
};
