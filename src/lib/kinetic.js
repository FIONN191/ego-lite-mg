// Kinetic-type helpers built on TextBlock.place(): every function is a pure function of time.
import { E, clamp, mix, lin } from './ease.js';

export const fitEm = (block, targetWidth, maxEm = .17) => Math.min(maxEm, targetWidth / Math.max(.001, block.width));

/**
 * "slam": letters drop in from a big scale with blur, staggered; optional exit (t1) that blows letters out.
 * returns false when fully hidden (caller can skip work).
 */
export function slam(block, t, t0, t1, o = {}) {
  const { x = 0, y = 0, z = 0, em = .1, color = [1, 1, 1, 1], stagger = .016, from = 1.9, soft = .38, rise = .06, dur = .34, outDur = .16, outDir = 1, glow = 0, rot = 0, outStyle = 'up', fill = 1, outline = 0 } = o;
  if (t < t0 - .01 || (t1 !== null && t1 !== undefined && t > t1 + outDur + stagger * block.glyphs.length + .05)) { block.hide(); return false; }
  const n = block.glyphs.length;
  block.place({
    x, y, z, em, color, rot, glow, fill, outline,
    each: (i, g, p) => {
      const k = clamp((t - t0 - i * stagger) / dur), e = E.outExpo(k);
      p.a = clamp(k * 5); p.s = mix(from, 1, e); p.soft = (1 - e) * soft; p.dy = (1 - e) * rise * 6;
      p.dz = (1 - e) * .0;
      if (t1 !== null && t1 !== undefined) {
        const ko = clamp((t - t1 - i * stagger * .6) / outDur), eo = E.inCubic(ko);
        p.a *= 1 - eo;
        if (outStyle === 'up') { p.dy += eo * .55 * outDir; p.soft += eo * .3; }
        else if (outStyle === 'scale') { p.s *= 1 + eo * 1.4; p.soft += eo * .4; }
        else if (outStyle === 'split') { p.dx += (i - n / 2) * eo * .05; p.soft += eo * .25; }
      }
    },
  });
  return true;
}

/** soft blur-in reveal (silky, like the reference): letters fade from blur, slight rise, staggered left->right */
export function blurIn(block, t, t0, t1, o = {}) {
  const { x = 0, y = 0, z = 0, em = .05, color = [1, 1, 1, 1], stagger = .02, dur = .5, soft = .5, rise = .02, outDur = .25, align = 0 } = o;
  if (t < t0 - .01 || (t1 !== null && t1 !== undefined && t > t1 + outDur + .2)) { block.hide(); return false; }
  block.place({
    x, y, z, em, color,
    each: (i, g, p) => {
      const k = clamp((t - t0 - i * stagger) / dur), e = E.outCubic(k);
      p.a = e; p.soft = (1 - e) * soft; p.dy = -(1 - e) * rise * 8;
      if (t1 !== null && t1 !== undefined) { const ko = clamp((t - t1 - i * stagger * .5) / outDur); p.a *= 1 - E.inQuad(ko); p.soft += ko * .35; p.dy += ko * .02 * 8; }
    },
  });
  return true;
}

/** pure alpha/soft pop with an overshoot scale (for numbers & short labels) */
export function pop(block, t, t0, t1, o = {}) {
  const { x = 0, y = 0, z = 0, em = .1, color = [1, 1, 1, 1], dur = .28, from = .6, glow = 0, outline = 0, fill = 1, soft = .25, rot = 0 } = o;
  if (t < t0 - .01 || (t1 !== null && t1 !== undefined && t > t1 + .25)) { block.hide(); return false; }
  const k = clamp((t - t0) / dur), e = E.outBack(k, 2.2);
  let a = clamp(k * 4), s = mix(from, 1, e), sf = (1 - clamp(k * 1.5)) * soft;
  if (t1 !== null && t1 !== undefined) { const ko = clamp((t - t1) / .2); a *= 1 - ko; sf += ko * .3; s *= 1 + ko * .15; }
  block.place({ x, y, z, em: em * s, color, glow, outline, fill, soft: sf, rot, each: (i, g, p) => { p.a = a; } });
  return true;
}
