'use strict';

/**
 * @returns {{ winners: string[], over: boolean }}
 */
function checkWin(state) {
  const winners = [];
  if (state.afonWon) {
    winners.push('afon');
  }

  const alive = (state.players || []).filter((p) => p.alive);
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

  if (cartelAlive.length === 0 && noSk && noPyro) {
    winners.push('brigada');
    return { winners, over: true };
  }

  const rest = alive.length - cartelAlive.length;
  if (cartelAlive.length >= rest && noSk && noPyro) {
    winners.push('cartel');
    return { winners, over: true };
  }

  const maxDays = state.maxDays;
  const dayNumber = state.dayNumber || 0;
  if (maxDays != null && dayNumber >= maxDays) {
    winners.push('draw');
    return { winners, over: true };
  }

  return { winners, over: winners.some((w) => w !== 'afon') };
}

module.exports = {
  checkWin,
};
