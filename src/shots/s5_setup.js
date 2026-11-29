// S5 — "ZERO SETUP" (26.25–30.00s, bars 14–15). The real prompt: type /ego-browser, press Tab, tell the agent what to do.
// "SDK" and "remote debugging" are struck out; the agents named on lite.ego.app slide in on 8th notes.
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { Sparks } from '../lib/sparks.js';
import { FONT, rr, txt, INK, BLUE, RED } from '../lib/ui.js';
import { slam, blurIn, fitEm, pop } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin, rng } from '../lib/ease.js';

const CMD = '/ego-browser', ASK = ' test the checkout';
const AGENTS = ['Claude Code', 'Codex', 'Cursor', 'Kiro', 'Hermes Agent', 'OpenClaw'];

export function paintInput(g, st) {
  const W = 1280, H = 200; g.clearRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(0,12,70,.45)'; g.shadowBlur = 34; g.shadowOffsetY = 12; rr(g, 30, 20, W - 60, 140, 70); g.fillStyle = '#fff'; g.fill(); g.restore();
  g.strokeStyle = '#9aa6c2'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(100, 90); g.lineTo(100, 130); g.moveTo(80, 110); g.lineTo(120, 110); g.stroke();
  let x = 160; const y = 118;
  if (st.token) {
    g.font = `600 64px ${FONT}`; const w = g.measureText(CMD).width + 40; rr(g, x - 6, y - 56, w, 76, 22); g.fillStyle = '#e4efff'; g.fill(); txt(g, CMD, x + 14, y, { size: 64, weight: 600, color: BLUE }); x += w + 6;
    txt(g, st.ask, x, y, { size: 64, weight: 500, color: INK }); g.font = `500 64px ${FONT}`; x += g.measureText(st.ask).width;
  } else { txt(g, st.cmd, x, y, { size: 64, weight: 500, color: INK }); g.font = `500 64px ${FONT}`; x += g.measureText(st.cmd).width; }
  if (st.caret) { g.fillStyle = BLUE; g.fillRect(x + 4, y - 50, 4, 66); }
  // mic
  g.fillStyle = '#6b7691'; rr(g, 1182, 62, 28, 52, 14); g.fill(); g.strokeStyle = '#6b7691'; g.lineWidth = 5; g.beginPath(); g.arc(1196, 100, 26, 0.1, Math.PI - .1); g.stroke(); g.beginPath(); g.moveTo(1196, 128); g.lineTo(1196, 142); g.stroke();
}
export function paintSuggest(g, press) {
  const W = 1280, H = 130; g.clearRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(0,12,70,.35)'; g.shadowBlur = 26; g.shadowOffsetY = 8; rr(g, 30, 12, W - 60, 100, 44); g.fillStyle = '#eef3fd'; g.fill(); g.restore();
  txt(g, '/ego-browser', 80, 80, { size: 52, weight: 700, color: INK });
  txt(g, 'When you need a browser, read this…', 470, 80, { size: 36, weight: 500, color: '#7a859f' });
  g.save(); g.translate(1160, 62 + press * 3); rr(g, -62, -34, 124, 68, 18); g.fillStyle = press > .3 ? '#dbe6fb' : '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#b9c4de'; g.stroke(); txt(g, 'Tab', 0, 14, { size: 38, weight: 700, color: INK, align: 'center' }); g.restore();
}
export function paintKey(c) {
  const g = c.getContext('2d'); const S = 256; g.clearRect(0, 0, S, S);
  const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfdcf5');
  g.save(); g.shadowColor = 'rgba(0,20,90,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 18; rr(g, 24, 20, 208, 190, 40); g.fillStyle = '#9fb6e6'; g.fill(); g.restore();
  rr(g, 24, 20, 208, 176, 40); g.fillStyle = gr; g.fill(); txt(g, 'Tab', 128, 134, { size: 76, weight: 800, color: INK, align: 'center' });
  g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(70, 160); g.lineTo(186, 160); g.stroke(); // tab arrow baseline hint
}
function paintPill(c, label) {
  const g = c.getContext('2d'); const W = 360, H = 96; g.clearRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(0,10,60,.4)'; g.shadowBlur = 14; g.shadowOffsetY = 5; rr(g, 8, 8, W - 16, H - 24, 36); g.fillStyle = '#fff'; g.fill(); g.restore();
  g.fillStyle = BLUE; g.beginPath(); g.arc(50, 44, 12, 0, 7); g.fill();
  txt(g, label, 78, 58, { size: 34, weight: 700, color: INK });
}

