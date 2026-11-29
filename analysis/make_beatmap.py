#!/usr/bin/env python3
"""
Precise beat map for the chosen segment of the track.

Anchors: the two big drops (808 returns) are located from the low-passed envelope,
the local bar grid is fitted between them, then kick / snare / hat events are detected
at ~1 ms resolution and mapped onto the 16th-note grid.

usage: make_beatmap.py <analysis dir> <D1 approx> <D2 approx> <n_bars_pre> <n_bars_total>
writes: <analysis dir>/beatmap.json  (video-time based, t=0 is the start of the cut)
        <analysis dir>/drumtab.txt   (text drum tab, 16 steps per bar)
"""
import sys, json
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, find_peaks

AD = sys.argv[1]
D1a, D2a = float(sys.argv[2]), float(sys.argv[3])
PRE, TOTAL = int(sys.argv[4]), int(sys.argv[5])

sr, x = wavfile.read(f"{AD}/track_mono.wav")
x = x.astype(np.float32) / 32768.0

def sos(kind, fc):
    return butter(4, fc, kind, fs=sr, output="sos")

def smooth(v, ms):
    n = max(1, int(sr * ms / 1000))
    return np.convolve(v, np.ones(n) / n, mode="same")

low = sosfiltfilt(sos("lp", 140), x)
env_low = smooth(np.abs(low), 4)
mid = sosfiltfilt(butter(4, [900, 5000], "bp", fs=sr, output="sos"), x)
env_mid = smooth(np.abs(mid), 3)
hi = sosfiltfilt(sos("hp", 6000), x)
env_hi = smooth(np.abs(hi), 2)

def onset_time(env, t_guess, back=0.06, fwd=0.25, frac=0.28):
    """first time the envelope crosses frac*peak inside [t_guess-back, t_guess+fwd]"""
    a, b = int((t_guess - back) * sr), int((t_guess + fwd) * sr)
    seg = env[a:b]
    pk = seg.max()
    i = int(np.argmax(seg > frac * pk))
    return (a + i) / sr, float(pk)

D1, _ = onset_time(env_low, D1a, 0.15, 0.30)
D2, _ = onset_time(env_low, D2a, 0.15, 0.30)
bar_len = (D2 - D1) / 16.0
beat = bar_len / 4.0
bpm = 60.0 / beat
print(f"D1 {D1:.4f}s  D2 {D2:.4f}s  -> bar {bar_len:.5f}s  beat {beat*1000:.2f}ms  BPM {bpm:.3f}")

Ts = D1 - PRE * bar_len            # audio time that becomes video t=0
Te = Ts + TOTAL * bar_len
print(f"cut: audio {Ts:.4f}s -> {Te:.4f}s   ({TOTAL} bars = {TOTAL*bar_len:.3f}s)")

def to_pos16(t_audio):
    return (t_audio - Ts) / (bar_len / 16.0)       # 16th-note index from video start (float)

# ------------------------------------------------------------------ event detection (envelope rises)
def detect(env, thr_rel, min_gap_ms, lo_t, hi_t, rise_ms=12):
    a, b = int(lo_t * sr), int(hi_t * sr)
    seg = env[a:b]
    # rise = env now - env rise_ms ago
    k = int(sr * rise_ms / 1000)
    rise = np.maximum(0, seg[k:] - seg[:-k])
    rise = np.concatenate([np.zeros(k), rise])
    thr = thr_rel * np.percentile(rise, 99.8)
    pk, _ = find_peaks(rise, height=thr, distance=int(sr * min_gap_ms / 1000))
    out = []
    for p in pk:
        # walk back to onset start (where env was still <30% of the rise top)
        top = seg[p]
        j = p
        while j > 0 and seg[j] > 0.3 * top and p - j < int(sr * 0.03):
            j -= 1
        out.append(((a + j) / sr, float(rise[p])))
    return out

lo_t, hi_t = Ts - 0.3, Te + 0.3
kicks = detect(env_low, 0.30, 70, lo_t, hi_t, 14)
snares = detect(env_mid, 0.28, 80, lo_t, hi_t, 8)
hats = detect(env_hi, 0.22, 45, lo_t, hi_t, 5)

def norm_strength(ev):
    if not ev: return ev
    s = np.array([e[1] for e in ev]); m = np.percentile(s, 95)
    return [(t, float(min(1.0, v / m))) for (t, v) in ev]
kicks, snares, hats = norm_strength(kicks), norm_strength(snares), norm_strength(hats)

# ------------------------------------------------------------------ 808 gate (ON intervals)
g = env_low[int(lo_t * sr):int(hi_t * sr)]
thr_on = 0.18 * np.percentile(g, 99)
on = g > thr_on
# fill gaps < 25 ms
idx = np.where(np.diff(on.astype(int)) != 0)[0]
intervals = []
state = on[0]; start = 0 if state else None
for i in idx:
    if on[i + 1]:
        start = i + 1
    else:
        if start is not None: intervals.append((start, i + 1)); start = None
