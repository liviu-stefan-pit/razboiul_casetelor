'use strict';

console.error('rewriteChatVoice.js e retras. Producea salată de injurături. Folosește scripts/gen_bot_chat.js.');
process.exit(1);

const fs = require('fs');
const path = require('path');

const MD = 'moldova_ro';
const BAS = 'basarabia';
const ARD = 'ardeal';
const SUD = 'sud';
const RS = [MD, BAS, ARD, SUD];

const PALETTE = {
  [MD]: {
    h: ['ba', 'măi', 'io zic', 'păi', 'wait', 'stai'],
    t: ['in plm', 'blyat', 'wtf', 'bro', 'da-l', 'idk'],
  },
  [BAS]: {
    h: ['ba', 'blyat', 'da ce', 'amu', 'suka', 'wait'],
    t: ['na hui', 'suka', 'pizdec', 'wtf', 'davai', 'in plm'],
  },
  [ARD]: {
    h: ['no', 'măi', 'wait', 'ba', 'stai', 'păi'],
    t: ['blyat', 'wtf', 'no', 'in plm', 'bro', 'idk'],
  },
  [SUD]: {
    h: ['ba', 'bre', 'plm', 'wtf', 'băi', 'stai'],
    t: ['in plm', 'muie', 'fuck', 'blyat', 'da-l in plm', 'wtf'],
  },
};

function T(r, t) {
  return { t: String(t).replace(/\s+/g, ' ').trim(), r };
}

function needOf(text) {
  const need = [];
  for (const tok of [
    'n1', 'n2', 'acuzator', 'tinta', 'mort', 'morti',
    'vizitator', 'vizitatori', 'rezultat', 'rol', 'lider',
    'vorbitor', 'aliat', 'eu',
  ]) {
    if (String(text).includes(`{${tok}}`)) need.push(tok);
  }
  return need;
}

function withNeed(list) {
  return list.map((item) => {
    const need = needOf(item.t);
    return need.length ? { t: item.t, r: item.r, need } : { t: item.t, r: item.r };
  });
}

function skipDups(list, where) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = typeof item === 'string' ? item : item.t;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  if (!out.length) throw new Error(`${where} empty`);
  return out;
}

function finish(list, where) {
  const out = withNeed(skipDups(list, where));
  const banned = /cartel|brigad|sunetist|cenzor|rocker|paznic|detector|grupist|bi[sș]ni[tț]|samsar|trombon|impostor|pirotehn|solist|chitarist|afon|playbackist|debusolat/i;
  for (const item of out) {
    const plain = item.t.replace(/\{rol\}/g, '');
    if (banned.test(plain)) throw new Error(`${where} banned word: ${item.t}`);
  }
  return out;
}

function writeJson(rel, data) {
  fs.writeFileSync(path.join(__dirname, '..', rel), `${JSON.stringify(data, null, 2)}\n`);
}

function paint(region, cores) {
  const p = PALETTE[region];
  const out = [];
  cores.forEach((core, i) => {
    const h = p.h[i % p.h.length];
    const t = p.t[i % p.t.length];
    const h2 = p.h[(i + 2) % p.h.length];
    const t2 = p.t[(i + 3) % p.t.length];
    out.push(T(region, `${h} ${core} ${t}`));
    out.push(T(region, `${h2} ${core} ${t2}`));
  });
  return out;
}

function allPaint(cores) {
  return RS.flatMap((r) => paint(r, cores));
}

function take(list, n) {
  const uniqed = skipDups(list, 'take');
  const buckets = { [MD]: [], [BAS]: [], [ARD]: [], [SUD]: [] };
  for (const item of uniqed) {
    (buckets[item.r] || buckets[SUD]).push(item);
  }
  const out = [];
  let i = 0;
  while (out.length < n && i < n) {
    for (const r of RS) {
      if (buckets[r][i]) out.push(buckets[r][i]);
      if (out.length >= n) break;
    }
    i += 1;
    if (RS.every((r) => i >= buckets[r].length)) break;
  }
  return out;
}

const ACCUSE = [
  '{n1} e criminal',
  '{n1} e ăla',
  '{n1} minte',
  'votez {n1}',
  'da-l afară pe {n1}',
  '{n1} a omorât',
  '{n1} e vinovat',
  'e {n1}',
  '{n1} tace deci e ăla',
  'kill {n1}',
  '{n1} e sus',
  'nu-l cred pe {n1}',
  '{n1} râde',
  '{n1} se preface',
  '{n1} și {n2} mint amândoi',
  '{n1} cu {n2} îs ăia',
  'pe {lider} nu, pe {n1} da',
];

