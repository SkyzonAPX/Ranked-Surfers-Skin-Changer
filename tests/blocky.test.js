const test = require('node:test');
const assert = require('node:assert');
const B = require('../extension/src/blocky.js');
const fs = require('node:fs');
// Mesh read from the game, not published: the tests that need it are skipped without it.
const meshFile = `${__dirname}/../skins/coureur-mesh.json`;
const rest = fs.existsSync(meshFile) ? require(meshFile).mesh : null;
const needsMesh = { skip: rest ? false : 'skins/coureur-mesh.json is missing' };

// Test skin: opaque base, empty overlay except the given pixels.
function skin(over = []) {
  const px = new Uint8ClampedArray(64 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const overlay = (y < 16 && x >= 32) || (y >= 32 && y < 48) || (y >= 48 && (x < 16 || x >= 48));
    px[(y * 64 + x) * 4 + 3] = overlay ? 0 : 255;
  }
  for (const [x, y] of over) px[(y * 64 + x) * 4 + 3] = 255;
  return px;
}
const points = (v) => Array.from({ length: v.length / 6 }, (_, i) => [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]]);
const span = (v, k) => [Math.min(...points(v).map((p) => p[k])), Math.max(...points(v).map((p) => p[k]))];
const near = (a, b, e = 0.02) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} != ${b}`));
// Transforms the whole mesh (positions only).
const moved = (f) => { const m = Float32Array.from(rest); for (let i = 0; i < m.length; i += 6) m.set(f([m[i], m[i + 1], m[i + 2]]), i); return m; };

test('the model has the runner’s height and Minecraft proportions', () => {
  const m = B.build(skin());
  assert.strictEqual(m.verts.length / 6, 6 * 6 * 4);
  assert.strictEqual(m.uv.length / 2, m.verts.length / 6);
  near(span(m.verts, 1), [-5.7, 4.03]);
  near(span(m.verts, 0), [-2.43, 2.43]);
});

test('each opaque overlay pixel adds a small raised quad', () => {
  const plain = B.build(skin()), one = B.build(skin([[44, 8]])); // one pixel on the front of the hat
  assert.strictEqual(one.verts.length - plain.verts.length, 4 * 6);
  const quad = one.verts.slice(one.verts.length - 24);
  assert.ok(span(quad, 2)[0] > 1.22, 'the relief sticks out of the front face');
});

test('slim arms (Alex model) are detected', () => {
  const px = skin();
  for (let y = 20; y < 32; y++) for (let x = 54; x < 56; x++) px[(y * 64 + x) * 4 + 3] = 0;
  near(span(B.build(px).verts, 0), [-2.13, 2.13]);
});

test('standing pose: the model does not move; a quarter turn of the body is followed', needsMesh, () => {
  const model = B.build(skin()), body = B.groups(rest);
  assert.ok(body);
  near([...B.pose(model, body, Float32Array.from(rest))], [...model.verts]);
  const turn = ([x, y, z]) => [x, -z, y];
  const out = B.pose(model, body, moved(turn));
  const expected = points(model.verts).flatMap(turn);
  near(points(out).flat(), expected, 0.05);
});

test('a raised arm moves only that arm', needsMesh, () => {
  const model = B.build(skin()), body = B.groups(rest);
  // Right arm (negative x) rotated 90° forward around the shoulder.
  const mesh = moved(([x, y, z]) => (x < -0.82 && y > -2.55 && y < 1.6 ? [x, -2.3 - z, y + 2.3] : [x, y, z]));
  const out = points(B.pose(model, body, mesh)), before = points(model.verts);
  const changed = before.map((p, i) => Math.hypot(...p.map((v, k) => v - out[i][k])) > 0.3 ? model.part[i] : null).filter((v) => v !== null);
  assert.ok(changed.length > 0 && changed.every((p) => B.PARTS[p] === 'armR'));
});

test('no anchors taken mid-stride', needsMesh, () => {
  assert.strictEqual(B.groups(moved(([x, y, z]) => (y > 0.6 ? [x, y, z + Math.sign(x) * 0.8] : [x, y, z]))), null);
});

test('only the runner closest to the camera is replaced', () => {
  const self = B.selector();
  const me = {}, other = {};
  self(other, 40, 0); self(me, 12, 0.01);
  assert.strictEqual(self(me, 12, 1.2), true);
  assert.strictEqual(self(other, 40, 1.21), false);
  self(other, 8, 1.3); // briefly passes in front
  assert.strictEqual(self(me, 12, 1.31), true);
});
