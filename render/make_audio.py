#!/usr/bin/env python3
"""
Audio mix for the ego(lite) MG:
  music  : No Pole, cut at the beat-map offset (bar-aligned, 52.5s) + a reverb tail after the final downbeat
  sfx    : procedurally synthesised (numpy) from the timeline the shots declare (out/sfx.json)
  master : soft clip + loudnorm (-14 LUFS, TP -1.5)

usage: make_audio.py <music.mp3> <beatmap.json> <sfx.json> <out.wav> [total_seconds=54.0]
"""
import sys, json, subprocess, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SRC, BM, SFX, OUT = sys.argv[1:5]
TOTAL = float(sys.argv[5]) if len(sys.argv) > 5 else 54.0
SR = 48000
rng = np.random.default_rng(1234)
bm = json.load(open(BM)); sfx = json.load(open(SFX))
CUT = bm["duration"]                      # 52.5

def ff_decode(src, start, dur):
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{start:.4f}", "-t", f"{dur:.4f}", "-i", src, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32).reshape(-1, 2).T.copy()

# ------------------------------------------------------------------ music
music = ff_decode(SRC, bm["audio_start"], CUT)
n_total = int(TOTAL * SR)
mix_music = np.zeros((2, n_total), dtype=np.float32)
n = music.shape[1]
fi = int(.04 * SR); fo = int(.02 * SR)
music[:, :fi] *= np.linspace(0, 1, fi)[None, :]
music[:, n - fo:] *= np.linspace(1, 0, fo)[None, :]
mix_music[:, :n] = music
# reverb tail of the last 0.45s of the music (fills the gap after the final downbeat)
last = music[:, n - int(.45 * SR):].copy()
irn = int(1.7 * SR); t = np.arange(irn) / SR
ir = rng.standard_normal((2, irn)) * np.exp(-t / .5)[None, :]
sos = butter(2, 5500, "lp", fs=SR, output="sos"); ir = sosfilt(sos, ir, axis=1)
ir /= np.abs(ir).max()
tail = np.stack([fftconvolve(last[c], ir[c])[: int(TOTAL * SR) - n] for c in range(2)])
tail *= .33 / (np.abs(tail).max() + 1e-9) * np.abs(last).max() * 1.2
fade = np.linspace(1, 0, tail.shape[1]) ** 1.5
mix_music[:, n:n + tail.shape[1]] += (tail * fade[None, :]).astype(np.float32)
music_peak = np.abs(mix_music).max()
mix_music *= 0.80 / max(music_peak, 1e-6)

# ------------------------------------------------------------------ synth helpers
def T(d): return np.arange(int(d * SR)) / SR
def env_exp(d, tau): return np.exp(-T(d) / tau)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], "bp", fs=SR, output="sos"), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, "hp", fs=SR, output="sos"), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, "lp", fs=SR, output="sos"), x)
def noise(d): return rng.standard_normal(int(d * SR))
def sine(f, d): return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, int(d * SR)) if np.ndim(f) else np.full(int(d * SR), f)) / SR)
def sweep(f0, f1, d, expo=True):
    t = T(d); k = t / d
    f = f0 * (f1 / f0) ** k if expo else f0 + (f1 - f0) * k
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def add(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def pan(x, p):                                     # p -1..1 constant-power
    a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)])

def s_tick(g, **k):  x = add(hp(noise(.012), 1800) * env_exp(.012, .002) * .8, sine(2400, .02) * env_exp(.02, .004) * .5); return pan(x * .38, rng.uniform(-.25, .25))
def s_key(g, **k):   f = 700 * rng.uniform(.9, 1.15); x = add(bp(noise(.02), 900, 4200) * env_exp(.02, .003), sine(f, .03) * env_exp(.03, .007) * .7); return pan(x * .30, rng.uniform(-.2, .2))
def s_click(g, **k):
    a = add(hp(noise(.008), 2000) * env_exp(.008, .0015), sine(1800, .012) * env_exp(.012, .003) * .6)
    b = add(hp(noise(.008), 1500) * env_exp(.008, .0015) * .6, sine(1300, .012) * env_exp(.012, .003) * .4)
    x = np.zeros(int(.07 * SR)); x[:len(a)] += a; x[int(.035 * SR):int(.035 * SR) + len(b)] += b; return pan(x * .4, 0)
def s_error(g, **k): d = .25; x = add(sweep(200, 105, d) * env_exp(d, .07), hp(noise(.01), 1500) * env_exp(.01, .002) * .5); return pan(x * .55, 0)
def s_riser(g, dur=3.0, **k):
    t = T(dur); k_ = t / dur
    nz = noise(dur); out = np.zeros_like(nz)
    for i in range(24):                              # swept band-pass via crossfaded fixed bands (cheap, smooth)
        c = 300 * (9000 / 300) ** ((i + .5) / 24)
        w = np.exp(-((np.log(c) - np.log(300 * (9000 / 300) ** k_.clip(0, 1))) ** 2) / (2 * .16 ** 2))
        out += bp(nz, c * .8, c * 1.25) * w
    out *= (k_ ** 2.2) * 1.6
    sw = sweep(220, 2600, dur) * (k_ ** 3) * .35
    x = out + sw
    return np.stack([x * .42, np.roll(x, 40) * .42])
