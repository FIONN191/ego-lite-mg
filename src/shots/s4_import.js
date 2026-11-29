// S4 — "ONE-CLICK IMPORT FROM CHROME" (22.50–26.25s, bars 12–13). A click on the glass disc streams bookmarks / passwords /
// cookies / history from a Chrome window into ego(lite) (chips get refracted as they enter the lens); a ring fills to 100%.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { Sparks } from '../lib/sparks.js';
import { logoDiscs } from '../lib/lens.js';
import { FONT, rr, txt, trafficLights, drawCursor, checkIcon, INK, BLUE } from '../lib/ui.js';
import { slam, blurIn, fitEm, pop } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin, rng } from '../lib/ease.js';

const CHIPS = [['bookmarks', '#f5b301'], ['passwords', '#0880f7'], ['cookies', '#e8742c'], ['history', '#7c5cff']];
export function paintChip(c, label, col, kind) {
  const W = 320, H = 108, g = c.getContext('2d'); g.clearRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(0,10,60,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rr(g, 8, 8, W - 16, H - 28, 40); g.fillStyle = '#fff'; g.fill(); g.restore();
  g.fillStyle = col; g.beginPath(); g.arc(62, 50, 30, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 0) { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; g.lineTo(62 + 18 * Math.cos(a), 52 + 18 * Math.sin(a)); } g.closePath(); g.fill(); }
  else if (kind === 1) { g.beginPath(); g.arc(54, 46, 9, 0, 7); g.stroke(); g.beginPath(); g.moveTo(61, 53); g.lineTo(78, 70); g.moveTo(71, 63); g.lineTo(76, 58); g.stroke(); }
  else if (kind === 2) { g.beginPath(); g.arc(62, 50, 17, 0, 7); g.stroke(); [[55, 44], [67, 48], [58, 58], [68, 60]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }); }
  else { g.beginPath(); g.arc(62, 50, 17, 0, 7); g.stroke(); g.beginPath(); g.moveTo(62, 40); g.lineTo(62, 51); g.lineTo(70, 56); g.stroke(); }
  txt(g, label, 112, 62, { size: 34, weight: 700, color: INK });
}
function paintChrome(c) {
  const W = 1024, H = 704, g = c.getContext('2d'); g.fillStyle = '#eef1f8'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#dfe4f0'; g.fillRect(0, 0, W, 78); trafficLights(g, 40, 38, 8.5, 26);
  ['Gmail', 'Notion', 'LinkedIn'].forEach((t, i) => { const x = 160 + i * 250; rr(g, x, 16, 236, 62, [18, 18, 0, 0]); g.fillStyle = i === 0 ? '#fff' : 'rgba(255,255,255,.35)'; g.fill(); txt(g, t, x + 26, 56, { size: 24, weight: 600, color: '#41506f' }); });
  g.fillStyle = '#fff'; g.fillRect(0, 78, W, 74); rr(g, 130, 92, 760, 46, 23); g.fillStyle = '#eef1f8'; g.fill(); txt(g, 'mail.example.com', 170, 125, { size: 24, weight: 500, color: '#6b7691' });
  // generic page: sidebar + rows
  g.fillStyle = '#fff'; g.fillRect(0, 152, W, H - 152); g.fillStyle = '#f4f6fb'; g.fillRect(0, 152, 210, H - 152);
  for (let i = 0; i < 7; i++) { rr(g, 28, 190 + i * 64, 150, 30, 15); g.fillStyle = i === 0 ? '#cfe2ff' : '#e3e8f4'; g.fill(); }
  for (let i = 0; i < 8; i++) { rr(g, 250, 184 + i * 62, 80, 22, 11); g.fillStyle = '#e3e8f4'; g.fill(); rr(g, 350, 184 + i * 62, 360 - (i % 3) * 60, 22, 11); g.fillStyle = '#c5cde0'; g.fill(); rr(g, 740, 184 + i * 62, 220, 22, 11); g.fillStyle = '#e3e8f4'; g.fill(); }
  rr(g, 40, 8, 120, 62, 18); g.fillStyle = 'rgba(0,0,0,0)';
  rr(g, W - 200, 18, 176, 52, 26); g.fillStyle = '#0b1330'; g.fill(); txt(g, 'Chrome', W - 112, 53, { size: 28, weight: 700, color: '#fff', align: 'center' });
}

