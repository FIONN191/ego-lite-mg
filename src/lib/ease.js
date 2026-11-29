// Easing, interpolation and a tiny seeded RNG. Everything is a pure function of time.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const lin = (a, b, x) => clamp((x - a) / (b - a));                 // progress 0..1 of x inside [a,b]
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const fract = (x) => x - Math.floor(x);

export const E = {
  linear: (x) => x,
  inQuad: (x) => x * x, outQuad: (x) => 1 - (1 - x) * (1 - x),
  inOutQuad: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  inCubic: (x) => x * x * x, outCubic: (x) => 1 - Math.pow(1 - x, 3),
  inOutCubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  outQuart: (x) => 1 - Math.pow(1 - x, 4), inQuart: (x) => x * x * x * x,
  outQuint: (x) => 1 - Math.pow(1 - x, 5), inQuint: (x) => x ** 5,
  outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  inExpo: (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10)),
  inOutExpo: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2),
  outBack: (x, s = 1.70158) => { x -= 1; return x * x * ((s + 1) * x + s) + 1; },
  inBack: (x, s = 1.70158) => x * x * ((s + 1) * x - s),
  outCirc: (x) => Math.sqrt(1 - Math.pow(x - 1, 2)),
  // critically-underdamped spring approaching 1 (nice for UI pops)
  spring: (x, damp = 7, freq = 14) => (x <= 0 ? 0 : x >= 4 ? 1 : 1 - Math.exp(-damp * x) * Math.cos(freq * x)),
  // smooth "silk" curve: slow-in, long fluid tail (used for camera moves)
  silk: (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); },
};

export function rng(seed) {                                              // mulberry32
  let a = seed >>> 0;
  return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// smooth 1D value noise for camera drift / handheld wobble
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, h = (n) => fract(Math.sin((n + seed * 17.13) * 127.1) * 43758.5453);
  const u = f * f * (3 - 2 * f); return mix(h(i), h(i + 1), u) * 2 - 1;
}
export const lerpArr = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// piecewise keyframe track: keys = [[t, v], ...] (v number or array) with eased segments
export function track(keys, ease = E.inOutCubic) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, a] = keys[i], [t1, b] = keys[i + 1];
      if (t <= t1) {
        const k = ease(lin(t0, t1, t));
        return Array.isArray(a) ? a.map((v, j) => v + (b[j] - v) * k) : a + (b - a) * k;
      }
    }
    return keys[keys.length - 1][1];
  };
}
