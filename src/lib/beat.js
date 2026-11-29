// Beat-map helpers. Video time t (seconds) <-> musical grid, plus hit lists and audio envelopes.
// Grid: 128 BPM exactly -> beat 0.46875s, bar 1.875s, 16th 0.1171875s. D1 = bar 4 (7.5s), D2 = bar 20 (37.5s).
export class Beat {
  constructor(bm) {
    this.bm = bm;
    this.bar = bm.bar; this.beat = bm.beat; this.step = bm.bar / 16;
    this.kick = bm.kick; this.snare = bm.snare; this.hat = bm.hat; this.gate = bm.gate808 || [];
    this.envFps = bm.env_fps; this.envs = bm.env;
    this.D1 = bm.drops ? bm.drops[0].t : 0; this.D2 = bm.drops ? bm.drops[1].t : 0;
    this.voice = bm.voice || []; this.peaks = bm.peaks || []; this.t0 = bm.first_beat || 0;
  }
  // time helpers (all return seconds)
  B(n) { return n * this.bar; }          // n bars
  b(n) { return n * this.beat; }         // n beats
  s(n) { return n * this.step; }         // n sixteenths
  at(bar, beat = 0, step = 0) { return this.t0 + bar * this.bar + beat * this.beat + step * this.step; }

  // musical position at time t
  pos(t) {
    const bars = t / this.bar, bar = Math.floor(bars), inBar = (bars - bar);
    return { bar, beat: inBar * 4, step: inBar * 16, beatI: Math.floor(inBar * 4), stepI: Math.floor(inBar * 16) };
  }
  // phase 0..1 inside the current beat / bar / step (for continuous motion locked to the grid)
  phBeat(t) { const x = t / this.beat; return x - Math.floor(x); }
  phBar(t) { const x = t / this.bar; return x - Math.floor(x); }
  phStep(t) { const x = t / this.step; return x - Math.floor(x); }

  _lower(list, t) { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t < t) lo = m + 1; else hi = m; } return lo; }
  // decaying impulse train: sum of s*exp(-age/tau) over hits in the last `max` seconds. kind: 'kick'|'snare'|'hat'
  pulse(kind, t, tau = 0.12, max = 0.8, minS = 0) {
    const list = this[kind]; let i = this._lower(list, t + 1e-6) - 1, out = 0;
    for (; i >= 0; i--) { const e = list[i], age = t - e.t; if (age > max) break; if (e.s >= minS) out += e.s * Math.exp(-age / tau); }
    return out;
  }
  // most recent hit at/before t  (null if none)
  last(kind, t) { const list = this[kind]; const i = this._lower(list, t + 1e-6) - 1; return i >= 0 ? list[i] : null; }
  nextHit(kind, t) { const list = this[kind]; const i = this._lower(list, t); return i < list.length ? list[i] : null; }
  // time since last hit / count of hits in [a,b)
  since(kind, t) { const e = this.last(kind, t); return e ? t - e.t : 99; }
  count(kind, a, b) { const l = this[kind]; return this._lower(l, b) - this._lower(l, a); }
  hitsIn(kind, a, b) { const l = this[kind]; return l.slice(this._lower(l, a), this._lower(l, b)); }
  // is the 808 held at time t?
  gateOn(t) { for (const g of this.gate) if (t >= g.t0 && t <= g.t1) return true; return false; }
  // continuous audio envelope (0..~1): 'low' | 'mid' | 'hi' | 'rms'
  env(name, t) {
    const a = this.envs[name]; const x = t * this.envFps, i = Math.floor(x); if (i < 0) return a[0]; if (i >= a.length - 1) return a[a.length - 1];
    const f = x - i; return a[i] * (1 - f) + a[i + 1] * f;
  }
  // snap a grid time to the nearest detected hit of any kind within tol seconds (keeps visuals on the real transient)
  snap(t, kinds = ['kick', 'snare'], tol = 0.04) {
    let best = t, bd = tol;
    for (const k of kinds) { const l = this[k]; const i = this._lower(l, t); for (const j of [i - 1, i]) if (l[j] && Math.abs(l[j].t - t) < bd) { bd = Math.abs(l[j].t - t); best = l[j].t; } }
    return best;
  }
}
