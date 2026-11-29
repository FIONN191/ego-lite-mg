// S2 — "YOUR LOGINS. NO RE-LOGINS." (11.25–15.00s, bars 6–7). A tilted wall of sites rushes at camera; every strong 808 hit
// flips one tile from "Sign in" to "Signed in". Names are the ones listed on lite.ego.app.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { FONT, rr, txt, lockIcon, checkIcon } from '../lib/ui.js';
import { slam, blurIn, fitEm, pop } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

const SITES = [['Gmail', '#ea4335'], ['Notion', '#2b2b2b'], ['LinkedIn', '#0a66c2'], ['Stripe', '#635bff'], ['Salesforce', '#00a1e0'], ['Intercom', '#1f8ded'],
  ['Shopify', '#5a863e'], ['Confluence', '#2684ff'], ['Sales Navigator', '#0a66c2'], ['PACER', '#6b4fbb'], ['X', '#111111'], ['Internal tools', '#16b364']];

function paintTile(c, name, col, signed) {
  const W = 512, H = 288, g = c; g.clearRect(0, 0, W, H);
  const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, '#13317f'); grd.addColorStop(1, '#09154a');
  rr(g, 3, 3, W - 6, H - 6, 34); g.fillStyle = grd; g.fill();
  g.lineWidth = 3; g.strokeStyle = signed ? 'rgba(52,230,150,.85)' : 'rgba(140,180,255,.34)'; g.stroke();
  // monogram
  g.fillStyle = col; g.beginPath(); g.arc(78, 84, 36, 0, 7); g.fill();
  txt(g, name === 'Internal tools' ? '●' : name[0], 78, 99, { size: 44, weight: 800, color: '#fff', align: 'center' });
  txt(g, name, 134, 98, { size: name.length > 10 ? 40 : 48, weight: 800, color: '#fff' });
  // status pill
  const label = signed ? 'Signed in' : 'Sign in required';
  g.font = `700 30px ${FONT}`; const w = g.measureText(label).width + 90;
  rr(g, 36, 168, w, 64, 32); g.fillStyle = signed ? 'rgba(22,179,100,.22)' : 'rgba(255,255,255,.07)'; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = signed ? 'rgba(52,230,150,.8)' : 'rgba(255,255,255,.22)'; g.stroke();
  if (signed) checkIcon(g, 70, 200, 30, '#34e696', .17); else lockIcon(g, 70, 202, 30, 'rgba(255,255,255,.55)');
  txt(g, label, 100, 211, { size: 30, weight: 700, color: signed ? '#9ff5cd' : 'rgba(255,255,255,.62)' });
}

