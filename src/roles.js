'use strict';

const FACTIONS = {
  BRIGADA: 'brigada',
  CARTEL: 'cartel',
  DEBUSOLATI: 'debusolati',
};

const NIGHT_ACTIONS = {
  INVESTIGATE: 'investigate',
  PROTECT: 'protect',
  ROLEBLOCK: 'roleblock',
  LOOKOUT: 'lookout',
  DETECT_NEUTRAL: 'detect_neutral',
  MAFIA_KILL: 'mafia_kill',
  FRAME: 'frame',
  CANCEL_VOTE: 'cancel_vote',
  DOUSE: 'douse',
  SK_KILL: 'sk_kill',
};

const none = Object.freeze({ basicAttack: false, roleblock: false });
const skImmunities = Object.freeze({ basicAttack: true, roleblock: true });

const ROLES = Object.freeze([
  Object.freeze({
    id: 'sunetist',
    name: 'Sunetistul Surd de la Mixer',
    alias: 'Investigator',
    faction: FACTIONS.BRIGADA,
    count: 1,
    nightAction: NIGHT_ACTIONS.INVESTIGATE,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'rocker',
    name: 'Rockerul Nespălat cu Plete',
    alias: 'Doctor',
    faction: FACTIONS.BRIGADA,
    count: 1,
    nightAction: NIGHT_ACTIONS.PROTECT,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'grupista',
    name: 'Grupista Agasantă',
    alias: 'Escort',
    faction: FACTIONS.BRIGADA,
    count: 1,
    nightAction: NIGHT_ACTIONS.ROLEBLOCK,
    needsTarget: true,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'cenzor',
    name: 'Tovarășul Cenzor de la Județeană',
    alias: 'Mayor',
    faction: FACTIONS.BRIGADA,
    count: 1,
    nightAction: null,
    needsTarget: false,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 2,
  }),
  Object.freeze({
    id: 'paznic',
    name: 'Paznicul cu Insomnie și Bâtă',
    alias: 'Lookout',
    faction: FACTIONS.BRIGADA,
    count: 1,
    nightAction: NIGHT_ACTIONS.LOOKOUT,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'detector',
    name: 'Detectorul de Falsități',
    alias: 'Neutral detector',
    faction: FACTIONS.BRIGADA,
    count: 1,
    nightAction: NIGHT_ACTIONS.DETECT_NEUTRAL,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'chitarist',
    name: 'Chitarist de Acompaniament',
    alias: 'Town',
    faction: FACTIONS.BRIGADA,
    count: 6,
    nightAction: null,
    needsTarget: false,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'bisnitar',
    name: 'Bișnițarul Șef cu Lanț',
    alias: 'Mafia / Godfather',
    faction: FACTIONS.CARTEL,
    count: 1,
    nightAction: NIGHT_ACTIONS.MAFIA_KILL,
    needsTarget: true,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: true,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'impostor',
    name: 'Impostorul cu Casetofon Dublu',
    alias: 'Mafia / Framer',
    faction: FACTIONS.CARTEL,
    count: 1,
    nightAction: NIGHT_ACTIONS.FRAME,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'bataus',
    name: 'Bătăușul de Turneu',
    alias: 'Mafia',
    faction: FACTIONS.CARTEL,
    count: 1,
    nightAction: NIGHT_ACTIONS.MAFIA_KILL,
    needsTarget: true,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'samsar',
    name: 'Samsar de Bilete',
    alias: 'Mafia / Vote cancel',
    faction: FACTIONS.CARTEL,
    count: 1,
    nightAction: NIGHT_ACTIONS.CANCEL_VOTE,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'trombonist',
    name: 'Trombonistul Fals',
    alias: 'Mafia',
    faction: FACTIONS.CARTEL,
    count: 1,
    nightAction: null,
    needsTarget: false,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'afon',
    name: 'Cântărețul Afon cu Pile',
    alias: 'Jester',
    faction: FACTIONS.DEBUSOLATI,
    count: 1,
    nightAction: null,
    needsTarget: false,
    canTargetSelf: false,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'pirotehnist',
    name: 'Pirotehnistul Beat Criță',
    alias: 'Arsonist',
    faction: FACTIONS.DEBUSOLATI,
    count: 1,
    nightAction: NIGHT_ACTIONS.DOUSE,
    needsTarget: true,
    canTargetSelf: true,
    immunities: none,
    appearsInnocent: false,
    voteWeight: 1,
  }),
  Object.freeze({
    id: 'solist',
    name: 'Solistul Rebutat la Preselecție',
    alias: 'Serial Killer',
    faction: FACTIONS.DEBUSOLATI,
    count: 1,
    nightAction: NIGHT_ACTIONS.SK_KILL,
    needsTarget: true,
    canTargetSelf: false,
    immunities: skImmunities,
    appearsInnocent: false,
    voteWeight: 1,
  }),
]);

const BY_ID = Object.freeze(Object.fromEntries(ROLES.map((role) => [role.id, role])));

function getRole(id) {
  return BY_ID[id] || null;
}

function formatRoleLabel(roleId) {
  const meta = getRole(roleId);
  if (!meta) return roleId || 'rol necunoscut';
  return meta.alias ? `${meta.name} (${meta.alias})` : meta.name;
}

const MODE_FESTIVAL = 'festival';
const MODE_CONCERT_MIC = 'concert_mic';

/** Concert mic: 6 Brigada / 3 Cartel / 1 Debusolat. No second night kill, detector, or samsar. */
const CONCERT_MIC_DECK = Object.freeze([
  'sunetist',
  'rocker',
  'grupista',
  'paznic',
  'cenzor',
  'chitarist',
  'bisnitar',
  'bataus',
  'impostor',
  'afon',
]);

function getRoleDeck(mode) {
  if (mode === MODE_CONCERT_MIC) {
    return CONCERT_MIC_DECK.slice();
  }
  const deck = [];
  for (const role of ROLES) {
    for (let i = 0; i < role.count; i++) {
      deck.push(role.id);
    }
  }
  return deck;
}

const ROLE_COPY = (() => {
  try {
    return require('../config/roles.json');
  } catch {
    return [];
  }
})();

const ROLE_DESCRIPTION = Object.fromEntries(
  (ROLE_COPY || []).map((row) => [row.id, row.description || '']),
);

const FACTION_ORDER = Object.freeze([
  FACTIONS.BRIGADA,
  FACTIONS.CARTEL,
  FACTIONS.DEBUSOLATI,
]);

function getDeckSummary(mode) {
  const deck = getRoleDeck(mode);
  const counts = new Map();
  for (const id of deck) {
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  const summary = [];
  for (const faction of FACTION_ORDER) {
    for (const role of ROLES) {
      if (role.faction !== faction) continue;
      const count = counts.get(role.id) || 0;
      if (!count) continue;
      summary.push({
        roleId: role.id,
        name: role.name,
        alias: role.alias || '',
        faction: role.faction,
        count,
        nightAction: role.nightAction,
        description: ROLE_DESCRIPTION[role.id] || '',
      });
    }
  }
  return summary;
}

module.exports = {
  FACTIONS,
  NIGHT_ACTIONS,
  ROLES,
  MODE_FESTIVAL,
  MODE_CONCERT_MIC,
  CONCERT_MIC_DECK,
  getRole,
  formatRoleLabel,
  getRoleDeck,
  getDeckSummary,
  FACTION_ORDER,
};
