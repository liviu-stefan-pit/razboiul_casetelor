'use strict';

const fs = require('fs');
const path = require('path');
const { fold, splitWords } = require('./nameResolver');

const SWEARS_PATH = path.join(__dirname, '..', 'config', 'bot_chat', 'swears.json');

const CORE_STEMS = [
  'bleat', 'blyat', 'blya', 'suka', 'cyka', 'pizdec', 'pizdet', 'pizda',
  'nahui', 'hui', 'futu', 'pula', 'muie', 'sictir', 'cacat', 'rahat',
  'durak', 'ebanat', 'kretin', 'idiot', 'idiota', 'boule', 'prostule',
  'yob', 'zaebis', 'huyovo', 'naher', 'kkt', 'dracu', 'dobitoc',
  'natarau', 'cacacios', 'golan', 'lichea', 'canalie', 'ticalos',
  'scurs', 'parazit', 'trantor', 'pungas', 'banditule', 'animalule',
];

const INSULT_BASES = [
  'prost', 'bou', 'boi', 'cretin', 'tampit', 'idio', 'imbecil',
  'nesimtit', 'jeg', 'jegos', 'gunoi', 'mizerabil', 'nenorocit',
  'handicapat', 'retardat', 'netot', 'bleg',
];

const INSULT_SUFFIXES = ['ule', 'ul', 'a', 'o', 'i', 'ilor', 'oaica', 'e', 'le', 'ului'];

const STEM_DENY = new Set([
  'festival', 'scena', 'caseta', 'playback', 'treaba', 'jale', 'capu',
  'mine', 'doamne', 'aoleu', 'vai', 'naiba', 'total', 'bune', 'gata',
  'serios', 'acum', 'teatru', 'pace', 'bine', 'pai', 'microfon',
  'cenzura', 'diurna', 'bufet', 'vot', 'urna', 'sala', 'noapte',
  'dimineata', 'scena', 'casetofon', 'nechezol', 'parizer', 'gazoasa',
  'toaleta', 'magnetofon', 'pletele', 'voce', 'lemn', 'tovara',
  'tovarase', 'tovarasa', 'frate', 'soro', 'baiatule', 'puiule',
  'nene', 'boss', 'artistule', 'campionule', 'desteptule', 'smechere',
  'afonule', 'acuzatule', 'nevinovatule', 'martirule', 'condamnatule',
  'avocatule', 'judecatorule', 'vorbaretule', 'tacutule', 'sfantule',
  'tapule', 'mielule', 'playbackist', 'colhoz', 'cico', 'județ',
  'judet', 'judeteana', 'curentu', 'sigurante', 'huiduiala',
  'cronometru', 'partitura', 'alibi', 'lacrimi', 'egalitate',
  'preselectie', 'demascare', 'sedinta', 'cabina', 'vestiar',
  'mixer', 'hol', 'cor', 'armonie', 'turneu', 'bilet', 'stampila',
  'anulare', 'pumnu', 'bisnita', 'sacou', 'pernite', 'detectoru',
  'bipu', 'aparat', 'semnal', 'lanțu', 'lantu', 'trombon', 'alama',
  'samsar', 'impostor', 'rocker', 'paznic', 'cenzor', 'grupista',
  'solist', 'chitarist', 'sunetist', 'festivalu', 'autobuz',
  'botosani', 'vatican', 'cultura', 'casa', 'rebut', 'nodu',
  'turmă', 'turma', 'martor', 'aparare', 'acuzat', 'teatru',
  'curat', 'cinstit', 'vinovat', 'nevinovat', 'suspect',
]);

const YOU_RE = /\b(tu|tie|tine|esti|bai|te)\b/;

let cached = null;

function collapseRepeats(value) {
  return String(value || '').replace(/(.)\1+/g, '$1');
}

function expandInsults() {
  const out = new Set();
  for (const base of INSULT_BASES) {
    out.add(base);
    for (const suf of INSULT_SUFFIXES) out.add(base + suf);
  }
  return out;
}

const INSULT_FORMS = expandInsults();

function isCoreHit(word, cores) {
  if (cores.has(word) || INSULT_FORMS.has(word)) return true;
  for (const stem of cores) {
    if (stem.length >= 4 && word.startsWith(stem)) return true;
    if (stem.length >= 4 && word.includes(stem)) return true;
  }
  for (const base of INSULT_BASES) {
    if (base.length >= 4 && word.startsWith(base)) return true;
    if (word === base) return true;
  }
  return false;
}

function buildLexicon(swears) {
  const cores = new Set([...CORE_STEMS, ...INSULT_BASES]);
  const stems = new Set([...CORE_STEMS, ...INSULT_FORMS]);
  const phrases = [];

  for (const list of Object.values(swears || {})) {
    for (const raw of list || []) {
      const folded = fold(raw).replace(/[-']/g, ' ');
      const words = splitWords(folded);
      const hasCore = words.some((w) => isCoreHit(w, cores))
        || CORE_STEMS.some((s) => s.length >= 4 && folded.includes(s));
      if (!hasCore) continue;
      for (const w of words) {
        if (w.length >= 3 && !STEM_DENY.has(w) && isCoreHit(w, cores)) stems.add(w);
      }
      const content = words.filter((w) => w.length >= 3);
      if (content.length >= 2) {
        const phrase = content.join(' ');
        if (phrase.length >= 7) phrases.push(phrase);
      }
    }
  }

  return { stems, phrases };
}

function loadLexicon() {
  if (cached) return cached;
  let swears = {};
  try {
    swears = JSON.parse(fs.readFileSync(SWEARS_PATH, 'utf8'));
  } catch (err) {
    swears = {};
  }
  cached = buildLexicon(swears);
  return cached;
}

function detectSwear(folded) {
  const text = collapseRepeats(String(folded || ''));
  if (!text) return false;
  const lex = loadLexicon();
  const words = splitWords(text);
  for (const w of words) {
    if (lex.stems.has(w)) return true;
    for (const stem of lex.stems) {
      if (stem.length >= 4 && w.startsWith(stem)) return true;
    }
  }
  for (const phrase of lex.phrases) {
    if (text.includes(phrase)) return true;
  }
  return false;
}

function hasSwear(text) {
  const folded = fold(String(text || '')).replace(/[-']/g, ' ');
  return detectSwear(folded);
}

function isSecondPerson(folded) {
  return YOU_RE.test(String(folded || ''));
}

module.exports = {
  CORE_STEMS,
  INSULT_BASES,
  YOU_RE,
  loadLexicon,
  buildLexicon,
  detectSwear,
  hasSwear,
  isSecondPerson,
  collapseRepeats,
};
