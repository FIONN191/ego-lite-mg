// S3 — "ITS OWN SPACE" (15.00–22.50s, bars 8–11). Built from the real captured product UI (Space grid with "Agent is in control",
// ego window, dock). Camera dives into the agent's checkout tab, fills the real form, then pulls back to show YOUR window + YOUR cursor
// working beside the agent's Space.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { txt, drawCursor, FONT, BLUE } from '../lib/ui.js';
import { slam, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin, track } from '../lib/ease.js';

const DW = 1.6, DH = 2367 / 3936 * 1.6;                         // desk panel size in world units (1 unit = 1000 px of the 1600-wide reference)
const L = (px, py) => [(px - 800) / 1000, (481 - py) / 1000];     // reference px (1600x962) -> desk-local
const CO = { x0: 640, y0: 137, x1: 960, y1: 345 };               // "Checkout test" thumbnail in reference px
const coXY = (ix, iy) => [CO.x0 + ix / 1640 * (CO.x1 - CO.x0), CO.y0 + iy / 1025 * (CO.y1 - CO.y0)];

export class S3Space extends Shot {
  constructor() { super('space', 15.0, 22.5); }
  async init(ctx) {
    const { gl, fontBold, beat, events, assets } = ctx;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 300); this.L.mesh.renderOrder = 500; this.scene.add(this.L.mesh);
    this.phr = ['ITS OWN SPACE.', 'NOT YOUR TABS.', 'NOT YOUR CURSOR.', 'SIDE BY SIDE.'].map((s) => this.L.add(s));
    this.T = [0, 1, 2, 3].map((i) => 15.0 + i * beat.bar);

    // ---- desk (the real captured product desktop) inside a pivot so rotations happen around the screen centre
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.desk = new Panel({ tex: assets.desk, w: DW, h: DH, radius: .018, order: 1, blur: .09, shadowOpacity: .55, shadowCol: [0, .02, .12], uvRect: [0, 0, 1, 1] }); this.pivot.add(this.desk.group);
    // full-res checkout page over its thumbnail (cross-fades in while zooming)
    const [cx, cy] = L((CO.x0 + CO.x1) / 2, (CO.y0 + CO.y1) / 2), cw = (CO.x1 - CO.x0) / 1000, ch = cw * 1025 / 1640;
    this.co = new Panel({ tex: assets.checkout, w: cw, h: ch, radius: .004, shadow: false, order: 3 }); this.desk.group.add(this.co.group); this.co.set({ x: cx, y: cy, z: .002, opacity: 0 }); this.coC = [cx, cy, cw, ch];
    this.ovC = makeCanvas(1640, 1025); this.ovG = this.ovC.getContext('2d'); this.ovT = gl.tex(this.ovC); this.ovKey = '';
    this.ov = new Panel({ tex: this.ovT, w: cw, h: ch, radius: .004, shadow: false, order: 4 }); this.desk.group.add(this.ov.group);
    // pulsing "in control" rings on the two Space thumbnails
    const ring = (w, h) => { const c = makeCanvas(w * 2, h * 2), g = c.getContext('2d'); g.shadowColor = '#3da0ff'; g.shadowBlur = 30; g.lineWidth = 8; g.strokeStyle = '#59b2ff'; g.beginPath(); g.roundRect(24, 24, w * 2 - 48, h * 2 - 48, 26); g.stroke(); g.stroke(); return gl.tex(c); };
    this.rings = [[640, 137, 960, 345], [993, 137, 1313, 345]].map(([x0, y0, x1, y1], i) => {
      const [rx, ry] = L((x0 + x1) / 2, (y0 + y1) / 2), p = new Panel({ tex: ring(320, 208), w: (x1 - x0) / 1000 * 1.12, h: (y1 - y0) / 1000 * 1.18, radius: 0, shadow: false, order: 5 });
      this.desk.group.add(p.group); p.set({ x: rx, y: ry, z: .003, opacity: 0 }); return p;
    });
    // cursors (agent = blue, you = ink)
    const mkCur = (label, color) => { const c = makeCanvas(256, 128); drawCursor(c.getContext('2d'), 14, 10, { label, color, labelColor: color }); return new Panel({ tex: gl.tex(c), w: .16, h: .08, radius: 0, shadow: false, order: 9 }); };
    this.agent = mkCur('agent', BLUE); this.you = mkCur('you', '#111827'); this.desk.group.add(this.agent.group); this.desk.group.add(this.you.group);
    // scrim behind the big type so it stays legible over UI
    const sc = makeCanvas(8, 256), sg = sc.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(4,12,50,.92)'); gr.addColorStop(.55, 'rgba(4,12,50,.6)'); gr.addColorStop(1, 'rgba(4,12,50,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 8, 256);
    this.scrim = new Panel({ tex: gl.tex(sc, { mip: false }), w: 1.6, h: .42, radius: 0, shadow: false, order: 450 }); this.scene.add(this.scrim.group);

