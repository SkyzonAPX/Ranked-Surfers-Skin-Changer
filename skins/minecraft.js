// node skins/minecraft.js <64x64 Minecraft skin.png> <output.png>: maps a Minecraft skin onto the runner.
// Each pixel of the game texture is placed back on the body (coureur-mesh.json), then coloured from the matching Minecraft face.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const [source, target] = process.argv.slice(2);
const RIGHT = -1; // sign of x on the character's right side
const SIZE = 1024;

function readPng(file) {
  const b = fs.readFileSync(file), parts = [];
  let at = 8, width, height, colour, palette, alpha;
  while (at < b.length) {
    const length = b.readUInt32BE(at), type = b.toString('ascii', at + 4, at + 8), data = b.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colour = data[9]; if (data[8] !== 8) throw Error('8-bit PNG expected'); }
    if (type === 'PLTE') palette = data;
    if (type === 'tRNS') alpha = data;
    if (type === 'IDAT') parts.push(data);
    at += length + 12;
  }
  const bpp = { 2: 3, 3: 1, 6: 4 }[colour], row = width * bpp, raw = zlib.inflateSync(Buffer.concat(parts)), px = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? px[y * row + x - bpp] : 0, up = y ? px[(y - 1) * row + x] : 0, c = y && x >= bpp ? px[(y - 1) * row + x - bpp] : 0;
      const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
      const add = [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][filter];
      px[y * row + x] = (raw[y * (row + 1) + 1 + x] + add) & 255;
    }
  }
  const pixel = (x, y) => {
    const i = y * row + x * bpp;
    if (colour === 3) { const k = px[i]; return [palette[k * 3], palette[k * 3 + 1], palette[k * 3 + 2], alpha?.[k] ?? 255]; }
    return [px[i], px[i + 1], px[i + 2], colour === 6 ? px[i + 3] : 255];
  };
  return { width, height, pixel };
}

function writePng(file, rgb) {
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(data.length + 12); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), data.length + 8); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(SIZE, 0); head.writeUInt32BE(SIZE, 4); head[8] = 8; head[9] = 2;
  const lines = Buffer.alloc((SIZE * 3 + 1) * SIZE);
  for (let y = 0; y < SIZE; y++) rgb.copy(lines, y * (SIZE * 3 + 1) + 1, y * SIZE * 3, (y + 1) * SIZE * 3);
  fs.writeFileSync(file, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(lines)), chunk('IEND', Buffer.alloc(0))]));
}

const mc = readPng(source);
if (mc.width !== 64 || mc.height !== 64) throw Error('a 64x64 Minecraft skin is required');

// Minecraft parts: base layer origin, overlay origin, width, height, depth in pixels.
const PARTS = {
  head: [0, 0, 32, 0, 8, 8, 8], body: [16, 16, 16, 32, 8, 12, 4],
  armR: [40, 16, 40, 32, 4, 12, 4], armL: [32, 48, 48, 48, 4, 12, 4],
  legR: [0, 16, 0, 32, 4, 12, 4], legL: [16, 48, 0, 48, 4, 12, 4],
};
// Origin of each face in the net (width w, height h, depth d).
const FACES = {
  right: (w, h, d) => [0, d, d, h], front: (w, h, d) => [d, d, w, h], left: (w, h, d) => [d + w, d, d, h],
  back: (w, h, d) => [2 * d + w, d, w, h], top: (w, h, d) => [d, 0, w, d], bottom: (w, h, d) => [d + w, 0, w, d],
};

function sample(part, face, u, v) {
  const [bu, bv, ou, ov, w, h, d] = PARTS[part], [fx, fy, fw, fh] = FACES[face](w, h, d);
  const x = fx + Math.min(fw - 1, Math.max(0, Math.floor(u * fw))), y = fy + Math.min(fh - 1, Math.max(0, Math.floor(v * fh)));
  const over = mc.pixel(ou + x, ov + y), base = mc.pixel(bu + x, bv + y);
  return over[3] > 127 ? over : base[3] > 127 ? base : null;
}

const mesh = require('./coureur-mesh.json');
const uvView = new DataView(new Uint8Array(mesh.uv.bytes).buffer);
const vertex = (i) => ({
  p: [0, 1, 2].map((k) => mesh.mesh[i * 6 + k]),
  t: [uvView.getFloat32(mesh.uv.offset + i * 8, true) * SIZE, (1 - uvView.getFloat32(mesh.uv.offset + i * 8 + 4, true)) * SIZE],
});