export class S4Import extends Shot {
  constructor() { super('import', 22.5, 26.25); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events } = ctx;
    this.scene = new THREE.Scene(); this.sceneT = new THREE.Scene();
    this.L = new TextLayer(fontBold, 200); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 200); this.Lm.mesh.renderOrder = 500; this.sceneT.add(this.L.mesh); this.sceneT.add(this.Lm.mesh);
    this.h1 = this.L.add('ONE-CLICK IMPORT'); this.h2 = this.L.add('FROM CHROME.'); this.cap = this.Lm.add('bookmarks · passwords · cookies · history'); this.loc = this.Lm.add('runs locally. your data stays on your computer.'); this.pct = this.L.add('100%', { align: 'center' });
    this.T = [22.5, 22.5 + beat.bar]; this.click = 22.5 + beat.b(2); this.done = 25.35;
    const cc = makeCanvas(1024, 704); paintChrome(cc); this.chrome = new Panel({ tex: gl.tex(cc), w: .5, h: .344, radius: .028, order: 2, blur: .07, shadowOpacity: .5, shadowCol: [0, .02, .12] }); this.scene.add(this.chrome.group);
    // chips
    const R = rng(33); this.chips = [];
    const texs = CHIPS.map(([l, col], k) => { const c = makeCanvas(320, 108); paintChip(c, l, col, k); return gl.tex(c); });
    for (let i = 0; i < 22; i++) {
      const k = i % 4, p = new Panel({ tex: texs[k], w: .17, h: .0574, radius: 0, shadow: false, order: 10 + i }); this.scene.add(p.group);
      this.chips.push({ p, t0: this.click + .06 + i * .062, dur: .72, y0: (R() - .5) * .26 + .06, c1y: (R() - .5) * .5, c2y: (R() - .5) * .4 });
    }
    // ring (progress)
    this.rC = makeCanvas(512, 512); this.rG = this.rC.getContext('2d'); this.rT = gl.tex(this.rC, { mip: false }); this.rKey = '';
    this.ring = new Panel({ tex: this.rT, w: .52, h: .52, radius: 0, shadow: false, order: 40 }); this.scene.add(this.ring.group);
    // cursor
    const cu = makeCanvas(256, 128); drawCursor(cu.getContext('2d'), 14, 10, { label: 'you', color: '#111827', labelColor: '#111827' });
    this.cur = new Panel({ tex: gl.tex(cu), w: .16, h: .08, radius: 0, shadow: false, order: 60 }); this.scene.add(this.cur.group);
    // sparks: click burst + completion burst
    this.DISC = [.285, .0, .2];
    this.sparks = new Sparks([
      { t0: this.click, n: 200, speed: 1.0, life: .9, color: [.6, .85, 1], width: .003, x: this.DISC[0], y: this.DISC[1], stretch: 1.4 },
      { t0: this.done, n: 320, speed: 1.3, life: 1.2, color: [.55, 1, .78], width: .0032, x: this.DISC[0], y: this.DISC[1], stretch: 1.5 },
      { t0: this.done, n: 120, speed: .8, life: 1.4, color: [1, .8, .55], width: .0028, x: this.DISC[0], y: this.DISC[1], stretch: 1.2 },
      ...this.chips.map((c) => ({ t0: c.t0 + c.dur, n: 18, speed: .45, life: .45, color: [.6, .85, 1], width: .0022, x: this.DISC[0] - .05, y: this.DISC[1], stretch: 1, spread: 2.2, angle: Math.PI })),
    ], 41); this.scene.add(this.sparks.mesh);

    this.T.forEach((t) => { events.flash(t, .6, .3, [.8, .92, 1]); events.shock(t, .5, .5, .6, 1, .8); events.shake(t, .012, .3); events.ca(t, .016, .26); this.sfx.push({ t, kind: 'hit', g: .8 }); });
    events.flash(this.click, .7, .3, [.8, .93, 1]); events.shock(this.click, (this.DISC[0] + .5), .5 + this.DISC[1], .9, 1.1, .8); events.ca(this.click, .02, .25); events.shake(this.click, .01, .25);
    events.flash(this.done, .8, .4, [.7, 1, .85]); events.shock(this.done, this.DISC[0] + .5, .5, 1, 1.2, .9); events.ca(this.done, .025, .3); events.shake(this.done, .014, .3); events.bloom(this.done, .5, .4);
    this.sfx.push({ t: this.click, kind: 'click', g: 1 }, { t: this.done, kind: 'ding', g: 1, p: 6 }, { t: this.click + .05, kind: 'whoosh', g: .8 });
    this.chips.forEach((c, i) => this.sfx.push({ t: c.t0 + c.dur, kind: 'blip', g: .3, p: i % 8 }));
  }
  drawRing(p, ok) {
    const key = `${Math.round(p * 120)}|${ok ? 1 : 0}`; if (key === this.rKey) return; this.rKey = key;
    const g = this.rG; g.clearRect(0, 0, 512, 512); g.lineCap = 'round';
    g.lineWidth = 12; g.strokeStyle = 'rgba(120,170,255,.28)'; g.beginPath(); g.arc(256, 256, 230, 0, 7); g.stroke();
    if (p > 0) { g.shadowColor = ok ? '#35f09a' : '#3da0ff'; g.shadowBlur = 30; g.strokeStyle = ok ? '#4cf2a6' : '#59b2ff'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 230, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); g.stroke(); }
    this.rT.needsUpdate = true;
  }
  render(t, ctx) {
    const { gl, bg, beat, lens, cam, fx } = ctx;
    fx.bloomThr = .95; fx.bloomKnee = .4; fx.bloomGain = .5; fx.vig = .42; fx.grain = .035;
    bg.voidp.set({ uT: t, uPump: beat.env('low', t), uRing: 0, uC: new THREE.Vector2(.18, 0), uGlowA: new THREE.Vector3(.02, .15, .6) }); gl.run(bg.voidp, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const lt = t - 22.5, pump = beat.pulse('kick', t, .1, .6, .5);

    // chrome window (source)
    const ek = E.outBack(clamp(lt / .5), 1.6), drift = Math.sin(t * 1.2) * .006;
    this.chrome.set({ x: -.235 + (1 - ek) * -.2, y: .05 + drift, z: -.02, ry: .3, rx: -.05, rz: -.02, s: (.6 + .4 * ek) * .9, opacity: clamp(lt / .12), tint: [.28, .42, .78, .22], lum: .95 });
    // chips fly chrome -> disc along a bezier, shrink & fade as they enter the lens
    const P0 = (c) => [-.14, c.y0], P3 = [this.DISC[0] - .02, this.DISC[1]];
    this.chips.forEach((c) => {
      const k = (t - c.t0) / c.dur;
      if (k < 0 || k > 1) { c.p.set({ opacity: 0 }); return; }
      const e = E.inOutCubic(k), a = P0(c), b = [-.02, c.y0 + c.c1y * .5], d = [.12, c.c2y * .35];
      const u = 1 - e, x = u * u * u * a[0] + 3 * u * u * e * b[0] + 3 * u * e * e * d[0] + e * e * e * P3[0], y = u * u * u * a[1] + 3 * u * u * e * b[1] + 3 * u * e * e * d[1] + e * e * e * P3[1];
      c.p.set({ x, y, z: .02, rz: (1 - e) * .5 * (c.c1y > 0 ? 1 : -1), s: mix(1, .55, E.inQuad(k)) * (1 + .15 * Math.sin(k * 3.14)), opacity: clamp(k * 8) * (1 - sstep(.86, 1, k)) });
    });
    // ring + percentage
    const prog = E.inOutCubic(lin(this.click + .05, this.done, t)), ok = t >= this.done;
    this.drawRing(prog, ok); this.ring.set({ x: this.DISC[0], y: this.DISC[1], z: .03, opacity: sstep(this.click - .1, this.click + .1, t), s: 1 + .03 * pump + (ok ? .06 * Math.exp(-(t - this.done) * 6) : 0) });
    // cursor
    const cp = lt < .95 ? [mix(.1, this.DISC[0] + .02, E.inOutCubic(lin(.3, .95, lt))), mix(-.25, this.DISC[1] - .02, E.inOutCubic(lin(.3, .95, lt)))] : [this.DISC[0] + .02 + (t - this.click) * .05, this.DISC[1] - .02 - (t - this.click) * .06];
    const pr = Math.max(0, 1 - Math.abs(t - this.click) / .08);
    this.cur.set({ x: cp[0] + .08, y: cp[1] - .04, z: .1, s: 1 - .14 * pr, opacity: sstep(22.7, 23.0, t) * (1 - sstep(this.click + .5, this.click + .8, t)) });
    this.sparks.update(t);
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);

    // the glass disc (the big circle of the mark) refracts everything behind it, incl. flying chips
    const flare = .5 + .9 * clamp(pump) + (t >= this.click ? Math.exp(-(t - this.click) * 5) : 0) + (ok ? 1.2 * Math.exp(-(t - this.done) * 3) : 0);
    const dk = E.outBack(clamp((lt - .05) / .55), 1.4);
    lens.draw(ctx.target, ctx.target.texture, [{ x: this.DISC[0], y: this.DISC[1], r: this.DISC[2] * dk * (1 + .04 * pump), theta: 0, roll: 0, refr: .06, flare: flare * .8, rim: 1.2, alpha: dk > .02 ? 1 : 0, tint: ok ? [.8, 1, .9] : [.9, .95, 1], light: Math.sin(t * .7) * .4 }]);

    // type
    slam(this.h1, t, this.T[0] + .03, this.T[1] - .02, { y: .36, em: fitEm(this.h1, .9), from: 2.0, outStyle: 'scale', outDur: .15, stagger: .012 });
    slam(this.h2, t, this.T[1], null, { y: .36, em: fitEm(this.h2, .8), from: 2.2, stagger: .018 });
    blurIn(this.cap, t, 23.0, null, { y: -.37, em: .03, color: [.72, .84, 1, 1], stagger: .012, dur: .5 });
    blurIn(this.loc, t, 25.45, null, { y: -.43, em: .027, color: [.7, 1, .85, 1], stagger: .01, dur: .5 });
    pop(this.pct, t, this.done, null, { x: this.DISC[0], y: this.DISC[1] - .03, z: .2, em: .1, color: [.9, 1, .95, 1], glow: .3 });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.sceneT, cam);
  }
}