const DEFEND = [
  'nu {n1}',
  'lăsați-l pe {n1}',
  '{n1} e prost nu e criminal',
  '{n1} a băut doar',
  '{n1} n-a omorât',
  'nu-l dați pe {n1}',
  '{n1} e beat',
  '{n1} e ok',
  'nu e {n1}',
];

const SELF = [
  'nu eu',
  'n-am omorât',
  'am băut și-am dormit',
  'sunt beat nu criminal',
  'nu eu {inj}',
  'ce plm eu',
  'nu am făcut nimic',
  'am dormit',
  '{acuzator} minte',
  '{acuzator} dă în mine degeaba',
  'votează-l pe {n1} nu pe mine',
];

const OPEN = [
  'treziți-vă',
  'cine e ăla',
  'ziceți un nume',
  'am băut deja',
  'sunt beat',
  'hai vorbiți',
  'ce s-a întâmplat',
  'iar a murit cineva',
  'votează cineva',
  '{inj} iar începem',
  'wait ce facem',
  'idk cine e',
  'come on un nume',
  'stai că nu văd',
  'unde e paharu',
];

const DEAD = [
  'păcat de {mort}',
  '{mort} e jos',
  'iar {mort}',
  '{mort} s-a dus',
  'săracu {mort}',
  '{morti} gata',
  'au omorât pe {mort}',
];

const HAOS = [
  'unde e paharu',
  'mi-e sete',
  'sunt beat',
  'wait what',
  'lol',
  'ce plm',
  'am uitat',
  'stai stai',
  'bro',
  'davai',
  'ok ok',
  '{inj}',
  'nu mai văd',
  'cine a luat țigara',
  'idk',
  '{n1} wait nu',
];

const PRESS = [
  'votați',
  'votați pe {n1}',
  'hai {n1}',
  'acum {n1}',
  'gata votez {n1}',
  'nu mai stați',
  'pe {lider} da',
  'click pe {n1}',
];

const PARA = [
  'toți mint',
  '{n1} se uită aiurea',
  '{n1} și {n2} vorbesc între ei',
  'nu cred pe nimeni',
  '{n1} tace',
  'unul râde',
  '{n1} e prea chill',
];

const AGREE = [
  'da {vorbitor}',
  'ok {vorbitor}',
  '{vorbitor} are dreptate',
  'da bro {vorbitor}',
  'true {vorbitor}',
  'și eu {vorbitor}',
  'votez cu {vorbitor}',
  'yes {vorbitor}',
];

const DIS = [
  'nu {vorbitor}',
  '{vorbitor} e beat',
  'stfu {vorbitor}',
  '{vorbitor} minte',
  'nu cred {vorbitor}',
  'wrong {vorbitor}',
  '{vorbitor} zice {n1} eu zic nu',
  'taci {vorbitor}',
];

const BACK = [
  '{inj} {vorbitor}',
  '{vorbitor} {inj}',
  'stfu {vorbitor} {inj}',
  'muie {vorbitor}',
  '{vorbitor} du-te nahui {inj}',
  'fuck you {vorbitor}',
  '{inj} taci {vorbitor}',
  'ce plm {vorbitor}',
];

const REACT = [
  '{vorbitor} înjură',
  'ok {vorbitor} {inj}',
  '{vorbitor} s-a aprins',
  'lol {vorbitor}',
  'calm {vorbitor}',
  '{vorbitor} e beat {inj}',
];

const OTHER = [
  'lăsați-l pe {n1}',
  'nu {n1}',
  '{aliat} e ok',
  'lăsați-l pe {aliat}',
  '{acuzator} dă în {n1} degeaba',
  '{n1} n-are treabă',
  'nu-l omorâți pe {n1}',
];

const SHORT = [
  'votez {n1}',
  'e {n1}',
  'nu {n1}',
  '{n1}',
  'gata',
  'hai',
  'wtf',
  'blyat',
  'ok',
  'nu',
  'da',
  'idk',
  'stai',
  'wait',
  'plm',
  'lol',
  'suka',
  'bro',
  '{n1} da',
  '{n1} nu',
];

