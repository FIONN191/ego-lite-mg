// v2 / V6 — the big word + end card (23.25–26.00s). Glitch → the key word slams in huge on a tilted plane with a zoom smear (the reference's final move),
// then the track's strongest hit (24.275) lands the brand: glass mark, real vector wordmark, lite.ego.app.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { Sparks } from '../lib/sparks.js';
import { logoDiscs } from '../lib/lens.js';
import { slam, blurIn, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

const HIT = 24.275;

export class V6Finale extends Shot {
  constructor() { super('finale', 23.25, 26.0); }
  async init(ctx) {
    const { gl, fontBold, fontMed, events, logo } = ctx;
    this.scene = new THREE.Scene(); this.sceneT = new THREE.Scene();
    this.L = new TextLayer(fontBold, 100); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 60); this.Lm.mesh.renderOrder = 500; this.scene.add(this.L.mesh); this.sceneT.add(this.Lm.mesh);
    this.al = this.L.add('ALWAYS', { tracking: .06 }); this.fr = this.L.add('FREE.'); this.url = this.Lm.add('lite.ego.app', { tracking: .03 });
    this.wm = new Panel({ tex: logo.word, w: .66, h: .66 / logo.aspect.word, radius: 0, shadow: false, order: 30 }); this.sceneT.add(this.wm.group);
    this.sparks = new Sparks([
      { t0: 23.28, n: 260, speed: 1.2, life: .9, color: [.7, .9, 1], width: .003, stretch: 1.6 },
      { t0: HIT, n: 640, speed: 2.0, life: 1.6, color: [.8, .93, 1], width: .0036, y: .04, stretch: 1.9 },
      { t0: HIT, n: 200, speed: 1.2, life: 1.8, color: [1, .8, .55], width: .003, y: .04, stretch: 1.3 },
    ], 311); this.scene.add(this.sparks.mesh);
    events.flash(23.28, .9, .35, [.7, .85, 1], 1.8); events.shock(23.28, .5, .5, .7, 1, .9); events.zoom(23.28, .32, .5); events.ca(23.28, .035, .4); events.shake(23.28, .016, .3); events.glitch(23.28, .5, .12);
    events.flash(HIT, 1.25, .55, [1, 1, 1], 1.8); events.shock(HIT, .5, .62, .6, 1.0, 1.1); events.shake(HIT, .018, .4, 30); events.ca(HIT, .035, .4); events.zoom(HIT, .14, .35); events.bloom(HIT, .7, .5);
  }
  render(t, ctx) {
    const { gl, bg, beat, lens, cam, fx } = ctx;
    fx.bloomThr = 1.0; fx.bloomKnee = .4; fx.bloomGain = .42; fx.vig = .4; fx.grain = .04;
    const big = t < HIT, post = t - HIT;
    if (big) {
      bg.voidp.set({ uT: t, uPump: 0, uRing: 0, uC: new THREE.Vector2(0, 0), uBase: new THREE.Vector3(.008, .03, .14), uGlowA: new THREE.Vector3(.03, .2, .72), uGlowB: new THREE.Vector3(.07, .28, .9), uSpread: 3.4 }); gl.run(bg.voidp, ctx.target);
      const k = E.outExpo(lin(23.28, 23.95, t));
      cam.position.set(mix(.35, 0, k), mix(-.12, 0, k), ctx.camZ - .15 * (1 - k)); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.rotateZ(mix(-.12, .02, k)); cam.updateMatrixWorld();
      slam(this.al, t, 23.3, null, { y: .3, em: fitEm(this.al, .56, .11), from: 1.8, stagger: .02, color: [.78, .9, 1, 1] });
      slam(this.fr, t, 23.3 + .08, null, { y: -.1, em: fitEm(this.fr, .86, .5), from: 2.5, stagger: .03 });
      this.Lm.hideAll(); this.wm.set({ opacity: 0 });
      fx.expo *= 1 - .5 * sstep(HIT - .1, HIT - .005, t);
    } else {
      this.L.hideAll();
      bg.voidp.set({ uT: t, uPump: 0, uRing: 0, uC: new THREE.Vector2(0, .1), uBase: new THREE.Vector3(.003, .008, .04), uGlowA: new THREE.Vector3(.015, .08, .34), uGlowB: new THREE.Vector3(.03, .15, .55), uSpread: 4.4 }); gl.run(bg.voidp, ctx.target);
      cam.position.set(0, 0, ctx.camZ - .05 * E.outCubic(clamp(post / 1.7))); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    }
    this.sparks.update(t); this.L.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
    if (!big) {
      const rk = E.outBack(clamp(post / .5), 1.5), un = E.outCubic(clamp(post / .8)), flare = .5 + 2.2 * Math.exp(-post * 3.2) + .25 * Math.sin(t * 1.3);
      const discs = logoDiscs({ cy: .205, s: mix(.8, .5, E.outExpo(clamp(post / .7))), unfold: un, spin: (1 - un) * .3 + Math.sin(t * .6) * .04 }).map((d, i) => ({ ...d, refr: .045, flare: (i === 0 ? 1 : .55) * flare, rim: 1.2, light: -.2 + .4 * Math.sin(t * .5) }));
      lens.draw(ctx.target, ctx.target.texture, discs);
      const wk = clamp((post - .05) / .5);
      this.wm.set({ x: 0, y: -.06 + (1 - E.outExpo(wk)) * -.03, z: .02, opacity: E.outCubic(wk), bias: (1 - E.outCubic(wk)) * 4, s: 1.1 - .1 * E.outExpo(wk) });
      blurIn(this.url, t, HIT + .45, null, { y: -.205, z: .02, em: .056, color: [.9, .96, 1, 1], stagger: .02, dur: .5, rise: .012 });
      this.Lm.flush();
      gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.sceneT, cam);
    }
  }
}
