// Home-made trails behind the runner. Runner space: negative y is up, negative z is backwards.
(() => {
  const COUNT = 36, LENGTH = 6;
  const frac = (v) => v - Math.floor(v);
  const clamp = (v) => Math.min(1, Math.max(0, v));

  // Each style returns, for piece i: [centre, half width, half length]. s: strength from 0 to 1.
  const STYLES = {
    rubans: {
      name: 'Rubans',
      at(i, t, s) {
        const lane = i % 3, p = Math.floor(i / 3) / (COUNT / 3 - 1);
        const x = (lane - 1) * 1.5 * (1 + p * 0.8), y = (lane === 1 ? 2.6 : 0.4) + Math.sin(t * 9 - p * 6 + lane * 2) * 0.45 * p;
        return [[x, y, -1.4 - p * LENGTH * s], 0.5 * (1 - p * 0.55) * s, 0.5 * s];
      },
    },
    poussiere: {
      name: 'Poussière d’étoiles',
      at(i, t, s) {
        const p = frac(t * 1.5 + i * 0.618);
        const x = (frac(i * 0.7549) - 0.5) * 3.6 * (1 + p * 0.5), y = -1.8 + frac(i * 0.5698) * 5.4;
        const size = 0.45 * (1 - p) * s;
        return [[x, y, -1.3 - p * LENGTH * s], size, size];
      },
    },
    eclairs: {
      name: 'Éclairs',
      at(i, t, s) {
        const side = i % 2 ? 1 : -1, step = Math.floor(i / 2), p = step / (COUNT / 2 - 1);
        const jag = (frac(Math.sin(step * 12.9 + side * 4.1 + Math.floor(t * 14)) * 437.5) - 0.5) * 1.1;
        return [[side * 1.6 * (1 + p * 0.6) + jag * 0.5, 0.8 + jag, -1.4 - p * LENGTH * s], 0.34 * (1 - p * 0.5) * s, 0.55 * s];
      },
    },
  };

  const style = (name) => (Object.hasOwn(STYLES, name) ? STYLES[name] : null);

  // Two crossed diamonds per piece (flat and upright), stretched backwards.
  function vertices(name, time, strength) {
    const out = [];
    for (let i = 0; i < COUNT; i++) {
      const [[x, y, z], w, l] = STYLES[name].at(i, time, strength);
      for (const [dx, dy] of [[w, 0], [0, w]]) {
        for (const [px, py, pz] of [[x - dx, y - dy, z], [x, y, z - l], [x + dx, y + dy, z], [x, y, z + l]]) out.push(px, py, pz, 0, 0, -1);
      }
    }
    return new Float32Array(out);
  }

  // One piece in four takes the light tint (2-pixel texture).
  function uvs() {
    const out = [];
    for (let i = 0; i < COUNT; i++) for (let k = 0; k < 8; k++) out.push(i % 4 ? 0.25 : 0.75, 0.5);
    return new Float32Array(out);
  }

  function indices() {
    const out = [];
    for (let q = 0; q < COUNT * 2; q++) out.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    return new Uint16Array(out);
  }

  // Trail strength per runner: leg speed (animated even when the scenery scrolls) or displacement.
  function tracker() {
    const tracks = [];
    return (x, y, z, now, mesh) => {
      let t = tracks.find((k) => now - k.now < 1 && Math.hypot(x - k.x, z - k.z) < 2.5);
      if (!t) { tracks.push((t = { x, z, now, mesh: mesh.slice(), strength: 0 })); if (tracks.length > 32) tracks.shift(); return 0; }
      const dt = now - t.now;
      if (dt < 0.005) return t.strength; // another draw pass of the same frame
      let sum = 0, n = 0;
      if (t.mesh.length === mesh.length) {
        for (let i = 0; i < mesh.length; i += 6) {
          if (t.mesh[i + 1] < 2) continue;
          sum += Math.hypot(mesh[i] - t.mesh[i], mesh[i + 1] - t.mesh[i + 1], mesh[i + 2] - t.mesh[i + 2]); n++;
        }
      }
      const speed = Math.hypot(x - t.x, z - t.z) / dt;
      const goal = Math.max(clamp(((n ? sum / n : 0) / dt - 0.6) / 3), clamp((speed - 1) / 5));
      t.strength += (goal - t.strength) * Math.min(1, dt * (goal > t.strength ? 8 : 4));
      Object.assign(t, { x, z, now, mesh: mesh.slice() });
      return t.strength;
    };
  }

  const api = { STYLES, style, vertices, uvs, indices, tracker };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.RSSkinTrail = api;
})();