const ASK = [
  '{vorbitor} de ce',
  '{n1} unde-ai fost',
  'de ce {n1} nu {n2}',
  '{vorbitor} votezi sau vorbești',
  'cine l-a văzut pe {n1}',
  '{vorbitor} repetă am băut',
  'avem ceva ori ghicit',
  '{n1} zi',
];

const SCOLD = [
  '{vorbitor} taci',
  '{vorbitor} jos',
  'nu țipa {vorbitor}',
  '{vorbitor} ești beat',
  'stop {vorbitor}',
  '{vorbitor} un nume',
  'gata {vorbitor}',
  '{vorbitor} {inj} destul',
];

function cat(cores, extra = []) {
  return take(allPaint(cores).concat(extra), 72);
}

const general = {
  deschidere: cat(OPEN),
  acuza: cat(ACCUSE),
  apara: cat(SELF.concat(DEFEND.slice(0, 4))),
  bocet: cat(DEAD),
  haos: cat(HAOS),
  presiune_vot: cat(PRESS),
  paranoia: cat(PARA),
  agree: cat(AGREE),
  disagree: cat(DIS),
  swear_back: cat(BACK),
  react_swear: cat(REACT),
  defend_other: cat(OTHER),
  short: cat(SHORT),
  question: cat(ASK),
  scold: cat(SCOLD),
};

const FILL = [
  'votez {n1}',
  '{n1} e ăla',
  '{n1} e criminal',
  '{n1} minte',
  'idk dar {n1}',
  '{n1} și {n2} mint',
  'am băut da {n1}',
  'nu {n1} stai ba da {n1}',
  '{inj} {n1}',
  'kill {n1}',
  '{n1} tace',
  'da-l pe {n1}',
];

function filler() {
  return take(allPaint(FILL), 52);
}

function aparaRole() {
  return take(allPaint([
    'nu eu',
    'n-am omorât',
    'am băut',
    '{acuzator} minte',
    'ce plm eu',
  ]), 12);
}

function infoLines(cores) {
  return take(allPaint(cores), 16);
}

