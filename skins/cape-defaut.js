// node skins/cape-defaut.js <output.png>: draws the default cape (rendered by headless Edge).
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const target = process.argv[2];

function paint() {
  const c = document.createElement('canvas');
  c.width = 448; c.height = 1024; // cape ratio: tall and narrow
  const g = c.getContext('2d');
  // A golden comet rising on a night-blue background, in big shapes readable from afar.
  const fill = (color) => { g.fillStyle = color; };
  const night = g.createLinearGradient(0, 0, 0, 1024);
  night.addColorStop(0, '#0e1b3d'); night.addColorStop(1, '#14505f');
  fill(night); g.fillRect(0, 0, 448, 1024);

  const star = (x, y, r, color, points = 4, hollow = 0.28) => {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / points, far = i % 2 ? r * hollow : r;
      g.lineTo(x + far * Math.cos(angle), y + far * Math.sin(angle));
    }
    g.closePath(); fill(color); g.fill();
  };

  // Tail: three ribbons rising from the bottom to the comet's head.
  const ribbon = (color, left, width) => {
    g.beginPath(); g.moveTo(left, 978);
    g.bezierCurveTo(left - 10, 760, left + 100, 560, 250, 340);
    g.bezierCurveTo(left + 150, 580, left + width + 10, 780, left + width, 978);
    g.closePath(); fill(color); g.fill();
  };
  ribbon('#ff5fa8', 48, 90);
  ribbon('#3fe0e6', 160, 90);
  ribbon('#fff1c9', 272, 90);
  star(250, 290, 165, '#ffc93c', 5, 0.46);
  star(250, 290, 80, '#fff1c9', 5, 0.46);

  for (const [x, y, r] of [[96, 100, 34], [320, 76, 20], [380, 500, 28], [86, 440, 18], [392, 750, 16]]) star(x, y, r, '#fff6ec');

  // Double border.
  g.strokeStyle = '#ffc93c'; g.lineWidth = 30; g.strokeRect(15, 15, 418, 994);
  g.strokeStyle = '#0e1b3d'; g.lineWidth = 6; g.strokeRect(33, 33, 382, 958);
  document.body.textContent = c.toDataURL('image/png');
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cape-'));
const page = path.join(dir, 'paint.html');
fs.writeFileSync(page, `<!doctype html><body><script>(${paint})()</script></body>`);
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const dom = execFileSync(edge, ['--headless=new', `--user-data-dir=${path.join(dir, 'profile')}`, '--virtual-time-budget=5000', '--dump-dom', 'file:///' + page.replace(/\\/g, '/')], { maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const png = /data:image\/png;base64,([A-Za-z0-9+/=]+)/.exec(dom.replace(/<script>[\s\S]*<\/script>/, ''));
if (!png) throw Error('empty render');
fs.writeFileSync(target, Buffer.from(png[1], 'base64'));
console.log(target);
