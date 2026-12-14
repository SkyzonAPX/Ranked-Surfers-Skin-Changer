const test = require('node:test');
const assert = require('node:assert');
const Cape = require('../extension/src/cape.js');

test('the grid and its triangles are consistent', () => {
  const count = Cape.COLS * Cape.ROWS;
  assert.strictEqual(Cape.uvs().length, count * 2);
  assert.strictEqual(Cape.indices().length, (Cape.COLS - 1) * (Cape.ROWS - 1) * 6);
  assert.ok(Math.max(...Cape.indices()) === count - 1);
  assert.strictEqual(Cape.vertices(0).length, count * 6);
});

test('the collar stays fixed, the hem waves', () => {
  const a = Cape.vertices(0), b = Cape.vertices(0.4);
  for (let c = 0; c < Cape.COLS; c++) assert.deepStrictEqual([...a.slice(c * 6, c * 6 + 3)], [...b.slice(c * 6, c * 6 + 3)]);
  assert.notDeepStrictEqual([...a.slice(-6)], [...b.slice(-6)]);
});

test('the cape never goes through the back', () => {
  for (let t = 0; t < 10; t += 0.07) {
    const v = Cape.vertices(t);
    for (let i = 2; i < v.length; i += 6) assert.ok(v[i] <= -0.7, `z=${v[i]} à t=${t}`);
  }
});

test('the image is not mirrored seen from behind', () => {
  // Observed in game: negative x in runner space is on the right of the screen seen from behind.
  const v = Cape.vertices(0), u = Cape.uvs();
  assert.ok(v[0] < 0);
  assert.strictEqual(u[0], 1);
  assert.strictEqual(u[(Cape.COLS - 1) * 2], 0);
});

test('the collar sits at the shoulders and the cape is long', () => {
  const v = Cape.vertices(0);
  assert.ok(Math.abs(v[1] - -2.2) < 1e-6);
  assert.ok(Math.abs(v[v.length - 5] - 3.2) < 1e-6);
});

test('in the air, the hem rises and trails back', () => {
  const still = Cape.vertices(1, 0), air = Cape.vertices(1, 1), last = still.length - 6;
  assert.ok(air[last + 1] < still[last + 1] - 1, 'the hem rises (negative y is up)');
  assert.ok(air[last + 2] < still[last + 2] - 1, 'the hem moves back');
  assert.strictEqual(air[1], still[1]);
  for (let t = 0; t < 10; t += 0.07) {
    const a = Cape.vertices(t, 1);
    for (let i = 2; i < a.length; i += 6) assert.ok(a[i] <= -0.7);
  }
});

test('tracking detects a jump, then settles', () => {
  const lift = Cape.tracker();
  let t = 0;
  for (let i = 0; i < 20; i++) assert.strictEqual(lift(0, 1, 0, (t += 0.016)), 0);
  let up = 0;
  for (let i = 1; i <= 12; i++) up = lift(0, 1 + i * 0.2, 0, (t += 0.016));
  assert.ok(up > 0.3, `saut : ${up}`);
  // Another runner, elsewhere, stays calm.
  assert.strictEqual(lift(9, 1, 0, t), 0);
  let down = up;
  for (let i = 0; i < 120; i++) down = lift(0, 3.4, 0, (t += 0.016));
  assert.ok(down < 0.02, `retombée : ${down}`);
});

test('the cape stays lifted at the top of the jump', () => {
  const lift = Cape.tracker();
  let t = 0, value = 0;
  for (let i = 0; i < 20; i++) lift(0, 4.8, 0, (t += 0.016));
  for (let i = 1; i <= 30; i++) value = lift(0, 4.8 + i * 0.2, 0, (t += 0.016));
  for (let i = 0; i < 15; i++) value = lift(0, 10.8, 0, (t += 0.016)); // apex: zero speed
  assert.ok(value > 0.9, `sommet : ${value}`);
});

// Fake standing runner: points on the back, at shoulders and hips, plus head and feet.
function runner(move = (p) => p) {
  const points = [[0, -5.7, 0], [0, 4, 0], [-0.5, -0.7, -0.6], [0.5, -0.7, -0.6], [-0.5, 1.7, -0.6], [0.5, 1.7, -0.6]];
  const mesh = new Float32Array(points.length * 6);
  points.forEach((p, i) => mesh.set(move(p), i * 6));
  return mesh;
}
const close = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-4, `${[...a]} != ${b}`));

test('the cape follows the back when the body tips over', () => {
  const rest = runner(), marks = Cape.anchors(rest);
  const base = Cape.pose(rest, marks), cape = Cape.vertices(0);
  close(Cape.attach(cape, base, base).slice(0, 3), [...cape.slice(0, 3)]);
  // Roll: quarter turn around the left-right axis, (x, y, z) -> (x, -z, y).
  const rolled = Cape.pose(runner(([x, y, z]) => [x, -z, y]), marks);
  const out = Cape.attach(cape, base, rolled), last = cape.length - 6;
  close(out.slice(last, last + 3), [cape[last], -cape[last + 2], cape[last + 1]]);
  close(out.slice(last + 3, last + 6), [cape[last + 3], -cape[last + 5], cape[last + 4]]);
});

test('no anchors taken on a folded runner', () => {
  assert.strictEqual(Cape.anchors(runner(([x, y, z]) => [x, y * 0.4, z])), null);
});

test('frameAt picks the GIF frame and loops', () => {
  const delays = [100, 200, 100];
  assert.deepStrictEqual([0, 99, 100, 299, 300, 399, 400, 750].map((ms) => Cape.frameAt(delays, ms)), [0, 0, 1, 1, 2, 2, 0, 2]);
  assert.strictEqual(Cape.frameAt([0], 12345), 0);
});

test('the default framing fills the cape without stretching', () => {
  const p = Cape.place(Cape.FIT, 1000, 1000, 448, 1024);
  assert.deepStrictEqual([p.cx, p.cy, p.width, p.height], [224, 512, 1024, 1024]);
});

test('zoom, pan and quarter turn', () => {
  const p = Cape.place({ ...Cape.FIT, zoom: 2, x: 0.5, y: -0.25 }, 448, 1024, 448, 1024);
  assert.deepStrictEqual([p.cx, p.cy, p.width, p.height], [448, 256, 896, 2048]);
  const t = Cape.place({ ...Cape.FIT, turn: 1 }, 1024, 448, 448, 1024);
  assert.deepStrictEqual([t.width, t.height, t.angle], [1024, 448, Math.PI / 2]);
});

test('an image with the right ratio does not need the editor', () => {
  assert.strictEqual(Cape.fitsCape(448, 1024), true);
  assert.strictEqual(Cape.fitsCape(224, 512), true);
  assert.strictEqual(Cape.fitsCape(512, 512), false);
});
