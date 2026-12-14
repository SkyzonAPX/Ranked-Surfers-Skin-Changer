// Runs inside storm.html, next to the game. Does nothing until the settings enable it.
(() => {
  const C = window.RSSkin, P = window.WebGL2RenderingContext.prototype;
  const MIN = 32, MAX = 8192, SCAN_MS = 400, EVERY_MS = 4000;
  const seen = new Map();    // texture -> { gl, width, height, pixels, fp } or null if unreadable
  const applied = new Map(); // texture -> written image (data URL)
  let config = { active: false, replacements: {} }, timer = null, queue = Promise.resolve();

  // Operations touch WebGL state and drawElements: one at a time.
  const inTurn = (job) => (queue = queue.then(job, job));

  function read(gl, tex) {
    const prevFb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), prevPack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
    const fb = gl.createFramebuffer();
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
      // Outside the texture, readPixels leaves the buffer untouched.
      const probe = new Uint8Array(4), mark = [7, 13, 17, 19];
      const inside = (x, y) => { probe.set(mark); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe); return mark.some((v, i) => probe[i] !== v); };
      const width = C.findExtent((x) => inside(x, 0), MAX), height = C.findExtent((y) => inside(0, y), MAX);
      if (width < MIN || height < MIN) return null;
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return { gl, width, height, pixels, fp: C.fingerprint(pixels, width, height) };
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prevFb);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, prevPack);
      gl.deleteFramebuffer(fb);
    }
  }

  // Briefly watches draw calls, then restores the original function.
  async function scan() {
    const original = P.drawElements, found = new Map();
    P.drawElements = function (...args) {
      const unit = this.getParameter(this.ACTIVE_TEXTURE);
      for (let u = 0; u < 8; u++) {
        this.activeTexture(this.TEXTURE0 + u);
        const tex = this.getParameter(this.TEXTURE_BINDING_2D);
        if (tex) found.set(tex, this);
      }
      this.activeTexture(unit);
      return original.apply(this, args);
    };
    try { await new Promise((r) => setTimeout(r, SCAN_MS)); } finally { P.drawElements = original; }
    for (const [tex, gl] of found) if (!seen.has(tex)) seen.set(tex, read(gl, tex));
    return [...found.keys()].filter((t) => seen.get(t));
  }

  function write(tex, pixels) {
    const { gl, width, height } = seen.get(tex);
    const keys = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, gl.UNPACK_ALIGNMENT, gl.UNPACK_ROW_LENGTH];
    const before = keys.map((k) => gl.getParameter(k));
    const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D), prevUnpack = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    [false, false, 1, 0].forEach((v, i) => gl.pixelStorei(keys[i], v));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    while (gl.getError());
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let ok = !gl.getError();
    if (!ok) { // texture without an alpha channel
      const rgb = new Uint8Array(width * height * 3);
      for (let i = 0, j = 0; i < pixels.length; i += 4) { rgb[j++] = pixels[i]; rgb[j++] = pixels[i + 1]; rgb[j++] = pixels[i + 2]; }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGB, gl.UNSIGNED_BYTE, rgb);
      ok = !gl.getError();
    }
    if (ok) gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, prevTex);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, prevUnpack);
    before.forEach((v, i) => gl.pixelStorei(keys[i], v));
    return ok;
  }

  // Images travel upright; WebGL reads them bottom-up.
  async function decode(url, width, height) {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.width !== width || image.height !== height) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    return C.flipRows(new Uint8Array(g.getImageData(0, 0, width, height).data.buffer), width, height);
  }

  function encode({ pixels, width, height }, size) {
    const full = document.createElement('canvas');
    full.width = width; full.height = height;
    full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(C.flipRows(pixels, width, height).buffer), width, height), 0, 0);
    if (!size) return full.toDataURL('image/png');
    const small = document.createElement('canvas');
    small.width = small.height = size;
    small.getContext('2d').drawImage(full, 0, 0, size, size);
    return small.toDataURL('image/png');
  }

  function restore(tex) {
    write(tex, seen.get(tex).pixels);
    applied.delete(tex);
  }

  const isRunner = (i) => C.isRunnerAtlas(i.pixels, i.width, i.height);
  // The runner image applies to any recognised runner texture; otherwise the one picked for this texture.
  const wanted = (i) => (isRunner(i) && config.replacements.runner) || config.replacements[i.fp];

  // Cape: our own grid, drawn right after the runner with the same program (same lighting and camera).
  const runners = new Set(), programs = new WeakMap(); // runner textures; program -> locations
  let cape = null;                                     // { key, frames, delays }
  const lift = window.RSSkinCape.tracker();            // jump lift, per runner
  let aura = null, trail = null;                       // { style, color }
  const stir = window.RSSkinTrail.tracker();           // trail strength, per runner
  let blocky = null;                                   // { url, model, pixels } : block character
  const isMine = window.RSSkinBlocky.selector(), cubes = new Map(); // vertex count -> body part anchors
  let replacedRunner = null;                           // last replaced runner: { count, pos, time }
  const outlines = new WeakMap();                      // program -> position, for the black outline pass
  let baseDraw = null;                                 // original drawElements while a cosmetic is active

  function locate(gl, program) {
    if (!programs.has(program)) {
      const sampler = gl.getUniformLocation(program, '_MainTex');
      const at = ['in_POSITION0', 'in_NORMAL0', 'in_TEXCOORD0'].map((n) => gl.getAttribLocation(program, n));
      const usable = sampler && gl.getUniformLocation(program, 'hlslcc_mtx4x4unity_ObjectToWorld[0]') && at.every((l) => l >= 0);
      const place = usable && gl.getUniformLocation(program, 'hlslcc_mtx4x4unity_ObjectToWorld[3]');
      const camera = usable && gl.getUniformLocation(program, '_WorldSpaceCameraPos');
      programs.set(program, usable ? { sampler, at, place, camera, program, unit: gl.getUniform(program, sampler) } : null);
    }
    return programs.get(program);
  }

  function upload(gl, texture, source) {
    const prevUnpack = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING), flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, prevUnpack);
  }

  // Cape buffers and texture, created once per program.
  function build(gl, where) {
    const vao = gl.createVertexArray(), shape = gl.createBuffer(), coords = gl.createBuffer(), index = gl.createBuffer(), texture = gl.createTexture();
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, shape);
    gl.bufferData(gl.ARRAY_BUFFER, window.RSSkinCape.vertices(0), gl.DYNAMIC_DRAW);
    [0, 12].forEach((offset, i) => { gl.enableVertexAttribArray(where.at[i]); gl.vertexAttribPointer(where.at[i], 3, gl.FLOAT, false, 24, offset); });
    gl.bindBuffer(gl.ARRAY_BUFFER, coords);
    gl.bufferData(gl.ARRAY_BUFFER, window.RSSkinCape.uvs(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(where.at[2]);
    gl.vertexAttribPointer(where.at[2], 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, window.RSSkinCape.indices(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    upload(gl, texture, cape.frames[0]);
    return { vao, shape, texture, key: cape.key, frame: 0 };
  }

  function buildGlow(gl, where, kind, choice, verts) {
    const vao = gl.createVertexArray(), shape = gl.createBuffer(), coords = gl.createBuffer(), index = gl.createBuffer(), texture = gl.createTexture();
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, shape);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    [0, 12].forEach((offset, i) => { gl.enableVertexAttribArray(where.at[i]); gl.vertexAttribPointer(where.at[i], 3, gl.FLOAT, false, 24, offset); });
    gl.bindBuffer(gl.ARRAY_BUFFER, coords);
    gl.bufferData(gl.ARRAY_BUFFER, kind.uvs(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(where.at[2]);
    gl.vertexAttribPointer(where.at[2], 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, kind.indices(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    upload(gl, texture, new ImageData(new Uint8ClampedArray(window.RSSkinAura.pixels(choice.color)), 2, 1));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return { vao, shape, texture, key: choice.style + choice.color };
  }

  function buildCubes(gl, where) {
    const vao = gl.createVertexArray(), shape = gl.createBuffer(), coords = gl.createBuffer(), index = gl.createBuffer(), texture = gl.createTexture();
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING), { model, pixels, url } = blocky;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, shape);
    gl.bufferData(gl.ARRAY_BUFFER, model.verts, gl.DYNAMIC_DRAW);
    [0, 12].forEach((offset, i) => { gl.enableVertexAttribArray(where.at[i]); gl.vertexAttribPointer(where.at[i], 3, gl.FLOAT, false, 24, offset); });
    gl.bindBuffer(gl.ARRAY_BUFFER, coords);
    gl.bufferData(gl.ARRAY_BUFFER, model.uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(where.at[2]);
    gl.vertexAttribPointer(where.at[2], 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.index, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    upload(gl, texture, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); // crisp pixels
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return { vao, shape, texture, key: url };
  }

  // Draws the blocks instead of the runner. false: not ready, or not my runner.
  function drawCubes(gl, where, mesh, texture, count) {
    if (!mesh) return false;
    const [x, y, z] = gl.getUniform(where.program, where.place), camera = gl.getUniform(where.program, where.camera);
    if (!isMine(texture, Math.hypot(x - camera[0], y - camera[1], z - camera[2]), performance.now() / 1000)) return false;
    let body = cubes.get(mesh.length);
    if (!body) {
      body = window.RSSkinBlocky.groups(mesh);
      if (!body) return false;
      cubes.set(mesh.length, body);
    }
    if (where.cubes?.key !== blocky.url) where.cubes = buildCubes(gl, where);
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindBuffer(gl.ARRAY_BUFFER, where.cubes.shape);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, window.RSSkinBlocky.pose(blocky.model, body, mesh));
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    gl.bindVertexArray(where.cubes.vao);
    gl.bindTexture(gl.TEXTURE_2D, where.cubes.texture);
    baseDraw.call(gl, gl.TRIANGLES, blocky.model.index.length, gl.UNSIGNED_SHORT, 0);
    replacedRunner = { count, pos: [x, y, z], time: performance.now() };
    return true;
  }

  const bodies = new Map(); // mesh vertex count -> anchors taken while standing

  // Animated mesh of the runner being drawn (its VAO must be bound); null if the layout is unknown.
  function readMesh(gl, where) {
    if (gl.getVertexAttrib(where.at[0], gl.VERTEX_ATTRIB_ARRAY_STRIDE) !== 24) return null;
    const previous = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.getVertexAttrib(where.at[0], gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING));
    const mesh = new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE) / 4);
    gl.getBufferSubData(gl.ARRAY_BUFFER, 0, mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, previous);
    return mesh;
  }

  // Attaches the cape to the back of the mesh.
  function follow(mesh, verts) {
    if (!mesh) return verts;
    let body = bodies.get(mesh.length);
    if (!body) {
      const marks = window.RSSkinCape.anchors(mesh);
      if (!marks) return verts;
      bodies.set(mesh.length, (body = { marks, base: window.RSSkinCape.pose(mesh, marks) }));
    }
    return window.RSSkinCape.attach(verts, body.base, window.RSSkinCape.pose(mesh, body.marks));
  }

  function drawCape(gl, where, mesh) {
    if (where.mine?.key !== cape.key) where.mine = build(gl, where);
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const [x, y, z] = gl.getUniform(where.program, where.place), now = performance.now() / 1000;
    const shape = follow(mesh, window.RSSkinCape.vertices(now, lift(x, y, z, now)));
    gl.bindBuffer(gl.ARRAY_BUFFER, where.mine.shape);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    gl.bindVertexArray(where.mine.vao);
    gl.bindTexture(gl.TEXTURE_2D, where.mine.texture);
    const frame = window.RSSkinCape.frameAt(cape.delays, performance.now());
    if (frame !== where.mine.frame) upload(gl, where.mine.texture, cape.frames[(where.mine.frame = frame)]);
    baseDraw.call(gl, gl.TRIANGLES, window.RSSkinCape.indices().length, gl.UNSIGNED_SHORT, 0);
  }

  // Aura and trail: same buffers, only the vertices change each frame.
  function drawGlow(gl, where, slot, kind, choice, verts) {
    if (where[slot]?.key !== choice.style + choice.color) where[slot] = buildGlow(gl, where, kind, choice, verts);
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindBuffer(gl.ARRAY_BUFFER, where[slot].shape);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    gl.bindVertexArray(where[slot].vao);
    gl.bindTexture(gl.TEXTURE_2D, where[slot].texture);
    baseDraw.call(gl, gl.TRIANGLES, kind.indices().length, gl.UNSIGNED_SHORT, 0);
  }

  function drawTrail(gl, where, mesh) {
    if (!mesh) return;
    const [x, y, z] = gl.getUniform(where.program, where.place), now = performance.now() / 1000;
    const strength = stir(x, y, z, now, mesh);
    if (strength > 0.05) drawGlow(gl, where, 'wake', window.RSSkinTrail, trail, window.RSSkinTrail.vertices(trail.style, now, strength));
  }

  // Drawing a runner: original or blocks, then cape, aura and trail; WebGL state is restored.
  function drawRunner(gl, where, args) {
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0 + where.unit);
    const prevTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.activeTexture(unit);
    if (!runners.has(prevTexture)) return baseDraw.apply(gl, args);
    const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING), cull = gl.isEnabled(gl.CULL_FACE);
    const mesh = cape || trail || blocky ? readMesh(gl, where) : null; // before switching VAO
    gl.activeTexture(gl.TEXTURE0 + where.unit);
    let replaced = false;
    if (blocky) {
      gl.disable(gl.CULL_FACE);
      replaced = drawCubes(gl, where, mesh, prevTexture, args[1]);
      if (cull) gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(prevVao);
      gl.bindTexture(gl.TEXTURE_2D, prevTexture);
    }
    if (!replaced) { gl.activeTexture(unit); baseDraw.apply(gl, args); gl.activeTexture(gl.TEXTURE0 + where.unit); }
    gl.disable(gl.CULL_FACE);
    if (cape) drawCape(gl, where, mesh);
    if (aura) drawGlow(gl, where, 'glow', window.RSSkinAura, aura, window.RSSkinAura.vertices(aura.style, performance.now() / 1000));
    if (trail) drawTrail(gl, where, mesh);
    if (cull) gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(prevVao);
    gl.bindTexture(gl.TEXTURE_2D, prevTexture);
    gl.activeTexture(unit);
  }

  // Black outline of the replaced body: a separate pass (no texture) that must not be drawn around the blocks.
  function isOldOutline(gl, count) {
    const last = replacedRunner;
    if (!blocky || !last || count !== last.count || performance.now() - last.time > 200) return false;
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    if (!program) return false;
    if (!outlines.has(program)) outlines.set(program, gl.getUniformLocation(program, '_Ink') && gl.getUniformLocation(program, 'hlslcc_mtx4x4unity_ObjectToWorld[3]'));
    const place = outlines.get(program);
    if (!place) return false;
    const at = gl.getUniform(program, place);
    return Math.hypot(at[0] - last.pos[0], at[1] - last.pos[1], at[2] - last.pos[2]) < 0.6;
  }

  // Images keep their ratio, with a size cap to spare memory.
  function shrink(source, width, height, max) {
    const scale = Math.min(1, max / Math.max(width, height)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  // Still image: a single frame. GIF: all its frames (120 at most) with their durations.
  function frameOf(source, width, height, fit, max) {
    if (!fit) return shrink(source, width, height, max);
    const canvas = document.createElement('canvas'), scale = Math.min(1, max / window.RSSkinCape.HEIGHT);
    canvas.width = Math.round(window.RSSkinCape.WIDTH * scale);
    canvas.height = Math.round(window.RSSkinCape.HEIGHT * scale);
    window.RSSkinCape.draw(canvas.getContext('2d'), source, width, height, fit, canvas.width, canvas.height);
    return canvas;
  }

  async function load(url, fit) {
    if (url.startsWith('data:image/gif') && window.ImageDecoder) {
      const decoder = new ImageDecoder({ data: await (await fetch(url)).arrayBuffer(), type: 'image/gif' });
      await decoder.tracks.ready;
      await decoder.completed;
      const frames = [], delays = [];
      for (let i = 0; i < Math.min(decoder.tracks.selectedTrack.frameCount, 120); i++) {
        const { image } = await decoder.decode({ frameIndex: i });
        frames.push(frameOf(image, image.displayWidth, image.displayHeight, fit, 512));
        delays.push((image.duration || 100000) / 1000);
        image.close();
      }
      decoder.close();
      return { frames, delays };
    }
    const image = new Image();
    image.src = url;
    await image.decode();
    return { frames: [frameOf(image, image.width, image.height, fit, 1024)], delays: [0] };
  }

  async function setExtras() {
    const chosen = config.active ? config.replacements.aura : undefined;
    aura = chosen && window.RSSkinAura.style(chosen.style) ? chosen : null;
    const tail = config.active ? config.replacements.trail : undefined;
    trail = tail && window.RSSkinTrail.style(tail.style) ? tail : null;
    const url = config.active ? config.replacements.cape : undefined;
    const fit = config.replacements.capeFit, key = url + JSON.stringify(fit || null);
    if (url && cape?.key !== key) {
      // An unreadable image must never surface as a page error: the game would stop.
      try { cape = { key, ...(await load(url, fit)) }; }
      catch (e) { console.warn('unreadable cape', e); cape = null; }
    }
    if (!url) cape = null;
    const cube = config.active ? config.replacements.blocky : undefined;
    if (!cube) blocky = null;
    else if (blocky?.url !== cube) {
      try {
        const image = new Image();
        image.src = cube;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const g = canvas.getContext('2d', { willReadFrequently: true });
        g.drawImage(image, 0, 0);
        const pixels = g.getImageData(0, 0, 64, 64);
        blocky = { url: cube, pixels, model: window.RSSkinBlocky.build(pixels.data) };
      } catch (e) { console.warn('unreadable Minecraft skin', e); blocky = null; }
    }
    if ((cape || aura || trail || blocky) && !baseDraw) {
      baseDraw = P.drawElements;
      P.drawElements = function (...args) {
        const program = this.getParameter(this.CURRENT_PROGRAM), where = program && locate(this, program);
        if (where) return drawRunner(this, where, args);
        if (!isOldOutline(this, args[1])) return baseDraw.apply(this, args);
      };
    } else if (!cape && !aura && !trail && !blocky && baseDraw) {
      P.drawElements = baseDraw;
      baseDraw = null;
    }
  }

  async function apply() {
    await setExtras();
    for (const [tex] of applied) if (!config.active || !wanted(seen.get(tex))) restore(tex);
    if (!config.active || !Object.keys(config.replacements).length) return;
    for (const tex of await scan()) {
      const info = seen.get(tex), url = wanted(info);
      if (isRunner(info)) runners.add(tex);
      if (!url || applied.get(tex) === url) continue;
      const pixels = await decode(url, info.width, info.height);
      if (pixels && write(tex, pixels)) applied.set(tex, url);
    }
  }

  async function answer(msg) {
    if (!config.active) return { error: 'errInactive' };
    if (msg.type === 'list') {
      // A texture that changes between two reads is a game render target, not an item to repaint.
      const textures = (await scan()).filter((t) => applied.has(t) || read(seen.get(t).gl, t)?.fp === seen.get(t).fp);
      return { items: textures.map((t) => { const i = seen.get(t); return { fp: i.fp, width: i.width, height: i.height, thumb: encode(i, 96) }; }) };
    }
    if (msg.fp === 'runner') await scan();
    const info = [...seen.values()].find((i) => i && (msg.fp === 'runner' ? isRunner(i) : i.fp === msg.fp));
    if (!info && msg.fp === 'runner') return { error: 'errNoRunner' };
    return info ? { png: encode(info) } : { error: 'errNoTexture' };
  }

  addEventListener('message', (e) => {
    const msg = e.data;
    if (e.source !== window || e.origin !== location.origin || msg?.from !== 'rsskin-bridge') return;
    if (msg.type === 'config') {
      config = { active: msg.active, replacements: msg.replacements || {} };
      clearInterval(timer);
      if (config.active) timer = setInterval(() => inTurn(apply), EVERY_MS);
      inTurn(apply);
    } else {
      inTurn(() => answer(msg)).then((reply) => postMessage({ from: 'rsskin-page', id: msg.id, ...reply }, location.origin));
    }
  });
  postMessage({ from: 'rsskin-page', type: 'ready' }, location.origin);
})();
