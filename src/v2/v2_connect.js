// v2 / V2 — "Connecting your agent" (6.61–10.90s): the button world. At the 6.612 hit the icon opens into a full-frame blue concentric ripple with the
// glass mark morphing (discs unfold + spin); the track's biggest hit (8.004) collapses it into the pulsing button with a status line + 3 dots.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { logoDiscs } from '../lib/lens.js';
import { makeRings } from './common.js';
import { blurIn } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

export class V2Connect extends Shot {
  constructor() { super('connect', 6.61, 10.9); }
  async init(ctx) {
    const { gl, fontMed, events } = ctx;
    this.rings = makeRings(gl);
    this.scene = new THREE.Scene(); this.L = new TextLayer(fontMed, 80); this.L.mesh.renderOrder = 500; this.scene.add(this.L.mesh);
    this.lab = this.L.add('Connecting your agent', { align: 'center' });
    this.bars = [0, 1, 2].map(() => { const p = new Panel({ w: .011, h: .03, radius: .0055, color: [1, 1, 1, 1], shadow: false, order: 30 }); this.scene.add(p.group); return p; });
    events.flash(6.612, 1.25, .45, [1, 1, 1], 1.8); events.shock(6.612, .5, .5, 1.0, 1.3, .9); events.shake(6.612, .022, .4, 30); events.ca(6.612, .04, .4); events.glitch(6.612, .35, .1);
    events.flash(8.004, .8, .35, [.85, .93, 1]); events.shock(8.004, .5, .56, .8, 1.2, .8); events.shake(8.004, .018, .3); events.ca(8.004, .03, .3); events.zoom(8.004, .12, .3);
    events.flash(8.387, .3, .25, [.8, .9, 1]); events.ca(8.387, .014, .2); events.bloom(8.387, .3, .3);
    this.pulseT = []; for (let tt = 8.4; tt < 10.9; tt += 4 * 0.4026 * .5) this.pulseT.push(tt);   // a ring pulse every 2 beats
    this.pulseT.forEach((tt) => events.bloom(tt, .18, .3));
  }
  render(t, ctx) {
    const { gl, bg, beat, lens, cam, fx } = ctx, lt = t - 6.612;
    fx.bloomThr = .9; fx.bloomKnee = .45; fx.bloomGain = .5; fx.vig = .4; fx.grain = .035;
    bg.voidp.set({ uT: t, uPump: 0, uRing: 0, uC: new THREE.Vector2(0, .03), uBase: new THREE.Vector3(.004, .012, .06), uGlowA: new THREE.Vector3(.01, .05, .22), uGlowB: new THREE.Vector3(.02, .12, .45), uSpread: 7 }); gl.run(bg.voidp, ctx.target);
    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    const col = E.inOutCubic(lin(7.93, 8.36, t)), over = t > 8.0 ? .035 * Math.exp(-(t - 8.0) * 7) * Math.sin((t - 8.0) * 22) : 0;
    const R = mix(.56 + .02 * Math.sin(t * 3), .185, col) * (1 + over);
    const phase = ((t - 6.6) * .9) % 1, pk = this.pulseT.reduce((a, tt) => (t >= tt ? Math.exp(-(t - tt) * 5) : a), 0);
    this.rings.set({ uC: new THREE.Vector2(0, mix(0, .045, col)), uR: R, uT: t, uPulse: Math.max(pk, .25 * beat.env('low', t)), uAmt: clamp(lt / .08), uPhase: phase });
    gl.renderer.setRenderTarget(ctx.target); gl.run(this.rings, ctx.target);

    // glass mark morph: discs unfold & spin inside the button
    const un = E.outCubic(lin(6.62, 7.75, t)), sLogo = mix(.98, .285, col) * (1 + over * 1.2);
    const wob = (1 - un) * 1.1 + .12 * Math.sin(t * 2.6);
    const discs = logoDiscs({ cy: mix(0, .045, col), s: sLogo, unfold: un, spin: wob, theta2: 1.146 + .1 * Math.sin(t * 2.1), theta3: 1.41 });
    const flare = (.35 + .9 * Math.exp(-lt * 1.6) + (t > 8.0 ? .6 * Math.exp(-(t - 8.0) * 3) : 0)) * mix(1, .45, col);
    lens.draw(ctx.target, ctx.target.texture, discs.map((d, i) => ({ ...d, refr: .05, flare: (i === 0 ? 1 : .5) * flare * clamp(lt / .1), rim: 1.2, alpha: clamp(lt / .06), light: .3 * Math.sin(t * .9) })));

    // status line + three animated bars (like the reference's "Listening ●●●")
    blurIn(this.lab, t, 8.5, null, { y: -.205, z: .1, em: .031, color: [.92, .96, 1, 1], stagger: .016, dur: .5, rise: .01 });
    this.bars.forEach((p, i) => {
      const h = .012 + .026 * Math.abs(Math.sin(t * 5.2 + i * 1.25)), a = sstep(8.7, 9.0, t);
      p.set({ x: (i - 1) * .026, y: -.252, z: .1, sy: h / .03, opacity: a });
    });
    this.L.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
