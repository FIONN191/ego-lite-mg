// S1 — D1 REVEAL (7.50–11.25s, bars 4–5). The drop: login wall shatters, the glass-disc mark slams in and unfolds on the
// 808 kick run, then "YOUR AGENT / INHERITS" land on the 808 hit and the snare.
import { THREE } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Sparks } from '../lib/sparks.js';
import { logoDiscs } from '../lib/lens.js';
import { slam, blurIn, fitEm } from '../lib/kinetic.js';
import { Panel } from '../lib/panel.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

export class S1Reveal extends Shot {
  constructor() { super('reveal', 7.5, 11.25); }
  async init(ctx) {
    const { fontBold, fontMed, beat, events } = ctx;
    const D1 = beat.D1; this.D1 = D1;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 300); this.Lm = new TextLayer(fontMed, 200); this.scene.add(this.L.mesh); this.scene.add(this.Lm.mesh);
    this.w1 = this.L.add('YOUR AGENT'); this.w2 = this.L.add('INHERITS');
    this.tag = this.Lm.add('the browser built for you and your AI agents'); this.wm = new Panel({ tex: ctx.logo.word, w: .5, h: .5 / ctx.logo.aspect.word, radius: 0, shadow: false, order: 30 }); this.scene.add(this.wm.group);

    // kick run of bar 4: 808 hits at steps 0..6 (7.5 .. 8.2s) ratchet the unfold
    this.kr = [0, 1, 2, 3, 4, 5, 6].map((i) => D1 + beat.s(i));
    this.snare1 = D1 + beat.b(2);                 // 8.4375 (beat 3 of bar 4)
    this.t2 = beat.at(5);                         // 9.375 bar 5
    this.t3 = beat.at(5, 2);                      // 10.3125 snare of bar 5

    const bursts = [
      { t0: D1, n: 520, speed: 1.6, life: 1.3, color: [.6, .85, 1], width: .0034, stretch: 1.8 },
      { t0: D1, n: 150, speed: 1.0, life: 1.6, color: [1, .74, .48], width: .0028, stretch: 1.2 },
      { t0: this.snare1, n: 260, speed: 1.2, life: 1.2, color: [.7, .9, 1], width: .003, stretch: 1.5 },
      { t0: this.t2, n: 200, speed: 1.1, life: 1.0, color: [.7, .9, 1], width: .003, y: -.02, stretch: 1.4 },
      { t0: this.t3, n: 260, speed: 1.3, life: 1.1, color: [.75, .92, 1], width: .003, y: -.02, stretch: 1.5 },
      ...this.kr.slice(1).map((t) => ({ t0: t, n: 70, speed: .7, life: .6, color: [.6, .85, 1], width: .0028, stretch: 1.2 })),
    ];
    this.sparks = new Sparks(bursts, 21); this.scene.add(this.sparks.mesh);

