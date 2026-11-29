// Capture individual real UI modules from lite.ego.app at 3x DPR (isolated, for use as textures)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('../assets/site/modules/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 3 },
});
const page = await browser.newPage();
page.on('console', () => {});
await page.goto('https://lite.ego.app/', { waitUntil: 'networkidle2', timeout: 60000 });
await sleep(3500);

// helper: find the smallest ancestor of an element containing `text` that is at least minW x minH
const ancestorOf = (text, minW, minH) => page.evaluateHandle((text, minW, minH) => {
  const leaf = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && (e.textContent || '').trim() === text);
  let p = leaf;
  while (p && p.parentElement) {
    const r = p.getBoundingClientRect();
    if (r.width >= minW && r.height >= minH) { p.setAttribute('data-cap', text); return p; }
    p = p.parentElement;
  }
  return null;
}, text, minW, minH);

async function bring(handle, topTarget = 120) {
  for (let i = 0; i < 40; i++) {
    const top = await handle.evaluate(e => e.getBoundingClientRect().top);
    if (top > 40 && top < topTarget + 260) return;
    await page.mouse.move(720, 450);
    await page.mouse.wheel({ deltaY: top > topTarget ? 220 : -220 });
    await sleep(260);
  }
}

// ---------------------------------------------------------------- 1) hero desktop module
const ego = await ancestorOf('Citro Labs', 560, 480);
if (ego.asElement()) {
  await bring(ego.asElement(), 200);
  await sleep(1500);
  const box = await ego.asElement().evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cls: e.className.toString().slice(0, 80) }; });
  console.log('ego window', JSON.stringify(box));
  await ego.asElement().screenshot({ path: OUT + 'ego-window.png', type: 'png', omitBackground: true });
}
// whole desktop frame (find ancestor of the dock icons that is big)
const frame = await page.evaluateHandle(() => {
  const dock = document.querySelector('.mac-dock-icon-art');
  let p = dock;
  while (p && p.parentElement) { const r = p.getBoundingClientRect(); if (r.width >= 1000 && r.height >= 650) return p; p = p.parentElement; }
  return null;
});
if (frame.asElement()) {
  const box = await frame.asElement().evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cls: e.className.toString().slice(0, 80) }; });
  console.log('desktop frame', JSON.stringify(box));
  await frame.asElement().screenshot({ path: OUT + 'desktop-frame.png', type: 'png' });
  // dock alone
  const dockEl = await page.evaluateHandle(() => {
    const d = document.querySelector('.mac-dock-icon-art'); let p = d;
    while (p && p.parentElement) { const r = p.getBoundingClientRect(); if (r.width >= 300 && r.height >= 60 && r.width < 600) return p; p = p.parentElement; }
    return null;
  });
  if (dockEl.asElement()) await dockEl.asElement().screenshot({ path: OUT + 'dock.png', type: 'png', omitBackground: true });
}

// ---------------------------------------------------------------- 2) the 'hard parts' browser mock, in all of its states
const mock = await ancestorOf('Your browser data', 700, 500);
// the mock itself: the element containing the tab strip + url bar
const mockEl = await page.evaluateHandle(() => {
  const tab = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && (e.textContent || '').trim() === 'Deep access');
  let p = tab;
  while (p && p.parentElement) { const r = p.getBoundingClientRect(); if (r.width >= 700 && r.height >= 480 && r.width < 1300) return p; p = p.parentElement; }
  return null;
});
if (mockEl.asElement()) {
  await bring(mockEl.asElement(), 160);
  await sleep(1200);
  const box = await mockEl.asElement().evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  console.log('mock', JSON.stringify(box));
  // step the scroll so that each of the 5 states shows, capturing the mock each time
  for (let i = 0; i < 12; i++) {
    await mockEl.asElement().screenshot({ path: `${OUT}hardparts_${String(i).padStart(2, '0')}.png`, type: 'png', optimizeForSpeed: true });
    await page.mouse.move(720, 450);
    await page.mouse.wheel({ deltaY: 130 });
    await sleep(1300);
  }
}

// ---------------------------------------------------------------- 3) dump big icon svgs / imgs inside the page (apps in the logged-in blob)
const icons = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('svg, img').forEach((e, i) => {
    const r = e.getBoundingClientRect();
    if (r.width >= 60 && r.height >= 60 && r.width < 700) {
      out.push({ i, tag: e.tagName, w: Math.round(r.width), h: Math.round(r.height), src: e.tagName === 'IMG' ? (e.currentSrc || e.src) : '', len: e.tagName === 'svg' ? e.outerHTML.length : 0,
        label: e.getAttribute('aria-label') || e.getAttribute('alt') || '', parent: (e.parentElement && e.parentElement.className || '').toString().slice(0, 60) });
    }
  });
  return out;
});
fs.writeFileSync(OUT + 'icons.json', JSON.stringify(icons, null, 1));
console.log('big icons/imgs:', icons.length);
await browser.close();