export class S5Setup extends Shot {
  constructor() { super('setup', 26.25, 30.0); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events } = ctx;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 300); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 200); this.Lm.mesh.renderOrder = 500; this.scene.add(this.L.mesh); this.scene.add(this.Lm.mesh);
    this.T = [26.25, 28.125]; this.tab = 26.25 + beat.b(2); this.send = this.T[1];
    this.h1 = this.L.add('ZERO SETUP.'); this.h2 = this.L.add('INSTALL ONCE.'); this.h3 = this.L.add('JUST ASK.');
    this.sdk = this.L.add('SDK'); this.dbg = this.L.add('REMOTE DEBUGGING'); this.nothing = this.Lm.add('nothing to wire up');

    this.inC = makeCanvas(1280, 200); this.inG = this.inC.getContext('2d'); this.inT = gl.tex(this.inC); this.inKey = '';
    this.sgC = makeCanvas(1280, 130); this.sgG = this.sgC.getContext('2d'); this.sgT = gl.tex(this.sgC); this.sgKey = '';
    this.input = new Panel({ tex: this.inT, w: 1.0, h: 1.0 * 200 / 1280, radius: 0, shadow: false, order: 5 }); this.scene.add(this.input.group);
    this.sugg = new Panel({ tex: this.sgT, w: 1.0, h: 1.0 * 130 / 1280, radius: 0, shadow: false, order: 4 }); this.scene.add(this.sugg.group);
    const kc = makeCanvas(256, 256); paintKey(kc); this.key = new Panel({ tex: gl.tex(kc), w: .2, h: .2, radius: 0, shadow: false, order: 20 }); this.scene.add(this.key.group);
    this.pills = AGENTS.map((a, i) => { const c = makeCanvas(360, 96); paintPill(c, a); const p = new Panel({ tex: gl.tex(c), w: .31, h: .31 * 96 / 360, radius: 0, shadow: false, order: 30 + i }); this.scene.add(p.group); return p; });
    // strike lines
    this.strike = [0, 1].map(() => { const p = new Panel({ w: .3, h: .012, radius: .006, color: [1, .27, .3, 1], shadow: false, order: 600 }); this.scene.add(p.group); return p; });
    this.sparks = new Sparks([
      { t0: this.tab, n: 280, speed: 1.2, life: 1.0, color: [.6, .88, 1], width: .003, x: .31, y: .075, stretch: 1.5 },
      { t0: this.send, n: 240, speed: 1.1, life: 1.0, color: [.7, .92, 1], width: .003, x: 0, y: -.045, stretch: 1.4 },
      ...[0, 1].map((i) => ({ t0: 27.55 + i * .25, n: 70, speed: .7, life: .6, color: [1, .5, .5], width: .003, x: i ? .22 : -.2, y: -.22, stretch: 1.1 })),
    ], 53); this.scene.add(this.sparks.mesh);

    // keystrokes -> sfx
    for (let i = 0; i < CMD.length; i++) this.sfx.push({ t: 26.55 + i * .05, kind: 'key', g: .55 });
    for (let i = 0; i < ASK.length; i++) this.sfx.push({ t: 27.35 + i * .04, kind: 'key', g: .45 });
    this.sfx.push({ t: this.tab, kind: 'click', g: 1.1 }, { t: this.tab, kind: 'hit', g: .9 }, { t: this.send, kind: 'hit', g: 1 }, { t: this.send, kind: 'whoosh', g: .8 }, { t: 27.55, kind: 'error', g: .5 }, { t: 27.8, kind: 'error', g: .5 });
    AGENTS.forEach((a, i) => this.sfx.push({ t: 28.35 + i * beat.b(.5), kind: 'blip', g: .45, p: i }));
    events.flash(26.25, .55, .3, [.8, .92, 1]); events.shock(26.25, .5, .5, .6, 1, .8); events.shake(26.25, .012, .3); events.ca(26.25, .015, .25);
    events.flash(this.tab, .6, .3, [.8, .93, 1]); events.shock(this.tab, .81, .575, .8, 1.1, .9); events.ca(this.tab, .02, .25); events.shake(this.tab, .01, .25);
    events.flash(this.send, .75, .35, [.85, .95, 1]); events.shock(this.send, .5, .455, .9, 1.1, .9); events.ca(this.send, .025, .3); events.shake(this.send, .014, .3); events.glitch(this.send, .35, .1);
    events.flash(beat.at(15, 2), .35, .25, [.8, .92, 1]); events.ca(beat.at(15, 2), .015, .2); events.shake(beat.at(15, 2), .008, .2);
    this.sfx.push({ t: beat.at(15, 2), kind: 'hit', g: .7 });
    this.agentT = AGENTS.map((a, i) => 28.35 + i * beat.b(.5));
  }
  render(t, ctx) {
    const { gl, bg, beat, cam, fx } = ctx, lt = t - 26.25;
    fx.bloomThr = 1.0; fx.bloomKnee = .35; fx.bloomGain = .4; fx.vig = .42; fx.grain = .035;
    bg.voidp.set({ uT: t, uPump: beat.env('low', t), uRing: 0, uC: new THREE.Vector2(0, -.04), uGlowA: new THREE.Vector3(.02, .15, .6) }); gl.run(bg.voidp, ctx.target);
    cam.position.set(Math.sin(t * .5) * .012, Math.cos(t * .4) * .008, ctx.camZ - .05 * E.outCubic(clamp(lt / 1.5))); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();

    // typing state
    const nCmd = clamp(Math.floor((t - 26.55) / .05) + 1, 0, CMD.length), tok = t >= this.tab, nAsk = clamp(Math.floor((t - 27.35) / .04) + 1, 0, ASK.length);
    const caret = ((t * 2.2) % 1) < .62 || nCmd < CMD.length;
    const ik = `${tok ? 1 : 0}|${tok ? nAsk : nCmd}|${caret ? 1 : 0}`;
    if (ik !== this.inKey) { this.inKey = ik; paintInput(this.inG, { token: tok, cmd: CMD.slice(0, nCmd), ask: ASK.slice(0, nAsk), caret }); this.inT.needsUpdate = true; }
    const press = Math.max(0, 1 - Math.abs(t - this.tab) / .09), sk = `${press.toFixed(1)}`; if (sk !== this.sgKey) { this.sgKey = sk; paintSuggest(this.sgG, press); this.sgT.needsUpdate = true; }

    const ek = E.outBack(clamp((lt - .1) / .5), 1.5), pump = beat.pulse('kick', t, .1, .6, .5);
    const sendK = E.outCubic(clamp((t - this.send) / .35));
    this.input.set({ x: 0, y: -.045 - .02 * sendK * 0, z: 0, rx: -.1, s: (.8 + .2 * ek) * (1 + .012 * pump), opacity: clamp((lt - .12) / .15) });
    const sgOp = clamp((t - 26.58) / .12) * (1 - sstep(this.tab + .04, this.tab + .22, t));
    this.sugg.set({ x: 0, y: .067 + .035 * (1 - E.outCubic(clamp((t - 26.58) / .25))) - sstep(this.tab, this.tab + .25, t) * .03, z: -.01, rx: -.1, s: .8 + .2 * ek, opacity: sgOp });
    // big Tab keycap: hovers above-right, slams down on the Tab press
    const kd = clamp((t - (this.tab - .55)) / .5), kp = t < this.tab ? 0 : Math.exp(-(t - this.tab) * 7);
    this.key.set({ x: .31, y: .14 + (1 - E.outExpo(kd)) * .12 - kp * .03, z: .12, rz: .1 * (1 - kd), s: mix(1.4, 1, E.outExpo(kd)) * (1 - .12 * kp), opacity: clamp(kd * 3) * (1 - sstep(this.tab + .28, this.tab + .6, t)) });
    this.sparks.update(t);

    // struck-out chips: SDK + REMOTE DEBUGGING
    const sx = [-.2, .2], sw = [fitEm(this.sdk, .2, .15), fitEm(this.dbg, .5, .09)];
    const bits = [[this.sdk, 27.55, sx[0], .15], [this.dbg, 27.8, sx[1], .09]];
    bits.forEach(([b, ts, x, em], i) => {
      const k = clamp((t - ts) / .3), strike = E.outExpo(clamp((t - ts - .12) / .22));
      const ex = Math.min(em, sw[i]); const widthW = b.width * ex;
      const out = 1 - sstep(this.T[1] + .0, this.T[1] + .25, t);
      b.place({ x, y: -.24, z: .05, em: ex, color: [1, 1, 1, .9], each: (n, g, o) => { o.a = E.outCubic(k) * out; o.soft = (1 - E.outCubic(k)) * .3; o.dy = -(1 - E.outCubic(k)) * .3; } });
      this.strike[i].set({ x, y: -.24 + ex * .35, z: .06, sx: (widthW + .03) / .3 * strike, opacity: strike * out });
    });
    blurIn(this.nothing, t, 28.0, this.T[1] + .2, { y: -.34, em: .03, color: [.72, .84, 1, 1], stagger: .012, dur: .4 });

    // headline
    slam(this.h1, t, this.T[0] + .03, this.T[1] - .02, { y: .33, em: fitEm(this.h1, .86), from: 2.0, outStyle: 'scale', outDur: .15, stagger: .014 });
    const t3 = beat.at(15, 2);
    slam(this.h2, t, this.T[1], t3 - .02, { y: .33, em: fitEm(this.h2, .88), from: 2.2, outStyle: 'scale', outDur: .15, stagger: .016 });
    slam(this.h3, t, t3, null, { y: .33, em: fitEm(this.h3, .7), from: 2.2, stagger: .02 });
    // agents named on the site slide in on 8th notes, bottom
    this.pills.forEach((p, i) => {
      const k = clamp((t - this.agentT[i]) / .35), e = E.outBack(k, 1.4);
      const row = i % 3, col = Math.floor(i / 3);
      p.set({ x: (row - 1) * .335 + (1 - e) * (col ? -.4 : .4) * 0, y: -.31 - col * .095 + (1 - e) * -.08, z: .02, s: .86 + .14 * e, opacity: E.outCubic(k) });
    });
    this.strike.forEach((s) => (s.group.visible = s.group.visible));
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
