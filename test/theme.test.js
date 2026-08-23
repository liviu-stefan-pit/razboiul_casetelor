'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Theme = require('../public/js/theme');

function memoryStore(initial) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
}

function fakeRoot() {
  const attrs = {};
  return {
    attrs,
    setAttribute(key, value) {
      attrs[key] = value;
    },
  };
}

describe('theme', () => {
  it('normalizes unknown values to dark', () => {
    assert.equal(Theme.normalize('dark'), 'dark');
    assert.equal(Theme.normalize('normal'), 'normal');
    assert.equal(Theme.normalize('light'), 'dark');
    assert.equal(Theme.normalize(''), 'dark');
    assert.equal(Theme.normalize(null), 'dark');
    assert.equal(Theme.DEFAULT, 'dark');
  });

  it('loads the stored theme and defaults to dark', () => {
    assert.equal(Theme.load(memoryStore({})), 'dark');
    assert.equal(Theme.load(memoryStore({ theme: 'normal' })), 'normal');
    assert.equal(Theme.load(memoryStore({ theme: 'neon' })), 'dark');
  });

  it('saves only dark or normal', () => {
    const store = memoryStore({});
    assert.equal(Theme.save('normal', store), 'normal');
    assert.equal(store.getItem('theme'), 'normal');
    assert.equal(Theme.save('whatever', store), 'dark');
    assert.equal(store.getItem('theme'), 'dark');
  });

  it('applies data-theme on the root', () => {
    const root = fakeRoot();
    Theme.apply('normal', root);
    assert.equal(root.attrs['data-theme'], 'normal');
    Theme.apply('nope', root);
    assert.equal(root.attrs['data-theme'], 'dark');
  });

  it('toggles dark and normal', () => {
    const store = memoryStore({});
    const root = fakeRoot();
    assert.equal(Theme.toggle(store, root), 'normal');
    assert.equal(store.getItem('theme'), 'normal');
    assert.equal(root.attrs['data-theme'], 'normal');
    assert.equal(Theme.toggle(store, root), 'dark');
    assert.equal(store.getItem('theme'), 'dark');
    assert.equal(Theme.label('dark'), 'Temă: Întunecat');
    assert.equal(Theme.label('normal'), 'Temă: Luminos');
  });
});
