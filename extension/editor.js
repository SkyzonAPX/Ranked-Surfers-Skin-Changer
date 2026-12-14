const Cape = window.RSSkinCape, $ = (s) => document.querySelector(s);
const say = (text) => { $('#message').textContent = text || ''; };
const stage = $('#stage'), context = stage.getContext('2d');
const I = window.RSSkinI18n;
let lang = 'en';
const t = (key) => I.t(lang, key);
let fit = { ...Cape.FIT }, frames = [], delays = [0], size = [1, 1];

// All frames of a GIF, so the animation shows while framing.
async function load(url) {
  if (url.startsWith('data:image/gif') && window.ImageDecoder) {
    const decoder = new ImageDecoder({ data: await (await fetch(url)).arrayBuffer(), type: 'image/gif' });
    await decoder.tracks.ready;
    await decoder.completed;
    delays = [];
    for (let i = 0; i < Math.min(decoder.tracks.selectedTrack.frameCount, 120); i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      delays.push((image.duration || 100000) / 1000);
      frames.push(await createImageBitmap(image));
      image.close();
    }
  } else {
    const image = new Image();
    image.src = url;
    await image.decode();
    frames = [image];
  }
  size = [frames[0].width, frames[0].height];
}

// The cloth is narrower at the top: the preview reproduces that shape strip by strip.
function preview() {
  const shape = $('#shape'), g = shape.getContext('2d');
  g.clearRect(0, 0, shape.width, shape.height);
  for (let y = 0; y < shape.height; y++) {
    const s = y / shape.height, width = shape.width * (0.63 + 0.37 * s);
    g.drawImage(stage, 0, s * stage.height, stage.width, stage.height / shape.height, (shape.width - width) / 2, y, width, 1.5);
  }
}

function paint() {
  if (frames.length) {
    Cape.draw(context, frames[Cape.frameAt(delays, performance.now())], ...size, fit, stage.width, stage.height);
    preview();
  }
  requestAnimationFrame(paint);
}

const set = (change) => {
  fit = { ...fit, ...change };
  fit.zoom = Math.min(5, Math.max(0.2, fit.zoom));
  $('#zoom').value = fit.zoom;
  $('#back').value = fit.back;
};

let grab = null;
stage.onpointerdown = (e) => { grab = [e.clientX, e.clientY, fit.x, fit.y]; stage.setPointerCapture(e.pointerId); };
stage.onpointermove = (e) => {
  if (grab) set({ x: grab[2] + (e.clientX - grab[0]) / stage.clientWidth, y: grab[3] + (e.clientY - grab[1]) / stage.clientHeight });
};
stage.onpointerup = stage.onpointercancel = () => { grab = null; };
stage.onwheel = (e) => { e.preventDefault(); set({ zoom: fit.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) }); };
stage.onkeydown = (e) => {
  const step = { ArrowLeft: { x: fit.x - 0.01 }, ArrowRight: { x: fit.x + 0.01 }, ArrowUp: { y: fit.y - 0.01 }, ArrowDown: { y: fit.y + 0.01 } }[e.key];
  if (step) { e.preventDefault(); set(step); }
};

$('#zoom').oninput = (e) => set({ zoom: Number(e.target.value) });
$('#back').oninput = (e) => set({ back: e.target.value });
$('#cover').onclick = () => set({ zoom: 1, x: 0, y: 0 });
// Whole image: the "fill" zoom divided by the ratio between the largest and smallest fit.
$('#contain').onclick = () => {
  const [w, h] = fit.turn % 2 ? [size[1], size[0]] : size;
  set({ zoom: Math.min(stage.width / w, stage.height / h) / Math.max(stage.width / w, stage.height / h), x: 0, y: 0 });
};
$('#turn').onclick = () => set({ turn: (fit.turn + 1) % 4 });
$('#mirror').onclick = () => set({ mirror: !fit.mirror });
$('#cancel').onclick = () => window.close();
$('#save').onclick = async () => {
  const { replacements = {} } = await chrome.storage.local.get('replacements');
  replacements.capeFit = fit;
  await chrome.storage.local.set({ replacements });
  say(t('saved'));
};

(async () => {
  lang = I.pick((await chrome.storage.local.get('lang')).lang, navigator.language);
  I.apply(document, lang);
  const { replacements = {} } = await chrome.storage.local.get('replacements');
  if (!replacements.cape) return say(t('chooseFirst'));
  set(replacements.capeFit || {});
  try { await load(replacements.cape); } catch { return say(t('badImage')); }
  paint();
})();
