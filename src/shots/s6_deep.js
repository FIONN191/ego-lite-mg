// S6 — DEEP ACCESS (30.00–37.50s, bars 16–19) — the breakdown. Back in the light pearl world: an endless dive through nested frames
// (page → iframe → shadow root → third-party widgets → React portal) with an accelerating zoom into the riser, ending in a white-hot opening at D2.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { FONT, rr, txt, trafficLights, drawCursor, INK, BLUE } from '../lib/ui.js';
import { slam, blurIn, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

const R = .56;                                   // each nested window is R x the parent
const BASE = { w: .86, h: .6 };
const CC = { x: 0, y: -.07 };                    // content-area centre as a fraction of window size (below the title bar)
const LEVELS = [
  ['page', '#ffffff', '#eaf1ff'], ['<iframe>', '#f6f9ff', '#dbe8ff'], ['cross-origin iframe', '#eef4ff', '#c9ddff'], ['#shadow-root (open)', '#e4eeff', '#b3d0ff'],
  ['Stripe widget', '#d6e6ff', '#9bc2ff'], ['Salesforce widget', '#c3dbff', '#7eb3fe'], ['Intercom chat', '#a9cbff', '#5c9dfa'], ['React portal', '#8dbaff', '#3a83f5'], ['#', '#3f86f7', '#1d6bd5'],
];
function paintLevel(c, k) {
  const W = 1024, H = Math.round(1024 * BASE.h / BASE.w), g = c.getContext('2d'), [label, bg, inner] = LEVELS[k];
  g.clearRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, W, 74); trafficLights(g, 40, 37, 8.5, 26);
  g.font = `700 28px ${FONT}`; const w = g.measureText(label).width + 56; rr(g, 150, 15, w, 46, 23); g.fillStyle = INK; g.fill(); txt(g, label, 150 + w / 2, 47, { size: 28, weight: 700, color: '#fff', align: 'center' });
  // skeleton rows around the content area
  for (let i = 0; i < 4; i++) { rr(g, 46, 104 + i * 30, 150 + (i % 2) * 70, 14, 7); g.fillStyle = 'rgba(11,19,48,.12)'; g.fill(); }
  rr(g, W - 230, 98, 180, 36, 18); g.fillStyle = 'rgba(8,128,247,.55)'; g.fill();
  // content well (where the child window lives)
  const cx = W * (.5 + CC.x), cy = H * (.5 + CC.y * -1 + 0) - 0, ww = W * R, hh = H * R;
  g.save(); g.shadowColor = 'rgba(10,30,100,.35)'; g.shadowBlur = 40; g.shadowOffsetY = 10; rr(g, cx - ww / 2 - 6, cy - hh / 2 - 6, ww + 12, hh + 12, 24); g.fillStyle = inner; g.fill(); g.restore();
  g.lineWidth = 3; g.strokeStyle = 'rgba(8,128,247,.35)'; g.setLineDash([14, 10]); rr(g, cx - ww / 2 - 14, cy - hh / 2 - 14, ww + 28, hh + 28, 28); g.stroke();
}

