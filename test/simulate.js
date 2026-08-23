'use strict';

const config = require('../config/game_config.json');
const { getRole, getRoleDeck } = require('../src/roles');
const { runHeadlessGame } = require('../src/phaseMachine');

function emptyWinCounts() {
  return {
    brigada: 0,
    cartel: 0,
    solist: 0,
    pirotehnist: 0,
    afon: 0,
    draw: 0,
  };
}

function emptyDeathCounts(mode) {
  const counts = {};
  for (const id of new Set(getRoleDeck(mode))) counts[id] = 0;
  return counts;
}

function configForMode(mode) {
  const resolved = mode || config.defaultMode || 'festival';
  const entry = config.modes && config.modes[resolved];
  return {
    ...config,
    defaultMode: resolved,
    playerCount: entry ? entry.playerCount : config.playerCount,
  };
}

function runSimulation(n, baseSeed, mode) {
  const gameConfig = configForMode(mode);
  const wins = emptyWinCounts();
  const deathsByRole = emptyDeathCounts(gameConfig.defaultMode);
  let daySum = 0;

  for (let i = 0; i < n; i++) {
    const seed = baseSeed + i;
    let result;
    try {
      result = runHeadlessGame(gameConfig, seed);
    } catch (err) {
      console.error(`Eroare la meciul ${i + 1}/${n} (seed=${seed}):`);
      console.error(err);
      process.exit(1);
    }
    if (!result || result.state.phase !== 'gameover' || !result.winners || !result.winners.length) {
      console.error(`Meciul ${i + 1} (seed=${seed}) nu s-a terminat corect (faza=${result && result.state && result.state.phase}).`);
      process.exit(1);
    }
    for (const w of result.winners) {
      if (wins[w] == null) wins[w] = 0;
      wins[w] += 1;
    }
    daySum += result.dayNumber;
    for (const [role, count] of Object.entries(result.deathsByRole || {})) {
      deathsByRole[role] = (deathsByRole[role] || 0) + count;
    }
  }

  return { n, baseSeed, mode: gameConfig.defaultMode, wins, deathsByRole, avgDays: daySum / n };
}

function pct(count, n) {
  return `${((count / n) * 100).toFixed(1)}%`;
}

function printReport(stats) {
  const { n, baseSeed, wins, deathsByRole, avgDays, mode } = stats;
  const modeBit = mode ? ` mode=${mode}` : '';
  console.log(`=== Simulator: ${n} meciuri (seed de bază ${baseSeed}${modeBit}) ===`);
  console.log('Câștigători (un meci poate avea mai mulți):');
  const order = ['brigada', 'cartel', 'solist', 'pirotehnist', 'afon', 'draw'];
  for (const key of order) {
    const count = wins[key] || 0;
    console.log(`  ${key}: ${count} (${pct(count, n)})`);
  }
  for (const key of Object.keys(wins).sort()) {
    if (!order.includes(key)) {
      console.log(`  ${key}: ${wins[key]} (${pct(wins[key], n)})`);
    }
  }
  console.log(`Durată medie: ${avgDays.toFixed(2)} zile`);
  console.log('Morți pe rol:');
  const roles = Object.keys(deathsByRole).sort((a, b) => {
    const da = deathsByRole[a] || 0;
    const db = deathsByRole[b] || 0;
    return db - da || a.localeCompare(b);
  });
  for (const id of roles) {
    const meta = getRole(id);
    const label = meta ? `${id} (${meta.name})` : id;
    console.log(`  ${label}: ${deathsByRole[id] || 0}`);
  }
}

function assertFactions(stats) {
  const { wins } = stats;
  const missing = [];
  if (!wins.brigada) missing.push('brigada');
  if (!wins.cartel) missing.push('cartel');
  const solo = (wins.solist || 0) + (wins.pirotehnist || 0) + (wins.afon || 0);
  if (!solo) missing.push('solo (solist/pirotehnist/afon)');
  if (missing.length) {
    console.error(`FAIL: facțiuni fără nicio victorie: ${missing.join(', ')}`);
    process.exit(1);
  }
}

function parseArgs(argv) {
  let mode;
  const positionals = [];
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--mode=')) {
      mode = arg.slice('--mode='.length);
    } else {
      positionals.push(arg);
    }
  }
  const n = positionals[0] != null ? Number(positionals[0]) : 200;
  const baseSeed = positionals[1] != null ? Number(positionals[1]) : 19800823;
  return { n, baseSeed, mode };
}

function main() {
  const { n, baseSeed, mode } = parseArgs(process.argv);
  if (!Number.isFinite(n) || n <= 0) {
    console.error('Număr invalid de meciuri.');
    process.exit(1);
  }
  const stats = runSimulation(n, baseSeed, mode);
  printReport(stats);
  assertFactions(stats);
}

// node --test rulează fișierul izolat ca script (fără --test în execArgv).
if (require.main === module && !process.env.NODE_TEST_CONTEXT) {
  main();
}

module.exports = { runSimulation };
