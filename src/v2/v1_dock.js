// v2 / V1 — the dock (4.45–6.61s): the site's hero wallpaper, a glass dock with the real app icons (ego(lite), Claude, Terminal, ChatGPT as on
// lite.ego.app). The pointer sweeps in, the ego icon magnifies + bounces, then we zoom through the icon into the next world (hit at 6.612).
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { Panel } from '../lib/panel.js';
import { drawEgoIcon, markPath2D, drawDockPill } from './common.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

export class V1Dock extends Shot {
  constructor() { super('dock', 4.45, 6.61); }
  async init(ctx) {
    const { gl, events, logo, assets } = ctx;
    this.scene = new THREE.Scene(); this.G = new THREE.Group(); this.scene.add(this.G);
    const pc = makeCanvas(1024, 300); drawDockPill(pc);
    this.pill = new Panel({ tex: gl.tex(pc), w: .84, h: .84 * 300 / 1024, radius: 0, shadow: true, blur: .05, shadowOpacity: .3, shadowCol: [.0, .05, .3], order: 1 }); this.G.add(this.pill.group);
    const ic = makeCanvas(1024, 1024); drawEgoIcon(ic, ctx.markPath);
    this.xs = [-.2925, -.0975, .0975, .2925]; this.base = .165; this.xl = [...this.xs];
    const texs = [gl.tex(ic), assets.dockClaude, assets.dockTerminal, assets.dockChatgpt];
    this.icons = texs.map((tex, i) => { const p = new Panel({ tex, w: this.base, h: this.base, radius: .036, shadow: i === 0 ? true : true, blur: .03, shadowOpacity: .35, shadowCol: [0, .03, .2], order: 2 + i }); this.G.add(p.group); return p; });
    const dc = makeCanvas(64, 64), dg = dc.getContext('2d'); dg.fillStyle = '#fff'; dg.beginPath(); dg.arc(32, 32, 14, 0, 7); dg.fill();
    this.dotT = gl.tex(dc, { mip: false });
    this.ind = [0, 1].map((i) => { const p = new Panel({ tex: this.dotT, w: .012, h: .012, radius: 0, shadow: false, order: 20 }); this.G.add(p.group); return p; });
    events.flash(4.5, .25, .3, [1, 1, 1]); events.ca(5.62, .006, .2); events.bloom(5.62, .2, .3);
  }
  hover(t) { return t < 4.95 ? .56 : mix(.56, -.2925, E.inOutCubic(lin(4.95, 5.55, t))); }
  render(t, ctx) {
    const { gl, bg, cam, fx } = ctx, lt = t - 4.45;
    fx.bloomThr = 1.15; fx.bloomKnee = .35; fx.bloomGain = .25; fx.vig = .22; fx.grain = .03;
    bg.horizon.set({ uT: t, uRise: 0, uPulse: 0, uFlare: new THREE.Vector2(.33, .315) }); gl.run(bg.horizon, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    const enter = E.outCubic(clamp(lt / .65)), hov = this.hover(t);
    // zoom-through: group scales about the ego icon; everything else dissolves into streaks
    const zk = E.inCubic(lin(5.95, 6.6, t)), Z = Math.exp(Math.log(15) * zk);
    const bounceK = lin(5.62, 6.0, t), bounce = bounceK > 0 && bounceK < 1 ? Math.abs(Math.sin(bounceK * Math.PI * 2)) * (1 - bounceK) * .075 : 0;
    let egoX = 0, egoY = 0;
    const ms = this.icons.map((p, i) => { const dx = this.xs[i] - hov; return (1 + .5 * Math.exp(-(dx * dx) / (2 * .12 * .12)) * enter) * (i === 0 ? 1 + .1 * sstep(5.5, 5.7, t) : 1); });
    const GAP = .03, wsum = ms.reduce((q, m) => q + this.base * m, 0) + GAP * 3; let cx = -wsum / 2;
    this.icons.forEach((p, i) => {
      const w = this.base * ms[i], x = cx + w / 2; cx += w + GAP; this.xl[i] = x;
      const y = (ms[i] - 1) * .1 + (i === 0 ? bounce : 0);
      if (i === 0) { egoX = x; egoY = y; }
      const other = i === 0 ? 1 : 1 - sstep(5.95, 6.3, t);
      p.set({ x, y, z: .01, s: ms[i], opacity: enter * other, bias: (1 - enter) * 4 + (i === 0 ? 0 : sstep(5.95, 6.3, t) * 3) });
    });
    this.ind.forEach((p, i) => p.set({ x: this.xl[i], y: -.105, z: .01, opacity: enter * (1 - sstep(5.95, 6.2, t)) }));
    this.pill.set({ x: 0, y: -.02, z: 0, sx: Math.max(1, (wsum + .12) / .84), opacity: enter * (1 - sstep(5.95, 6.3, t)), bias: (1 - enter) * 3 });
    const sg = Z * (.92 + .08 * enter), wp = E.inOutCubic(lin(5.95, 6.5, t)); this.G.scale.set(sg, sg, 1); this.G.position.set(mix(egoX * (1 - sg), -egoX * sg, wp), mix(egoY * (1 - sg), -egoY * sg, wp), 0);
    fx.zoom += .38 * E.inQuad(lin(6.0, 6.6, t)); fx.zoomC = [.5, .5];
    fx.flash[3] += .9 * sstep(6.42, 6.6, t);
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