export class S6Deep extends Shot {
  constructor() { super('deep', 30.0, 37.5); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events } = ctx;
    this.scene = new THREE.Scene(); this.sceneT = new THREE.Scene();
    this.L = new TextLayer(fontBold, 300); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 200); this.Lm.mesh.renderOrder = 500; this.sceneT.add(this.L.mesh); this.sceneT.add(this.Lm.mesh);
    this.T = [0, 1, 2, 3].map((i) => 30.0 + i * beat.bar);
    this.phr = ['IFRAMES.', 'SHADOW DOM.', 'THIRD-PARTY WIDGETS.', 'NOTHING OUT OF REACH.'].map((s) => this.L.add(s));
    this.tick = this.Lm.add('Stripe  ·  Salesforce  ·  Intercom  ·  React portals');
    // nested windows (one texture per level)
    this.wins = LEVELS.map((_, k) => {
      const c = makeCanvas(1024, Math.round(1024 * BASE.h / BASE.w)); paintLevel(c, k);
      const p = new Panel({ tex: gl.tex(c), w: BASE.w, h: BASE.h, radius: .03, order: k * 2 + 1, blur: .09, shadowOpacity: .6, shadowCol: [.02, .08, .3], edge: .5 }); this.scene.add(p.group); return p;
    });
    // centres of each level at Z=1 (screen units)
    this.cent = []; let cx = 0, cy = 0, s = 1;
    for (let k = 0; k < LEVELS.length; k++) { this.cent.push([cx, cy]); cx += s * BASE.w * CC.x; cy += s * BASE.h * CC.y; s *= R; }
    // agent cursor, locked to the screen centre (it is "inside" the page, diving with us)
    const cu = makeCanvas(256, 128); drawCursor(cu.getContext('2d'), 14, 10, { label: 'agent' });
    this.cur = new Panel({ tex: gl.tex(cu), w: .16, h: .08, radius: 0, shadow: false, order: 200 }); this.scene.add(this.cur.group);

    this.T.forEach((t, i) => { events.flash(t, i ? .3 : .45, .3, [1, 1, 1]); events.zoom(t, .06, .25); events.shake(t, .006, .25); this.sfx.push({ t, kind: 'whoosh', g: .8 }); });
    // a soft "tick" each time we pass through a window boundary
    this.lvl = (t) => 6.35 * Math.pow(clamp((t - 30.0) / 7.5), 1.55);
    for (let k = 1; k <= 6; k++) { let lo = 30, hi = 37.5; for (let n = 0; n < 30; n++) { const m = (lo + hi) / 2; if (this.lvl(m) < k) lo = m; else hi = m; } this.sfx.push({ t: lo, kind: 'blip', g: .5, p: k }); events.bloom(lo, .25, .2); }
    this.sfx.push({ t: 35.6, kind: 'riser', g: .9, dur: 1.9 });
  }
  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx, lt = t - 30;
    fx.bloomThr = 1.15; fx.bloomKnee = .35; fx.bloomGain = .3; fx.vig = .18; fx.grain = .03;
    bg.marble.set({ uT: t * 1.4, uPulse: .5, uExpo: 1, uCa: new THREE.Vector3(.78, .86, .985), uCb: new THREE.Vector3(.5, .64, .93) }); gl.run(bg.marble, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    const l = this.lvl(t), Z = Math.pow(1 / R, l), kf = Math.floor(l), fr = l - kf;
    const a = this.cent[Math.min(kf, this.cent.length - 1)], b = this.cent[Math.min(kf + 1, this.cent.length - 1)];
    const F = [mix(a[0], b[0], fr), mix(a[1], b[1], fr)];
    const enter = E.outBack(clamp(lt / .6), 1.3);
    this.wins.forEach((P, k) => {
      const s = Math.pow(R, k) * Z, c = this.cent[k];
      const vis = s < 5.5 && s > .004;
      P.set({ x: (c[0] - F[0]) * Z, y: (c[1] - F[1]) * Z, z: -.0005 * k, s: s * (k === 0 ? (.7 + .3 * enter) : 1), rz: Math.sin(t * .6 + k) * .012 * (1 - sstep(34, 37, t)), opacity: vis ? clamp(lt / .1) * (k === 0 ? 1 : sstep(.004, .03, s)) : 0, bias: 0 });
    });
    const sc = 1 - .1 * sstep(36.6, 37.5, t);
    this.cur.set({ x: .08, y: -.04, z: .1, s: sc, opacity: clamp(lt / .6) * (1 - sstep(37.1, 37.45, t)) });

    // headline per bar (ink on light -> white as the dive gets deeper)
    const ink = [.03, .09, .34, 1];
    this.phr.forEach((blk, i) => {
      const a0 = this.T[i], z = i < 3 ? this.T[i + 1] - .02 : null;
      slam(blk, t, a0, z, { y: .345, z: .1, em: fitEm(blk, i === 2 ? .94 : .88, .15), color: ink, from: 1.9, outStyle: 'up', outDur: .2, stagger: .014 });
    });
    blurIn(this.tick, t, 34.0, 35.6, { y: -.4, z: .1, em: .027, color: [.03, .09, .34, .95], stagger: .012, dur: .5 });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
    // white-hot opening in the last 0.45s (the next shot is the D2 drop)
    fx.flash[3] += .85 * sstep(37.0, 37.5, t);
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.sceneT, cam);
  }
}