const roles = {
  sunetist: {
    info: infoLines([
      '{tinta} e {rezultat} am verificat',
      'l-am băgat în priză pe {tinta} iese {rezultat}',
      'ba {tinta} {rezultat}',
      'am ascultat pe {tinta} e {rezultat}',
    ]),
    lie: infoLines([
      '{n1} e curat idk',
      'am verificat pe {n1} e ok wait',
      'sunt {rol} bro',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  rocker: {
    info: infoLines([
      'l-am ținut pe {tinta} e viu',
      '{tinta} trebuia să moară n-a murit',
      'am stat la {tinta} e ok',
    ]),
    lie: infoLines([
      'am păzit pe cineva nu zic',
      '{n1} e ăla',
      'sunt {rol} idk',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  grupista: {
    info: infoLines([
      'l-am ținut pe {tinta} n-a putut face nimic',
      '{tinta} a stat cu mine',
      'am blocat pe {tinta}',
    ]),
    lie: infoLines([
      'l-am ținut pe {n1}',
      'sunt {rol} wait',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  cenzor: {
    info: infoLines([
      'votu meu e dublu votez {n1}',
      'eu apăs de două ori pe {n1}',
    ]),
    lie: infoLines([
      'zic {n1} că pot',
      'sunt {rol} lol',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  paznic: {
    info: infoLines([
      'la {tinta} a venit {vizitator}',
      'am văzut la {tinta}: {vizitatori}',
      '{vizitator} s-a dus la {tinta}',
    ]),
    lie: infoLines([
      'la {n1} s-a umblat',
      'sunt {rol} bro',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  detector: {
    info: infoLines([
      '{tinta} e {rezultat}',
      'l-am mirosit pe {tinta} {rezultat}',
      'ba {tinta} iese {rezultat}',
    ]),
    lie: infoLines([
      '{n1} e ciudat',
      'sunt {rol} idk',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  chitarist: {
    info: infoLines([
      'n-am nimic noaptea zic {n1}',
      'eu doar cânt da {n1} e ăla',
    ]),
    lie: infoLines([
      'am visat că {n1} e ăla',
    ]),
    filler: filler(),
    apara: aparaRole(),
  },
  bisnitar: {
    info: infoLines(['uitați-vă la {n1}', '{n1} e ăla']),
    lie: infoLines(['sunt {rol} bro', '{n1} e curat wait']),
    filler: filler(),
    apara: aparaRole(),
  },
  impostor: {
    info: infoLines(['{n1} e ăla']),
    lie: infoLines(['sunt {rol}', 'am auzit de {n1}']),
    filler: filler(),
    apara: aparaRole(),
  },
  bataus: {
    info: infoLines(['{n1} e ăla da-l']),
    lie: infoLines(['sunt {rol} idk', '{n1} minte']),
    filler: filler(),
    apara: aparaRole(),
  },
  samsar: {
    info: infoLines(['{n1} e sus']),
    lie: infoLines(['sunt {rol} wait', 'nu {n1} stai ba da {n1}']),
    filler: filler(),
    apara: aparaRole(),
  },
  trombonist: {
    info: infoLines(['eu suflu da {n1} e ăla']),
    lie: infoLines(['sunt {rol} lol']),
    filler: filler(),
    apara: aparaRole(),
  },
  afon: {
    info: infoLines([
      'votați-mă',
      'da-mă afară',
      'eu vreau afară ori {n1}',
    ]),
    lie: infoLines([
      'sunt {rol} dați-mă afară',
      'votează-mă pls',
    ]),
    filler: take(allPaint([
      'votați-mă in plm',
      'eu cânt urât votați-mă',
      '{n1} e ok pe mine da-mă',
      'hai kill me',
    ]).concat(filler()), 52),
    apara: take(allPaint([
      'nu mă apărați dați-mă afară',
      'votați-mă {inj}',
      'da pls vote me',
    ]), 12),
  },
  pirotehnist: {
    info: infoLines(['miroase a fum da {n1}']),
    lie: infoLines(['sunt {rol}', '{n1} e ăla']),
    filler: filler(),
    apara: aparaRole(),
  },
  solist: {
    info: infoLines(['eu cânt singur {n1} umblă']),
    lie: infoLines(['sunt {rol} bro', '{n1} e problema']),
    filler: filler(),
    apara: aparaRole(),
  },
};

const defense = {
  generic: take(allPaint([
    'lăsați-l pe {tinta}',
    'nu {tinta}',
    '{tinta} e beat nu e ăla',
    '{acuzator} dă în {tinta} degeaba',
    '{tinta} n-a omorât',
    '{n1} e mai ăla decât {tinta}',
    'nu-l dați pe {tinta}',
    '{tinta} e ok',
  ]), 36),
  self: take(allPaint([
    'nu eu am băut',
    'n-am omorât',
    '{acuzator} n-are nimic',
    'am dormit',
    '{inj} nu eu',
    'sunt beat nu criminal',
    'dați-l pe {n1}',
    'ce plm eu',
  ]), 36),
  attack: take(allPaint([
    '{tinta} e ăla',
    'da-l pe {tinta}',
    '{tinta} minte',
    '{inj} {tinta}',
    '{tinta} dă vina pe {n1} ca să scape',
    'kill {tinta}',
    '{tinta} recită',
    'nu coborâm {tinta} iese',
  ]), 36),
};

defense.roles = {};
for (const id of Object.keys(roles)) {
  defense.roles[id] = take(allPaint([
    'nu eu n-am omorât',
    '{acuzator} n-are nimic',
    'am băut atât',
    'sunt {eu} nu criminal',
  ]), 16);
}

const botLines = {
  A: [
    'ba ăla tace da-l in plm',
    'wtf e ăla criminal',
    'votez pe ăla blyat',
    'stai wait ăla e ăla',
    'bro minte',
    'da-l afară suka',
    'am văzut ceva noaptea idk',
    'kill him',
    'tace de când am întrebat',
    'e beat ori e criminal ori amândouă',
  ],
  B: [
    'nu eu am dormit',
    'n-am omorât plm',
    'am băut atât',
    'ce plm eu',
    'sunt beat nu ăla',
    'n-am ieșit din cabină',
    'zi o faptă nu nervi',
    'votează pe altu',
  ],
  C: [
    'unde e paharu',
    'am auzit ceva noaptea',
    'cine a băut gazoasa',
    'sunt beat',
    'wait what',
    'idk',
    'lol',
    'hai votați',
    'ce plm e ăsta',
  ],
  D: [
    'păcat de el e jos',
    'iar au omorât pe unul',
    'săracu',
    'gata ăla s-a dus votăm',
  ],
};

const regionalSwears = {
  moldova_ro: [
    'in plm', 'da-l in plm', 'wtf', 'bro', 'fuck', 'wait',
    'stfu', 'holy shit', 'come on', 'idk', 'damn', 'no way',
  ],
  basarabia: [
    'blyat', 'suka', 'pizdec', 'na hui', 'davai', 'cyka',
    'wtf', 'fuck', 'stfu', 'holy shit', 'idk', 'bro',
  ],
  ardeal: [
    'wtf', 'bro', 'damn', 'idk', 'wait', 'no way',
    'blyat', 'in plm', 'fuck', 'lol', 'come on', 'stfu',
  ],
  sud: [
    'in plm', 'da-l in plm', 'muie', 'fuck', 'wtf', 'stfu',
    'kill him', 'holy shit', 'bro', 'damn', 'pizdec', 'suka',
  ],
};

function padRole(pack) {
  const n = Object.values(pack).reduce((c, a) => c + a.length, 0);
  if (n >= 60) return pack;
  pack.filler = skipDups(pack.filler.concat(filler()), 'pad');
  return pack;
}

function scrubSwear(s) {
  return String(s)
    .replace(/Cartel/gi, 'criminal')
    .replace(/Brigad[ăa]/gi, 'sală')
    .replace(/Sunetist/gi, 'ăla')
    .replace(/Cenzor/gi, 'ăla')
    .replace(/Playbackist/gi, 'mincinos')
    .replace(/afonule/gi, 'prostule')
    .replace(/mixer/gi, 'boxă');
}

function main() {
  const generalOut = {};
  for (const [k, list] of Object.entries(general)) {
    generalOut[k] = finish(list, `general.${k}`);
    if (generalOut[k].length < 34) throw new Error(`${k} too small ${generalOut[k].length}`);
  }

  const rolesOut = {};
  for (const [id, raw] of Object.entries(roles)) {
    rolesOut[id] = padRole({
      info: finish(raw.info, `${id}.info`),
      lie: finish(raw.lie, `${id}.lie`),
      filler: finish(raw.filler, `${id}.filler`),
      apara: finish(raw.apara, `${id}.apara`),
    });
    const n = Object.values(rolesOut[id]).reduce((c, a) => c + a.length, 0);
    if (n < 60) throw new Error(`${id} has ${n}`);
  }

  const defenseOut = {
    generic: finish(defense.generic, 'defense.generic'),
    self: finish(defense.self, 'defense.self'),
    attack: finish(defense.attack, 'defense.attack'),
    roles: {},
  };
  for (const [id, list] of Object.entries(defense.roles)) {
    defenseOut.roles[id] = finish(list, `defense.${id}`);
  }

  const swearsPath = path.join(__dirname, '..', 'config/bot_chat/swears.json');
  const swears = JSON.parse(fs.readFileSync(swearsPath, 'utf8'));
  for (const key of Object.keys(swears)) {
    swears[key] = swears[key].map(scrubSwear);
  }
  for (const [region, extra] of Object.entries(regionalSwears)) {
    const have = new Set([...(swears[region] || []), ...(swears.exclamatii || [])]);
    swears[region] = skipDups([...(swears[region] || []), ...extra.filter((s) => !have.has(s))], region);
  }

  writeJson('config/bot_chat/general.json', generalOut);
  writeJson('config/bot_chat/defense.json', defenseOut);
  for (const [id, pack] of Object.entries(rolesOut)) {
    writeJson(`config/bot_chat/roles/${id}.json`, pack);
  }
  writeJson('config/bot_chat/swears.json', swears);
  writeJson('config/bot_lines.json', botLines);

  const count = (obj) => Object.values(obj).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0);
  console.log(JSON.stringify({
    general: count(generalOut),
    generalCats: Object.fromEntries(Object.entries(generalOut).map(([k, v]) => [k, v.length])),
    roles: Object.values(rolesOut).reduce((n, p) => n + count(p), 0),
    defense: defenseOut.generic.length + defenseOut.self.length + defenseOut.attack.length
      + Object.values(defenseOut.roles).reduce((n, a) => n + a.length, 0),
    swears: Object.values(swears).reduce((n, a) => n + a.length, 0),
  }, null, 2));
}

main();