    // ---- camera rig (reference-px focus point, zoom, tilt)
    this.sTr = track([[15.0, .6], [16.875, .86], [17.95, 3.05], [18.75, 3.1], [20.25, 1.34], [21.0, 1.08], [22.5, .9]]);
    this.fTr = track([[15.0, [800, 478]], [16.875, [800, 470]], [17.95, [800, 241]], [18.75, [800, 244]], [20.25, [1010, 585]], [21.0, [940, 520]], [22.5, [800, 482]]]);
    this.rTr = track([[15.0, [.30, -.52, .07]], [16.875, [.06, -.12, .0]], [17.95, [0, 0, 0]], [18.75, [0, 0, 0]], [20.25, [.12, -.2, -.02]], [22.5, [.04, .1, .0]]]);

    // ---- fx
    this.T.forEach((t, i) => { events.flash(t, i === 0 ? .6 : .45, .3, [.8, .92, 1]); events.shock(t, .5, .5, .6, 1.0, .8); events.shake(t, .012, .3); events.ca(t, .014, .26); events.zoom(t, .07, .22); this.sfx.push({ t, kind: 'hit', g: .8 }); });
    this.sfx.push({ t: 16.3, kind: 'whoosh', g: .9 }, { t: 18.5, kind: 'whoosh', g: .7 });
    for (const t of [17.95, 18.38, 18.55, 18.72]) this.sfx.push({ t, kind: 'click', g: .8 });
    for (let i = 0; i < 13; i++) this.sfx.push({ t: 17.98 + i * .026, kind: 'key', g: .45 });
  }
  agentPos(t) {                                           // agent cursor path in reference px
    const keys = [[15.0, [560, 330]], [16.0, [800, 262]], [17.4, [700, 212]], [17.95, coXY(520, 457)], [18.38, coXY(280, 775)], [18.55, coXY(700, 775)], [18.72, coXY(520, 860)], [19.6, coXY(560, 900)], [20.6, [780, 250]], [22.5, [740, 300]]];
    return track(keys)(t);
  }
  youPos(t) {                                             // your cursor lives in the ego window (reference px)
    const keys = [[18.7, [1250, 560]], [19.3, [1180, 700]], [19.7, [1100, 782]], [20.4, [1100, 782]], [21.2, [960, 640]], [22.0, [1250, 560]], [22.5, [1300, 600]]];
    return track(keys)(t);
  }
  overlay(t) {
    const fields = [[17.93, 18.32, [106, 425, 803, 65], 'alex@acme.com', 17.98], [18.36, 18.53, [106, 743, 393, 65], 'Alex', 18.40], [18.54, 18.70, [517, 743, 393, 65], 'Chen', 18.57], [18.71, 19.5, [106, 828, 803, 65], '1 Market St', 18.74]];
    let key = '';
    const act = fields.map(([a, b, r, s, ts]) => { const n = clamp(Math.floor((t - ts) / .026) + 1, 0, s.length); const on = t >= a && t < b + .6; key += `${n}${on ? 1 : 0}`; return { r, s, n, on, a, b }; });
    if (key === this.ovKey) return; this.ovKey = key;
    const g = this.ovG; g.clearRect(0, 0, 1640, 1025);
    act.forEach(({ r, s, n, on, a, b }) => {
      if (n === 0) return;
      const live = t >= a && t < b;
      if (live) { g.save(); g.shadowColor = '#2d8bff'; g.shadowBlur = 24; g.lineWidth = 5; g.strokeStyle = '#3d9bff'; g.beginPath(); g.roundRect(r[0] - 3, r[1] - 3, r[2] + 6, r[3] + 6, 8); g.stroke(); g.restore(); }
      g.fillStyle = '#f8fafc'; g.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
      txt(g, s.slice(0, n), r[0] + 20, r[1] + 43, { size: 27, weight: 500, color: '#111827' });
      if (live) { g.fillStyle = '#3d9bff'; const w = g.measureText(s.slice(0, n)).width; g.fillRect(r[0] + 22 + w, r[1] + 16, 3, 32); }
    });
    this.ovT.needsUpdate = true;
  }
  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx;
    fx.bloomThr = 1.3; fx.bloomKnee = .3; fx.bloomGain = .2; fx.vig = .5; fx.grain = .03; fx.expo *= .97;
    bg.voidp.set({ uT: t, uPump: beat.env('low', t), uRing: 0, uC: new THREE.Vector2(0, 0), uGlowA: new THREE.Vector3(.02, .13, .5) }); gl.run(bg.voidp, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    const s = this.sTr(t), F = this.fTr(t), R = this.rTr(t), [fx_, fy_] = L(F[0], F[1]);
    const breathe = 1 + .012 * beat.pulse('kick', t, .1, .6, .5);
    this.pivot.rotation.set(R[0], R[1], R[2]);
    this.desk.set({ x: -fx_ * s * breathe, y: -fy_ * s * breathe, z: 0, s: s * breathe });
    // page cross-fade (zoom-through into the real checkout page)
    const co = sstep(2.2, 2.85, s);
    this.co.set({ x: this.coC[0], y: this.coC[1], z: .002, opacity: co }); this.ov.set({ x: this.coC[0], y: this.coC[1], z: .003, opacity: co });
    this.overlay(t);
    // rings pulse on the kicks, only while the whole Space grid is visible
    const showRings = sstep(15.4, 15.9, t) * (1 - sstep(16.9, 17.3, t)) + sstep(19.8, 20.3, t) * (1 - sstep(22.2, 22.5, t));
    const rp = .55 + .45 * clamp(beat.pulse('kick', t, .12, .6, .5));
    this.rings.forEach((p, i) => { const [x, y] = L(i ? 1153 : 800, 241); p.set({ x, y, z: .004, opacity: showRings * rp }); });
    // cursors: constant on-screen size, positions in desk-local space
    const inv = .85 / s, ag = this.agentPos(t), yo = this.youPos(t);
    const ap = L(ag[0], ag[1]), yp = L(yo[0], yo[1]);
    this.agent.set({ x: ap[0] + .08 * inv, y: ap[1] - .04 * inv, z: .01, s: inv, opacity: sstep(15.3, 15.7, t) });
    this.you.set({ x: yp[0] + .08 * inv, y: yp[1] - .04 * inv, z: .01, s: inv, opacity: sstep(18.75, 19.1, t) * (1 - sstep(22.3, 22.5, t)) });

    // type: one phrase per bar, slammed on the downbeat
    this.phr.forEach((b, i) => {
      const a = this.T[i], z = i < 3 ? this.T[i + 1] - .02 : null;
      slam(b, t, a, z, { y: .345, z: .1, em: fitEm(b, i === 2 ? .94 : .86), from: 2.1, outStyle: 'scale', outDur: .16, stagger: .014 });
    });
    this.scrim.set({ y: .39, z: .09, opacity: .85 * sstep(15.2, 15.6, t) });
    this.L.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