// Texture area -> body part, with its 3D box [x0, x1, y0, y1, z0, z1] (negative y is up).
const ARM = 0.82;
function partOf(cx, cy, mid) {
  const right = mid[0] * RIGHT > 0, side = Math.sign(mid[0]) || 1;
  const box = (xa, xb, y0, y1, z0, z1) => [Math.min(side * xa, side * xb), Math.max(side * xa, side * xb), y0, y1, z0, z1];
  const arm = () => [right ? 'armR' : 'armL', box(ARM, 1.58, -2.59, 1.58, -0.6, 0.75)];
  const leg = () => [right ? 'legR' : 'legL', box(0, 0.95, 0.23, 4.03, -0.61, 0.72)];
  if (cx < 639 && cy < 490) return ['head', [-1.12, 1.15, -5.7, -2.47, -1.46, 1.25]];
  if (cx < 613 && cy >= 490) return Math.abs(mid[0]) > ARM ? arm() : ['body', [-ARM, ARM, -2.59, 0.4, -0.61, 0.72]];
  if ((cx >= 824 && cy >= 134 && cy < 524) || (cx >= 613 && cy >= 524 && cy < 764)) return arm();
  return leg(); // legs, shoes, soles
}

const rgb = Buffer.alloc(SIZE * SIZE * 3), done = new Uint8Array(SIZE * SIZE);
for (let i = 0; i < mesh.index.length; i += 3) {
  const [a, b, c] = [0, 1, 2].map((k) => vertex(mesh.index[i + k]));
  const mid = [0, 1, 2].map((k) => (a.p[k] + b.p[k] + c.p[k]) / 3);
  const [part, [x0, x1, y0, y1, z0, z1]] = partOf((a.t[0] + b.t[0] + c.t[0]) / 3, (a.t[1] + b.t[1] + c.t[1]) / 3, mid);
  // Box face the triangle is turned towards.
  const e = [0, 1, 2].map((k) => b.p[k] - a.p[k]), f = [0, 1, 2].map((k) => c.p[k] - a.p[k]);
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs);
  const size = [x1 - x0, y1 - y0, z1 - z0], centre = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  // The game head is round: the front face is widened so the sides of the face are not cut off.
  if (part === 'head' && mid[2] > centre[2]) n[2] *= 2.5;
  const axis = n.indexOf(Math.max(...n)), out = mid[axis] - centre[axis];
  const face = axis === 0 ? (out * RIGHT > 0 ? 'right' : 'left') : axis === 1 ? (out < 0 ? 'top' : 'bottom') : (out > 0 ? 'front' : 'back');

  const area = (b.t[0] - a.t[0]) * (c.t[1] - a.t[1]) - (c.t[0] - a.t[0]) * (b.t[1] - a.t[1]);
  if (!area) continue;
  const xs = [a.t[0], b.t[0], c.t[0]], ys = [a.t[1], b.t[1], c.t[1]];
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(SIZE - 1, Math.ceil(Math.max(...ys))); y++) {
    for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(SIZE - 1, Math.ceil(Math.max(...xs))); x++) {
      const wb = ((x + 0.5 - a.t[0]) * (c.t[1] - a.t[1]) - (c.t[0] - a.t[0]) * (y + 0.5 - a.t[1])) / area;
      const wc = ((b.t[0] - a.t[0]) * (y + 0.5 - a.t[1]) - (x + 0.5 - a.t[0]) * (b.t[1] - a.t[1])) / area;
      if (wb < -0.01 || wc < -0.01 || wb + wc > 1.01) continue;
      const p = [0, 1, 2].map((k) => a.p[k] + wb * (b.p[k] - a.p[k]) + wc * (c.p[k] - a.p[k]));
      const tx = (p[0] - x0) / size[0], ty = (p[1] - y0) / size[1], tz = (p[2] - z0) / size[2];
      const fromRight = RIGHT > 0 ? 1 - tx : tx; // 0 = the character's right edge
      const [u, v] = {
        front: [fromRight, ty], back: [1 - fromRight, ty], right: [tz, ty], left: [1 - tz, ty],
        top: [fromRight, tz], bottom: [fromRight, 1 - tz],
      }[face];
      const colour = sample(part, face, u, v) || sample(part, 'front', fromRight, ty);
      if (!colour) continue;
      rgb.set(colour.slice(0, 3), (y * SIZE + x) * 3);
      done[y * SIZE + x] = 1;
    }
  }
}

// Pixels outside the mesh take a neighbour's colour, so edges stay clean from afar.
for (let pass = 0; pass < 1024; pass++) {
  const grown = [];
  for (let i = 0; i < done.length; i++) {
    if (done[i]) continue;
    const x = i % SIZE, from = [x > 0 && i - 1, x < SIZE - 1 && i + 1, i - SIZE, i + SIZE].find((j) => j !== false && done[j]);
    if (from !== undefined) grown.push([i, from]);
  }
  if (!grown.length) break;
  for (const [i, from] of grown) { rgb.copy(rgb, i * 3, from * 3, from * 3 + 3); done[i] = 1; }
}

writePng(target, rgb);
console.log(target);
