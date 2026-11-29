// S8 — THE NUMBERS (41.25–45.00s, bars 22–23). One bar-chart that re-sorts itself three times (speed → success → cost) while the
// headline figure slams on the beat. Every value is copied from lite.ego.app ("Faster runs, fewer failures, fewer tokens").
import { THREE } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { slam, blurIn, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

const TOOLS = ['ego-browser', 'chrome-devtools-cli', 'agent-browser', 'browser-harness', 'playwright-cli'];
const METRICS = [
  { head: '47–63%', unit: 'FASTER', note: 'average time per task · lower is better', max: 660, fmt: (v) => v + 's', v: { 'ego-browser': 398, 'chrome-devtools-cli': 587, 'agent-browser': 605, 'browser-harness': 615, 'playwright-cli': 648 } },
  { head: '93.5%', unit: 'SUCCESS RATE', note: 'full success rate · higher is better', max: 100, fmt: (v) => v.toFixed(2) + '%', v: { 'ego-browser': 93.5, 'browser-harness': 77.4, 'playwright-cli': 71.0, 'agent-browser': 62.9, 'chrome-devtools-cli': 61.3 } },
  { head: '$1.64', unit: 'PER TASK', note: 'average cost per task · lower is better', max: 5, fmt: (v) => '$' + v.toFixed(2), v: { 'ego-browser': 1.64, 'browser-harness': 2.43, 'agent-browser': 2.66, 'playwright-cli': 3.42, 'chrome-devtools-cli': 4.95 } },
];
METRICS.forEach((m) => { m.order = Object.keys(m.v).sort((a, b) => (m.v[a] - m.v[b]) * (m === METRICS[1] ? -1 : 1)); });

export class S8Stats extends Shot {
  constructor() { super('stats', 41.25, 45.0); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events } = ctx;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 400); this.Lm = new TextLayer(fontMed, 400); this.L.mesh.renderOrder = 500; this.Lm.mesh.renderOrder = 500; this.scene.add(this.L.mesh); this.scene.add(this.Lm.mesh);
    const snap = (x) => beat.snap(x, ['kick'], .14);
    this.T = [41.25, snap(42.5), snap(43.75)];
    this.heads = METRICS.map((m) => this.L.add(m.head)); this.units = METRICS.map((m) => this.L.add(m.unit, { tracking: .04 })); this.notes = METRICS.map((m) => this.Lm.add(m.note));
    this.labels = TOOLS.map((t) => this.Lm.add(t, { align: 'left' }));
    this.vals = METRICS.map((m) => TOOLS.map((t) => this.Lm.add(m.fmt(m.v[t]), { align: 'right' })));
    this.bgs = TOOLS.map((_, i) => { const p = new Panel({ w: .86, h: .064, radius: .032, color: [1, 1, 1, .13], shadow: false, order: 1 + i }); this.scene.add(p.group); return p; });
    this.fills = TOOLS.map((t, i) => { const p = new Panel({ w: .86, h: .064, radius: .032, color: i === 0 ? [.16, .55, 1, 1] : [.78, .87, 1, .78], shadow: false, order: 10 + i, edge: i === 0 ? .35 : 0 }); this.scene.add(p.group); return p; });
    this.T.forEach((t, i) => {
      events.flash(t, i ? .55 : .35, .3, [.85, .94, 1]); events.shock(t, .5, .62, .7, 1.0, .8); events.shake(t, .012, .28); events.ca(t, .02, .26); events.bloom(t, .3, .25); events.zoom(t, .08, .22);
      this.sfx.push({ t, kind: 'hit', g: .9 }, { t: t + .03, kind: 'ding', g: .6, p: 2 + i * 2 });
    });
    this.sfx.push({ t: 41.25, kind: 'whoosh', g: .6 });
  }
  seg(t) { return t >= this.T[2] ? 2 : t >= this.T[1] ? 1 : 0; }
  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx;
    fx.bloomThr = 1.05; fx.bloomKnee = .3; fx.bloomGain = .32; fx.vig = .4; fx.grain = .035;
    const pump = beat.pulse('kick', t, .1, .6, .5);
    bg.voidp.set({ uT: t, uPump: beat.env('low', t), uRing: 0, uC: new THREE.Vector2(0, .1), uBase: new THREE.Vector3(.008, .035, .17), uGlowA: new THREE.Vector3(.035, .2, .72), uGlowB: new THREE.Vector3(.08, .3, .9), uSpread: 3.2 }); gl.run(bg.voidp, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    const si = this.seg(t);
    // rows: y-slot and bar fraction animate from the previous metric to the current one with a spring
    const SLOT = (n) => -.06 - n * .084;
    TOOLS.forEach((tool, i) => {
      let slot = 0, frac = 0, valA = 1, k = 1;
      const cur = METRICS[si], prev = METRICS[Math.max(0, si - 1)];
      const t0 = this.T[si]; k = si === 0 ? clamp((t - 41.25 - .05 * i) / .5) : clamp((t - t0 - .02 * i) / .42);
      const e = si === 0 ? E.outCubic(k) : E.spring(k, 8, 13);
      const sCur = cur.order.indexOf(tool), sPrev = si === 0 ? sCur : prev.order.indexOf(tool);
      slot = mix(sPrev, sCur, si === 0 ? 1 : e);
      const fCur = cur.v[tool] / cur.max, fPrev = si === 0 ? 0 : prev.v[tool] / prev.max;
      frac = mix(fPrev, fCur, e);
      const y = SLOT(slot), isEgo = i === 0, op = si === 0 ? E.outCubic(clamp((t - 41.25 - i * .04) / .3)) : 1;
      this.bgs[i].set({ x: 0, y, z: 0, opacity: op });
      this.fills[i].set({ x: -.43 + .43 * Math.max(frac, .02), y, z: .002, sx: Math.max(frac, .02), opacity: op, lum: isEgo ? 1 + .15 * pump : 1 });
      this.labels[i].place({ x: -.41, y: y - .0105, z: .01, em: .03, color: isEgo ? [1, 1, 1, op] : [.04, .1, .3, op] });
      METRICS.forEach((m, mi) => {
        const on = mi === si ? 1 : 0, a = on * clamp(si === 0 ? (t - 41.25 - .3 - i * .05) / .2 : (t - t0 - .12) / .15);
        this.vals[mi][i].place({ x: .41, y: y - .0105, z: .01, em: .03, color: isEgo ? [1, 1, 1, op * a] : [.04, .1, .3, op * a], each: (n, g, o) => { o.a = a > 0 ? 1 : 0; } });
        if (!a) this.vals[mi][i].hide();
      });
    });
    // headline numeral + unit + note (re-slammed on each metric)
    METRICS.forEach((m, mi) => {
      const a = this.T[mi], z = mi < 2 ? this.T[mi + 1] - .01 : null;
      slam(this.heads[mi], t, a + .02, z, { y: .205, z: .1, em: fitEm(this.heads[mi], .84, .3), from: 2.3, outStyle: 'scale', outDur: .12, stagger: .02 });
      slam(this.units[mi], t, a + .12, z, { y: .09, z: .1, em: fitEm(this.units[mi], .46, .062), color: [.72, .86, 1, 1], from: 1.5, soft: .25, outStyle: 'scale', outDur: .12, stagger: .012, dur: .28 });
      blurIn(this.notes[mi], t, a + .3, z, { y: -.452, z: .1, em: .026, color: [.72, .84, 1, 1], stagger: .006, dur: .4 });
    });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
