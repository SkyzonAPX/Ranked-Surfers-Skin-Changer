# Ranked Surfers custom cosmetics (client-side)

A Manifest V3 browser extension that shows custom cosmetics on **your screen only** in the web game [rankedsurfers.com](https://rankedsurfers.com/). Other players see nothing.

## Features

- Custom runner texture
- Custom cape (PNG, JPEG, WebP or animated GIF) with a framing editor
- Auras and trails
- Minecraft model: replaces your runner with a block character using a 64×64 skin
- Menu in English, French, Spanish and German

## Install

1. Open the extensions page of a Chromium browser (`chrome://extensions`, `opera://extensions`).
2. Turn on developer mode.
3. Click **Load unpacked** and pick the `extension/` folder.
4. Open the game, then enable the extension from its menu.

## Tests

```
node --test tests/*.test.js
```

Some tests need `skins/coureur-mesh.json`, a mesh read from the game that is not part of this repository. They are skipped without it.

## Disclaimer

This is an unofficial project, not affiliated with Ranked Surfers. The game's terms forbid cheating and it has anti-tamper checks: using a modification may get your account sanctioned. The extension unlocks no shop item, gives no gameplay advantage and does not try to hide from the game. Ask the game's creator before using or sharing it.
