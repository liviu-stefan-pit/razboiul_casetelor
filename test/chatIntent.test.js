'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { classifyIntent, polarityFromIntent } = require('../src/chatIntent');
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
});