    // ---- fx
    events.flash(D1, 1.15, .4, [1, 1, 1], 1.8); events.shock(D1, .5, .5, 1.1, 1.3, .8); events.shake(D1, .022, .5, 30); events.ca(D1, .035, .45); events.zoom(D1, .2, .38); events.glitch(D1, .55, .14);
    this.kr.slice(1).forEach((t) => { events.ca(t, .009, .16); events.shake(t, .005, .14, 55); events.bloom(t, .25, .2); });
    events.flash(this.snare1, .35, .28, [.8, .9, 1]); events.shock(this.snare1, .5, .5, .6, 1.0, .7); events.ca(this.snare1, .012, .25); events.shake(this.snare1, .008, .25);
    events.flash(this.t2, .25, .25, [.8, .9, 1]); events.shock(this.t2, .5, .42, .5, .9, .7); events.ca(this.t2, .01, .22); events.shake(this.t2, .007, .22);
    events.flash(this.t3, .45, .3, [.85, .93, 1]); events.shock(this.t3, .5, .42, .8, 1.0, .8); events.ca(this.t3, .02, .28); events.shake(this.t3, .012, .28); events.glitch(this.t3, .3, .1);
    // sfx
    this.sfx.push({ t: D1, kind: 'boom', g: 1.2 }, { t: D1, kind: 'shatter', g: 1 }, { t: this.snare1, kind: 'hit', g: .7 }, { t: this.t2, kind: 'hit', g: .6 }, { t: this.t3, kind: 'hit', g: .9 });
    this.kr.slice(1).forEach((t, i) => this.sfx.push({ t, kind: 'blip', g: .5, p: i }));
    this.sfx.push({ t: this.D1 - .02, kind: 'whoosh', g: .7 });
  }

  render(t, ctx) {
    const { gl, bg, beat, lens, cam, fx } = ctx, D1 = this.D1;
    const lt = t - D1;
    fx.bloomThr = 1.0; fx.bloomKnee = .35; fx.bloomGain = .5; fx.vig = .38; fx.grain = .035;
    const low = beat.env('low', t), pump = beat.pulse('kick', t, .12, .8, .5);
    // --- background: blue void; ring of light expands from the impact
    bg.voidp.set({ uT: t, uPump: low, uRing: Math.exp(-lt * 1.6) * 1.1, uRingR: .05 + lt * .75, uC: new THREE.Vector2(0, 0) }); gl.run(bg.voidp, ctx.target);

    cam.position.set(0, 0, ctx.camZ); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    this.sparks.update(t);

    // --- disc mark: slam in, ratchet-unfold on the kick run, settle; then glide up to make room for the type
    let un = 0; this.kr.forEach((k) => { un += E.outCubic(clamp((t - k) / .1)) / this.kr.length; });
    const slamK = E.outExpo(clamp(lt / .55)), sc = mix(2.7, 1.0, slamK);
    const settle = E.inOutCubic(lin(this.t2 - .1, this.t2 + .45, t));            // moves to the top at bar 5
    const link = E.outExpo(clamp((t - this.t3) / .5));                           // discs link ("inherit") on the snare
    const s = mix(.86, .36, settle), cy = mix(.13, .325, settle);
    const wob = (1 - clamp(lt / 1.0)) * .35 * Math.sin(lt * 14);
    const discs = logoDiscs({ cy, s: s * sc * (1 + .028 * pump), unfold: un, spin: (1 - un) * .25 + wob * .15 });
    discs[0].x += s * .03 * link; discs[1].x -= s * .015 * link;
    const flare = (.28 + .9 * clamp(pump) + .8 * Math.exp(-lt * 2.2) + .7 * Math.exp(-(t - this.t3) * 4) * (t > this.t3 ? 1 : 0)) * mix(1, .45, settle);
    const reveal = clamp(lt / .06);
    lens.draw(ctx.target, ctx.target.texture, discs.map((d, i) => ({ ...d, refr: .05, flare: (i === 0 ? 1 : .55) * flare * reveal, rim: 1.15, alpha: reveal, light: -.2 + .5 * Math.sin(t * .8) })));

    // --- type
    const W = .84;
    const e1 = fitEm(this.w1, W * .9), e2 = fitEm(this.w2, W * .8);
    slam(this.w1, t, this.t2 + .05, this.t3 - .02, { y: -.1, em: e1, outStyle: 'scale', from: 2.2, soft: .5, outDur: .14, glow: .0 });
    slam(this.w2, t, this.t3, null, { y: -.1, em: e2 * 1.06, from: 2.4, soft: .55, stagger: .02, glow: .0 });
    // tagline + wordmark under the logo, before the headline takes over
    blurIn(this.tag, t, this.snare1 + .05, this.t2 - .02, { y: -.33, em: .027, color: [.78, .87, 1, 1], stagger: .012, dur: .5, rise: .012 });
    const wk = clamp((t - this.snare1) / .45), wo = 1 - clamp((t - (this.t2 - .02)) / .18);
    this.wm.set({ y: -.215 - (1 - E.outExpo(wk)) * -.03, z: .02, opacity: E.outCubic(wk) * wo, bias: (1 - E.outCubic(wk)) * 3.5 + (1 - wo) * 2, s: 1 + (1 - E.outExpo(wk)) * .12 });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
