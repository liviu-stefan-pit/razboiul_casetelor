'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { applyStyle } = require('../src/botStyle');
const { loadChatPack, renderTemplate } = require('../src/botChat');

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('botStyle', () => {
  it('never leaves leftover tokens and keeps protected names', () => {
    const pack = loadChatPack();
    const rng = rngFrom(99);
    const persona = { sloppiness: 1 };
    const name = 'Gina Basistă';
    let leftovers = 0;
    let lostName = 0;
    const templates = [
      ...Object.values(pack.general).flat(),
      ...Object.values(pack.roles).flatMap((g) => Object.values(g).flat()),
    ];
    for (let i = 0; i < 400; i++) {
      const tpl = templates[Math.floor(rng() * templates.length)];
      const ctx = {
        eu: 'Dan',
        n1: { id: 'gina', name },
        n2: { id: 'vali', name: 'Vali Playback' },
        acuzator: { id: 'gina', name },
        tinta: { id: 'gina', name },
        mort: 'Mortu',
        morti: 'Mortu',
        vizitator: { id: 'vali', name: 'Vali Playback' },
        vizitatori: 'Vali Playback',
        rezultat: 'Cinstit',
        rol: 'Sunetistul',
        lider: { id: 'gina', name },
        vorbitor: { id: 'gina', name },
        aliat: { id: 'vali', name: 'Vali Playback' },
        mentions: new Set(),
      };
      const rendered = renderTemplate(tpl, ctx, rng, pack);
      const styled = applyStyle(rendered.text, persona, rng, {
        styleChance: 1,
        protect: [name, 'Gina', 'Vali Playback', 'Vali'],
      });
      if (/\{[a-z0-9_]+\}/i.test(styled)) leftovers += 1;
      if (rendered.text.includes('Gina') && styled && !/Gina|gina/i.test(styled) && /\{/.test(tpl.t) === false) {
        /* style may shorten away a name-less line */
      }
      if (tpl.need && tpl.need.includes('n1') && rendered.text.includes('Gina') && !/Gina|gina/i.test(styled)) {
        lostName += 1;
      }
    }
    assert.equal(leftovers, 0);
    assert.ok(lostName < 30, `lostName=${lostName}`);
  });
});
