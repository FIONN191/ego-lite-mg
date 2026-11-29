#!/usr/bin/env python3
"""
Beat-map / section analysis for the Ego Lite MG video.
numpy + scipy + matplotlib only (no librosa).

usage: analyze_audio.py <audio file> <out dir>

outputs (in out dir):
  track_mono.wav      44.1k mono decode
  analysis.json       tempo, beat grid, downbeats, per-bar features, candidate segments
  env_100fps.npz      per-10ms envelopes (rms, bands, onset strengths)
  overview.png        spectrogram + curves + beat grid + candidates
"""
import sys, os, json, subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks, medfilt

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SR, HOP, NFFT = 44100, 441, 2048          # 10 ms hop -> 100 fps
FPS = SR / HOP

wav = os.path.join(OUT, "track_mono.wav")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", SRC, "-ac", "1", "-ar", str(SR), "-f", "wav", wav], check=True)
sr, x = wavfile.read(wav)
x = x.astype(np.float32) / 32768.0
dur = len(x) / SR
print(f"duration {dur:.2f}s  samples {len(x)}")

# ---------------------------------------------------------------- STFT (chunked)
win = np.hanning(NFFT).astype(np.float32)
nfr = 1 + (len(x) - NFFT) // HOP
freqs = np.fft.rfftfreq(NFFT, 1 / SR)
mag = np.empty((nfr, NFFT // 2 + 1), dtype=np.float32)
CH = 2000
for a in range(0, nfr, CH):
    b = min(nfr, a + CH)
    idx = np.arange(NFFT)[None, :] + HOP * np.arange(a, b)[:, None]
    mag[a:b] = np.abs(np.fft.rfft(x[idx] * win, axis=1)).astype(np.float32)
t_fr = (np.arange(nfr) * HOP + NFFT / 2) / SR            # frame centre times

BANDS = {"sub": (20, 60), "bass": (60, 150), "lowmid": (150, 500), "mid": (500, 2000), "high": (2000, 6000), "air": (6000, 16000)}
def band_idx(lo, hi):
    return np.where((freqs >= lo) & (freqs < hi))[0]
bidx = {k: band_idx(*v) for k, v in BANDS.items()}
bandE = {k: np.sqrt(np.mean(mag[:, i] ** 2, axis=1)) for k, i in bidx.items()}

# overall rms (time domain, same hop)
rms = np.sqrt(np.convolve(x * x, np.ones(NFFT) / NFFT, mode="same"))[(np.arange(nfr) * HOP + NFFT // 2)]

# ---------------------------------------------------------------- onset strength
logm = np.log1p(200.0 * mag)
flux_all = np.maximum(0, np.diff(logm, axis=0, prepend=logm[:1])).sum(axis=1)
def band_flux(k):
    i = bidx[k]
    return np.maximum(0, np.diff(logm[:, i], axis=0, prepend=logm[:1, i])).sum(axis=1)
flux = {k: band_flux(k) for k in BANDS}
def norm(v):
    v = v - np.median(v)
    v = np.maximum(v, 0)
    return v / (np.percentile(v, 99.5) + 1e-9)
onset = norm(flux_all)
kick_on = norm(flux["sub"] + flux["bass"])
snare_on = norm(flux["mid"] + 0.5 * flux["high"])
hat_on = norm(flux["high"] + flux["air"])

# ---------------------------------------------------------------- tempo (fine, global)
def tempo_scan(env, lo=60.0, hi=190.0, step=0.02):
    t = np.arange(len(env)) / FPS
    env = env - env.mean()
    bpms = np.arange(lo, hi, step)
    sc = np.zeros(len(bpms)); ph = np.zeros(len(bpms))
    for i, b in enumerate(bpms):
        f = b / 60.0
        z = 0
        for h, w in ((1, 1.0), (2, 0.6), (4, 0.35)):
            z += w * np.sum(env * np.exp(-2j * np.pi * f * h * t))
        sc[i] = np.abs(z); ph[i] = np.angle(z)
    return bpms, sc, ph

bpms, sc, ph = tempo_scan(0.6 * kick_on + 0.8 * snare_on + 0.3 * hat_on)
pk, _ = find_peaks(sc, distance=int(1.0 / 0.02))
order = pk[np.argsort(sc[pk])[::-1]][:8]
print("tempo candidates (bpm, score):")
for i in order:
    print(f"   {bpms[i]:8.2f}   {sc[i]:.1f}")

# Prefer the strongest peak inside a musically sensible window (but report all)
best = None
for i in order:
    if 70 <= bpms[i] <= 180:
        best = i; break
if best is None: best = order[0]
BPM = float(bpms[best])
period = 60.0 / BPM
# phase of fundamental -> first beat time
f = BPM / 60.0
tt = np.arange(len(kick_on)) / FPS
env_b = 0.6 * kick_on + 0.8 * snare_on + 0.3 * hat_on
z = np.sum((env_b - env_b.mean()) * np.exp(-2j * np.pi * f * tt))
phase = (-np.angle(z)) / (2 * np.pi) * period      # time of beat k=0 (mod period)
phase = phase % period
print(f"chosen BPM {BPM:.2f}  period {period*1000:.1f} ms  first beat ~{phase:.3f}s")

# refine beat grid locally by snapping to onset peaks inside +-35ms (robust to swing / drift)
nbeats = int((dur - phase) / period) + 1
grid = phase + period * np.arange(nbeats)
def snap(tg, env, rad=0.035):
    i0 = int(round(tg * FPS)); r = int(rad * FPS)
    lo, hi = max(0, i0 - r), min(len(env), i0 + r + 1)
    if hi <= lo: return tg, 0.0
    j = lo + int(np.argmax(env[lo:hi]))
    return j / FPS, float(env[j])
beat_str = np.array([snap(g, onset)[1] for g in grid])

# drift check across track (median offset per 20 s)
offs = np.array([snap(g, onset)[0] - g for g in grid])
print("grid drift (median offset, ms) per 30s block:",
      [round(float(np.median(offs[(grid >= s) & (grid < s + 30)])) * 1000, 1) for s in np.arange(0, dur, 30) if np.any((grid >= s) & (grid < s + 30))])

# ---------------------------------------------------------------- downbeat phase (bar = 4 beats)
def phase_scores(env, grid, nb=4):
    vals = np.array([snap(g, env, 0.03)[1] for g in grid])
    return np.array([vals[p::nb].sum() for p in range(nb)])
kscore = phase_scores(kick_on, grid)
sscore = phase_scores(snare_on, grid)
print("kick per beat-phase :", np.round(kscore / kscore.sum(), 3))
print("snare per beat-phase:", np.round(sscore / sscore.sum(), 3))
DOWN = int(np.argmax(kscore))
bar_len = 4 * period
bars_t = grid[DOWN::4]
print(f"downbeat phase {DOWN}  -> {len(bars_t)} bars of {bar_len:.3f}s")

# ---------------------------------------------------------------- per-bar features
def seg_mean(v, a, b):
    i, j = int(a * FPS), int(b * FPS)
    return float(np.mean(v[i:j])) if j > i else 0.0
bars = []
for n, a in enumerate(bars_t):
    b = a + bar_len
    if b > dur: break
    bars.append(dict(n=n, t=float(a),
        rms=seg_mean(rms, a, b),
        sub=seg_mean(bandE["sub"], a, b), bass=seg_mean(bandE["bass"], a, b),
        mid=seg_mean(bandE["mid"], a, b), high=seg_mean(bandE["high"], a, b), air=seg_mean(bandE["air"], a, b),
        onset=seg_mean(onset, a, b), kick=seg_mean(kick_on, a, b), snare=seg_mean(snare_on, a, b), hat=seg_mean(hat_on, a, b)))
def col(k): return np.array([b[k] for b in bars])
lowE = col("sub") + col("bass")
tot = col("rms")
print(f"\n{len(bars)} bars. per-bar summary (bar#, time, rms, lowE, onset):")
for b in bars[::4]:
    print(f"  bar {b['n']:3d}  {b['t']:7.2f}s  rms {b['rms']:.3f}  low {b['sub']+b['bass']:.2f}  onset {b['onset']:.2f}")

# ---------------------------------------------------------------- novelty + "drop" detection
feat = np.stack([col("rms") / col("rms").max(), (col("sub") + col("bass")) / (col("sub") + col("bass")).max(),
                 col("mid") / col("mid").max(), col("high") / col("high").max(), col("onset") / col("onset").max()], 1)
def novelty(F, L=4):
    n = len(F); nv = np.zeros(n)
    for i in range(L, n - L):
        a, b = F[i - L:i].mean(0), F[i:i + L].mean(0)
        nv[i] = np.linalg.norm(b - a)
    return nv
nov = novelty(feat)
# drop score: jump of low-end + rms on this bar vs mean of previous 2 bars
drop = np.zeros(len(bars))
for i in range(2, len(bars)):
    prev_low = lowE[i - 2:i].mean(); prev_rms = tot[i - 2:i].mean()
    drop[i] = (lowE[i] - prev_low) / (prev_low + 1e-6) * 0.6 + (tot[i] - prev_rms) / (prev_rms + 1e-6) * 0.4

# ---------------------------------------------------------------- candidate segments (bar aligned)
cands = []
for L_bars in sorted({max(8, int(round(30 / bar_len / 4)) * 4), max(8, int(round(40 / bar_len / 4)) * 4),
                      max(8, int(round(50 / bar_len / 4)) * 4), max(8, int(round(58 / bar_len / 4)) * 4)}):
    d = L_bars * bar_len
    if not (24 <= d <= 64): continue
    for s in range(0, len(bars) - L_bars):
        e = s + L_bars
        loud = float(np.mean(tot[s:e]) / tot.max())
        low = float(np.mean(lowE[s:e]) / lowE.max())
        dens = float(np.mean(col("onset")[s:e]))
        peak_drop = float(np.max(drop[s:e]))
        # peak in the 2nd half (we want the climax late in the cut)
        mid = s + L_bars // 2
        late = float(np.max(lowE[mid:e]) / lowE.max())
        # "arc": quiet-ish start -> loud later gives room for a build + drop
        arc = float(np.mean(tot[mid:e]) / (np.mean(tot[s:mid]) + 1e-6))
        score = 1.0 * loud + 0.9 * low + 0.6 * dens + 0.5 * max(0, peak_drop) + 0.3 * late + 0.15 * min(arc, 2)
        cands.append(dict(start_bar=s, bars=L_bars, t0=float(bars[s]["t"]), dur=float(d), score=score,
                          loud=loud, low=low, dens=dens, drop=peak_drop, arc=arc))
cands.sort(key=lambda c: -c["score"])
# de-duplicate overlapping
chosen = []
for c in cands:
    if all(abs(c["t0"] - o["t0"]) > 12 for o in chosen):
        chosen.append(c)
    if len(chosen) >= 8: break
print("\ntop candidate segments (bar-aligned):")
for c in chosen:
    print(f"  t0 {c['t0']:7.2f}s  len {c['dur']:5.1f}s ({c['bars']} bars)  score {c['score']:.2f}  loud {c['loud']:.2f} low {c['low']:.2f} dens {c['dens']:.2f} drop {c['drop']:.2f} arc {c['arc']:.2f}")

# strongest single drops
top_drops = np.argsort(drop)[::-1][:8]
print("\nbiggest drops (bar start s, drop score, rms, lowE):")
for i in sorted(top_drops):
    print(f"  bar {i:3d}  {bars[i]['t']:7.2f}s  drop {drop[i]:+.2f}  rms {tot[i]:.3f}  low {lowE[i]:.2f}")

# ---------------------------------------------------------------- save
np.savez_compressed(os.path.join(OUT, "env_100fps.npz"),
    t=t_fr, rms=rms, onset=onset, kick=kick_on, snare=snare_on, hat=hat_on,
    **{f"band_{k}": v for k, v in bandE.items()})
res = dict(src=os.path.basename(SRC), duration=float(dur), bpm=BPM, period=float(period), first_beat=float(phase),
           downbeat_phase=DOWN, bar_len=float(bar_len),
           beats=[float(g) for g in grid], beat_strength=[float(v) for v in beat_str],
           bars=bars, novelty=[float(v) for v in nov], drop=[float(v) for v in drop], candidates=chosen)
json.dump(res, open(os.path.join(OUT, "analysis.json"), "w"))

# ---------------------------------------------------------------- plot
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
fig, ax = plt.subplots(4, 1, figsize=(24, 13), sharex=True, gridspec_kw=dict(height_ratios=[3, 1.2, 1.2, 1]))
S = 20 * np.log10(mag.T[:300] + 1e-6)     # up to ~6.4 kHz
ax[0].imshow(S, origin="lower", aspect="auto", extent=[0, dur, 0, 6400], cmap="magma", vmin=S.max() - 80, vmax=S.max() - 10)
ax[0].set_ylabel("Hz"); ax[0].set_title(f"{os.path.basename(SRC)}   BPM {BPM:.2f}  bar {bar_len:.2f}s")
for k, b in enumerate(bars_t):
    ax[0].axvline(b, color="cyan", lw=0.4, alpha=0.5)
for c in chosen[:4]:
    ax[0].axvspan(c["t0"], c["t0"] + c["dur"], color="lime", alpha=0.10)
ax[1].plot(t_fr, rms / rms.max(), lw=0.7, label="rms"); ax[1].plot(t_fr, (bandE["sub"] + bandE["bass"]) / (bandE["sub"] + bandE["bass"]).max(), lw=0.7, label="sub+bass")
ax[1].legend(loc="upper right"); ax[1].set_ylabel("level")
ax[2].plot(t_fr, kick_on, lw=0.5, label="kick"); ax[2].plot(t_fr, snare_on, lw=0.5, label="snare", alpha=0.7); ax[2].legend(loc="upper right"); ax[2].set_ylabel("onsets")
ax[3].bar([b["t"] for b in bars], drop[:len(bars)], width=bar_len * 0.9, color="orange"); ax[3].set_ylabel("drop score"); ax[3].set_xlabel("s")
ax[3].set_xticks(np.arange(0, dur, 10))
plt.tight_layout(); plt.savefig(os.path.join(OUT, "overview.png"), dpi=70)
print("\nwrote", os.path.join(OUT, "overview.png"))
