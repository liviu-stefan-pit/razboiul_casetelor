'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const names = require('../config/names.json');
const roles = require('../config/roles.json');
const { detectSwear, hasSwear, collapseRepeats } = require('../src/swearLexicon');
const { fold } = require('../src/nameResolver');
const { classifyIntent, classifyMessage } = require('../src/chatIntent');

describe('swearLexicon', () => {
  it('detects base Romanian insults and vocative forms', () => {
    const hits = [
      'prost', 'prostule', 'bou', 'boule', 'cretin', 'cretinule',
      'tampit', 'idioata', 'idiot', 'imbecil', 'nesimtit',
      'jegos', 'gunoi', 'mizerabil', 'nenorocit', 'netot', 'bleg',
    ];
    for (const word of hits) {
      assert.equal(detectSwear(fold(word)), true, word);
      assert.equal(hasSwear(word), true, word);
    }
  });

  it('collapses repeated letters so prooost and muieee still count', () => {
    assert.equal(collapseRepeats('prooost'), 'prost');
    assert.equal(collapseRepeats('muieee'), 'muie');
    assert.equal(hasSwear('Ion esti un prooost'), true);
    assert.equal(hasSwear('muieee'), true);
  });

  it('classifies a plain insult at a named player as swear_at', () => {
    const hit = classifyIntent('Ion esti un prost', [{ id: 'ion' }]);
    assert.equal(hit.hasSwear, true);
    assert.equal(hit.intent, 'swear_at');
    assert.deepEqual(hit.targets, ['ion']);
  });

  it('does not flag names, role names, or mild flavor words', () => {
    for (const name of names) {
      assert.equal(hasSwear(name), false, name);
    }
    for (const role of roles) {
      assert.equal(hasSwear(role.name), false, role.name);
      if (role.alias) assert.equal(hasSwear(role.alias), false, role.alias);
    }
    for (const word of ['festival', 'scena', 'naiba', 'aoleu', 'bine', 'vot', 'cenzor']) {
      assert.equal(hasSwear(word), false, word);
    }
  });

  it('attributes a nameless recent swear to the last speaker', () => {
    const classified = classifyMessage(
      { fromId: 'gina', text: 'muie', channel: 'public', at: 20_000 },
      [
        { id: 'vali', name: 'Vali Playback', alive: true },
        { id: 'gina', name: 'Gina Basistă', alive: true },
      ],
      {
        state: {
          chat: { public: [{ fromId: 'vali', text: 'votez pe cineva', at: 12_000 }] },
        },
        now: 20_000,
      },
    );
    assert.equal(classified.intent, 'swear_at');
    assert.deepEqual(classified.targets, ['vali']);
  });
});
