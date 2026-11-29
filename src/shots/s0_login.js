// S0 — LOGIN WALL (0.00–7.50s, bars 0–3). Light pearl world: an agent keeps hitting auth walls; the pile of windows grows
// on the beat grid (beats -> 8ths -> 16ths, matching the snare-roll pickup) until the drop shatters it.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { paintLogin, drawCursor, INK, BLUE, RED } from '../lib/ui.js';
import { E, clamp, mix, sstep, lin, rng } from '../lib/ease.js';
const SW = .78 / .62;   // window scale vs. the original layout

export class S0Login extends Shot {
  constructor() { super('login', 0, 7.5); }
  async init(ctx) {
    const { gl, fontBold, events, beat } = ctx;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 500); this.L.mesh.renderOrder = 500; this.scene.add(this.L.mesh);
    this.Lb = new TextLayer(fontBold, 60); this.Lb.mesh.renderOrder = -5; this.scene.add(this.Lb.mesh);
    this.ghost = this.Lb.add('AGAIN.');
    const variants = ['signin', 'signin2', 'expired', 'verify', 'code', 'attempts', 'device'];
    this.tex = {};
    for (const v of variants) { const c = makeCanvas(1024, 704); paintLogin(c.getContext('2d'), v, {}); this.tex[v] = gl.tex(c); }
    this.dyn = [0, 1].map(() => { const c = makeCanvas(1024, 704); return { c, g: c.getContext('2d'), tex: gl.tex(c), key: '' }; });

    // ---- window spawn schedule, locked to the grid: beats -> 8ths -> 16ths
    const R = rng(5), sp = [];
    sp.push({ t: 0.12, v: 'signin', dyn: 0 });
    sp.push({ t: beat.b(4), v: 'signin2', dyn: 1 });
    sp.push({ t: beat.b(5), v: 'verify' }, { t: beat.b(6), v: 'code' }, { t: beat.b(7), v: 'attempts' });
    const cyc = ['expired', 'signin', 'verify', 'device', 'code', 'attempts', 'signin', 'expired', 'verify', 'device', 'attempts', 'code'];
    let k = 0;
    for (let i = 0; i < 8; i++) sp.push({ t: beat.b(8) + i * beat.b(.5), v: cyc[k++ % cyc.length] });
    for (let i = 0; i < 16; i++) sp.push({ t: beat.b(12) + i * beat.s(1), v: cyc[(k++ * 5) % cyc.length] });
    this.sp = sp.map((s, i) => ({ ...s, i, ox: (R() - .5) * .34, oy: (R() - .5) * .24, rz: (R() - .5) * .34, ry: (R() - .5) * .34, rx: (R() - .5) * .22 }));
    this.panels = this.sp.map((s, i) => {
      const tex = s.dyn !== undefined ? this.dyn[s.dyn].tex : this.tex[s.v];
      const p = new Panel({ tex, w: .78, h: .5367, radius: .04, order: i * 2 + 1, blur: .055, shadowOpacity: .26, shadowCol: [.1, .16, .38] }); this.scene.add(p.group); return p;
    });

    // ---- agent cursor
    const cc = makeCanvas(256, 128); drawCursor(cc.getContext('2d'), 14, 10, { label: 'agent' });
    this.cursor = new Panel({ tex: gl.tex(cc), w: .16, h: .08, radius: 0, shadow: false, order: 400 }); this.scene.add(this.cursor.group);

    // ---- re-login counter (top-left)
    this.lab = this.L.add('RE-LOGINS', { align: 'left', tracking: .08 });
    this.nums = []; for (let i = 0; i <= 30; i++) this.nums.push(this.L.add(String(i), { align: 'left' }));

