// Frame-accurate renderer: drives the page's window.__frame(t) and captures every frame.
//
//   node render/render.mjs video  --out out/preview.mp4 --size 540 --fps 30 --from 0 --to 54 --samples 2 [--audio out/audio.wav] [--crf 18] [--preset veryfast]
//   node render/render.mjs stills --at 0.5,7.5,8.0 --size 1080 --samples 1 --dir out/stills
//   node render/render.mjs sheet  --from 0 --to 10 --step 0.5 --size 540 --cols 6 --out out/sheet.png
//   node render/render.mjs sfx    --out out/sfx.json         (dumps the SFX timeline declared by the shots)
//
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const [mode, ...rest] = process.argv.slice(2);
const A = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) { A[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; }
const num = (k, d) => (A[k] !== undefined ? parseFloat(A[k]) : d);
const SIZE = num('size', 1080), FPS = num('fps', 60), SAMPLES = num('samples', 1), SHUTTER = num('shutter', 0.5);
const FROM = num('from', 0), TO = num('to', 54);

const { srv, port } = await startServer(ROOT, 0);
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-gpu-rasterization',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounds', '--disable-backgrounding-occluded-windows',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: SIZE, height: SIZE, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('console', (m) => { const t = m.text(); if (!t.startsWith('[vite]')) console.log('  [page]', t); });
page.on('pageerror', (e) => { console.error('  [pageerror]', e.message); });

const q = new URLSearchParams({ size: String(SIZE), samples: String(SAMPLES), shutter: String(SHUTTER), fps: String(FPS), ...(A.debug ? { debug: '1' } : {}), ...(A.view ? { view: String(A.view) } : {}), ...(A.scene ? { scene: String(A.scene) } : {}), ...(A.cut ? { cut: String(A.cut) } : {}) });
await page.goto(`http://127.0.0.1:${port}/src/index.html?${q}`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true || window.__error', { timeout: 120000 });
const err = await page.evaluate('window.__error || null');
if (err) { console.error('INIT ERROR:', err); await browser.close(); srv.close(); process.exit(1); }
const DUR = await page.evaluate('window.__duration');
console.log(`ready. duration ${DUR}s  size ${SIZE}  fps ${FPS}  samples ${SAMPLES}`);

const shotOpts = { type: 'png', optimizeForSpeed: true, captureBeyondViewport: false };

async function grab(t) {
  await page.evaluate((t) => window.__frame(t), t);
  return page.screenshot(shotOpts);
}

if (mode === 'sfx') {
  const j = await page.evaluate('JSON.stringify(window.__sfx())');
  fs.mkdirSync(path.dirname(A.out || 'out/sfx.json'), { recursive: true });
  fs.writeFileSync(A.out || path.join(ROOT, 'out/sfx.json'), j);
  console.log('sfx events:', JSON.parse(j).length);
} else if (mode === 'stills') {
  const dir = path.resolve(A.dir || path.join(ROOT, 'out/stills')); fs.mkdirSync(dir, { recursive: true });
  const ts = String(A.at).split(',').map(Number);
  for (const t of ts) {
    const buf = await grab(t);
    const f = path.join(dir, `t${t.toFixed(3).replace('.', '_')}.png`);
    fs.writeFileSync(f, buf); console.log('wrote', f);
  }
} else if (mode === 'sheet') {
  const step = num('step', 0.5), cols = num('cols', 6);
  const dir = path.join(ROOT, 'out/_sheet'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const ts = []; for (let t = FROM; t <= TO + 1e-6; t += step) ts.push(t);
  let i = 0;
  for (const t of ts) { fs.writeFileSync(path.join(dir, `f${String(i++).padStart(4, '0')}.png`), await grab(t)); }
  const rows = Math.ceil(ts.length / cols);
  const out = path.resolve(A.out || path.join(ROOT, 'out/sheet.png'));
  const tile = num('tile', 360);
  await new Promise((res, rej) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(dir, 'f%04d.png'),
      '-vf', `scale=${tile}:${tile}:flags=lanczos,drawtext=text='%{pts}':x=6:y=6:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.55,tile=${cols}x${rows}:padding=4:color=0x222222`,
      '-frames:v', '1', out]);
    p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))); p.stderr.on('data', (d) => process.stderr.write(d));
  });
  console.log('wrote', out, `(${ts.length} frames, t=${FROM}..${TO} step ${step})`);
} else if (mode === 'video') {
  const out = path.resolve(A.out || path.join(ROOT, 'out/preview.mp4'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const nFrames = Math.round((TO - FROM) * FPS);
  const args = ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  if (A.audio) args.push('-i', path.resolve(A.audio));
  args.push('-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-preset', A.preset || 'medium', '-crf', String(num('crf', 16)), '-profile:v', 'high',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-r', String(FPS));
  if (A.audio) args.push('-c:a', 'aac', '-b:a', '320k', '-shortest');
  args.push(out);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res) => ff.on('close', res));
  const t0 = Date.now();
  for (let i = 0; i < nFrames; i++) {
    const t = FROM + i / FPS;
    const buf = await grab(t);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 60 === 0 || i === nFrames - 1) {
      const el = (Date.now() - t0) / 1000, perf = el / (i + 1);
      process.stdout.write(`\r  frame ${i + 1}/${nFrames}  t=${t.toFixed(2)}s  ${perf.toFixed(2)}s/frame  eta ${(perf * (nFrames - i - 1) / 60).toFixed(1)} min   `);
    }
  }
  ff.stdin.end(); await done;
  console.log(`\nwrote ${out}  (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
} else { console.error('unknown mode', mode); }

await browser.close(); srv.close();
