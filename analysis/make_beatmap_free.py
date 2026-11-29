#!/usr/bin/env python3
"""
Generic beat/vocal map (no drop anchors) for the v2 cut.
usage: make_beatmap_free.py <analysis dir with track_mono.wav + analysis.json> <duration s>
writes <analysis dir>/beatmap.json  (t=0 is the start of the audio)
"""
import sys, json
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, find_peaks

AD, DUR = sys.argv[1], float(sys.argv[2])
A = json.load(open(f"{AD}/analysis.json"))
sr, x = wavfile.read(f"{AD}/track_mono.wav"); x = x.astype(np.float32) / 32768.0

def smooth(v, ms):
    n = max(1, int(sr * ms / 1000)); return np.convolve(v, np.ones(n) / n, mode="same")
def sos(kind, fc): return butter(4, fc, kind, fs=sr, output="sos")
def bpf(lo, hi): return butter(4, [lo, hi], "bp", fs=sr, output="sos")

env_low = smooth(np.abs(sosfiltfilt(sos("lp", 140), x)), 4)
env_mid = smooth(np.abs(sosfiltfilt(bpf(900, 5000), x)), 3)
env_hi = smooth(np.abs(sosfiltfilt(sos("hp", 6000), x)), 2)
env_voice = smooth(np.abs(sosfiltfilt(bpf(300, 3400), x)), 6)

def detect(env, thr_rel, min_gap_ms, rise_ms):
    k = int(sr * rise_ms / 1000)
    rise = np.maximum(0, env[k:] - env[:-k]); rise = np.concatenate([np.zeros(k), rise])
    thr = thr_rel * np.percentile(rise, 99.7)
    pk, _ = find_peaks(rise, height=thr, distance=int(sr * min_gap_ms / 1000))
    out = []
    for p in pk:
        top = env[p]; j = p
        while j > 0 and env[j] > .3 * top and p - j < int(sr * .03): j -= 1
        out.append((j / sr, float(rise[p])))
    return out
def norm(ev):
    if not ev: return []
    s = np.array([e[1] for e in ev]); m = np.percentile(s, 95)
    return [(t, float(min(1, v / m))) for t, v in ev]

kick = norm(detect(env_low, .30, 70, 14)); snare = norm(detect(env_mid, .28, 80, 8)); hat = norm(detect(env_hi, .22, 45, 5)); voice = norm(detect(env_voice, .20, 75, 10))
def pack(ev): return [dict(t=round(t, 4), s=round(s, 3)) for t, s in ev if t <= DUR + .3]

ENV_FPS = 240; n_env = int((DUR + .6) * ENV_FPS); tv = np.arange(n_env) / ENV_FPS
def sample(env, ms):
    n = int(sr * ms / 1000); c = np.convolve(env, np.ones(n) / n, mode="same"); return c[np.clip((tv * sr).astype(int), 0, len(c) - 1)]
def nrm(v): return np.clip(v / (np.percentile(v, 99.5) + 1e-9), 0, 1.2)
low_e, mid_e, hi_e, voi_e = nrm(sample(env_low, 20)), nrm(sample(env_mid, 20)), nrm(sample(env_hi, 12)), nrm(sample(env_voice, 30))
rms_e = nrm(sample(np.sqrt(smooth(x * x, 25)), 10))

# strongest energy transients (for hit design)
roll = np.convolve(rms_e, np.ones(10) / 10, mode="same")
d = np.maximum(0, roll[6:] - roll[:-6]); d = np.concatenate([np.zeros(6), d])
pk, _ = find_peaks(d, height=np.percentile(d, 98.5), distance=int(.35 * ENV_FPS))
peaks = sorted([(float(tv[i]), float(d[i])) for i in pk], key=lambda e: -e[1])[:14]

bm = dict(bpm=A["bpm"], beat=A["period"], bar=A["bar_len"], first_beat=A["first_beat"], duration=DUR, kick=pack(kick), snare=pack(snare), hat=pack(hat), voice=pack(voice),
          peaks=[dict(t=round(t, 3), s=round(s, 3)) for t, s in sorted(peaks)], env_fps=ENV_FPS,
          env=dict(low=[round(float(v), 3) for v in low_e], mid=[round(float(v), 3) for v in mid_e], hi=[round(float(v), 3) for v in hi_e], voice=[round(float(v), 3) for v in voi_e], rms=[round(float(v), 3) for v in rms_e]))
json.dump(bm, open(f"{AD}/beatmap.json", "w"))
print(f"bpm {bm['bpm']:.2f}  beat {bm['beat']*1000:.1f}ms  bar {bm['bar']:.3f}s  first beat {bm['first_beat']:.3f}s")
print("events: kick", len(kick), "snare", len(snare), "hat", len(hat), "voice", len(voice))
print("energy peaks (t, strength):", [(p['t'], p['s']) for p in bm['peaks']])
vo = [v for v in bm['voice'] if 11.4 <= v['t'] <= 23.2 and v['s'] >= .35]
print("voice onsets 11.4-23.2s (strong):", ' '.join(f"{v['t']:.2f}" for v in vo))
