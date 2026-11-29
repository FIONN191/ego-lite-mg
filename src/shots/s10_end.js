// S10 — END CARD (48.75–54.00s, bars 26–27 + tail). The site's own hero world: navy → electric blue → white horizon behind a glass-lens arc.
// The mark flares in, the real vector wordmark resolves, lite.ego.app lands in the site's dark pill, and the final hit is on bar 28 (52.5s).
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { Sparks } from '../lib/sparks.js';
import { logoDiscs } from '../lib/lens.js';
import { FONT, rr, txt } from '../lib/ui.js';
import { slam, blurIn, fitEm } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin } from '../lib/ease.js';

export class S10End extends Shot {
  constructor() { super('end', 48.75, 54.0); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events, logo } = ctx;
    this.scene = new THREE.Scene(); this.sceneT = new THREE.Scene();
    this.t1 = beat.at(26, 2); this.t2 = beat.at(27); this.tEnd = beat.at(28);       // 49.6875, 50.625, 52.5
    this.wm = new Panel({ tex: logo.word, w: .74, h: .74 / logo.aspect.word, radius: 0, shadow: false, order: 30 }); this.sceneT.add(this.wm.group);
    // url pill in the site's dark CTA style
    const W = 900, H = 200, c = makeCanvas(W, H), g = c.getContext('2d');
    g.save(); g.shadowColor = 'rgba(2,10,70,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 14; rr(g, 40, 30, W - 80, 120, 60); const gr = g.createLinearGradient(0, 30, 0, 150); gr.addColorStop(0, '#12236b'); gr.addColorStop(1, '#0a1547'); g.fillStyle = gr; g.fill(); g.restore();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(160,200,255,.35)'; rr(g, 40, 30, W - 80, 120, 60); g.stroke();
    txt(g, 'lite.ego.app', W / 2, 108, { size: 66, weight: 700, color: '#fff', align: 'center', ls: -.5 });
    this.pill = new Panel({ tex: gl.tex(c), w: .66, h: .66 * H / W, radius: 0, shadow: false, order: 31 }); this.sceneT.add(this.pill.group);
    this.sparks = new Sparks([
      { t0: 48.75, n: 400, speed: 1.5, life: 1.2, color: [.75, .92, 1], width: .0032, y: .12, stretch: 1.6 },
      { t0: this.t1, n: 220, speed: 1.0, life: 1.2, color: [.85, .95, 1], width: .003, y: -.05, stretch: 1.3 },
      { t0: this.t2, n: 260, speed: 1.1, life: 1.2, color: [.85, .95, 1], width: .003, y: -.2, stretch: 1.3 },
      { t0: this.tEnd, n: 560, speed: 2.2, life: 1.5, color: [.8, .93, 1], width: .0038, y: .02, stretch: 2.0 },
      { t0: this.tEnd, n: 260, speed: 1.3, life: 2.0, color: [1, .82, .58], width: .0032, y: .02, stretch: 1.4 },
    ], 211); this.scene.add(this.sparks.mesh);
    events.flash(48.75, .9, .4, [1, 1, 1], 1.8); events.shock(48.75, .5, .62, .9, 1.2, .85); events.shake(48.75, .018, .4); events.ca(48.75, .03, .35); events.zoom(48.75, .15, .3); events.glitch(48.75, .4, .1);
    events.flash(this.t1, .4, .3, [.85, .94, 1]); events.shock(this.t1, .5, .5, .6, 1, .8); events.ca(this.t1, .014, .22); events.shake(this.t1, .008, .24);
    events.flash(this.t2, .4, .3, [.85, .94, 1]); events.shock(this.t2, .5, .35, .6, 1, .8); events.ca(this.t2, .014, .22); events.shake(this.t2, .008, .24);
    events.flash(this.tEnd, 1.2, .5, [1, 1, 1], 1.8); events.shock(this.tEnd, .5, .62, .7, 1.0, 1.1); events.shake(this.tEnd, .02, .4, 30); events.ca(this.tEnd, .035, .4); events.zoom(this.tEnd, .12, .3); events.bloom(this.tEnd, .7, .5);
    this.sfx.push({ t: 48.75, kind: 'boom', g: 1.1 }, { t: this.t1, kind: 'hit', g: .8 }, { t: this.t2, kind: 'hit', g: .8 }, { t: this.tEnd, kind: 'boom', g: 1.6 }, { t: this.tEnd, kind: 'crash', g: 1.0 }, { t: this.tEnd + .02, kind: 'shimmer', g: .9 });
  }
  render(t, ctx) {
    const { gl, bg, beat, lens, cam, fx } = ctx, lt = t - 48.75;
    fx.bloomThr = 1.0; fx.bloomKnee = .4; fx.bloomGain = .42; fx.vig = .3; fx.grain = .03;
    const pump = beat.pulse('kick', t, .1, .6, .5), post = t >= this.tEnd ? t - this.tEnd : -1;
    bg.horizon.set({ uT: t, uRise: 0, uPulse: pump, uFlare: new THREE.Vector2(.33 + .05 * Math.sin(t * .5), .318) }); gl.run(bg.horizon, ctx.target);
    cam.position.set(0, 0, ctx.camZ - .04 * E.outCubic(clamp(lt / 5))); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    this.sparks.update(t);
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);

    // mark: slam in on bar 26, then rest; final hit pops it
    const k = E.outBack(clamp(lt / .6), 1.5), un = E.outCubic(clamp(lt / .9));
    const s = mix(1.6, .52, E.outExpo(clamp(lt / .8))) * (1 + .03 * pump + (post >= 0 ? .06 * Math.exp(-post * 6) : 0));
    const flare = .5 + .8 * clamp(pump) + .9 * Math.exp(-lt * 2) + (post >= 0 ? 2.2 * Math.exp(-post * 3) : 0);
    const discs = logoDiscs({ cy: .205, s, unfold: un, spin: (1 - un) * .3 + Math.sin(t * .6) * .05 }).map((d, i) => ({ ...d, refr: .045, flare: (i === 0 ? 1 : .55) * flare, rim: 1.2, alpha: clamp(lt / .05), light: -.3 + .4 * Math.sin(t * .5) }));
    lens.draw(ctx.target, ctx.target.texture, discs);

    // wordmark (real vector) + url pill
    const wk = clamp((t - this.t1) / .55), pk = E.outBack(clamp((t - this.t2) / .45), 1.6);
    this.wm.set({ x: 0, y: -.04 + (1 - E.outExpo(wk)) * -.04, z: .02, opacity: E.outCubic(wk), bias: (1 - E.outCubic(wk)) * 4, s: (1.12 - .12 * E.outExpo(wk)) * (1 + (post >= 0 ? .03 * Math.exp(-post * 6) : 0)) });
    this.pill.set({ x: 0, y: -.235, z: .02, opacity: clamp((t - this.t2) / .12), s: .85 + .15 * pk + (post >= 0 ? .04 * Math.exp(-post * 6) : 0) });
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.sceneT, cam);
    // gentle fade to deep navy over the last 0.35s so the last frame rests cleanly
    fx.expo *= 1 - .0 * sstep(53.65, 54.0, t);
  }
}
