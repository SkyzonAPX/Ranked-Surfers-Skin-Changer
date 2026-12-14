// Isolated world: connects chrome.storage and the popup to the game page.
(() => {
  const C = globalThis.RSSkinRelease, release = C.releaseOf(location.pathname), waiting = new Map();
  let nextId = 0;
  const toPage = (msg) => window.postMessage({ from: 'rsskin-bridge', ...msg }, location.origin);

  async function sendConfig() {
    const config = await chrome.storage.local.get(['enabled', 'verifiedRelease', 'replacements']);
    toPage({ type: 'config', active: C.isActive(config, release), replacements: config.replacements });
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.from !== 'rsskin-page') return;
    if (e.data.type === 'ready') sendConfig();
    else { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id); }
  });

  chrome.storage.onChanged.addListener(sendConfig);

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type === 'status') { reply({ release }); return false; }
    const id = ++nextId;
    waiting.set(id, reply);
    toPage({ ...msg, id });
    return true;
  });

  sendConfig();
})();
