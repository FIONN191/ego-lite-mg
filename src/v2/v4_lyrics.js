// v2 / V4 — result + lyrics (10.90–23.25s). The icon pops as a "result" tile (title + subtitle), then melts into a blurred full-frame backdrop of
// the glass-mark art. The lyric lines are ORIGINAL ego(lite) copy (not the song's lyrics), shown in the Apple-Music style: the active line is
// bright and highlights word by word on the vocal onsets, neighbouring lines are dim/blurred, and the plane drifts in 3D. Real product UI
// cut-outs slide in behind the type (the reference does this with props).
import { THREE, makeCanvas } from '../lib/gl.js';
import { Shot } from '../lib/timeline.js';
import { TextLayer } from '../lib/text.js';
import { Panel } from '../lib/panel.js';
import { paintInput, paintKey } from '../shots/s5_setup.js';
import { paintChip } from '../shots/s4_import.js';
import { drawEgoIcon } from './common.js';
import { fitEm, blurIn } from '../lib/kinetic.js';
import { E, clamp, mix, sstep, lin, rng } from '../lib/ease.js';

// the lyric lines live in src/v2/lyrics.json ({t,e,text,key}); \n in text = new row
const ACC = [.55, .8, 1];

export class V4Lyrics extends Shot {
  constructor() { super('lyrics', 10.9, 23.25); }
  async init(ctx) {
    const { gl, fontBold, fontMed, beat, events, assets, logo } = ctx;
    const LINES = await (await fetch('/src/v2/lyrics.json')).json(); this.LINES = LINES;
    this.scene = new THREE.Scene();
    this.L = new TextLayer(fontBold, 400); this.L.mesh.renderOrder = 500; this.Lm = new TextLayer(fontMed, 60); this.Lm.mesh.renderOrder = 500; this.scene.add(this.L.mesh); this.scene.add(this.Lm.mesh);

    // ---- lyric lines (wrapped into rows, sized like the reference: big, left aligned)
    this.lines = LINES.map((ln) => {
      const blk = this.L.add(ln.text, { align: 'left', lineHeight: 1.1 }), words = ln.text.split(/\s+/), rows = ln.text.split('\n');
      const map = {}; let w = 0; rows.forEach((r, li) => { for (let i = 0; i < r.length; i++) { map[li + ':' + i] = w; if (r[i] === ' ') w++; } w++; });
      const gw = blk.glyphs.map((g) => map[g.line + ':' + g.i]);
      const tot = words.reduce((q, x) => q + x.length + 1, 0); let cum = 0;
      const tw = words.map((x) => { let tt = ln.t + (ln.e - ln.t - .28) * (cum / tot); cum += x.length + 1;
        const near = beat.voice.filter((v) => v.s >= .3 && Math.abs(v.t - tt) < .09).sort((m, n) => Math.abs(m.t - tt) - Math.abs(n.t - tt))[0]; return near ? near.t : tt; });
      tw[0] = ln.t;
      const em = fitEm(blk, .8, .092);
      return { ...ln, blk, words, gw, tw, key: words.map((x) => ln.key.includes(x)), em, rows: rows.length, h: rows.length * 1.1 * em + .08 };
    });
    { let acc = 0; this.lines.forEach((l) => { l.c = acc + l.h / 2; acc += l.h; }); }

    // ---- result tile + backdrop (same art panel grows into the blurred backdrop)
    const ic = makeCanvas(1024, 1024); drawEgoIcon(ic, ctx.markPath);
    this.tile = new Panel({ tex: gl.tex(ic), w: .24, h: .24, radius: .055, shadow: true, blur: .05, shadowOpacity: .4, shadowCol: [0, .03, .2], order: 3 }); this.scene.add(this.tile.group);
    this.art = new Panel({ tex: assets.glass, w: .3, h: .3, radius: .035, shadow: true, blur: .05, shadowOpacity: .45, shadowCol: [0, .02, .15], order: 2 }); this.scene.add(this.art.group);
    this.wm = new Panel({ tex: logo.word, w: .17, h: .17 / logo.aspect.word, radius: 0, shadow: false, order: 8 }); this.scene.add(this.wm.group);
    this.sub = this.Lm.add('agent browser');

    // ---- product UI cut-outs behind the type
    const mk = (parent, o) => { const p = new Panel({ shadow: true, blur: .05, shadowOpacity: .45, shadowCol: [0, .02, .15], radius: .02, ...o }); parent.add(p.group); return p; };
    const grp = () => { const g = new THREE.Group(); this.scene.add(g); return g; };
    const S = [];
    { const g = grp(); S.push({ g, t0: 12.0, t1: 15.0, pos: [.2, .1, -.25], rot: [-.1, .3, .08], off: [.5, -.2], items: [{ p: mk(g, { tex: assets.apps, w: .86, h: .86 * (.86 * 1470) / 2370, uvRect: [0, 0, 1, .86], order: 10 }), x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }] }); }
    { const g = grp(); S.push({ g, t0: 15.0, t1: 18.25, pos: [.14, .1, -.3], rot: [-.14, -.26, -.05], off: [-.5, .1], items: [{ p: mk(g, { tex: assets.desk, w: 1.0, h: 1.0 * 2367 / 3936, radius: .018, order: 11 }), x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }] }); }
    { const g = grp(), ci = makeCanvas(1280, 200), ck = makeCanvas(256, 256); paintInput(ci.getContext('2d'), { token: true, cmd: '', ask: ' test the checkout', caret: false }); paintKey(ck);
      S.push({ g, t0: 18.25, t1: 19.9, pos: [.0, .12, -.2], rot: [-.1, .18, .0], off: [.4, .2], items: [{ p: mk(g, { tex: gl.tex(ci), w: .96, h: .96 * 200 / 1280, radius: 0, shadow: false, order: 12 }), x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, { p: mk(g, { tex: gl.tex(ck), w: .2, h: .2, radius: 0, shadow: false, order: 13 }), x: .34, y: .12, z: .05, rx: 0, ry: 0, rz: .1, s: 1 }] }); }
    { const g = grp(), it = []; ['bookmarks', 'passwords', 'cookies', 'history'].forEach((l, k) => { const c = makeCanvas(320, 108); paintChip(c, l, ['#f5b301', '#0880f7', '#e8742c', '#7c5cff'][k], k); it.push({ p: mk(g, { tex: gl.tex(c), w: .34, h: .34 * 108 / 320, radius: 0, shadow: false, order: 14 + k }), x: (k % 2 - .5) * .36, y: (Math.floor(k / 2) - .5) * -.17, z: 0, rx: 0, ry: 0, rz: (k - 1.5) * .09, s: 1 }); });
      S.push({ g, t0: 19.9, t1: 21.5, pos: [.0, .08, -.15], rot: [-.08, -.18, .0], off: [-.4, .2], items: it }); }
    { const g = grp(), it = []; [assets.stripe, assets.ga, assets.meta, assets.xacct, assets.checkout].forEach((tx, k) => { const asp = tx.userData.w / tx.userData.h; it.push({ p: mk(g, { tex: tx, w: .52, h: .52 / asp, radius: .014, order: 16 + k }), x: (k - 2) * .13, y: (k - 2) * -.07, z: k * .05, rx: -.08, ry: .12, rz: (k - 2) * .035, s: 1 }); });
      it.push({ p: mk(g, { tex: assets.safe, w: .5, h: .5 * (.86 * 1470) / 2370, uvRect: [0, 0, 1, .86], radius: .016, order: 24 }), x: .26, y: .16, z: .16, rx: -.04, ry: -.12, rz: -.05, s: 1 });
      S.push({ g, t0: 21.5, t1: 23.3, pos: [.08, .06, -.2], rot: [-.1, -.22, .0], off: [.5, .1], items: it }); }
    this.spr = S;

    // ---- fx on the track's real hits
    events.flash(10.9, .35, .3, [.85, .93, 1]); events.shock(10.9, .5, .5, .5, 1.0, .8); events.ca(10.9, .016, .25);
    [[13.058, .2], [16.954, .38], [18.296, .25], [19.5, .22], [21.517, .3]].forEach(([tt, a]) => { events.flash(tt, a, .3, [.75, .88, 1]); events.ca(tt, .012 + a * .02, .25); events.bloom(tt, a * 1.2, .3); events.shake(tt, .006 + a * .01, .25); });
    LINES.forEach((ln) => events.bloom(ln.t, .18, .35));
  }

  render(t, ctx) {
    const { gl, bg, cam, fx } = ctx, lt = t - 10.9;
    fx.bloomThr = .95; fx.bloomKnee = .4; fx.bloomGain = .36; fx.vig = .55; fx.grain = .05;
    fx.twirl = (.24 * Math.sin(t * .36) + .1 * Math.sin(t * .83 + 1)) * sstep(11.9, 12.8, t) * (1 - sstep(22.7, 23.2, t));
    bg.voidp.set({ uT: t, uPump: 0, uRing: 0, uC: new THREE.Vector2(0, 0), uBase: new THREE.Vector3(.004, .01, .045), uGlowA: new THREE.Vector3(.01, .05, .2), uGlowB: new THREE.Vector3(.02, .1, .4), uSpread: 6 }); gl.run(bg.voidp, ctx.target);
    // 3D drift: the whole lyric plane tilts/sways (camera orbit = plane tilt)
    const sway = E.inOutCubic(lin(11.6, 12.4, t));
    cam.position.set(.24 * Math.sin(t * .47) * sway, .15 * Math.cos(t * .39) * sway, ctx.camZ - .12 * sway); cam.rotation.set(0, 0, 0); cam.lookAt(0, 0, 0); cam.rotateZ(.025 * Math.sin(t * .31) * sway); cam.updateMatrixWorld();

    // --- result tile -> backdrop
    const pop = E.outBack(clamp((t - 10.95) / .32), 1.8), toArt = sstep(11.18, 11.34, t), grow = E.inOutCubic(lin(11.55, 12.05, t));
    this.tile.set({ x: 0, y: .03, z: .02, s: mix(.45, 1, pop), opacity: clamp((t - 10.95) / .05) * (1 - toArt), bias: (1 - clamp((t - 10.95) / .3)) * 3 });
    const aS = mix(1, 8.2, grow);
    this.art.set({ x: 0, y: mix(.03, 0, grow), z: 0, s: mix(.45, 1, pop) * aS, rz: t * .012 * grow, opacity: toArt, bias: 5.5 * grow, lum: mix(1, .34, grow), tint: [.015, .05, .22, .5 * grow], edge: 0 });
    const tw = sstep(11.25, 11.5, t) * (1 - sstep(11.58, 11.78, t));
    this.wm.set({ x: 0, y: -.185, z: .03, opacity: tw, bias: (1 - tw) * 3 }); blurIn(this.sub, t, 11.3, 11.75, { y: -.235, z: .03, em: .02, color: [.78, .86, 1, 1], stagger: .01, dur: .3 });

    // --- lyric lines (Apple-Music style): active line big + bright, 1 previous / 2 next lines dim & blurred, smooth scroll
    let a = -1; this.lines.forEach((ln, i) => { if (t >= ln.t) a = i; });
    const nextT = a >= 0 && a + 1 < this.lines.length ? this.lines[a + 1].t : 99;
    const aF = a < 0 ? -.7 + .7 * E.outCubic(lin(11.75, 12.02, t)) : a + E.inOutCubic(lin(nextT - .4, nextT + .02, t));
    const N = this.lines.length, iF = Math.floor(clamp(aF, 0, N - 1)), jF = Math.min(N - 1, iF + 1), fr = clamp(aF - iF, 0, 1);
    const cAct = aF < 0 ? this.lines[0].c + (-aF) * .25 : mix(this.lines[iF].c, this.lines[jF].c, fr);
    const yAct = .01, introA = sstep(11.9, 12.1, t) * (1 - sstep(22.95, 23.2, t));
    this.lines.forEach((ln, i) => {
      const d = i - aF, ad = Math.abs(d), vis = d < -1 ? clamp(1 - (-d - 1) * 2.4) : 1;
      if (ad > 2.3 || introA <= 0.001 || vis <= 0.001) { ln.blk.hide(); return; }
      const baseA = (1 - .6 * sstep(.12, 1.0, ad) - .2 * sstep(1.0, 2.1, ad)) * vis, soft = sstep(.15, 1.0, ad) * .22 + sstep(1.0, 2.2, ad) * .2;
      const isA = i === a, sc = 1 - .03 * Math.min(ad, 2), yc = yAct - (ln.c - cAct);
      const y0 = yc + ((ln.rows - 1) * 1.1 * ln.em * sc) / 2 - .34 * ln.em * sc;
      ln.blk.place({
        x: -.41, y: y0, z: 0, em: ln.em * sc, color: [1, 1, 1, 1], soft,
        each: (k, g, o) => {
          const w = ln.gw[k], sungT = clamp((t - ln.tw[w]) / .2), sung = isA ? sungT : (i < a ? 1 : 0);
          o.a = (isA ? mix(.42, 1, sungT) : baseA) * introA;
          if (isA) { const pk = Math.sin(Math.PI * clamp((t - ln.tw[w]) / .32)); o.glow = sungT > 0 && sungT < 1 ? .3 * (1 - sungT) : 0; o.s = 1 + .045 * pk; o.dy = .018 * pk; }
          if (ln.key[w] && (sung > .5 || i < a) && ad < 1.6) o.color = [mix(1, ACC[0], .35), mix(1, ACC[1], .35), 1, 1];
        },
      });
    });

    // --- UI cut-outs
    this.spr.forEach((sp, si) => {
      const u = clamp((t - sp.t0) / .55), v = clamp((t - sp.t1) / .35), e = E.outCubic(u), op = e * (1 - v), vis = op > .004;
      sp.g.visible = vis; if (!vis) return;
      sp.g.position.set(sp.pos[0] + .06 + (1 - e) * sp.off[0] * .5 + Math.sin(t * .6 + si) * .012, sp.pos[1] + .13 + (1 - e) * sp.off[1] * .5 + Math.cos(t * .5 + si) * .01, sp.pos[2]);
      sp.g.rotation.set(sp.rot[0] + (1 - e) * .2, sp.rot[1] + (1 - e) * .5 - v * .3, sp.rot[2]); sp.g.scale.setScalar((.88 + .12 * e + v * .06) * .86);
      sp.items.forEach((it) => it.p.set({ x: it.x, y: it.y, z: it.z, rx: it.rx, ry: it.ry, rz: it.rz, s: it.s, opacity: op * .7, bias: (1 - e) * 2.5 + v * 2 + 1.1, lum: .42, tint: [.02, .06, .24, .5] }));
    });
    this.L.flush(); this.Lm.flush();
    gl.renderer.setRenderTarget(ctx.target); gl.renderer.render(this.scene, cam);
  }
}
