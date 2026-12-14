const test = require('node:test');
const assert = require('node:assert');
const Trail = require('../extension/src/trail.js');

// Fake mesh: a still torso and two feet placed forward or back.
const mesh = (step) => new Float32Array([0, 0, 0, 0, 0, -1, -0.5, 3.8, step, 0, 0, -1, 0.5, 3.8, -step, 0, 0, -1]);
const run = (tracker, x, seconds, from, moving) => {
  let strength = 0;
  for (let f = 1; f <= seconds * 60; f++) strength = tracker(x, 5, 0, from + f / 60, mesh(moving ? Math.sin(f / 4) : -1));
  return strength;
};

test('the trail appears when the legs move, then fades', () => {
  const tracker = Trail.tracker();
  assert.strictEqual(run(tracker, 0, 1, 0, false), 0);
  assert.ok(run(tracker, 0, 1, 1, true) > 0.7);
  assert.ok(run(tracker, 0, 2, 2, false) < 0.05);
});

test('two runners keep their own trail, and a second draw in the same frame does not count', () => {
  const tracker = Trail.tracker();
  run(tracker, 0, 1, 0, true);
  assert.strictEqual(run(tracker, 40, 1, 0, false), 0);
  const before = tracker(0, 5, 0, 1.02, mesh(1));
  assert.strictEqual(tracker(0, 5, 0, 1.021, mesh(1)), before);
});

test('every style stays behind the runner and vanishes at rest', () => {
  assert.ok(Object.keys(Trail.STYLES).length >= 3);
  for (const name of Object.keys(Trail.STYLES)) {
    for (const time of [0, 0.4, 77.7]) {
      const verts = Trail.vertices(name, time, 1);
      assert.strictEqual(verts.length / 6, Trail.uvs().length / 2);
      assert.ok(Math.max(...Trail.indices()) < verts.length / 6);
      for (let i = 0; i < verts.length; i += 6) {
        assert.ok(verts[i + 2] < -0.7 && verts[i + 2] > -9, `${name} z=${verts[i + 2]}`);
        assert.ok(Math.abs(verts[i]) < 3 && verts[i + 1] > -5 && verts[i + 1] < 5, `${name} overflows`);
      }
    }
    assert.notDeepStrictEqual(Trail.vertices(name, 0, 1), Trail.vertices(name, 0.3, 1));
  }
  assert.strictEqual(Trail.style('inconnu'), null);
});
