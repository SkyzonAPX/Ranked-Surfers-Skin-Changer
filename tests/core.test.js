const test = require('node:test');
const assert = require('node:assert');
const C = require('../extension/src/core.js');
const R = require('../extension/src/release.js');

test('findExtent returns the size', () => {
  assert.strictEqual(C.findExtent((i) => i < 1024, 8192), 1024);
  assert.strictEqual(C.findExtent(() => false, 8192), 0);
  assert.strictEqual(C.findExtent((i) => i < 1, 8192), 1);
});

test('flipRows reverses rows and round-trips', () => {
  const px = Uint8Array.from([1, 1, 1, 1, 2, 2, 2, 2]);
  const out = C.flipRows(px, 1, 2);
  assert.deepStrictEqual([...out], [2, 2, 2, 2, 1, 1, 1, 1]);
  assert.deepStrictEqual([...C.flipRows(out, 1, 2)], [...px]);
});

test('fingerprint depends on content and size', () => {
  const a = new Uint8Array(64), b = new Uint8Array(64);
  b[0] = 9;
  assert.strictEqual(C.fingerprint(a, 4, 4), C.fingerprint(a.slice(), 4, 4));
  assert.notStrictEqual(C.fingerprint(a, 4, 4), C.fingerprint(b, 4, 4));
  assert.notStrictEqual(C.fingerprint(a, 4, 4), C.fingerprint(a, 8, 2));
});

test('releaseOf reads the version hash', () => {
  assert.strictEqual(R.releaseOf('/game/releases/abbc9b17/storm.html'), 'abbc9b17');
  assert.strictEqual(R.releaseOf('/'), '');
});

test('isActive turns off when disabled or when the game changed', () => {
  assert.strictEqual(R.isActive({ enabled: true, verifiedRelease: 'a' }, 'a'), true);
  assert.strictEqual(R.isActive({ enabled: true, verifiedRelease: 'a' }, 'b'), false);
  assert.strictEqual(R.isActive({ enabled: false, verifiedRelease: 'a' }, 'a'), false);
  assert.strictEqual(R.isActive({ enabled: true }, ''), false);
});

test('the manifest targets the game page, with or without .html', () => {
  const { content_scripts: scripts } = require('../extension/manifest.json');
  const base = 'https://rankedsurfers.com/game/releases/abbc9b17/';
  for (const script of scripts) {
    const patterns = script.matches.map((m) => new RegExp(`^${m.replace(/[.?]/g, '\\$&').replace(/\*/g, '.*')}$`));
    for (const url of [`${base}storm`, `${base}storm.html`]) assert.ok(patterns.some((p) => p.test(url)), url);
  }
});

test('no file is loaded into two worlds', () => {
  const files = require('../extension/manifest.json').content_scripts.flatMap((c) => c.js);
  assert.strictEqual(new Set(files).size, files.length);
});

// Template layout with arbitrary colours (image coordinates; WebGL reads bottom-up).
function atlas(background, shoe, skin) {
  const px = new Uint8Array(1024 * 1024 * 4).fill(90);
  const rect = (x0, y0, x1, y1, color) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.set([...color, 255], ((1023 - y) * 1024 + x) * 4); };
  rect(639, 134, 824, 524, background);
  rect(824, 134, 1024, 524, skin);
  rect(639, 524, 1024, 764, skin);
  for (const y of [151, 326]) rect(667, y, 800, y + 148, shoe);
  return px;
}

test('isRunnerAtlas recognises the layout whatever the colours', () => {
  const skin = [245, 145, 115];
  assert.strictEqual(C.isRunnerAtlas(atlas([32, 32, 32], [255, 255, 255], skin), 1024, 1024), true);
  assert.strictEqual(C.isRunnerAtlas(atlas([204, 221, 230], [233, 48, 48], skin), 1024, 1024), true);
  assert.strictEqual(C.isRunnerAtlas(new Uint8Array(1024 * 1024 * 4).fill(200), 1024, 1024), false);
  assert.strictEqual(C.isRunnerAtlas(new Uint8Array(512 * 512 * 4), 512, 512), false);
});
