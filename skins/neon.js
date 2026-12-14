// node skins/neon.js <template.png> <output.png>: repaints the template (rendered by headless Edge).
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const [source, target] = process.argv.slice(2);
const data = 'data:image/png;base64,' + fs.readFileSync(source).toString('base64');

function paint(src) {
  const image = new Image();
  image.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.drawImage(image, 0, 0);

    // 1. Colours: each area keeps its shape.
    const d = g.getImageData(0, 0, 1024, 1024), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const x = (i / 4) % 1024, y = Math.floor(i / 4096), r = p[i], gr = p[i + 1], b = p[i + 2];
      let to = null;
      const shoe = x >= 660 && x < 810 && y >= 145 && y < 480;
      const legs = x >= 613 && y >= 764;
      if (r > 190 && gr > 190 && b > 190) {
        const k = (r + gr + b) / 765; // keeps the shading
        const base = shoe ? [40, 235, 255] : legs ? [42, 34, 78] : [34, 28, 74];
        to = base.map((v) => v * k * k);
      } else if (gr > 100 && r < 60 && b > 60) to = gr > 140 ? [255, 60, 190] : [180, 30, 140]; // green -> magenta
      else if (r < 60 && gr < 30 && b < 30 && y < 490 && x < 639) to = [104, 46, 190]; // hair -> purple
      if (to) { p[i] = to[0]; p[i + 1] = to[1]; p[i + 2] = to[2]; }
    }
    g.putImageData(d, 0, 0);

    const shape = (points, color) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = color; g.fill(); };
    const bar = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

    // 2. Cyan streaks.
    shape([[70, 0], [130, 0], [205, 150], [170, 175]], '#28ebff');
    shape([[500, 0], [545, 0], [455, 140], [432, 120]], '#28ebff');

    // 3. Face: moustache removed, visor.
    g.fillStyle = '#f59374';
    g.beginPath(); g.ellipse(322, 262, 40, 16, 0, 0, 7); g.fill();
    g.strokeStyle = '#3a1230'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(302, 262); g.quadraticCurveTo(325, 278, 348, 258); g.stroke();
    const glass = g.createLinearGradient(252, 0, 392, 0);
    glass.addColorStop(0, '#28ebff'); glass.addColorStop(1, '#ff3cbe');
    g.beginPath(); g.roundRect(250, 190, 144, 52, 22); g.fillStyle = glass; g.fill();
    g.lineWidth = 9; g.strokeStyle = '#140c2e'; g.stroke();
    shape([[270, 198], [296, 198], [278, 232], [264, 232]], 'rgba(255,255,255,.65)');

    // 4. Torso: trim, lightning on the back (upside down on the template), star on the front.
    bar(66, 512, 10, 480, '#28ebff');
    bar(567, 512, 10, 480, '#28ebff');
    g.save(); g.translate(322, 615); g.rotate(Math.PI);
    shape([[10, -85], [-48, 12], [-6, 12], [-22, 85], [50, -18], [6, -18], [34, -85]], '#ffd23c');
    g.restore();
    const star = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 14 : 34; star.push([180 + r * Math.cos(a), 890 + r * Math.sin(a)]); }
    shape(star, '#ffd23c');
    g.fillStyle = '#28ebff';
    for (const y of [877, 916]) { g.beginPath(); g.arc(322, y, 6, 0, 7); g.fill(); }

    // 5. Legs and soles.
    bar(613, 785, 411, 16, '#28ebff');
    bar(613, 812, 411, 8, '#ff3cbe');
    for (const y of [210, 385]) bar(690, y - 6, 74, 12, '#ff3cbe');

    document.body.textContent = c.toDataURL('image/png');
  };
  image.src = src;
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skin-'));
const page = path.join(dir, 'paint.html');
fs.writeFileSync(page, `<!doctype html><body><script>(${paint})(${JSON.stringify(data)})</script></body>`);
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const dom = execFileSync(edge, ['--headless=new', `--user-data-dir=${path.join(dir, 'profile')}`, '--virtual-time-budget=5000', '--dump-dom', 'file:///' + page.replace(/\\/g, '/')], { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const png = /data:image\/png;base64,([A-Za-z0-9+/=]+)/.exec(dom.replace(/<script>[\s\S]*<\/script>/, ''));
if (!png) throw Error('empty render');
fs.writeFileSync(target, Buffer.from(png[1], 'base64'));
console.log(target);
