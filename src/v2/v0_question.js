// v2 / V0 — the question (0.00–4.45s): light pearl world, a blue brush stroke sweeps in, the question blur-types word by word
// (last words in blue), then the words spread apart and collapse into dots — same opening grammar as the reference.
import { THREE } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { makeStroke } from './common.js';
import { fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

const TEXT = 'Why does your agent\nkeep logging in?';
const WORDS = ['Why', 'does', 'your', 'agent', 'keep', 'logging', 'in?'];
const TW = [.56, .84, 1.10, 1.34, 1.66, 1.92, 2.18];             // word appear times (locked to the track's early hits)
const INK = [.04, .07, .18], BLUE = [.1, .27, .98];

export class V0Question extends Shot {
  constructor() { super('question', 0, 4.45); }
  async init(ctx) {
    const { gl, fontMed, events } = ctx;
    this.scene = new THREE.Scene(); this.L = new TextLayer(fontMed, 120); this.scene.add(this.L.mesh);
    this.blk = this.L.add(TEXT, { align: 'center', lineHeight: 1.18 });
    // glyph -> word index
    const lines = TEXT.split('\n'); let w = 0; const map = {};
    lines.forEach((ln, li) => { for (let i = 0; i < ln.length; i++) { map[li + ':' + i] = w; if (ln[i] === ' ') w++; } w++; });
    this.wi = this.blk.glyphs.map((g) => map[g.line + ':' + g.i]);
    const cx = WORDS.map(() => 0), cy = WORDS.map(() => 0), cn = WORDS.map(() => 0);
    this.blk.glyphs.forEach((g, k) => { const j = this.wi[k]; cx[j] += g.cx; cy[j] += g.y; cn[j]++; });
    this.wc = WORDS.map((_, j) => [cx[j] / cn[j], cy[j] / cn[j]]);
    this.em = fitEm(this.blk, .6, .066);
    this.dots = WORDS.map(() => { const p = new Panel({ w: .03, h: .03, radius: .015, color: [.03, .05, .12, 1], shadow: false, order: 20 }); this.scene.add(p.group); return p; });
    this.stroke = makeStroke(gl);
    events.flash(.13, .55, .22, [1, 1, 1], 2); events.ca(.175, .012, .2); events.bloom(.175, .25, .2); events.ca(.671, .006, .2);
    events.shock(4.196, .5, .5, .35, 1.0, .7); events.ca(4.196, .012, .25); events.bloom(4.196, .3, .3);
  }
  render(t, ctx) {
    const { gl, bg, cam, fx } = ctx;
    fx.bloomThr = 1.2; fx.bloomKnee = .3; fx.bloomGain = .2; fx.vig = .1; fx.grain = .03;
    bg.marble.set({ uT: t * .9, uPulse: .4, uExpo: 1.0, uScale: 1.35, uSheen: .9, uCa: new THREE.Vector3(.95, .965, 1.0), uCb: new THREE.Vector3(.78, .84, .97) }); gl.run(bg.marble, ctx.target);
    cam.position.set(Math.sin(t * .6) * .01, Math.cos(t * .5) * .007, ctx.camZ - .05 * E.outCubic(clamp(t / 4.4))); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    // blue brush stroke: sweeps in at the first hit, melts into the first word
    const sk = clamp((t - .13) / .5), fade = 1 - sstep(.62, .95, t);
    if (fade > .01) {
      this.stroke.set({ uSeg: new THREE.Vector2(Math.max(0, E.outCubic(sk) * 1.15 - .45), E.outCubic(sk)), uW: .034 * (1 + .2 * Math.sin(sk * 3)), uA: fade });
      gl.renderer.setRenderTarget(ctx.target); gl.run(this.stroke, ctx.target);
    }
    // question
    const spread = E.inOutCubic(lin(3.7, 4.22, t)), shrink = E.inOutCubic(lin(3.78, 4.2, t));
    const em = this.em, ink = INK, hl = clamp(1 - sstep(2.7, 3.3, t));
    const y0 = -.012 + .004 * Math.sin(t * .8);
    this.blk.place({
      x: 0, y: y0, z: 0, em, color: [...INK, 1],
      each: (i, g, o) => {
        const j = this.wi[i], k = clamp((t - TW[j]) / .5), e = E.outCubic(k);
        o.a = e * (1 - sstep(4.12, 4.3, t)); o.soft = (1 - e) * .5 + shrink * .45; o.dy = -(1 - e) * .1;
        const blue = (j >= 5 ? hl : 0) * (1 - sstep(0, .5, k) * .0);
        o.color = [mix(ink[0], BLUE[0], blue), mix(ink[1], BLUE[1], blue), mix(ink[2], BLUE[2], blue), 1];
        o.dx = (((j - 3) * .125) / em - this.wc[j][0]) * spread; o.dy += (((y0 + .004) - (y0 + (this.wc[j][1] + .33) * em)) / em) * spread;   // words glide onto one row of dots
        o.s = 1 - shrink; if (j === 0 && t < TW[0] + .3) { o.color = [BLUE[0], BLUE[1], BLUE[2], 1]; }
      },
    });
    this.L.flush();
    // dots (one per word) take over as the words shrink
    this.dots.forEach((p, j) => {
      const wx0 = this.wc[j][0] * em, wy0 = y0 + (this.wc[j][1] + .33) * em, wx = mix(wx0, (j - 3) * .125, spread), wy = mix(wy0, y0 + .004, spread);
      const k = sstep(4.0, 4.3, t);
      p.set({ x: wx, y: wy, z: 0, s: .2 + .8 * E.outBack(k, 1.6), opacity: k });
    });
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
