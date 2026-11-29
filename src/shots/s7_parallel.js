// S7 — D2: MASSIVELY PARALLEL (37.50–41.25s, bars 20–21). A white-hot drop bursts a tunnel of live Space windows (the real page captures from
// lite.ego.app) outward; the camera rockets down the tunnel while windows flare on the 808 hits.  "UNLIMITED TASKS. AT ONCE."
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { Sparks } from '../lib/sparks.js';
import { slam, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin, rng } from '../lib/ease.js';

export class S7Parallel extends Shot {
  constructor() { super('parallel', 37.5, 41.25); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events, assets } = ctx;
    this.D2 = beat.D2;
    this.scene = new THREE.Scene(); this.sceneT = new THREE.Scene();
    this.L = new TextLayer(fontBold, 200); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 100); this.Lm.mesh.renderOrder = 500; this.sceneT.add(this.L.mesh); this.sceneT.add(this.Lm.mesh);
    this.h1 = this.L.add('UNLIMITED TASKS.'); this.h2 = this.L.add('AT ONCE.'); this.sub = this.Lm.add('each in its own Space');
    this.t2 = beat.at(21);
    this.tunnel = new THREE.Group(); this.scene.add(this.tunnel);
    const texs = [assets.stripe, assets.ga, assets.meta, assets.xacct, assets.checkout], R = rng(77);
    this.items = [];
    const RINGS = 14, PER = 7, RAD = .5, SPACE = .52;
    for (let r = 0; r < RINGS; r++) for (let j = 0; j < PER; j++) {
      const idx = r * PER + j, tex = texs[(idx * 3 + r) % texs.length];
      const asp = tex.userData.w / tex.userData.h, w = .36, h = w / asp;
      const p = new Panel({ tex, w, h, radius: .012, shadow: false, order: 10 + idx, edge: 0 });
      this.tunnel.add(p.group);
      const a = (j / PER) * Math.PI * 2 + r * .52 + (R() - .5) * .16, z = -.35 - r * SPACE - R() * .1;
      this.items.push({ p, a, z, rad: RAD * (.92 + R() * .2), r, j, idx, delay: r * .035 + R() * .06, hue: R() });
    }
    // burst + hit lists
    this.hits = beat.kick.filter((k) => k.t >= 37.5 && k.t < 41.25 && k.s >= .5).map((k) => k.t);
    this.sparks = new Sparks([
      { t0: this.D2, n: 700, speed: 2.4, life: 1.3, color: [.7, .9, 1], width: .0038, stretch: 2.0 },
      { t0: this.D2, n: 220, speed: 1.4, life: 1.6, color: [1, .8, .55], width: .003, stretch: 1.4 },
      { t0: this.t2, n: 380, speed: 1.8, life: 1.1, color: [.75, .92, 1], width: .0034, stretch: 1.7 },
    ], 91); this.scene.add(this.sparks.mesh);
    // radial scrim behind type for contrast
    const sc = makeCanvas(256, 256), sg = sc.getContext('2d'), gr = sg.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, 'rgba(1,5,30,.92)'); gr.addColorStop(.55, 'rgba(1,5,30,.62)'); gr.addColorStop(1, 'rgba(2,8,40,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 256, 256);
    this.scrim = new Panel({ tex: gl.tex(sc, { mip: false }), w: 1.7, h: .85, radius: 0, shadow: false, order: 400 }); this.sceneT.add(this.scrim.group);

    events.flash(this.D2, 1.3, .5, [1, 1, 1], 1.6); events.shock(this.D2, .5, .5, 1.2, 1.4, .9); events.shake(this.D2, .03, .55, 28); events.ca(this.D2, .05, .5); events.zoom(this.D2, .26, .45); events.glitch(this.D2, .6, .16);
    events.flash(this.t2, .5, .3, [.8, .93, 1]); events.shock(this.t2, .5, .5, .8, 1.1, .9); events.shake(this.t2, .014, .3); events.ca(this.t2, .024, .3); events.zoom(this.t2, .1, .3);
    this.hits.forEach((t) => { events.ca(t, .008, .15); events.shake(t, .004, .14, 55); events.bloom(t, .22, .16); });
    this.sfx.push({ t: this.D2, kind: 'boom', g: 1.5 }, { t: this.D2, kind: 'crash', g: 1 }, { t: this.t2, kind: 'hit', g: .9 });
  }
  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx, lt = t - this.D2;
    fx.bloomThr = 1.05; fx.bloomKnee = .35; fx.bloomGain = .4; fx.vig = .5; fx.grain = .04;
    const low = beat.env('low', t), pump = beat.pulse('kick', t, .1, .6, .5);
    bg.voidp.set({ uT: t, uPump: low, uRing: Math.exp(-lt * 1.5), uRingR: .05 + lt * .9, uC: new THREE.Vector2(0, 0), uGlowA: new THREE.Vector3(.03, .2, .8), uSpread: 5 }); gl.run(bg.voidp, ctx.target);
    // flight: camera rockets forward (tunnel slides towards us), slight roll
    const speed = 1.55, trav = speed * Math.max(0, lt) + .6 * E.outExpo(clamp(lt / .7));
    cam.position.set(Math.sin(t * .8) * .02, Math.cos(t * .6) * .015, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, -2); cam.updateMatrixWorld();
    this.tunnel.position.set(0, 0, trav); this.tunnel.rotation.z = lt * .16 + Math.sin(t * .7) * .05;
    const hitIdx = (i) => { let n = 0; for (const h of this.hits) { const a = t - h; if (a >= 0 && a < .35 && ((i * 7 + Math.floor(h * 13)) % 5 === 0)) n = Math.max(n, 1 - a / .35); } return n; };
    const T3 = new THREE.Vector3(), zNear = ctx.camZ - .15;
    this.items.forEach((it) => {
      const k = E.outExpo(clamp((lt - it.delay) / .75)), z = it.z * (.25 + .75 * k), g = it.p.group;
      g.position.set(Math.cos(it.a) * it.rad * k, Math.sin(it.a) * it.rad * k, z);
      g.rotation.set(0, 0, 0); T3.set(-Math.sin(it.a), Math.cos(it.a), 0); g.rotateOnAxis(T3, -.55); g.rotateZ(.22 * Math.sin(it.idx * 1.7 + t * .8));
      const zt = it.z + trav, vis = zt < zNear && zt > -9.5;
      const fl = hitIdx(it.idx), fade = sstep(-9.5, -5.5, zt) * (1 - sstep(zNear - .5, zNear - .05, zt));
      const u = it.p.mat.uniforms; u.uOpacity.value = vis ? clamp(k * 3) * fade : 0; g.visible = vis;
      const dim = 1 - sstep(-9.0, -2.5, zt); u.uTint.value.set(mix(.03, .45, fl), mix(.14, .8, fl), mix(.55, 1, fl), clamp(.62 - fl * .42 + dim * .3)); u.uEdge.value = .3 + fl * 1.1; u.uLum.value = .78 + fl * .55;
      const sc = (.5 + .5 * k) * 1.0; g.scale.set(sc, sc, 1);
    });
    this.sparks.update(t);
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);

    // type
    const cam2 = ctx.cam; this.scrim.set({ y: .03, z: .0, opacity: sstep(37.6, 37.9, t) * .9 });
    slam(this.h1, t, this.D2 + .05, this.t2 - .02, { y: .07, em: fitEm(this.h1, .92, .2), from: 2.2, outStyle: 'scale', outDur: .15, stagger: .016 });
    slam(this.h2, t, this.t2, null, { y: .02, em: fitEm(this.h2, .72, .26), from: 2.3, stagger: .02 });
    slam(this.sub, t, this.t2 + .35, null, { y: -.12, em: .04, color: [.78, .9, 1, 1], from: 1.3, soft: .3, stagger: .01, dur: .3 });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.sceneT, cam);
  }
}
function camZtoNear(ctx) { return ctx.camZ - .12; }