if start is not None: intervals.append((start, len(on)))
merged = []
for s, e in intervals:
    if merged and (s - merged[-1][1]) < sr * 0.03: merged[-1] = (merged[-1][0], e)
    else: merged.append((s, e))
gate = [((lo_t * sr + s) / sr, (lo_t * sr + e) / sr) for s, e in merged if (e - s) > sr * 0.04]

# ------------------------------------------------------------------ envelopes @240 Hz in video time
ENV_FPS = 240
n_env = int((TOTAL * bar_len + 0.6) * ENV_FPS)
tv = np.arange(n_env) / ENV_FPS
ta = Ts + tv
def sample(env, win_ms):
    n = int(sr * win_ms / 1000)
    c = np.convolve(env, np.ones(n) / n, mode="same")
    return c[np.clip((ta * sr).astype(int), 0, len(c) - 1)]
low_e = sample(env_low, 20); mid_e = sample(env_mid, 20); hi_e = sample(env_hi, 12)
full = np.abs(x)
rms_e = sample(np.sqrt(smooth(full * full, 25)), 10)
def nrm(v): return np.clip(v / np.percentile(v, 99.5), 0, 1.2)
low_e, mid_e, hi_e, rms_e = nrm(low_e), nrm(mid_e), nrm(hi_e), nrm(rms_e)

# ------------------------------------------------------------------ pack (video time)
def pack(ev):
    out = []
    for t, s in ev:
        if Ts - 0.05 <= t <= Te + 0.3:
            p = to_pos16(t)
            out.append(dict(t=round(t - Ts, 4), s=round(s, 3), p16=round(p, 3), bar=int(p // 16), step=round(p % 16, 2)))
    return out
K, S, H = pack(kicks), pack(snares), pack(hats)
G = [dict(t0=round(a - Ts, 4), t1=round(b - Ts, 4)) for a, b in gate if b > Ts - 0.1 and a < Te + 0.3]
print(f"events in cut: kick {len(K)}  snare {len(S)}  hat {len(H)}  808-gate intervals {len(G)}")

bm = dict(
    audio_start=round(Ts, 4), audio_end=round(Te, 4), bpm=round(bpm, 3), bar=round(bar_len, 5), beat=round(beat, 5),
    pre_bars=PRE, total_bars=TOTAL, duration=round(TOTAL * bar_len, 4),
    drops=[dict(name="D1", bar=PRE, t=round(PRE * bar_len, 4)), dict(name="D2", bar=PRE + 16, t=round((PRE + 16) * bar_len, 4))],
    kick=K, snare=S, hat=H, gate808=G,
    env_fps=ENV_FPS,
    env=dict(low=[round(float(v), 3) for v in low_e], mid=[round(float(v), 3) for v in mid_e],
             hi=[round(float(v), 3) for v in hi_e], rms=[round(float(v), 3) for v in rms_e]))
json.dump(bm, open(f"{AD}/beatmap.json", "w"))

# ------------------------------------------------------------------ drum tab
lines = []
lines.append(f"# BPM {bpm:.3f}  bar {bar_len:.4f}s  16th {bar_len/16*1000:.1f}ms   video t=0 = audio {Ts:.3f}s")
lines.append("# legend: K=kick/808 hit  S=snare/clap  h=hat  .=nothing   (lowercase k/s = weaker <0.5)   |  gate = 808 held")
def cell(evs, bar, step_i):
    best = None
    for e in evs:
        if e["bar"] == bar and abs(e["step"] - step_i) < 0.5:
            if best is None or e["s"] > best["s"]: best = e
    return best
def gate_on(bar, step_i):
    tt = (bar * 16 + step_i + 0.5) * bar_len / 16
    return any(g["t0"] <= tt <= g["t1"] for g in G)
for b in range(TOTAL):
    t0 = b * bar_len
    row_k = "".join(("K" if cell(K, b, i)["s"] >= 0.5 else "k") if cell(K, b, i) else "." for i in range(16))
    row_s = "".join(("S" if cell(S, b, i)["s"] >= 0.5 else "s") if cell(S, b, i) else "." for i in range(16))
    row_h = "".join("h" if cell(H, b, i) else "." for i in range(16))
    row_g = "".join("=" if gate_on(b, i) else "." for i in range(16))
    mark = "  <== D1" if b == PRE else ("  <== D2" if b == PRE + 16 else "")
    lines.append(f"bar {b:2d}  t={t0:6.2f}s  K {row_k}  S {row_s}  H {row_h}  G {row_g}{mark}")
open(f"{AD}/drumtab.txt", "w").write("\n".join(lines))
print("\n".join(lines))
