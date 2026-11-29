// Extract the app-icon SVGs that lite.ego.app itself draws in its "Already logged in" module, plus a labelled preview sheet.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('../assets/site/icons/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto('https://lite.ego.app/', { waitUntil: 'networkidle2', timeout: 60000 });
await sleep(3000);

const icons = await page.evaluate(() => {
  const all = [...document.querySelectorAll('svg')];
  const out = [];
  all.forEach((e, i) => {
    const r = e.getBoundingClientRect();
    if (r.width >= 140 && r.height >= 140 && r.width < 500) {
      // inline computed fills so the standalone file renders the same
      const clone = e.cloneNode(true);
      clone.removeAttribute('class'); clone.removeAttribute('style');
      if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      out.push({ i, w: Math.round(r.width), h: Math.round(r.height), html: clone.outerHTML });
    }
  });
  return out;
});
console.log('icons found:', icons.map(x => `${x.i}:${x.w}x${x.h}:${x.html.length}`).join('  '));
icons.forEach(x => fs.writeFileSync(`${OUT}svg_${x.i}.svg`, x.html));

// preview sheet
const p2 = await browser.newPage();
await p2.setViewport({ width: 1600, height: 420, deviceScaleFactor: 1 });
await p2.setContent(`<body style="margin:0;background:#cfe2ff;display:flex;gap:18px;padding:18px;align-items:center;flex-wrap:wrap">` +
  icons.map(x => `<div style="width:230px;height:230px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:14px sans-serif">
   <div style="width:170px;height:170px;display:flex">${x.html.replace(/<svg /, '<svg style="width:100%;height:100%" ')}</div>#${x.i}</div>`).join('') + `</body>`);
await sleep(500);
await p2.screenshot({ path: OUT + 'sheet.png' });
await browser.close();