def s_suck(g, **k):  d = .13; x = hp(noise(d), 3000) * np.linspace(0, 1, int(d * SR)) ** 2; return pan(x * .5, 0)
def s_boom(g, **k):
    d = 2.2; t = T(d)
    sub = np.sin(2 * np.pi * np.cumsum(36 + 30 * np.exp(-t / .09)) / SR) * np.exp(-t / .6)
    body = lp(noise(.5), 240) * env_exp(.5, .11)
    tr = hp(noise(.012), 800) * env_exp(.012, .003)
    x = np.zeros(int(d * SR)); x += sub * .95; x[:len(body)] += body * 1.1; x[:len(tr)] += tr * .5
    return pan(x, 0)
def s_shatter(g, **k):
    d = .9; x = hp(noise(d), 2500) * env_exp(d, .22) * .5
    for _ in range(60):
        t0 = rng.exponential(.18);
        if t0 > d - .05: continue
        f = rng.uniform(3000, 9500); c = sine(f, .012) * env_exp(.012, .003) * rng.uniform(.2, .7) * np.exp(-t0 / .35)
        i = int(t0 * SR); x[i:i + len(c)] += c
    return np.stack([x * .5, np.roll(x, 37) * .5])
def s_hit(g, **k):   d = .3; x = add(sweep(115, 52, d) * env_exp(d, .08), bp(noise(d), 700, 4200) * env_exp(d, .035) * .45); return pan(x * .55, 0)
def s_blip(g, p=0, **k):
    f = 520 * 2 ** ((p % 8) * 2 / 12); d = .12; x = np.sin(2 * np.pi * f * T(d)) * env_exp(d, .03) + .4 * np.sin(2 * np.pi * f * 2 * T(d)) * env_exp(d, .015)
    out = np.zeros(int(.3 * SR)); out[:len(x)] += x; out[int(.12 * SR):int(.12 * SR) + len(x)] += x * .3
    return pan(out * .22, rng.uniform(-.4, .4))
def s_whoosh(g, **k):
    d = .7; t = T(d); k_ = t / d; nz = noise(d); out = np.zeros_like(nz)
    for i in range(16):
        c = 300 * (5000 / 300) ** ((i + .5) / 16); w = np.exp(-((np.log(c) - np.log(300 * (5000 / 300) ** k_)) ** 2) / (2 * .3 ** 2)); out += bp(nz, c * .75, c * 1.3) * w
    out *= np.sin(np.pi * k_) ** 1.6 * 1.0
    return np.stack([out * .34, np.roll(out, 55) * .34])
def s_ding(g, p=0, **k):
    f = 660 * 2 ** ((p * 2) / 12); d = 1.4; t = T(d); x = 0
    for m, a, tau in [(1, 1, .55), (2.76, .5, .3), (5.4, .25, .15), (8.93, .1, .08)]: x = x + np.sin(2 * np.pi * f * m * t) * a * np.exp(-t / tau)
    return pan(x * .2, .1)
def s_crash(g, **k):
    d = 2.2; t = T(d); x = add(hp(noise(d), 4500) * np.exp(-t / .75), bp(noise(d), 2000, 4500) * np.exp(-t / .4) * .5)
    return np.stack([x * .26, np.roll(x, 61) * .26])
def s_shimmer(g, **k):
    d = 2.8; t = T(d); x = 0
    for i in range(10):
        f = rng.uniform(2200, 7200); x = x + np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (.6 + .4 * np.sin(2 * np.pi * rng.uniform(.5, 2) * t)) * rng.uniform(.5, 1) / 10
    x = x * np.exp(-t / 1.0) * (1 - np.exp(-t / .02))
    return np.stack([x * .5, np.roll(x, 77) * .5])

SYN = dict(tick=s_tick, key=s_key, click=s_click, error=s_error, riser=s_riser, suck=s_suck, boom=s_boom, shatter=s_shatter, hit=s_hit, blip=s_blip, whoosh=s_whoosh, ding=s_ding, crash=s_crash, shimmer=s_shimmer)
# per-kind trims so the sfx sit under the track
TRIM = dict(tick=.8, key=.8, click=.9, error=.7, riser=.8, suck=.7, boom=.55, shatter=.7, hit=.45, blip=.8, whoosh=.8, ding=.8, crash=.55, shimmer=.7)

bus = np.zeros((2, n_total), dtype=np.float32)
count = 0
for e in sfx:
    f = SYN.get(e["kind"]);
    if f is None: continue
    kw = dict(p=e.get("p", 0))
    if e["kind"] == "riser": kw["dur"] = e.get("dur", 3.0)
    x = f(e.get("g", 1), **kw) * e.get("g", 1) * TRIM.get(e["kind"], .8)
    i = int(e["t"] * SR); j = min(n_total, i + x.shape[1])
    if i < 0 or i >= n_total: continue
    bus[:, i:j] += x[:, : j - i]; count += 1
print("sfx events mixed:", count)

mix = mix_music + bus * 0.9
# gentle glue: soft clip
mix = np.tanh(mix * 1.05) / np.tanh(1.05)
tmp = OUT.replace(".wav", "_raw.wav")
import scipy.io.wavfile as wf
wf.write(tmp, SR, (np.clip(mix.T, -1, 1) * 32767).astype(np.int16))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=out:st=%.3f:d=0.35" % (TOTAL - .35), "-ar", str(SR), "-ac", "2", OUT], check=True)
print("wrote", OUT)
