'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { assignPersona, REGION_KEYS, regionFromName } = require('../src/botPersona');
const { loadChatPack, preferRegion } = require('../src/botChat');

const CRYPTIC = [
  /n-are față de noapte/i,
  /vinovatul e tăcere/i,
  /îmi tai pletele/i,
  /banda inversă/i,
  /ratat autobuzu/i,
  /restu['’]? e zgomot/i,
  /un ultim cuvânt nu e dovadă de vină/i,
  /\bcartel/i,
  /\bbrigad/i,
  /sunetist|cenzor|rockerul|paznicul|detectorul|grupista/i,
  /mixerul nu minte/i,
  /turma /i,
];

describe('bot voice', () => {
  const pack = loadChatPack();

  it('assignPersona sets a stable region and drunkness', () => {
    const a = { name: 'Jan Bateristul' };
    const b = { name: 'Jan Bateristul' };
    assignPersona(a, () => 0.4);
    assignPersona(b, () => 0.9);
    assert.equal(a.persona.region, b.persona.region);
    assert.ok(REGION_KEYS.includes(a.persona.region));
    assert.ok(a.persona.drunkness >= 0 && a.persona.drunkness <= 1);
    assert.ok(REGION_KEYS.includes(regionFromName('Vali Vobler')));
  });

  it('templates keep counts and regional tags', () => {
    const general = Object.values(pack.general).reduce((n, a) => n + a.length, 0);
    const swears = Object.values(pack.swears).reduce((n, a) => n + a.length, 0);
    const defense = (pack.defense.generic || []).length
      + (pack.defense.self || []).length
      + (pack.defense.attack || []).length
      + Object.values(pack.defense.roles || {}).reduce((n, a) => n + a.length, 0);
    assert.ok(general >= 660, `general=${general}`);
    assert.ok(swears >= 590, `swears=${swears}`);
    assert.ok(defense >= 320, `defense=${defense}`);
    const tagged = Object.values(pack.general).flat().filter((t) => t.r);
    assert.ok(tagged.length >= general * 0.9, `tagged=${tagged.length}`);
    for (const region of REGION_KEYS) {
      assert.ok(tagged.some((t) => t.r === region), region);
    }
  });

  it('preferRegion keeps the bot on its own dialect', () => {
    const list = pack.general.acuza;
    const pool = preferRegion(list, 'ardeal', () => 0);
    assert.ok(pool.length);
    assert.ok(pool.every((t) => !t.r || t.r === 'ardeal'));
  });

  it('deschidere is a sentence, not swear salad', () => {
    const salad = /\b(in plm|plm|blyat|suka|muie|fuck|nahui|na hui|pizdec|wtf)\b/gi;
    for (const tpl of pack.general.deschidere || []) {
      const stripped = String(tpl.t)
        .replace(/\{inj\}/g, '')
        .replace(salad, '')
        .replace(/[^a-zăâîșț ]/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const words = stripped.split(' ').filter(Boolean);
      assert.ok(words.length >= 4, tpl.t);
    }
  });

  it('does not keep the old cryptic riddles', () => {
    const texts = [
      ...Object.values(pack.general).flat(),
      ...Object.values(pack.roles).flatMap((g) => Object.values(g).flat()),
      ...(pack.defense.generic || []),
      ...(pack.defense.self || []),
      ...(pack.defense.attack || []),
      ...Object.values(pack.defense.roles || {}).flat(),
    ].map((t) => t.t);
    const hits = [];
    for (const text of texts) {
      for (const re of CRYPTIC) {
        if (re.test(text)) hits.push(text);
      }
    }
    assert.deepEqual(hits, []);
  });
});