export class S2SignedIn extends Shot {
  constructor() { super('signedin', 11.25, 15.0); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events } = ctx;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 200); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 120); this.Lm.mesh.renderOrder = 500; this.scene.add(this.L.mesh); this.scene.add(this.Lm.mesh);
    this.h1 = this.L.add('YOUR LOGINS.'); this.h2 = this.L.add('NO RE-LOGINS.'); this.sub = this.Lm.add('even behind a login'); this.lab = this.Lm.add('RE-LOGINS', { align: 'left', tracking: .08 }); this.zero = this.L.add('0', { align: 'left' });

    this.grid = new THREE.Group(); this.scene.add(this.grid);
    this.tiles = SITES.map(([name, col], i) => {
      const cL = makeCanvas(512, 288), cS = makeCanvas(512, 288);
      paintTile(cL.getContext('2d'), name, col, false); paintTile(cS.getContext('2d'), name, col, true);
      const tL = gl.tex(cL), tS = gl.tex(cS);
      const p = new Panel({ tex: tL, w: .295, h: .166, radius: .02, order: i + 1, blur: .05, shadowOpacity: .5, shadowCol: [0, .02, .12] }); this.grid.add(p.group);
      return { p, tL, tS, i, cx: (i % 4 - 1.5) * .33, cy: (1 - Math.floor(i / 4)) * .2 };
    });
    // flip times: first 12 strong 808 hits after the drop of bar 6
    const hits = beat.kick.filter((k) => k.t >= 11.25 && k.t < 14.7 && k.s >= .5);
    const ft = []; for (const h of hits) if (!ft.length || h.t - ft[ft.length - 1] > .13) ft.push(h.t);
    while (ft.length < 12) ft.push(ft[ft.length - 1] + .12);
    this.ft = ft.slice(0, 12);
    this.order = [5, 6, 1, 10, 4, 9, 0, 3, 7, 2, 11, 8];     // scattered flip order
    this.order.forEach((tile, n) => { this.tiles[tile].tf = this.ft[n]; });
    this.t2 = beat.at(7);                                      // 13.125 "NO RE-LOGINS"
    this.tiles.forEach((T) => { events.bloom(T.tf, .22, .18); events.ca(T.tf, .006, .14); this.sfx.push({ t: T.tf, kind: 'ding', g: .55, p: this.order.indexOf(T.i) }); });
    events.flash(11.25, .5, .3, [.8, .9, 1]); events.shock(11.25, .5, .4, .5, 1, .8); events.shake(11.25, .01, .3);
    events.flash(this.t2, .6, .32, [.8, .95, 1]); events.shock(this.t2, .5, .4, .7, 1.1, .9); events.shake(this.t2, .014, .35); events.ca(this.t2, .02, .3); events.glitch(this.t2, .3, .1);
    this.sfx.push({ t: this.t2, kind: 'hit', g: .9 }, { t: 11.25, kind: 'hit', g: .7 });
  }
  pose(t) {
    const k = E.inOutCubic(lin(11.25, 15.0, t));
    return { x: -.0 + Math.sin(t * .9) * .03, y: -.03 + .01 * Math.cos(t * 1.1), z: mix(-.5, -.06, E.inQuad(k)), rx: mix(-.5, -.18, k), ry: mix(.42, .08, k), rz: mix(-.08, .0, k) };
  }
  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx;
    fx.bloomThr = 1.1; fx.bloomKnee = .35; fx.bloomGain = .35; fx.vig = .4; fx.grain = .035;
    const low = beat.env('low', t);
    bg.voidp.set({ uT: t, uPump: low, uRing: 0, uC: new THREE.Vector2(0, -.05), uGlowA: new THREE.Vector3(.02, .15, .6) }); gl.run(bg.voidp, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    const P = this.pose(t); this.grid.position.set(P.x, P.y, P.z); this.grid.rotation.set(P.rx, P.ry, P.rz);
    const pump = beat.pulse('kick', t, .1, .6, .5);
    this.tiles.forEach((T) => {
      const a = t - T.tf, signed = a >= 0;
      const k = clamp(a / .3), sy = a < 0 ? 1 : (k < .22 ? 1 - k / .22 : E.outBack((k - .22) / .78, 2.4));
      T.p.setTex(signed && k >= .22 ? T.tS : T.tL);
      const g = signed ? Math.max(0, 1 - a / .5) : 0;
      const enter = E.outCubic(clamp((t - 10.8 - T.i * .012) / .42));
      T.p.set({ x: T.cx, y: T.cy, z: 0, sy: Math.max(.02, sy), s: (1 + .06 * g) * (.9 + .1 * enter), opacity: enter, tint: [.2, 1, .6, g * .45], edge: g * .6 });
    });
    // headline + sub + zero counter
    slam(this.h1, t, 11.25 + .04, this.t2 - .02, { y: .345, em: fitEm(this.h1, .8), outStyle: 'scale', from: 2.0, outDur: .14 });
    slam(this.h2, t, this.t2, null, { y: .345, em: fitEm(this.h2, .88), from: 2.2, stagger: .018 });
    blurIn(this.sub, t, this.t2 + .45, null, { y: -.43, em: .037, color: [.78, .88, 1, 1], stagger: .02, dur: .5 });
    const zk = clamp((t - 12.3) / .3);
    this.lab.place({ x: -.43, y: -.375, z: .08, em: .024, color: [.62, .78, 1, E.outCubic(zk)] });
    pop(this.zero, t, 12.3, null, { x: -.435, y: -.455, z: .08, em: .09, color: [.3, 1, .62, 1], glow: .35 });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
