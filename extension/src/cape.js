// Shape of our cape in runner space: negative y is up, negative z is behind.
(function (root) {
  const COLS = 7, ROWS = 10, TOP = -2.2, LENGTH = 5.4; // shoulder height and length matched to the game's capes

  function uvs() {
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) out.push(1 - c / (COLS - 1), r / (ROWS - 1));
    return new Float32Array(out);
  }

  function indices() {
    const out = [];
    for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
      const a = r * COLS + c, b = a + COLS;
      out.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return new Uint16Array(out);
  }

  // Position and normal of each vertex. lift: 0 on the ground, 1 mid-jump.
  function vertices(time, lift = 0) {
    const out = new Float32Array(COLS * ROWS * 6);
    let i = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const s = r / (ROWS - 1), x = (0.85 + 0.5 * s) * ((2 * c) / (COLS - 1) - 1);
      const phase = time * 4 - s * 5 + x * 1.5, wave = 0.28 + 0.2 * lift;
      // The collar stays put; the lower down, the more the cloth trails back and rises.
      const z = -0.72 - 0.75 * s - wave * s * Math.sin(phase) - 2.2 * lift * s * s;
      const y = TOP + LENGTH * s - 0.42 * LENGTH * lift * s * s;
      const dz = -0.75 - wave * Math.sin(phase) + 5 * wave * s * Math.cos(phase) - 4.4 * lift * s;
      const dy = LENGTH * (1 - 0.84 * lift * s);
      const n = Math.hypot(dz, dy);
      out.set([x, y, z, 0, dz / n, -dy / n], i);
      i += 6;
    }
    return out;
  }

  // Tracks each runner across frames and derives the cape lift from the jump.
  function tracker() {
    let tracks = [];
    return (x, y, z, time) => {
      tracks = tracks.filter((k) => time - k.time < 0.5);
      const k = tracks.find((o) => Math.hypot(o.x - x, o.z - z) < 2.5);
      if (!k) { tracks.push({ x, y, z, time, lift: 0, ground: y, still: 0 }); return 0; }
      const dt = time - k.time;
      if (dt < 0.005) return k.lift; // second draw of the same runner in the same frame
      const speed = Math.abs(y - k.y) / dt;
      // Ground: the lowest point, or wherever the runner rests for a while (a jump apex is brief).
      k.still = speed < 0.3 ? k.still + dt : 0;
      if (y < k.ground || k.still > 0.5) k.ground = y;
      const goal = Math.min(1, Math.max((y - k.ground) / 3, (speed - 1) / 5, 0));
      k.lift += (goal - k.lift) * Math.min(1, dt * (goal > k.lift ? 14 : 5));
      Object.assign(k, { x, y, z, time });
      return k.lift;
    };
  }

  // Pose: the runner mesh (6 numbers per vertex) is already animated by the game. We follow points on its back.
  const centre = (mesh, list) => [0, 1, 2].map((k) => list.reduce((sum, i) => sum + mesh[i * 6 + k], 0) / list.length);
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // Mesh extent along an axis (head to feet when the axis is the spine).
  const heightOf = (mesh, axis = [0, 1, 0]) => {
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < mesh.length; i += 6) {
      const d = mesh[i] * axis[0] + mesh[i + 1] * axis[1] + mesh[i + 2] * axis[2];
      low = Math.min(low, d); high = Math.max(high, d);
    }
    return high - low;
  };

  // Picks the anchor points on a standing runner; null if it is folded.
  function anchors(mesh) {
    if (heightOf(mesh) < 8.5) return null;
    const pick = (top, bottom, side) => {
      const out = [];
      for (let i = 0; i * 6 < mesh.length; i++) {
        const x = mesh[i * 6], y = mesh[i * 6 + 1], z = mesh[i * 6 + 2];
        if (y >= top && y <= bottom && z < 0 && Math.abs(x) < 0.8 && x * side >= 0) out.push(i);
      }
      return out;
    };
    const marks = { left: pick(-1.2, 0, -1), right: pick(-1.2, 0, 1), hips: pick(1.2, 2.3, 0) };
    return marks.left.length && marks.right.length && marks.hips.length ? marks : null;
  }

  // Back frame: origin at the shoulders, axes right / down / forward.
  function pose(mesh, marks) {
    const left = centre(mesh, marks.left), right = centre(mesh, marks.right), hips = centre(mesh, marks.hips);
    const origin = [0, 1, 2].map((k) => (left[k] + right[k]) / 2);
    const down = unit(minus(hips, origin)), side = minus(right, left);
    const across = unit(minus(side, down.map((v) => v * dot(side, down))));
    return { origin, axes: [across, down, cross(across, down)], height: heightOf(mesh, down) };
  }

  // Moves the cape from the standing frame (base) to the current pose.
  function attach(verts, base, now) {
    const out = new Float32Array(verts.length);
    const fold = Math.min(1, Math.max(0.5, now.height / base.height)); // folded body: shorter cape
    const turn = (v) => {
      const local = base.axes.map((axis) => dot(v, axis));
      local[1] *= fold;
      return [0, 1, 2].map((k) => now.axes[0][k] * local[0] + now.axes[1][k] * local[1] + now.axes[2][k] * local[2]);
    };
    for (let i = 0; i < verts.length; i += 6) {
      const p = turn(minus([verts[i], verts[i + 1], verts[i + 2]], base.origin));
      out.set([p[0] + now.origin[0], p[1] + now.origin[1], p[2] + now.origin[2]], i);
      out.set(turn([verts[i + 3], verts[i + 4], verts[i + 5]]), i + 3);
    }
    return out;
  }

  // Frame to show at a given time, from each frame's duration (milliseconds), looping.
  function frameAt(delays, ms) {
    const total = delays.reduce((a, b) => a + b, 0);
    let rest = total > 0 ? ms % total : 0;
    for (let i = 0; i < delays.length; i++) { if (rest < delays[i]) return i; rest -= delays[i]; }
    return 0;
  }

  // Framing of an image on the cape. zoom: 1 = fills the frame; x, y: offset as a fraction of the frame.
  const WIDTH = 448, HEIGHT = 1024;
  const FIT = { zoom: 1, x: 0, y: 0, turn: 0, mirror: false, back: '#0e1b3d' };
  const fitsCape = (width, height) => Math.abs(width / height / (WIDTH / HEIGHT) - 1) < 0.03;

  function place(fit, sourceWidth, sourceHeight, width, height) {
    const sideways = fit.turn % 2 === 1;
    const shownWidth = sideways ? sourceHeight : sourceWidth, shownHeight = sideways ? sourceWidth : sourceHeight;
    const scale = Math.max(width / shownWidth, height / shownHeight) * fit.zoom;
    return {
      cx: width * (0.5 + fit.x), cy: height * (0.5 + fit.y),
      width: sourceWidth * scale, height: sourceHeight * scale, angle: (fit.turn * Math.PI) / 2,
    };
  }

  // Draws the framed image over the whole context; anything outside is cropped.
  function draw(context, source, sourceWidth, sourceHeight, fit, width, height) {
    const p = place(fit, sourceWidth, sourceHeight, width, height);
    context.fillStyle = fit.back;
    context.fillRect(0, 0, width, height);
    context.save();
    context.translate(p.cx, p.cy);
    if (fit.mirror) context.scale(-1, 1);
    context.rotate(p.angle);
    context.drawImage(source, -p.width / 2, -p.height / 2, p.width, p.height);
    context.restore();
  }

  const api = { COLS, ROWS, uvs, indices, vertices, tracker, anchors, pose, attach, frameAt, WIDTH, HEIGHT, FIT, fitsCape, place, draw };
  root.RSSkinCape = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
