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

function getRoleDeck() {
  const deck = [];
  for (const role of ROLES) {
    for (let i = 0; i < role.count; i++) {
      deck.push(role.id);
    }
  }
  return deck;
}

module.exports = {
  FACTIONS,
  NIGHT_ACTIONS,
  ROLES,
  getRole,
  getRoleDeck,
};
