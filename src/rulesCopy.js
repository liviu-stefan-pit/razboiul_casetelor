'use strict';

const rules = require('../config/rules.json');

function loadRules() {
  return rules;
}

function publicRules() {
  return {
    cumSeJoaca: rules.cumSeJoaca || [],
    cumCastigi: rules.cumCastigi || [],
    glosar: rules.glosar || [],
    winLabels: rules.winLabels || {},
    motive: rules.motive || {},
    factionLabels: rules.factionLabels || {},
  };
}

function winLabel(id) {
  const entry = rules.winLabels && rules.winLabels[id];
  if (entry) return entry;
  return { themed: id, plain: id, how: '' };
}

function winLabelsMap() {
  return rules.winLabels || {};
}

function reasonText(reason) {
  if (!reason) return '';
  return (rules.motive && rules.motive[reason]) || '';
}

function playerWon(player, winners) {
  const list = winners || [];
  if (!player || !list.length) return false;
  if (player.role === 'afon') return list.includes('afon');
  if (player.role === 'solist') return list.includes('solist');
  if (player.role === 'pirotehnist') return list.includes('pirotehnist');
  if (player.faction === 'brigada') return list.includes('brigada');
  if (player.faction === 'cartel') return list.includes('cartel');
  return false;
}

function deathCauseLabel(cause) {
  const entry = rules.deathCauses && rules.deathCauses[cause];
  if (!entry) return null;
  return {
    cause,
    themed: entry.themed || cause,
    plain: entry.plain || '',
    how: entry.how || entry.themed || cause,
  };
}

function killedByList(causes) {
  const ids = [];
  for (const cause of Array.isArray(causes) ? causes : [causes]) {
    if (cause && !ids.includes(cause)) ids.push(cause);
  }
  return ids.map(deathCauseLabel).filter(Boolean);
}

function formatKilledBy(causes) {
  const list = killedByList(causes);
  return list.map((item) => {
    if (item.plain) return `${item.how} (${item.plain})`;
    return item.how;
  }).join(' · ');
}

function nightOutcomeLabel(id) {
  const entry = rules.nightOutcomes && rules.nightOutcomes[id];
  if (!entry) return null;
  return {
    id,
    themed: entry.themed || id,
    plain: entry.plain || '',
    how: entry.how || entry.themed || id,
  };
}

function formatSaved() {
  const entry = nightOutcomeLabel('saved');
  if (!entry) return 'Atacat, dar scos';
  if (entry.plain) return `${entry.how} (${entry.plain})`;
  return entry.how;
}

function themedWinLabels() {
  const out = {};
  for (const [id, entry] of Object.entries(rules.winLabels || {})) {
    out[id] = entry.themed || id;
  }
  return out;
}

module.exports = {
  loadRules,
  publicRules,
  winLabel,
  winLabelsMap,
  reasonText,
  playerWon,
  themedWinLabels,
  deathCauseLabel,
  killedByList,
  formatKilledBy,
  nightOutcomeLabel,
  formatSaved,
};
