// DOM-free logic, used by the page and the tests.
(function (root) {
  // Largest n such that inside(0..n-1) is true (binary search).
  function findExtent(inside, max) {
    let low = 0, high = max;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (inside(mid)) low = mid + 1; else high = mid;
    }
    return low;
  }

  function flipRows(pixels, width, height) {
    const row = width * 4, out = new Uint8Array(row * height);
    for (let y = 0; y < height; y++) out.set(pixels.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
    return out;
  }

  function fingerprint(pixels, width, height) {
    let hash = 2166136261;
    for (let i = 0; i < pixels.length; i++) hash = Math.imul(hash ^ pixels[i], 16777619);
    return `${width}x${height}-${(hash >>> 0).toString(16)}`;
  }

  // Runners share the atlas layout, not the colours: points are compared with each other
  // (image coordinates; WebGL reads bottom-up).
  const EDGES = [[660, 220, 680, 220], [660, 395, 680, 395], [814, 300, 844, 300], [726, 505, 726, 545]];
  const SKIN = [[700, 640], [960, 640], [924, 300]];
  function isRunnerAtlas(pixels, width, height) {
    if (width !== 1024 || height !== 1024) return false;
    const gap = (ax, ay, bx, by) => [0, 1, 2].reduce((sum, c) => sum + Math.abs(pixels[((1023 - ay) * 1024 + ax) * 4 + c] - pixels[((1023 - by) * 1024 + bx) * 4 + c]), 0);
    return EDGES.every((e) => gap(...e) > 30) && SKIN.every((p) => gap(...SKIN[0], ...p) < 60);
  }

  const api = { findExtent, flipRows, fingerprint, isRunnerAtlas };
  root.RSSkin = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
