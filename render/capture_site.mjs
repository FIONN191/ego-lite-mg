// Capture the real lite.ego.app product modules at high DPR (source of truth for UI).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('../assets/site/capture/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto('https://lite.ego.app/', { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise(r => setTimeout(r, 3000));

// --- scroll through the page with real wheel events (the site uses smooth scrolling)
const steps = parseInt(process.argv[2] || '14', 10);
for (let i = 0; i < steps; i++) {
  await page.screenshot({ path: `${OUT}scroll_${String(i).padStart(2, '0')}.png`, type: 'png', optimizeForSpeed: true });
  await page.mouse.move(720, 450);
  await page.mouse.wheel({ deltaY: 760 });
  await new Promise(r => setTimeout(r, 1400));
}
// report scroll metrics + dock module bounding boxes
const info = await page.evaluate(() => {
  const dock = [...document.querySelectorAll('*')].filter(e => getComputedStyle(e).backgroundImage.includes('dock-icons'));
  return {
    docks: dock.slice(0, 6).map(e => { const r = e.getBoundingClientRect(); return { cls: (e.className || '').toString().slice(0, 60), x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }),
    scrollY: window.scrollY,
  };
});
console.log(JSON.stringify(info));
await browser.close();
