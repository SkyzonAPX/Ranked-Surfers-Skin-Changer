const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const I = require('../extension/src/i18n.js');
const read = (f) => fs.readFileSync(`${__dirname}/../extension/${f}`, 'utf8');

test('every language translates every key', () => {
  const keys = Object.keys(I.STRINGS.fr).sort();
  assert.deepStrictEqual(Object.keys(I.LANGS), ['fr', 'en', 'es', 'de']);
  for (const lang of Object.keys(I.LANGS)) {
    assert.deepStrictEqual(Object.keys(I.STRINGS[lang]).sort(), keys, lang);
    for (const key of keys) assert.ok(I.STRINGS[lang][key].trim(), `${lang}.${key}`);
  }
});

test('chosen language, else the browser’s, else English', () => {
  assert.strictEqual(I.pick('es', 'fr-FR'), 'es');
  assert.strictEqual(I.pick(undefined, 'de-AT'), 'de');
  assert.strictEqual(I.pick('', 'fr'), 'fr');
  assert.strictEqual(I.pick(undefined, 'ja-JP'), 'en');
});

test('t substitutes values and returns unknown messages unchanged', () => {
  assert.strictEqual(I.t('en', 'needPng', { width: 64, height: 64 }), 'A 64×64 PNG is required.');
  assert.strictEqual(I.t('en', 'ancien message'), 'ancien message');
});

test('every key used by the pages and the game exists', () => {
  const sources = ['popup.html', 'editor.html', 'popup.js', 'editor.js', 'src/page.js'].map(read).join('\n');
  const used = [...sources.matchAll(/data-i18n(?:-label)?="([^"]+)"|\bt\('([^']+)'|error: '([^']+)'/g)].map((m) => m[1] || m[2] || m[3]);
  assert.ok(used.length > 30);
  for (const key of used) assert.ok(I.STRINGS.fr[key], `missing key : ${key}`);
  for (const { STYLES } of [require('../extension/src/aura.js'), require('../extension/src/trail.js')]) {
    for (const id of Object.keys(STYLES)) assert.ok(I.STRINGS.fr[`style.${id}`], id);
  }
});
