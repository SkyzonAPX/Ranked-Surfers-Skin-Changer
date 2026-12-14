const test = require('node:test');
const assert = require('node:assert');
const Aura = require('../extension/src/aura.js');

const points = (v) => Array.from({ length: v.length / 6 }, (_, i) => [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]]);

test('every style keeps its size and stays around the runner', () => {
  for (const style of Object.keys(Aura.STYLES)) {
    for (const time of [0, 0.37, 12.5, 9999.9]) {
      const verts = Aura.vertices(style, time);
      assert.strictEqual(verts.length / 6, Aura.uvs().length / 2);
      assert.ok(Math.max(...Aura.indices()) < verts.length / 6);
      for (const [x, y, z] of points(verts)) {
        assert.ok(Math.hypot(x, z) < 3.2, `${style} too wide`);
        assert.ok(y > -7 && y < 4.8, `${style} out of height range : ${y}`);
      }
    }
  }
});

test('auras move and differ from each other', () => {
  const styles = Object.keys(Aura.STYLES);
  assert.ok(styles.length >= 3);
  for (const style of styles) assert.notDeepStrictEqual(Aura.vertices(style, 0), Aura.vertices(style, 0.5));
  assert.notDeepStrictEqual(Aura.vertices(styles[0], 1), Aura.vertices(styles[1], 1));
});

test('an unknown style yields nothing and the colour gets a light tint', () => {
  assert.strictEqual(Aura.style('inconnu'), null);
  assert.deepStrictEqual([...Aura.pixels('#ff0080')], [255, 0, 128, 255, 255, 153, 204, 255]);
});