    // ---- fx + sfx (events are absolute-time; shots only register them)
    events.flash(0, 1, .5, [1, 1, 1], 1.6);
    events.shake(1.406, .006, .3); events.ca(1.406, .006, .2);
    this.sp.forEach((s, i) => {
      if (i === 0) return;
      this.sfx.push({ t: s.t, kind: 'tick', g: s.t > 5.6 ? .5 : .8 });
      if (s.t >= 3.7) events.shake(s.t, .0025 + .004 * lin(3.75, 7.4, s.t), .12, 50);
      if (s.t >= 5.6) events.ca(s.t, .004, .1);
    });
    for (let i = 0; i < 9; i++) this.sfx.push({ t: .40 + i * .05, kind: 'key', g: .5 });
    for (let i = 0; i < 9; i++) this.sfx.push({ t: 1.95 + i * .033, kind: 'key', g: .5 });
    this.sfx.push({ t: 1.07, kind: 'click', g: 1 }, { t: 2.30, kind: 'click', g: 1 }, { t: 1.406, kind: 'error', g: 1 });
    this.sfx.push({ t: 3.3, kind: 'riser', g: 1, dur: 4.2 });
    this.sfx.push({ t: 7.38, kind: 'suck', g: 1 });
    this.nSpawn = this.sp.length;
  }

  state(t, idx) {                                   // dynamic content for the two hand-animated windows
    if (idx === 0) {
      const dots = clamp(Math.floor((t - .40) / .05) + 1, 0, 9), press = Math.max(0, 1 - Math.abs(t - 1.09) / .1);
      const spin = t > 1.12 && t < 1.406 ? t * 15 : null, banner = t >= 1.406 ? E.outBack(clamp((t - 1.406) / .32)) : 0;
      return { dots, press, spin, banner, caret: t > .3 && t < 1.0 && ((t * 5) % 1) < .55 };
    }
    const dots = clamp(Math.floor((t - 1.95) / .033) + 1, 0, 9), press = Math.max(0, 1 - Math.abs(t - 2.31) / .08);
    return { dots, press, spin: t > 2.32 ? t * 15 : null, banner: 0, caret: false };
  }
  cursorPos(t) {                                    // world-space tip of the agent cursor
    const P = (x, y) => [x, y];
    const seg = [[.10, [.46, -.38]], [.40, [.0, -.052*SW]], [.85, [.0, -.052*SW]], [1.05, [.0, -.108*SW]], [1.60, [.08, -.10*SW]], [1.95, [-.02, -.05*SW]], [2.28, [.0, -.108*SW]], [2.5, [.11, -.04*SW]], [7.5, [.11, -.04*SW]]];
    for (let i = 0; i < seg.length - 1; i++) {
      const [t0, a] = seg[i], [t1, b] = seg[i + 1];
      if (t >= t0 && t <= t1) { const k = E.inOutCubic(lin(t0, t1, t)); return P(mix(a[0], b[0], k), mix(a[1], b[1], k)); }
    }
    return t < seg[0][0] ? seg[0][1] : seg[seg.length - 1][1];
  }

  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx;
    const tt = Math.min(t, 7.42);
    // light world look: gentler bloom, subtle grain
    fx.bloomThr = 1.15; fx.bloomGain = .28; fx.vig = .12; fx.grain = .028;
    // inhale before the drop: dim + pull
    fx.expo *= 1 - .55 * sstep(7.15, 7.46, tt);

    bg.marble.set({ uT: tt * (1 + 2.2 * sstep(3.75, 7.4, tt)), uPulse: .5 + .5 * Math.sin(tt * 6), uExpo: 1, uCa: new THREE.Vector3(.91, .94, .995), uCb: new THREE.Vector3(.66, .76, .95) });
    gl.run(bg.marble, ctx.target);

    // camera: slow drift, then pull back & up to reveal the pile
    const pull = E.inOutCubic(lin(5.0, 7.42, tt));
    cam.position.set(Math.sin(tt * .55) * .03 + pull * .0, Math.cos(tt * .43) * .02 + pull * .06, ctx.camZ + pull * .55);
    cam.lookAt(0, pull * .0, 0); cam.rotation.z = Math.sin(tt * .3) * .012 + pull * -.04; cam.updateMatrixWorld();

    // dynamic windows
    this.dyn.forEach((d, i) => {
      const s = this.state(tt, i), key = `${s.dots}|${s.press.toFixed(2)}|${s.spin === null ? 'n' : s.spin.toFixed(1)}|${s.banner.toFixed(2)}|${s.caret}`;
      if (key !== d.key) { d.key = key; paintLogin(d.g, i === 0 ? 'signin' : 'signin2', s); d.tex.needsUpdate = true; }
    });

    // window stack
    for (let i = 0; i < this.nSpawn; i++) {
      const s = this.sp[i], a = tt - s.t, P = this.panels[i];
      if (a < 0) { P.set({ opacity: 0 }); continue; }
      let nn = 0; for (let j = i + 1; j < this.nSpawn; j++) { const aj = tt - this.sp[j].t; if (aj <= 0) break; nn += E.outCubic(clamp(aj / .26)); }
      const fk = clamp(a / .30), fe = E.outExpo(fk), fan = sstep(0, 2.6, nn);
      const op = clamp(a / .05) * (1 - sstep(13, 23, nn));
      const wob = (1 - fe) * .03 * Math.sin(a * 40);
      P.set({
        x: s.ox * fan + wob - .016 * nn * fan, y: s.oy * fan + .11 * (1 - fe) - .011 * nn * fan, z: -.05 * nn + .62 * (1 - fe), rx: s.rx * fan, ry: s.ry * fan, rz: s.rz * fan + (1 - fe) * .15 * (s.ox > 0 ? 1 : -1),
        opacity: op, bias: clamp(nn * .30, 0, 3.4), tint: [.48, .58, .86, clamp(nn * .04, 0, .6)], s: 1 + .18 * (1 - fe),
      });
    }
    // error shake on W1
    if (tt >= 1.406 && tt < 1.8) this.panels[0].group.position.x += Math.sin((tt - 1.406) * 70) * .012 * (1 - lin(1.406, 1.8, tt));

    // agent cursor (hidden once the pile gets deep)
    const [cx, cy] = this.cursorPos(tt);
    const press = Math.max(0, 1 - Math.abs(tt - 1.07) / .09) + Math.max(0, 1 - Math.abs(tt - 2.30) / .08);
    const base = this.cursor;
    base.set({ x: cx + .08 - .0, y: cy - .04, z: .06, s: 1 - .15 * press, opacity: clamp(lin(.1, .3, tt)) * (1 - sstep(2.6, 3.4, tt)) });

    // counter
    const fails = tt < 1.406 ? 0 : 1 + this.sp.slice(1).filter((s) => s.t <= tt).length, n = Math.min(30, fails);
    const lastInc = tt < 1.406 ? -1 : Math.max(1.406, ...this.sp.slice(1).filter((s) => s.t <= tt).map((s) => s.t));
    const pop = lastInc < 0 ? 0 : Math.max(0, 1 - (tt - lastInc) / .14), red = clamp(n / 10);
    const col = [mix(.04, .93, red), mix(.07, .2, red), mix(.18, .2, red), 1];
    this.lab.place({ x: -.43, y: .445, z: .08, em: .026, color: [.42, .47, .62, clamp(lin(1.3, 1.5, tt))] });
    this.nums.forEach((b, i) => { if (i === n && tt >= 1.406) b.place({ x: -.435, y: .335, z: .08, em: .105 * (1 + .2 * pop), color: col, each: (k, g, o) => { o.a = 1; } }); else b.hide(); });
    if (tt < 1.406) this.nums.forEach((b) => b.hide());
    // ghost word behind the pile: grows in on bar 2, pulses with every new window
    const gk = E.outExpo(clamp((tt - beat.b(8)) / .5)), lastSp = Math.max(0, ...this.sp.filter((s) => s.t <= tt).map((s) => s.t)), gp = Math.max(0, 1 - (tt - lastSp) / .12);
    this.ghost.place({ x: -.02 + .04 * Math.sin(tt * 1.3), y: .02, z: -.55, em: 1.05 * (1 + .03 * gp) * (.92 + .08 * gk), color: [1, 1, 1, .8 * gk], fill: 0, outline: .035 });
    this.L.flush(); this.Lb.flush();

    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
