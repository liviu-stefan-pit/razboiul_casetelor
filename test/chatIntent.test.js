'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { classifyIntent, classifyMessage, polarityFromIntent, hasSwear } = require('../src/chatIntent');
const { detectPolarity } = require('../src/nameResolver');

describe('chatIntent', () => {
  it('classifies accuse, defend, swear-at, agree, goof', () => {
    const accuse = classifyIntent('votez Vali, e suspect rau', [{ id: 'vali' }]);
    assert.equal(accuse.intent, 'vote_pressure');
    assert.deepEqual(accuse.targets, ['vali']);
    assert.equal(polarityFromIntent(accuse.intent), 'accuse');

    const defend = classifyIntent('lasati-l pe gigel, e curat', [{ id: 'gigel' }]);
    assert.equal(defend.intent, 'defend');
    assert.equal(polarityFromIntent(defend.intent), 'defend');

    const swearAt = classifyIntent('suka blyat gina, pizdec', [{ id: 'gina' }]);
    assert.equal(swearAt.intent, 'swear_at');
    assert.equal(swearAt.hasSwear, true);
    assert.deepEqual(swearAt.targets, ['gina']);

    const agree = classifyIntent('de acord, are dreptate');
    assert.equal(agree.intent, 'agree');

    const goof = classifyIntent('cine a baut toata gazoasa din culise');
    assert.equal(goof.intent, 'goof');
  });

  it('keeps detectPolarity as a thin wrapper', () => {
    assert.equal(detectPolarity('votez gina e suspect'), 'accuse');
    assert.equal(detectPolarity('lasati-l pe gigel, e curat'), 'defend');
    assert.equal(detectPolarity('asta a cantat playback'), 'neutral');
  });

  it('detects pack swears and ignores mild flavor', () => {
    assert.equal(hasSwear('futu-ti neamul'), true);
    assert.equal(hasSwear('muie'), true);
    assert.equal(hasSwear('yob tvoiu mat'), true);
    assert.equal(hasSwear('ce rahat e asta'), true);
    assert.equal(hasSwear('ce naiba'), false);
    assert.equal(hasSwear('aoleu'), false);
    assert.equal(hasSwear('bine ma'), false);
  });

  it('targets last speaker on a 2nd-person swear without a name', () => {
    const directed = classifyIntent('tu esti un rahat', [], { lastSpeakerId: 'vali' });
    assert.equal(directed.hasSwear, true);
    assert.equal(directed.intent, 'swear_at');
    assert.deepEqual(directed.targets, ['vali']);

    const room = classifyIntent('pizdec ce sala');
    assert.equal(room.hasSwear, true);
    assert.equal(room.intent, 'swear');
    assert.deepEqual(room.targets, []);

    const vali = { id: 'vali', name: 'Vali Playback', alive: true };
    const gina = { id: 'gina', name: 'Gina Basistă', alive: true };
    const classified = classifyMessage(
      { fromId: 'gina', text: 'du-te-n pula', channel: 'public' },
      [vali, gina],
      {
        state: {
          chat: { public: [{ fromId: 'vali', text: 'votez pe cineva' }] },
        },
      },
    );
    assert.equal(classified.intent, 'swear_at');
    assert.deepEqual(classified.targets, ['vali']);
  });

  it('a long line with a curse does not pin the last speaker', () => {
    const hit = classifyIntent(
      'Blyat, io m-am trezit și deja îmi vine să dau cu microfonu-n perete.',
      [],
      { lastSpeakerId: 'vali' },
    );
    assert.equal(hit.hasSwear, true);
    assert.notEqual(hit.intent, 'swear_at');
    assert.deepEqual(hit.targets, []);
  });
});
