// S9 — "ALWAYS FREE." (45.00–48.75s, bars 24–25). Giant type viewed through sweeping glass discs (they refract the letters as they pass).
import { THREE } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Sparks } from '../lib/sparks.js';
import { slam, blurIn, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

export class S9Free extends Shot {
  constructor() { super('free', 45.0, 48.75); }
  async init(ctx) {
    const { fontBold, fontMed, beat, events } = ctx;
    this.scene = new THREE.Scene(); this.sceneT = new THREE.Scene();
    this.L = new TextLayer(fontBold, 120); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 120); this.Lm.mesh.renderOrder = 500; this.scene.add(this.L.mesh); this.sceneT.add(this.Lm.mesh);
    this.al = this.L.add('ALWAYS', { tracking: .06 }); this.fr = this.L.add('FREE.'); this.zc = this.Lm.add('Zero cost. Zero config.');
    this.T = [45.0, 45.0 + beat.b(2), beat.at(25), beat.at(25, 2)];
    this.sparks = new Sparks([
      { t0: this.T[0], n: 300, speed: 1.4, life: 1.0, color: [.7, .9, 1], width: .0032, stretch: 1.6 },
      { t0: this.T[1], n: 420, speed: 1.8, life: 1.2, color: [.8, .94, 1], width: .0036, y: -.02, stretch: 1.8 },
      { t0: this.T[1], n: 140, speed: 1.0, life: 1.4, color: [1, .78, .5], width: .003, y: -.02, stretch: 1.3 },
      { t0: this.T[3], n: 360, speed: 1.6, life: 1.1, color: [.75, .92, 1], width: .0034, stretch: 1.6 },
    ], 123); this.scene.add(this.sparks.mesh);
    this.T.forEach((t, i) => { events.flash(t, i === 1 ? .8 : .5, .32, [.85, .94, 1]); events.shock(t, .5, .5, i === 1 ? 1.0 : .6, 1.1, .85); events.shake(t, .012 + .008 * (i === 1), .3); events.ca(t, .02 + .015 * (i === 1), .28); events.zoom(t, .08, .24); this.sfx.push({ t, kind: 'hit', g: i === 1 ? 1.1 : .8 }); });
    this.sfx.push({ t: this.T[1], kind: 'crash', g: .6 });
  }
  render(t, ctx) {
    const { gl, bg, beat, lens, cam, fx } = ctx, lt = t - 45;
    fx.bloomThr = 1.05; fx.bloomKnee = .3; fx.bloomGain = .34; fx.vig = .4; fx.grain = .035;
    const pump = beat.pulse('kick', t, .1, .6, .5);
    bg.voidp.set({ uT: t, uPump: beat.env('low', t), uRing: .0, uC: new THREE.Vector2(0, .0), uBase: new THREE.Vector3(.008, .035, .17), uGlowA: new THREE.Vector3(.035, .21, .74), uGlowB: new THREE.Vector3(.08, .3, .9), uSpread: 3.2 }); gl.run(bg.voidp, ctx.target);
    cam.position.set(0, 0, ctx.camZ - .05 * E.outCubic(clamp(lt / 3.7))); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    slam(this.al, t, this.T[0] + .02, null, { y: .3, z: 0, em: fitEm(this.al, .56, .11), from: 2.0, stagger: .02, color: [.78, .9, 1, 1] });
    slam(this.fr, t, this.T[1], null, { y: -.1, z: 0, em: fitEm(this.fr, .86, .5), from: 2.4, stagger: .028 });
    this.sparks.update(t); this.L.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);

    // two glass discs sweep through the giant type and refract it
    const k = clamp((t - this.T[1] - .1) / 2.9), sweep = E.inOutCubic(k);
    const d1 = { x: mix(-.75, .75, sweep), y: -.1 + .04 * Math.sin(t * 2.2), r: .27, theta: .25 * Math.sin(t * 1.7), roll: .1, refr: .1, flare: .6 + .8 * clamp(pump), rim: 1.2, light: .4 * Math.sin(t) };
    const d2 = { x: mix(.85, -.7, E.inOutCubic(clamp((t - this.T[1] - .5) / 2.6))), y: -.12 + .05 * Math.cos(t * 1.9), r: .19, theta: 1.0 + .3 * Math.sin(t * 2.0), roll: -.2, refr: .09, flare: .5, rim: 1.1 };
    if (t > this.T[1]) lens.draw(ctx.target, ctx.target.texture, [d1, d2]);

    blurIn(this.zc, t, beat.at(25) + .05, null, { y: -.4, z: .1, em: .05, color: [.8, .9, 1, 1], stagger: .014, dur: .45 });
    this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.sceneT, cam);
  }
}
