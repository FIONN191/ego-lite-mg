// ego(lite) MG — v2 (26s, reference-style: question → dock → connect → lyrics → big word → brand). BGM = the reference video's own audio.
import { THREE, GL } from './lib/gl.js';
import { Bloom, Composite, Accum, Output } from './lib/post.js';
import { buildSDFFont } from './lib/text.js';
import { Beat } from './lib/beat.js';
import { Backgrounds } from './lib/bg.js';
import { LensPass } from './lib/lens.js';
import { Shatter } from './lib/shatter.js';
import { Timeline } from './lib/timeline.js';
import { FxEvents, baseFx, applyFxToComposite } from './lib/events.js';
import { loadLogo } from './lib/logo.js';
import { V0Question } from './v2/v0_question.js';
import { V1Dock } from './v2/v1_dock.js';
import { V2Connect } from './v2/v2_connect.js';
import { V4Lyrics } from './v2/v4_lyrics.js';
import { V6Finale } from './v2/v6_finale.js';

const Q = new URLSearchParams(location.search);
const SIZE = +Q.get('size') || 1080, SAMPLES = +Q.get('samples') || 1, SHUTTER = +Q.get('shutter') || 0.5, FPS = +Q.get('fps') || 60;
const DURATION = 26.0;

async function init() {
  const canvas = document.getElementById('c');
  const gl = new GL(canvas, SIZE);
  const ff = new FontFace('Mona Sans', 'url(/assets/fonts/MonaSans-Variable.woff2)', { weight: '200 900', stretch: '75% 125%' });
  await ff.load(); document.fonts.add(ff);
  const beat = new Beat(await (await fetch('/analysis_v2/beatmap.json')).json());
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
  const lp = await (await fetch('/assets/site/logo-path.json')).json(); ctx.markPath = new Path2D(lp.d.split(/(?=M)/).slice(0, 3).join(''));
  const A = '/assets/site/';
  ctx.assets = {
    desk: await gl.loadTex(A + 'modules/desktop-frame.png'), checkout: await gl.loadTex(A + 'space-checkout-preview.png'), stripe: await gl.loadTex(A + 'space-stripe-test-overview.png'),
    ga: await gl.loadTex(A + 'space-ga-user-acquisition.png'), meta: await gl.loadTex(A + 'space-meta-ad-library.png'), xacct: await gl.loadTex(A + 'space-ego-x-account.png'),
    glass: await gl.loadTex(A + 'glass-logo.png'), apps: await gl.loadTex(A + 'modules/hardparts_06.png'), safe: await gl.loadTex(A + 'modules/hardparts_00.png'),
    dockClaude: await gl.loadTex(A + 'dock-claude-desktop.png'), dockTerminal: await gl.loadTex(A + 'dock-terminal.png'), dockChatgpt: await gl.loadTex(A + 'dock-chatgpt-desktop.png'),
  };
  const shots = [new V0Question(), new V1Dock(), new V2Connect(), new V4Lyrics(), new V6Finale()];
  const S = Object.fromEntries(shots.map((s) => [s.name, s]));
  const trans = [
    { from: S.question, to: S.dock, t0: 4.3, t1: 4.8, type: 'liquid', seed: 4.0 },
    { from: S.dock, to: S.connect, t0: 6.5, t1: 6.62, type: 'flash', amt: 1.0 },
    { from: S.connect, to: S.lyrics, t0: 10.84, t1: 10.95, type: 'flash', amt: .6 },
    { from: S.lyrics, to: S.finale, t0: 23.02, t1: 23.28, type: 'glitch', seed: 7 },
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
    return VIEW === 'scene' ? tex : frameRT.texture;
  }
  window.__duration = DURATION; window.__sfx = () => [];
  window.__frame = (t) => {
    const K = SAMPLES; if (K > 1) accum.begin();
    let last = null;
    for (let k = 0; k < K; k++) { const dt = K > 1 ? ((k + 0.5) / K - 0.5) * SHUTTER / FPS : 0; last = renderSub(t + dt); if (K > 1) accum.push(last, 1 / K); }
    out.pass.set({ tAcc: K > 1 ? accum.rt.texture : last, uSeed: Math.floor(t * FPS) % 997 });
    gl.run(out.pass, null); gl.renderer.getContext().finish();
  };
  window.__ready = true;
}
init().catch((e) => { console.error(e); window.__error = String(e && e.stack || e); });
