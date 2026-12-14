// Minecraft-style block character that follows the runner's pose. Negative y is up, negative x is its right.
(() => {
  const S = 9.73 / 32, TOP = -5.7; // one skin pixel in game units
  const PARTS = ['head', 'body', 'armR', 'armL', 'legR', 'legL'];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

  // Boxes in pixels: [x, y, z, width, height, depth], net origin (base, overlay), pivot.
  const layout = (arm) => ({
    head: { box: [-4, 0, -4, 8, 8, 8], uv: [0, 0, 32, 0], pivot: [0, 8, 0] },
    body: { box: [-4, 8, -2, 8, 12, 4], uv: [16, 16, 16, 32], pivot: [0, 14, 0] },
    armR: { box: [-4 - arm, 8, -2, arm, 12, 4], uv: [40, 16, 40, 32], pivot: [-5, 10, 0] },
    armL: { box: [4, 8, -2, arm, 12, 4], uv: [32, 48, 48, 48], pivot: [5, 10, 0] },
    legR: { box: [-4, 20, -2, 4, 12, 4], uv: [0, 16, 0, 32], pivot: [-2, 20, 0] },
    legL: { box: [0, 20, -2, 4, 12, 4], uv: [16, 48, 0, 48], pivot: [2, 20, 0] },
  });
  const units = ([x, y, z]) => [x * S, TOP + y * S, z * S];

  // Faces: [x, y, width, height] in the net, 3D point for (u, v) in the box, normal.
  const faces = (w, h, d) => [
    { net: [d, d, w, h], at: (u, v) => [u, v, 1], n: [0, 0, 1] },           // front
    { net: [2 * d + w, d, w, h], at: (u, v) => [1 - u, v, 0], n: [0, 0, -1] }, // back
    { net: [0, d, d, h], at: (u, v) => [0, v, u], n: [-1, 0, 0] },           // right
    { net: [d + w, d, d, h], at: (u, v) => [1, v, 1 - u], n: [1, 0, 0] },    // left
    { net: [d, 0, w, d], at: (u, v) => [u, 0, v], n: [0, -1, 0] },           // top
    { net: [d + w, 0, w, d], at: (u, v) => [u, 1, 1 - v], n: [0, 1, 0] },    // bottom
  ];

  function build(pixels) {
    const alpha = (x, y) => pixels[(y * 64 + x) * 4 + 3];
    const slim = alpha(54, 20) === 0 && alpha(55, 31) === 0, parts = layout(slim ? 3 : 4);
    const verts = [], uv = [], index = [], part = [];

    const quad = (p, corners, coords, normal) => {
      const base = part.length;
      corners.forEach((c, i) => { verts.push(...c, ...normal); uv.push(...coords[i]); part.push(p); });
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    // Point on a face, the box inflated by "grow" pixels for the overlay.
    const point = (box, face, u, v, grow) => {
      const t = face.at(u, v);
      return units([0, 1, 2].map((k) => box[k] - grow + t[k] * (box[k + 3] + 2 * grow)));
    };
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];

    for (const [p, name] of PARTS.entries()) {
      const { box, uv: [u0, v0] } = parts[name];
      for (const face of faces(box[3], box[4], box[5])) {
        const [fx, fy, fw, fh] = face.net;
        quad(p, corners.map(([u, v]) => point(box, face, u, v, 0)), corners.map(([u, v]) => [(u0 + fx + u * fw) / 64, (v0 + fy + v * fh) / 64]), face.n);
      }
    }
    // Overlay: one quad per opaque pixel (the game shader ignores transparency).
    for (const [p, name] of PARTS.entries()) {
      const { box, uv: [, , u0, v0] } = parts[name], grow = name === 'head' ? 0.5 : 0.25;
      for (const face of faces(box[3], box[4], box[5])) {
        const [fx, fy, fw, fh] = face.net;
        for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
          const x = u0 + fx + i, y = v0 + fy + j;
          if (alpha(x, y) < 128) continue;
          const centre = [(x + 0.5) / 64, (y + 0.5) / 64];
          quad(p, corners.map(([a, b]) => point(box, face, (i + a) / fw, (j + b) / fh, grow)), [centre, centre, centre, centre], face.n);
        }
      }
    }
    return {
      verts: new Float32Array(verts), uv: new Float32Array(uv), index: new Uint16Array(index), part,
      pivots: PARTS.map((name) => units(parts[name].pivot)),
    };
  }

  const centre = (mesh, ids) => ids.reduce((s, i) => [s[0] + mesh[i * 6] / ids.length, s[1] + mesh[i * 6 + 1] / ids.length, s[2] + mesh[i * 6 + 2] / ids.length], [0, 0, 0]);

  // Mesh vertices belonging to each body part, taken from a standing, symmetric runner; null otherwise.
  function groups(mesh) {
    const ids = PARTS.map(() => []);
    let low = Infinity, high = -Infinity;
    for (let i = 0; i * 6 < mesh.length; i++) {
      const x = mesh[i * 6], y = mesh[i * 6 + 1];
      low = Math.min(low, y); high = Math.max(high, y);
      const side = x < 0 ? 0 : 1;
      if (y < -2.55) ids[0].push(i);
      else if (Math.abs(x) > 0.82 && y < 1.7) ids[2 + side].push(i);
      else if (y > 0.6) ids[4 + side].push(i);
      else if (y <= 0.4) ids[1].push(i);
    }
    if (high - low < 8.5 || ids.some((list) => list.length < 8)) return null;
    for (const [a, b] of [[2, 3], [4, 5]]) {
      const right = centre(mesh, ids[a]), left = centre(mesh, ids[b]);
      if (Math.abs(right[1] - left[1]) > 0.12 || Math.abs(right[2] - left[2]) > 0.12) return null;
    }
    return { ids, rest: Float32Array.from(mesh), centres: ids.map((list) => centre(mesh, list)), turns: ids.map(() => [0, 0, 0, 1]) };
  }

  const matrix = ([x, y, z, w]) => [ // columns
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ];
  const rotate = (m, v) => [0, 1, 2].map((k) => m[0][k] * v[0] + m[1][k] * v[1] + m[2][k] * v[2]);
  const times = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
    aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz,
  ];

  // Rotation that best maps the rest points onto the current ones (Müller's iterative method).
  function turnOf(a, start) {
    let q = start;
    for (let step = 0; step < 40; step++) {
      const r = matrix(q), omega = [0, 0, 0];
      let scale = 1e-9;
      for (let c = 0; c < 3; c++) {
        omega[0] += r[c][1] * a[c][2] - r[c][2] * a[c][1];
        omega[1] += r[c][2] * a[c][0] - r[c][0] * a[c][2];
        omega[2] += r[c][0] * a[c][1] - r[c][1] * a[c][0];
        scale += r[c][0] * a[c][0] + r[c][1] * a[c][1] + r[c][2] * a[c][2];
      }
      const axis = omega.map((v) => v / Math.abs(scale)), angle = Math.hypot(...axis);
      if (angle < 1e-7) break;
      const s = Math.sin(angle / 2) / angle;
      q = times([axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)], q);
      const n = Math.hypot(...q);
      q = q.map((v) => v / n);
    }
    return q;
  }

  // Model vertices in the pose of the current mesh. Head and limbs pivot on the torso.
  function pose(model, body, mesh) {
    const turns = [], now = [];
    body.ids.forEach((list, p) => {
      const from = body.centres[p], to = (now[p] = centre(mesh, list)), a = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (const i of list) {
        const q = [0, 1, 2].map((k) => body.rest[i * 6 + k] - from[k]), t = [0, 1, 2].map((k) => mesh[i * 6 + k] - to[k]);
        for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) a[c][k] += t[k] * q[c];
      }
      body.turns[p] = turnOf(a, body.turns[p]);
      turns[p] = matrix(body.turns[p]);
    });
    const torso = (v) => add(rotate(turns[1], sub(v, body.centres[1])), now[1]);
    const joints = model.pivots.map(torso);
    const out = new Float32Array(model.verts.length), v = model.verts;
    for (let i = 0; i < model.part.length; i++) {
      const p = model.part[i], at = [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]];
      out.set(p === 1 ? torso(at) : add(rotate(turns[p], sub(at, model.pivots[p])), joints[p]), i * 6);
      out.set(rotate(turns[p], [v[i * 6 + 3], v[i * 6 + 4], v[i * 6 + 5]]), i * 6 + 3);
    }
    return out;
  }

  // "My" runner: the one that was closest to the camera over the last second.
  function selector() {
    let mine = null, best = null, since = null;
    return (key, distance, now) => {
      if (since === null) since = now;
      if (now - since >= 1) { mine = best?.key ?? mine; best = null; since = now; }
      if (!best || distance < best.distance) best = { key, distance };
      return key === mine;
    };
  }

  const api = { PARTS, build, groups, pose, selector };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.RSSkinBlocky = api;
})();
