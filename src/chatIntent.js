'use strict';

const { fold, resolveMentions } = require('./nameResolver');
const { detectSwear, hasSwear, isSecondPerson } = require('./swearLexicon');

const ACCUSE_RE =
  /\b(suspect|votez|voteaza|votam|e mafia|e cartel|e din cartel|playbackist|vinovat|ala e|aia e|el e|ea e|cartelul|mafia|bisnitar|ucigas|afara cu|huiduim|jos cu|e vinovat|e vinovata|e fals|e playback)\b/;
const DEFEND_RE =
  /\b(nevinovat|e curat|e cinstit|lasati|cinstit|curat|nu e el|nu-i el|nu e ea|saracul|saraca|apar|lasati-l|lasati-o|lasatil|lasatio|innocent|lasa-l|lasa-o|e de-al nostru|e cuminte)\b/;
const SELF_RE = /\b(pe mine|nu eu|nu-s eu|nu sunt eu|io nu|eu nu|ma acuzi|ma baga|ma dati|nu mint)\b/;
const AGREE_RE = /\b(de acord|are dreptate|asa e|asa-i|corect|da boss|da frate|si io zic|si eu zic|tine-l|tineti-l|exact|bravo)\b/;
const DISAGREE_RE = /\b(nu e asa|ba nu|prostii|aiurea|te inseli|nu cred|ba minciuna|hai sictir cu|nu tineti|nu-l votati)\b/;
const SWEAR_RE =
  /\b(bleat|blyat|suka|cyka|pizdec|nahui|na hui|futu|pula|pizda|muie|sictir|cacat|rahat|durak|ebanat|kretin|idio[dt]|boule|prostule)\b/;
const CLAIM_RE = /\b(sunt |io sunt |eu sunt |claim|zic drept|sunt sunetist|sunt rocker|sunt paznic|sunt detector|sunt grupista|sunt cenzor|sunt chitarist)\b/;
const QUESTION_RE = /\?|(^|\s)(cine|unde|de ce|ce faci|ce zici|zi-ne|zi na)\b/;
const VOTE_RE = /\b(votez|votam|votati|huiduim|afara cu|jos cu|ultimele|se termina timpul|cronometru)\b/;
const GRIEF_RE = /\b(pacat|sarmanul|sarmana|a murit|a cazut|odihna|dumnezeu sa|i s-a taiat|victima)\b/;
const GOOF_RE =
  /\b(gazoasa|nechezol|parizer|bufet|cico|toaleta|eurovision|irina loghin|mi-e foame|autobuz|rujul|salam)\b/;

function uniqueIds(list) {
  const out = [];
  const seen = new Set();
  for (const id of list) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function intensityFrom(folded, flags) {
  let n = 0.35;
  if (flags.hasSwear) n += 0.25;
  if (ACCUSE_RE.test(folded) || VOTE_RE.test(folded)) n += 0.2;
  if (folded.length > 80) n += 0.1;
  return Math.max(0, Math.min(1, n));
}

function lastPublicSpeaker(state, exceptId) {
  if (!state) return null;
  const list = (state.chat && state.chat.public) || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i];
    if (!item || !item.fromId || item.fromId === exceptId) continue;
    return { id: item.fromId, at: item.at };
  }
  return null;
}

function lastPublicSpeakerId(state, exceptId) {
  const last = lastPublicSpeaker(state, exceptId);
  return last ? last.id : null;
}

function classifyIntent(text, mentions, opts = {}) {
  const raw = String(text || '');
  const folded = fold(raw).replace(/[-']/g, ' ');
  let mentionIds = uniqueIds(
    (mentions || [])
      .map((m) => (m && typeof m === 'object' ? m.id : m))
      .filter(Boolean),
  );
  const swore = detectSwear(folded);
  if (swore && !mentionIds.length && opts.lastSpeakerId) {
    const now = opts.now != null ? opts.now : Date.now();
    const at = opts.lastSpeakerAt;
    const recent = at == null || now - at < 20000;
    const words = folded.split(/\s+/).filter(Boolean).length;
    const shortBurst = words <= 5;
    if (isSecondPerson(folded) || (recent && shortBurst)) {
      mentionIds = [opts.lastSpeakerId];
    }
  }
  const accuse = ACCUSE_RE.test(folded);
  const defend = DEFEND_RE.test(folded);
  const self = SELF_RE.test(folded);
  const agree = AGREE_RE.test(folded);
  const disagree = DISAGREE_RE.test(folded);
  const claim = CLAIM_RE.test(folded);
  const question = QUESTION_RE.test(folded);
  const vote = VOTE_RE.test(folded);
  const grief = GRIEF_RE.test(folded);
  const goof = GOOF_RE.test(folded);

  let intent = 'neutral';
  if (swore && mentionIds.length) intent = 'swear_at';
  else if (self && (defend || accuse || swore)) intent = 'self_defense';
  else if (accuse && !defend) intent = vote ? 'vote_pressure' : 'accuse';
  else if (defend && !accuse) intent = 'defend';
  else if (accuse && defend) intent = folded.includes('votez') ? 'accuse' : 'defend';
  else if (agree && !disagree) intent = 'agree';
  else if (disagree) intent = 'disagree';
  else if (claim) intent = 'claim';
  else if (vote) intent = 'vote_pressure';
  else if (grief) intent = 'grief';
  else if (goof) intent = 'goof';
  else if (question) intent = 'question';
  else if (swore) intent = 'swear';

  return {
    intent,
    targets: mentionIds,
    hasSwear: swore,
    intensity: intensityFrom(folded, { hasSwear: swore }),
  };
}

function classifyMessage(msg, players, opts = {}) {
  if (!msg) return classifyIntent('');
  let mentions = [];
  if (msg.fromBot && Array.isArray(msg.mentions)) {
    mentions = msg.mentions.map((id) => ({ id }));
  } else if (players) {
    mentions = resolveMentions(msg.text || '', players, { onlyAlive: false });
  }
  const last = lastPublicSpeaker(opts.state, msg.fromId);
  const lastSpeakerId = opts.lastSpeakerId || (last && last.id);
  const lastSpeakerAt = opts.lastSpeakerAt != null ? opts.lastSpeakerAt : (last && last.at);
  const classified = classifyIntent(msg.text || '', mentions, {
    lastSpeakerId,
    lastSpeakerAt,
    now: opts.now != null ? opts.now : msg.at,
  });
  return {
    ...classified,
    fromId: msg.fromId || null,
    at: msg.at || Date.now(),
  };
}

function polarityFromIntent(intent) {
  if (intent === 'accuse' || intent === 'vote_pressure' || intent === 'swear_at') return 'accuse';
  if (intent === 'defend' || intent === 'self_defense') return 'defend';
  return 'neutral';
}

module.exports = {
  classifyIntent,
  classifyMessage,
  polarityFromIntent,
  hasSwear,
  lastPublicSpeakerId,
  ACCUSE_RE,
  DEFEND_RE,
  SWEAR_RE,
};
