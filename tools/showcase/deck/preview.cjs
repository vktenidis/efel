const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = '/home/claude/deck';
const blobs = JSON.parse(fs.readFileSync(ROOT + '/tools/blobs.json'));
const rev = Object.fromEntries(Object.entries(blobs).map(([k, v]) => [v, k]));
const d = JSON.parse(fs.readFileSync(ROOT + '/project/deck.json'));
const css = fs.readFileSync(ROOT + '/project/deck.css', 'utf8');
const final = process.argv[2] !== 'anim';
const only = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  fs.mkdirSync('/tmp/prev', { recursive: true });
  for (const id of d.order) {
    if (only && only !== id) continue;
    let h = fs.readFileSync(`${ROOT}/project/slides/${id}.html`, 'utf8').replace(/\/_blob\/([0-9a-f]+)/g, (m, x) => `file://${ROOT}/assets/${rev[x]}.webp`).replace(' hidden>', '>');
    h = h.replace(/<aside>[\s\S]*?<\/aside>/, '');
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}section{width:1920px;height:1080px;position:relative;overflow:hidden}x-icon{display:inline-block;background:currentColor;border-radius:8px;opacity:.85}x-shape{display:block;border-radius:50%}${css}${final ? "*{animation:none!important}" : ""}.logo,.quote,.pills,.eb,h1,h2,.cards{position:relative}</style></head><body>${h}</body></html>`;
    fs.writeFileSync('/tmp/prev/p.html', html);
    await p.goto('file:///tmp/prev/p.html'); await p.waitForTimeout(final ? 300 : +process.argv[4] || 800);
    await p.screenshot({ path: `/tmp/prev/${id}.png` });
  }
  await b.close();
})();
