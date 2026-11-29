// FX events: stateless, absolute-time impulses (flash, shockwave, shake, chromatic split, glitch, zoom pump...).
// Every shot registers its hits here once; the pipeline evaluates them at any t (seek-safe, motion-blur friendly).
import { THREE } from './gl.js';
import { noise1 } from './ease.js';

export function baseFx() {
  return {
    ca: 0.0012, caDir: [0, 0], zoom: 0, zoomC: [.5, .5], shake: [0, 0], glitch: 0, glitchSeed: 0, shocks: [],
    bloomGain: .5, bloomThr: .85, bloomKnee: .5, bloomSpread: 1, flash: [1, 1, 1, 0], vig: .35, expo: 1, sat: 1, pix: 0, barrel: 0, tint: [1, 1, 1], grain: .045, twirl: 0,
  };
}

export class FxEvents {
  constructor() { this.list = []; }
  add(e) { this.list.push({ dur: .4, amp: 1, ...e }); return this; }
  flash(t, amp = 1, dur = .3, col = [1, 1, 1], pow = 2.2) { return this.add({ t, kind: 'flash', amp, dur, col, pow }); }
  shock(t, x = .5, y = .5, amp = 1, dur = 1.1, speed = .9) { return this.add({ t, kind: 'shock', amp, dur, x, y, speed }); }
  shake(t, amp = .01, dur = .3, freq = 38) { return this.add({ t, kind: 'shake', amp, dur, freq }); }
  ca(t, amp = .01, dur = .25) { return this.add({ t, kind: 'ca', amp, dur }); }
  zoom(t, amp = .12, dur = .3, c = [.5, .5]) { return this.add({ t, kind: 'zoom', amp, dur, c }); }
  glitch(t, amp = 1, dur = .2) { return this.add({ t, kind: 'glitch', amp, dur }); }
  bloom(t, amp = .5, dur = .3) { return this.add({ t, kind: 'bloom', amp, dur }); }
  expo(t, amp = .3, dur = .2) { return this.add({ t, kind: 'expo', amp, dur }); }

  apply(t, fx) {
    const shocks = [];
    for (const e of this.list) {
      const age = t - e.t; if (age < 0 || age > e.dur) continue;
      const k = age / e.dur, d = 1 - k;
      switch (e.kind) {
        case 'flash': fx.flash[0] = e.col[0]; fx.flash[1] = e.col[1]; fx.flash[2] = e.col[2]; fx.flash[3] += e.amp * Math.pow(d, e.pow); break;
        case 'shock': shocks.push([e.x, e.y, e.speed * age, e.amp * Math.pow(d, 1.3)]); break;
        case 'shake': { const a = e.amp * d * d; fx.shake[0] += noise1(age * e.freq, 1) * a; fx.shake[1] += noise1(age * e.freq, 2) * a; break; }
        case 'ca': fx.ca += e.amp * d * d; break;
        case 'zoom': fx.zoom += e.amp * d * d; fx.zoomC = e.c; break;
        case 'glitch': fx.glitch = Math.max(fx.glitch, e.amp * d); fx.glitchSeed = Math.floor(age * 30) + Math.floor(e.t * 7); break;
        case 'bloom': fx.bloomGain += e.amp * d; break;
        case 'expo': fx.expo += e.amp * d * d; break;
      }
    }
    shocks.sort((a, b) => b[3] - a[3]); fx.shocks = shocks.slice(0, 4);
    return fx;
  }
}

export function applyFxToComposite(pass, fx, tex, bloomTex, time, size) {
  const u = pass.u;
  const V = THREE.Vector4;
  const arr = u.uShock.value;
  for (let i = 0; i < 4; i++) { const s = fx.shocks[i]; if (s) arr[i].set(s[0], s[1], s[2], s[3]); else arr[i].set(0, 0, 0, 0); }
  pass.set({ tScene: tex, tBloom: bloomTex, uRes: new THREE.Vector2(size, size), uTime: time, uCA: fx.ca, uCAdir: new THREE.Vector2(...fx.caDir), uZoom: Math.min(fx.zoom, .6), uZoomC: new THREE.Vector2(...fx.zoomC),
    uShake: new THREE.Vector2(...fx.shake), uGlitch: Math.min(fx.glitch, 1), uSeed: fx.glitchSeed, uShockW: .028, uBloomGain: fx.bloomGain, uFlash: new V(fx.flash[0], fx.flash[1], fx.flash[2], Math.min(fx.flash[3], 1.5)),
    uVig: fx.vig, uExposure: fx.expo, uSat: fx.sat, uPix: fx.pix, uBarrel: fx.barrel, uTwirl: fx.twirl || 0, uTint: new THREE.Vector3(...fx.tint) });
}
