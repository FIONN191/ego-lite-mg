// ego(lite) MG — page entry. Builds the engine, registers shots + transitions and exposes the frame API used by render/render.mjs
import { THREE, GL } from './lib/gl.js';
import { Bloom, Composite, Accum, Output } from './lib/post.js';
import { buildSDFFont } from './lib/text.js';
import { Beat } from './lib/beat.js';
import { Backgrounds } from './lib/bg.js';
import { LensPass } from './lib/lens.js';
import { Shatter } from './lib/shatter.js';
import { Timeline } from './lib/timeline.js';
import { FxEvents, baseFx, applyFxToComposite } from './lib/events.js';

import { S0Login } from './shots/s0_login.js';
import { S1Reveal } from './shots/s1_reveal.js';
import { S2SignedIn } from './shots/s2_signedin.js';
import { S3Space } from './shots/s3_space.js';
import { S4Import } from './shots/s4_import.js';
import { S5Setup } from './shots/s5_setup.js';
import { S6Deep } from './shots/s6_deep.js';
import { S7Parallel } from './shots/s7_parallel.js';
import { S8Stats } from './shots/s8_stats.js';
import { S9Free } from './shots/s9_free.js';
import { S10End } from './shots/s10_end.js';
import { loadLogo } from './lib/logo.js';

const Q = new URLSearchParams(location.search);
const SIZE = +Q.get('size') || 1080, SAMPLES = +Q.get('samples') || 1, SHUTTER = +Q.get('shutter') || 0.5, FPS = +Q.get('fps') || 60;
const DURATION = 54.0;

async function init() {
  const canvas = document.getElementById('c');
  const gl = new GL(canvas, SIZE);
  const ff = new FontFace('Mona Sans', 'url(/assets/fonts/MonaSans-Variable.woff2)', { weight: '200 900', stretch: '75% 125%' });
  await ff.load(); document.fonts.add(ff);
  const beat = new Beat(await (await fetch('/analysis/beatmap.json')).json());

  const frameRT = gl.rt(SIZE, SIZE);
  const bloom = new Bloom(gl, SIZE), comp = new Composite(gl), accum = new Accum(gl, SIZE), out = new Output(gl);
  const FOV = 35, camZ = 0.5 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.01, 80); cam.position.set(0, 0, camZ);

  const ctx = {
    gl, size: SIZE, beat, cam, camZ, fov: FOV, events: new FxEvents(), fx: baseFx(), target: null,
    fontBold: await buildSDFFont({ weight: 800, size: 260, spread: 46 }), fontMed: await buildSDFFont({ weight: 500, size: 200, spread: 38 }),
    bg: new Backgrounds(gl), lens: new LensPass(gl, SIZE), shatter: new Shatter(gl),
  };
  ctx.logo = await loadLogo(gl);
  const A = '/assets/site/';
  ctx.assets = {
    desk: await gl.loadTex(A + 'modules/desktop-frame.png'), checkout: await gl.loadTex(A + 'space-checkout-preview.png'), stripe: await gl.loadTex(A + 'space-stripe-test-overview.png'),
    ga: await gl.loadTex(A + 'space-ga-user-acquisition.png'), meta: await gl.loadTex(A + 'space-meta-ad-library.png'), xacct: await gl.loadTex(A + 'space-ego-x-account.png'),
  };

  const shots = [new S0Login(), new S1Reveal(), new S2SignedIn(), new S3Space(), new S4Import(), new S5Setup(), new S6Deep(), new S7Parallel(), new S8Stats(), new S9Free(), new S10End()];
  const S = Object.fromEntries(shots.map((s) => [s.name, s]));
  const trans = [
    { from: S.login, to: S.reveal, t0: 7.5, t1: 8.55, type: 'shatter', opts: { speed: 1.2, spin: 1, push: .09 } },
    { from: S.reveal, to: S.signedin, t0: 10.8, t1: 11.25, type: 'zoom', c: [.5, .84], amt: 1.0 },
    { from: S.signedin, to: S.space, t0: 14.62, t1: 15.0, type: 'whip', dir: [.9, .1] },
    { from: S.space, to: S.import, t0: 22.3, t1: 22.5, type: 'glitch', seed: 3 },
    { from: S.import, to: S.setup, t0: 25.8, t1: 26.25, type: 'disc', c: [.785, .5], amt: 1.25 },
    { from: S.setup, to: S.deep, t0: 29.5, t1: 30.0, type: 'liquid', seed: 2.0 },
    { from: S.deep, to: S.parallel, t0: 37.49, t1: 37.51, type: 'cut' },
    { from: S.parallel, to: S.stats, t0: 40.95, t1: 41.25, type: 'whip', dir: [0, -1.0] },
    { from: S.stats, to: S.free, t0: 44.9, t1: 45.1, type: 'flash', amt: 1.2 },
    { from: S.free, to: S.end, t0: 48.3, t1: 48.75, type: 'disc', c: [.5, .62], amt: 1.5 },
  ];
  const timeline = new Timeline(ctx, shots, trans);
  await timeline.init();

  const VIEW = Q.get('view') || 'final';
  function renderSub(t) {
    const fx = (ctx.fx = baseFx()); ctx.events.apply(t, fx);
    const tex = timeline.render(t);
    const bl = bloom.run(tex, { thr: fx.bloomThr, knee: fx.bloomKnee, spread: fx.bloomSpread });
    applyFxToComposite(comp.pass, fx, tex, bl, t, SIZE);
    gl.run(comp.pass, frameRT);
    out.pass.set({ uGrain: fx.grain });
    if (VIEW === 'scene') return tex;
    if (VIEW === 'bloom') return bl;
    return frameRT.texture;
  }

  window.__duration = DURATION;
  window.__sfx = () => shots.flatMap((s) => s.sfx);
  window.__frame = (t) => {
    const K = SAMPLES;
    if (K > 1) accum.begin();
    let last = null;
    for (let k = 0; k < K; k++) {
      const dt = K > 1 ? ((k + 0.5) / K - 0.5) * SHUTTER / FPS : 0;
      last = renderSub(t + dt);
      if (K > 1) accum.push(last, 1 / K);
    }
    out.pass.set({ tAcc: K > 1 ? accum.rt.texture : last, uSeed: Math.floor(t * FPS) % 997 });
    gl.run(out.pass, null);
    gl.renderer.getContext().finish();
  };
  window.__ready = true;
}
init().catch((e) => { console.error(e); window.__error = String(e && e.stack || e); });
