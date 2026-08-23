'use strict';

const { formatRoleLabel } = require('./roles');
const { formatKilledBy, themedWinLabels, reasonText } = require('./rulesCopy');

function playerName(player) {
  return (player && (player.name || player.id)) || 'un artist';
}

function roleName(roleOrPlayer) {
  const id = typeof roleOrPlayer === 'string' ? roleOrPlayer : roleOrPlayer && roleOrPlayer.role;
  if (!id) return 'rol necunoscut';
  return formatRoleLabel(id);
}

const TOWN_VISIT_ROLES = new Set(['grupista', 'rocker', 'sunetist', 'paznic', 'detector']);

const MASCULINE_A = new Set([
  'nicolae', 'mihai', 'andrei', 'vasile', 'gheorghe', 'mircea',
  'horia', 'toma', 'costa', 'luca', 'nea',
]);

function looksFeminine(name) {
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  if (!first) return false;
  const lower = first.toLowerCase();
  if (MASCULINE_A.has(lower)) return false;
  return /[aă]$/i.test(first);
}

function formatLastActionClause(role, targetName) {
  if (!TOWN_VISIT_ROLES.has(role) || !targetName) return '';
  const pe = looksFeminine(targetName) ? 'o' : 'îl';
  const lui = looksFeminine(targetName) ? 'ei' : 'lui';
  switch (role) {
    case 'grupista':
      return `în timp ce ${pe} distragea pe ${targetName}`;
    case 'rocker':
      return `în timp ce ${pe} ținea în picioare pe ${targetName}`;
    case 'sunetist':
      return `în timp ce ${pe} verifica la mixer pe ${targetName}`;
    case 'paznic':
      return `în timp ce stătea la ușa ${lui} ${targetName}`;
    case 'detector':
      return `în timp ce ${pe} scana pe ${targetName}`;
    default:
      return '';
  }
}

function formatLastAction(role, targetName) {
  const clause = formatLastActionClause(role, targetName);
  if (!clause) return null;
  return {
    role,
    targetName,
    clause,
    text: `A murit ${clause}.`,
  };
}

function lastActionText(lastAction) {
  if (!lastAction) return '';
  if (typeof lastAction === 'string') return lastAction;
  return lastAction.text || '';
}

function formatDeath(player, cause, causes, lastAction) {
  const name = playerName(player);
  const role = roleName(player);
  let flavor;
  switch (cause) {
    case 'mafia':
      flavor = `${name} a fost găsit fără suflare lângă difuzoare, cu o casetă de playback în gură. Rol dezvăluit: ${role}.`;
      break;
    case 'sk':
      flavor = `${name} a rămas fără bandă la casetofon exact când era soloul mai frumos. Rol dezvăluit: ${role}.`;
      break;
    case 'ignite':
      flavor = `La ${name} a sărit carbidul pe boxe — Scânteia a încheiat recitalul. Rol dezvăluit: ${role}.`;
      break;
    case 'lynch':
      flavor = `${name} a fost huiduit de pe scenă la lumina zilei. Rol dezvăluit: ${role}.`;
      break;
    default:
      flavor = `${name} a părăsit scena. Rol dezvăluit: ${role}.`;
  }
  const parts = [flavor];
  const gloss = formatKilledBy(causes || [cause]);
  if (gloss) parts.push(`${gloss}.`);
  const action = lastActionText(lastAction || player.lastAction);
  if (action) parts.push(action.endsWith('.') ? action : `${action}.`);
  return parts.join(' ');
}

function formatNoDeaths() {
  return 'Noaptea a trecut fără victime. Casa de Cultură scoate fum, dar toți artiștii sunt în picioare.';
}

function formatNoLynch() {
  return 'Egalitate la huiduială. Nimeni nu e dat afară; cenzura amână decizia.';
}

function formatInvestigate(targetName, result) {
  if (result === 'Cinstit') {
    return `La mixer, ${targetName} pare Cinstit — banda curge fără sâcâieli de playback.`;
  }
  return `La mixer, ${targetName} sună a Suspect/Playbackist. Miros de geantă cu dolari.`;
}

function formatDetect(targetName, isDebusolat) {
  if (isDebusolat) {
    return `${targetName} are aer de Debusolat de la Barul Melody.`;
  }
  return `${targetName} nu pare Debusolat — prea cuminte pentru Melody.`;
}

function formatLookout(targetName, visitorNames) {
  if (!visitorNames || visitorNames.length === 0) {
    return `Cabina lui ${targetName} a rămas pustie. Niciun vizitator.`;
  }
  return `Cabina lui ${targetName} a fost vizitată de: ${visitorNames.join(', ')}.`;
}

function formatProtectSuccess(targetName) {
  return `Azi-noapte scutul a ținut. ${targetName} a scăpat de atac.`;
}

function formatAttackSaved(targetName) {
  const name = targetName || 'Un artist';
  return `${name} a fost atacat azi-noapte, dar scutul a ținut. A scăpat.`;
}

function formatVoteCancelled() {
  return 'Cineva ți-a anulat locul la huiduiala de azi. Poți vota, dar urna ta nu se numără.';
}

function formatNightFall() {
  return 'S-a tăiat curentul la Casa de Cultură. Se aude doar fâșâitul benzii.';
}

function formatBotsContinue() {
  return 'Nu a mai rămas niciun om viu. Boții continuă festivalul între ei.';
}

function formatMorning(deaths, saves) {
  const deathLines = (deaths || []).map((death) => (
    formatDeath(death, death.cause, death.causes, death.lastAction)
  ));
  const saveLines = (saves || []).map((save) => formatAttackSaved(save.name || save.targetName));
  const parts = deathLines.concat(saveLines).filter(Boolean);
  if (!parts.length) return formatNoDeaths();
  return parts.join(' ');
}

const WIN_LABELS = themedWinLabels();

function formatWin(winners, reason) {
  const list = (winners || []).map((id) => WIN_LABELS[id] || id);
  const why = reasonText(reason);
  const tail = why ? ` ${why}` : ' Aplauze, fluierături, și gazoasă caldă.';
  if (list.length === 0) {
    return why || 'Festivalul continuă. Nimeni nu urcă la bis.';
  }
  if (list.length === 1) {
    return `Câștigă ${list[0]}.${tail}`;
  }
  return `Câștigători: ${list.join(' + ')}.${tail}`;
}

module.exports = {
  playerName,
  roleName,
  TOWN_VISIT_ROLES,
  looksFeminine,
  formatLastActionClause,
  formatLastAction,
  lastActionText,
  formatDeath,
  formatNoDeaths,
  formatNoLynch,
  formatInvestigate,
  formatDetect,
  formatLookout,
  formatProtectSuccess,
  formatAttackSaved,
  formatVoteCancelled,
  formatNightFall,
  formatBotsContinue,
  formatMorning,
  formatWin,
  WIN_LABELS,
};
