// Home-made auras: small animated diamonds around the runner. Negative y is up (feet ≈ 4, head ≈ -5.7).
(() => {
  const COUNT = 30;
  const frac = (v) => v - Math.floor(v);
  const around = (angle, radius, y) => [radius * Math.cos(angle), y, radius * Math.sin(angle)];

  // Each style returns, for diamond i at time t: [centre, half width, half height].
  const STYLES = {
    etincelles: {
      name: 'Étincelles',
      at(i, t) {
        const p = frac(t * 0.22 + i * 0.618), size = 0.05 + 0.26 * Math.sin(Math.PI * p);
        return [around(frac(i * 0.7549) * Math.PI * 2 + t * 0.6, 1.9 + 0.5 * frac(i * 0.37), 3.8 - 9.8 * p), size, size * 1.4];
      },
    },
    spirale: {
      name: 'Spirale',
      at(i, t) {
        const p = Math.floor(i / 2) / (COUNT / 2 - 1);
        const size = 0.1 + 0.16 * frac(p - t * 0.8);
        return [around(p * Math.PI * 3 + t * 2.4 + (i % 2) * Math.PI, 2.1, 3.8 - 9.4 * p), size, size];
      },
    },
    flammes: {
      name: 'Flammes',
      at(i, t) {
        const p = frac(t * 0.8 + i * 0.618), size = 0.04 + 0.3 * (1 - p);
        return [around(frac(i * 0.7549) * Math.PI * 2 + Math.sin(t * 3 + i) * 0.2, 2.1 - 0.7 * p, 3.6 - 6.5 * p), size, size * 2.6];
      },
    },
  };

  const style = (name) => (Object.hasOwn(STYLES, name) ? STYLES[name] : null);

  // Two crossed diamonds per particle, visible from front and side. 6 numbers per vertex: position, normal.
  function vertices(name, time) {
    const out = [];
    for (let i = 0; i < COUNT; i++) {
      const [[x, y, z], w, h] = STYLES[name].at(i, time);
      for (const [dx, dz] of [[w, 0], [0, w]]) {
        for (const [px, py, pz] of [[x - dx, y, z - dz], [x, y - h, z], [x + dx, y, z + dz], [x, y + h, z]]) out.push(px, py, pz, 0, 0, -1);
      }
    }
    return new Float32Array(out);
  }

  // One particle in three takes the light tint (2-pixel texture).
  function uvs() {
    const out = [];
    for (let i = 0; i < COUNT; i++) for (let k = 0; k < 8; k++) out.push(i % 3 ? 0.25 : 0.75, 0.5);
    return new Float32Array(out);
  }

  function indices() {
    const out = [];
    for (let q = 0; q < COUNT * 2; q++) out.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    return new Uint16Array(out);
  }

  function pixels(hex) {
    const rgb = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) || 0);
    return new Uint8Array([...rgb, 255, ...rgb.map((v) => Math.round(v + (255 - v) * 0.6)), 255]);
  }

  const api = { STYLES, style, vertices, uvs, indices, pixels };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.RSSkinAura = api;
})();
