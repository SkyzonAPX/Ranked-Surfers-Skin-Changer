const $ = (s) => document.querySelector(s);
const say = (text) => { $('#message').textContent = text || ''; };
let tabId, release, target, lang = 'en';
const I = window.RSSkinI18n, t = (key, values) => I.t(lang, key, values);

const ask = async (msg) => {
  try { return await chrome.tabs.sendMessage(tabId, msg); }
  catch { return { error: 'openGame' }; }
};

function button(label, action, kind = '') {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = kind;
  b.onclick = action;
  return b;
}

const make = (tag, className, ...children) => {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
};

function card(item, worn) {
  const image = make('img', '');
  image.src = item.thumb;
  image.alt = '';
  const actions = make('div', 'actions',
    button(t('importing'), () => pick(item)),
    button(t('exporting'), () => save(item)),
    ...(worn ? [button(t('remove'), () => replace(item.fp, null), 'quiet')] : []),
  );
  return make('div', worn ? 'item worn' : 'item', make('div', 'head', image, make('div', '',
    make('strong', '', `${item.width} × ${item.height}`),
    make('small', '', worn ? t('applied') : t('runnerOriginal')),
  )), actions);
}

async function list() {
  say('');
  $('#refresh').textContent = t('searching');
  const reply = await ask({ type: 'list' });
  $('#refresh').textContent = reply.error ? t('otherTextures') : t('refresh');
  if (reply.error) return say(t(reply.error));
  const { replacements = {} } = await chrome.storage.local.get('replacements');
  // Applied images first, then the largest: the runner ends up on top.
  const items = [...reply.items].sort((x, y) => !!replacements[y.fp] - !!replacements[x.fp] || y.width * y.height - x.width * x.height);
  $('#list').replaceChildren(...items.map((item) => card(item, !!replacements[item.fp])));
  if (!items.length) say(t('noTexture'));
}

async function save(item) {
  const reply = await ask({ type: 'export', fp: item.fp });
  if (reply.error) return say(t(reply.error));
  const link = document.createElement('a');
  link.href = reply.png;
  link.download = `gabarit-${item.fp}.png`;
  link.click();
}

async function replace(fp, url) {
  const { replacements = {} } = await chrome.storage.local.get('replacements');
  if (url) replacements[fp] = url; else delete replacements[fp];
  if (fp === 'cape') delete replacements.capeFit; // new picture, new framing
  // Choosing or removing the runner image clears older picks of that size made in the list.
  if (fp === 'runner') for (const key of Object.keys(replacements)) if (key.startsWith('1024x1024-')) delete replacements[key];
  await chrome.storage.local.set({ replacements });
  showRunner(replacements);
  if ($('#list').childElementCount) await list();
}

function showRunner({ runner, cape, aura, trail, blocky } = {}) {
  $('#blocky-remove').hidden = !blocky;
  $('#blocky-state').textContent = blocky ? t('blockyOn') : t('blockyOff');
  $('#blocky').classList.toggle('worn', !!blocky);
  for (const [slot, choice] of [['aura', aura], ['trail', trail]]) {
    $(`#${slot}-style`).value = choice?.style || '';
    if (choice) $(`#${slot}-color`).value = choice.color;
    $(`#${slot}`).classList.toggle('worn', !!choice);
  }
  $('#cape-preview').hidden = $('#cape-remove').hidden = $('#cape-edit').hidden = !cape;
  if (cape) $('#cape-preview').src = cape;
  $('#cape-state').textContent = cape ? t('capeOn') : t('capeNone');
  $('#cape').classList.toggle('worn', !!cape);
  $('#runner-preview').hidden = $('#runner-remove').hidden = !runner;
  if (runner) $('#runner-preview').src = runner;
  $('#runner-state').textContent = runner ? t('runnerChosen') : t('runnerOriginal');
  $('#runner').classList.toggle('worn', !!runner);
}

const RUNNER = { fp: 'runner', width: 1024, height: 1024 };
const pick = (item) => {
  target = item;
  $('#file').accept = item.fp === 'cape' ? 'image/png,image/gif,image/jpeg,image/webp' : 'image/png';
  $('#file').value = '';
  $('#file').click();
};
$('#runner-pick').onclick = () => pick(RUNNER);
$('#runner-export').onclick = () => save(RUNNER);
$('#runner-remove').onclick = () => replace('runner', null);
$('#blocky-pick').onclick = () => pick({ fp: 'blocky', width: 64, height: 64 });
$('#blocky-remove').onclick = () => replace('blocky', null);
$('#cape-pick').onclick = () => pick({ fp: 'cape' });
$('#cape-remove').onclick = () => replace('cape', null);
const openEditor = () => chrome.windows.create({ url: 'editor.html', type: 'popup', width: 760, height: 780 });
$('#cape-edit').onclick = openEditor;
$('#cape-default').onclick = async () => {
  const blob = await (await fetch('cape-defaut.png')).blob();
  const url = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
  await replace('cape', url);
};

$('#file').onchange = async () => {
  const file = $('#file').files[0];
  if (!file) return;
  const url = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(file); });
  const image = new Image();
  image.src = url;
  try { await image.decode(); } catch { return say(t('badImage')); }
  if (target.width && (image.width !== target.width || image.height !== target.height)) return say(t('needPng', target));
  await replace(target.fp, url);
  // A cape with the wrong ratio opens in the editor, first filled without stretching.
  if (target.fp === 'cape' && !window.RSSkinCape.fitsCape(image.width, image.height)) {
    const { replacements } = await chrome.storage.local.get('replacements');
    replacements.capeFit = window.RSSkinCape.FIT;
    await chrome.storage.local.set({ replacements });
    await openEditor();
  }
};

$('#enabled').onchange = async () => {
  if ($('#enabled').checked && !release) { $('#enabled').checked = false; return say(t('noGame')); }
  await chrome.storage.local.set({ enabled: $('#enabled').checked, verifiedRelease: release });
  say('');
};

$('#refresh').onclick = list;

for (const [slot, { STYLES }] of [['aura', window.RSSkinAura], ['trail', window.RSSkinTrail]]) {
  for (const id of Object.keys(STYLES)) $(`#${slot}-style`).add(new Option(id, id));
  $(`#${slot}-style`).onchange = $(`#${slot}-color`).onchange = () => {
    const style = $(`#${slot}-style`).value;
    return replace(slot, style ? { style, color: $(`#${slot}-color`).value } : null);
  };
}

// Language first: every label depends on it. Changing it reloads the menu.
for (const [value, name] of Object.entries(I.LANGS)) $('#lang').add(new Option(name, value));
$('#lang').onchange = async () => { await chrome.storage.local.set({ lang: $('#lang').value }); location.reload(); };

(async () => {
  lang = I.pick((await chrome.storage.local.get('lang')).lang, navigator.language);
  $('#lang').value = lang;
  I.apply(document, lang);
  for (const option of document.querySelectorAll('#aura-style option[value]:not([value=""]), #trail-style option[value]:not([value=""])')) option.textContent = t(`style.${option.value}`);
  showRunner((await chrome.storage.local.get('replacements')).replacements);
  [{ id: tabId }] = await chrome.tabs.query({ active: true, currentWindow: true });
  const status = await ask({ type: 'status' });
  if (status.error) return say(t(status.error));
  release = status.release;
  const { enabled, verifiedRelease } = await chrome.storage.local.get(['enabled', 'verifiedRelease']);
  $('#enabled').checked = !!enabled && verifiedRelease === release;
  if (enabled && verifiedRelease !== release) say(t('updated'));
})();
