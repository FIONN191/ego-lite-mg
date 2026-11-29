#!/usr/bin/env python3
"""Inspect a time range: per-beat energies + detected hit events on a 16th grid.
usage: inspect_segment.py <analysis dir> <t0> <t1>
"""
import sys, json
import numpy as np
from scipy.signal import find_peaks

AD, T0, T1 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
A = json.load(open(f"{AD}/analysis.json"))
E = np.load(f"{AD}/env_100fps.npz")
fps = 100.0 / 1.0  # 441 hop @ 44.1k
t = E["t"]
period, bar_len = A["period"], A["bar_len"]
bars = A["bars"]

def at(v, a, b):
    i, j = int(a * fps), int(b * fps)
    return float(np.mean(v[i:j])) if j > i else 0.0

print(f"BPM {A['bpm']:.3f} period {period*1000:.1f}ms bar {bar_len:.3f}s")
# per-beat table
beats = [b for b in A["beats"] if T0 - period <= b <= T1]
low = E["band_sub"] + E["band_bass"]
print("\n beat-time  bar.beat   low   mid   high  rms")
first_bar_t = bars[0]["t"]
for b in beats:
    bn = (b - first_bar_t) / bar_len
    bar_i = int(np.floor(bn + 1e-6)); beat_i = int(round((bn - bar_i) * 4)) % 4
    print(f" {b:8.3f}   {bar_i:3d}.{beat_i+1}   {at(low,b,b+period):6.2f} {at(E['band_mid'],b,b+period):6.2f} {at(E['band_high'],b,b+period):6.2f} {at(E['rms'],b,b+period):5.3f}")

# events
def peaks(env, thr, dist_ms):
    sel = (t >= T0) & (t <= T1)
    idx = np.where(sel)[0]
    p, _ = find_peaks(env[idx], height=thr, distance=int(dist_ms / 10))
    return t[idx][p], env[idx][p]
ks, kv = peaks(E["kick"], 0.9, 90)
ss, sv = peaks(E["snare"], 1.0, 90)
hs, hv = peaks(E["hat"], 1.2, 60)
print(f"\nkick events {len(ks)}, snare events {len(ss)}, hat events {len(hs)}")
def pos16(tt):
    bn = (tt - first_bar_t) / bar_len
    bar_i = int(np.floor(bn + 1e-6)); fr = (bn - bar_i) * 16
    return bar_i, fr
print("\nkick events  (bar, 16th-pos, strength):")
out = []
for a, v in zip(ks, kv):
    b, f = pos16(a); out.append(f"{a:7.3f}s b{b}:{f:5.2f} ({v:.1f})")
for i in range(0, len(out), 4): print("  " + " | ".join(out[i:i+4]))
print("\nsnare events:")
out = []
for a, v in zip(ss, sv):
    b, f = pos16(a); out.append(f"{a:7.3f}s b{b}:{f:5.2f} ({v:.1f})")
for i in range(0, len(out), 4): print("  " + " | ".join(out[i:i+4]))
