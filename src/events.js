'use strict';

const { formatRoleLabel } = require('./roles');

function playerName(player) {
  return (player && (player.name || player.id)) || 'un artist';
}

function roleName(roleOrPlayer) {
  const id = typeof roleOrPlayer === 'string' ? roleOrPlayer : roleOrPlayer && roleOrPlayer.role;
  if (!id) return 'rol necunoscut';
  return formatRoleLabel(id);
}

function formatDeath(player, cause) {
  const name = playerName(player);
  const role = roleName(player);
  switch (cause) {
    case 'mafia':
      return `${name} a fost găsit fără suflare lângă difuzoare, cu o casetă de playback în gură. Rol dezvăluit: ${role}.`;
    case 'sk':
      return `${name} a rămas fără bandă la casetofon exact când era soloul mai frumos. Rol dezvăluit: ${role}.`;
    case 'ignite':
      return `La ${name} a sărit carbidul pe boxe — Scânteia a încheiat recitalul. Rol dezvăluit: ${role}.`;
    case 'lynch':
      return `${name} a fost huiduit de pe scenă la lumina zilei. Rol dezvăluit: ${role}.`;
    default:
      return `${name} a părăsit scena. Rol dezvăluit: ${role}.`;
  }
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

function formatVoteCancelled() {
  return 'Cineva ți-a anulat locul la huiduiala de azi. Poți vota, dar urna ta nu se numără.';
}

function formatNightFall() {
  return 'S-a tăiat curentul la Casa de Cultură. Se aude doar fâșâitul benzii.';
}

function formatMorning(deaths) {
  if (!deaths || deaths.length === 0) {
    return formatNoDeaths();
  }
  return deaths.map((death) => formatDeath(death, death.cause)).join(' ');
}

const WIN_LABELS = {
  brigada: 'Brigada „Cântăm pe O Ciorbă și Trei Aplauze”',
  cartel: 'Cartelul „Mișcă Buzele că Merge Banda”',
  solist: 'Solistul Rebutat la Preselecție',
  pirotehnist: 'Pirotehnistul Beat Criță',
  afon: 'Cântărețul Afon cu Pile',
  draw: 'Remiză — s-a tăiat curentul de tot',
};

function formatWin(winners) {
  const list = (winners || []).map((id) => WIN_LABELS[id] || id);
  if (list.length === 0) {
    return 'Festivalul continuă. Nimeni nu urcă la bis.';
  }
  if (list.length === 1) {
    return `Câștigă ${list[0]}. Aplauze, fluierături, și gazoasă caldă.`;
  }
  return `Câștigători: ${list.join(' + ')}. Scena e neîncăpătoare pentru atâta glorie.`;
}

module.exports = {
  playerName,
  roleName,
  formatDeath,
  formatNoDeaths,
  formatNoLynch,
  formatInvestigate,
  formatDetect,
  formatLookout,
  formatProtectSuccess,
  formatVoteCancelled,
  formatNightFall,
  formatMorning,
  formatWin,
  WIN_LABELS,
};
