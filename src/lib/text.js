// SDF typography: Mona Sans glyphs baked into a signed-distance atlas, drawn as instanced quads.
// Result: razor-sharp text at any scale/angle, per-letter 3D motion, blur-in (softness), outline & glow in one shader.
import { THREE } from './gl.js';

const INF = 1e20;
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const dx = q - v[k]; d[q] = dx * dx + f[v[k]]; }
}
function edt2d(g, w, h) {
  const m = Math.max(w, h), f = new Float32Array(m), d = new Float32Array(m), v = new Int32Array(m), z = new Float32Array(m + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
}

export const DEFAULT_CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?\'"()[]{}<>/\\|-_+=*&^%$#@~`–—·•’“”×→✓∞…';

export async function buildSDFFont({ family = 'Mona Sans', weight = 800, size = 240, spread = 44, chars = DEFAULT_CHARS }) {
  const fontStr = `${weight} ${size}px "${family}"`;
  await document.fonts.load(fontStr, chars);
  const mc = document.createElement('canvas').getContext('2d'); mc.font = fontStr;
  const cellH = Math.ceil(size * 1.32 + 2 * spread), base = Math.ceil(spread + size * 1.0);
  const uniq = [...new Set(chars)];
  const AW = 4096; let x = 0, y = 0; const placed = [];
  for (const ch of uniq) {
    const w = Math.ceil(mc.measureText(ch).width) + 2 * spread;
    if (x + w > AW) { x = 0; y += cellH; }
    placed.push({ ch, x, y, w }); x += w;
  }
  const AH = y + cellH;
  const data = new Uint8Array(AW * AH);
  const cv = document.createElement('canvas'); const cx = cv.getContext('2d', { willReadFrequently: true });
  const glyphs = {};
  for (const p of placed) {
    cv.width = p.w; cv.height = cellH; cx.clearRect(0, 0, p.w, cellH);
    cx.font = fontStr; cx.fillStyle = '#fff'; cx.textBaseline = 'alphabetic'; cx.fillText(p.ch, spread, base);
    const img = cx.getImageData(0, 0, p.w, cellH).data, n = p.w * cellH;
    // anti-aliased EDT (tiny-sdf style): edge pixels contribute a sub-pixel offset, so outlines stay smooth at large magnification
    const gin = new Float32Array(n), gout = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = img[i * 4 + 3] / 255;
      if (a >= 1) { gout[i] = 0; gin[i] = INF; } else if (a <= 0) { gout[i] = INF; gin[i] = 0; }
      else { const d = 0.5 - a; gout[i] = d > 0 ? d * d : 0; gin[i] = d < 0 ? d * d : 0; }
    }
    edt2d(gin, p.w, cellH); edt2d(gout, p.w, cellH);
    for (let yy = 0; yy < cellH; yy++) for (let xx = 0; xx < p.w; xx++) {
      const i = yy * p.w + xx, sd = Math.sqrt(gin[i]) - Math.sqrt(gout[i]);            // + inside
      data[(p.y + yy) * AW + p.x + xx] = Math.max(0, Math.min(255, Math.round((0.5 + sd / (2 * spread)) * 255)));
    }
    const adv = mc.measureText(p.ch).width / size;
    glyphs[p.ch] = {
      ch: p.ch, adv,
      u0: p.x / AW, u1: (p.x + p.w) / AW, vTop: p.y / AH, vBot: (p.y + cellH) / AH,         // v measured top-down in atlas rows
      l: -spread / size, r: (p.w - spread) / size, b: -(cellH - base) / size, t: base / size,     // quad rect in em, relative to pen at baseline
    };
  }
  const tex = new THREE.DataTexture(data, AW, AH, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  return { family, weight, size, spread, glyphs, tex, mc, AW, AH };
}

const VERT = /* glsl */`
attribute vec3 iPos; attribute vec4 iDim; attribute vec4 iUV; attribute vec4 iXf; attribute vec4 iCol; attribute vec4 iFx;
varying vec2 vUv; varying vec4 vCol; varying vec4 vFx;
void main(){
  vec2 p = position.xy;
  vec2 q = vec2(mix(iDim.x, iDim.z, p.x), mix(iDim.y, iDim.w, p.y));
  vec2 pivot = vec2(.5*(iDim.x + iDim.z), .33);
  vec2 loc = (q - pivot) * iXf.x * iXf.zw;
  float c = cos(iXf.y), s = sin(iXf.y);
  loc = vec2(c*loc.x - s*loc.y, s*loc.x + c*loc.y);
  vec3 world = iPos + vec3(loc, 0.);
  vUv = vec2(mix(iUV.x, iUV.z, p.x), mix(iUV.y, iUV.w, p.y));
  vCol = iCol; vFx = iFx;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`;
const FRAG = /* glsl */`
uniform sampler2D tAtlas; varying vec2 vUv; varying vec4 vCol; varying vec4 vFx;
void main(){
  float d = texture2D(tAtlas, vUv).r;
  float w = fwidth(d)*0.72 + vFx.x;                      // screen-space AA + requested blur
  float fill = smoothstep(.5 - w, .5 + w, d);
  float a = fill*vFx.w;
  if (vFx.y > 0.) { float ring = 1. - smoothstep(vFx.y - w, vFx.y + w, abs(d - .5)); a = max(a, ring); }
  if (vFx.z > 0.) { float halo = pow(smoothstep(.02, .5, d), 2.2)*vFx.z; a = max(a, halo*.85); }
  a *= vCol.a;
  if (a < .002) discard;
  gl_FragColor = vec4(vCol.rgb, a);
}`;

export class TextLayer {
  constructor(font, capacity = 600) {
    this.font = font; this.cap = capacity; this.count = 0;
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n);
    this.a = { iPos: mk(3), iDim: mk(4), iUV: mk(4), iXf: mk(4), iCol: mk(4), iFx: mk(4) };
    for (const k in this.a) { this.a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.a[k]); }
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tAtlas: { value: font.tex } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
    this.blocks = [];
  }
  // lay out a string -> TextBlock (glyph list in em units, origin at (0,0) = baseline centre/left/right of first line)
  add(str, { tracking = 0, lineHeight = 1.05, align = 'center', weightFont = null } = {}) {
    const f = this.font, lines = String(str).split('\n'), glyphs = [];
    let maxW = 0;
    lines.forEach((ln, li) => {
      const mc = f.mc; mc.font = `${f.weight} ${f.size}px "${f.family}"`;
      const pens = []; let wTotal = 0;
      for (let i = 0; i < ln.length; i++) {
        const pre = mc.measureText(ln.slice(0, i + 1)).width, one = mc.measureText(ln[i]).width;
        pens.push((pre - one) / f.size + tracking * i);
      }
      wTotal = ln.length ? (mc.measureText(ln).width / f.size + tracking * (ln.length - 1)) : 0;
      maxW = Math.max(maxW, wTotal);
      const off = align === 'center' ? -wTotal / 2 : align === 'right' ? -wTotal : 0;
      for (let i = 0; i < ln.length; i++) {
        const ch = ln[i], gl = f.glyphs[ch] || f.glyphs['?']; if (ch === ' ' || !gl) continue;
        glyphs.push({ ch, gl, x: pens[i] + off, y: -li * lineHeight, line: li, i, n: ln.length, cx: pens[i] + off + gl.adv / 2 });
      }
    });
    if (this.count + glyphs.length > this.cap) throw new Error('TextLayer capacity exceeded');
    glyphs.forEach((g, k) => {
      g.idx = this.count + k; const gl = g.gl, i = g.idx;
      this.a.iDim.array.set([gl.l, gl.b, gl.r, gl.t], i * 4);
      this.a.iUV.array.set([gl.u0, gl.vBot, gl.u1, gl.vTop], i * 4);
    });
    const block = new TextBlock(this, glyphs, maxW, lines.length, lineHeight);
    this.count += glyphs.length; this.geo.instanceCount = this.count; this.blocks.push(block);
    return block;
  }
  hideAll() { const a = this.a.iCol.array; for (let i = 0; i < this.count; i++) a[i * 4 + 3] = 0; }
  flush() { for (const k in this.a) this.a[k].needsUpdate = true; }
}

export class TextBlock {
  constructor(layer, glyphs, width, nLines, lineHeight) { this.layer = layer; this.glyphs = glyphs; this.width = width; this.lines = nLines; this.lineHeight = lineHeight; }
  hide() { const a = this.layer.a.iCol.array; for (const g of this.glyphs) a[g.idx * 4 + 3] = 0; }
  /**
   * place the block: x,y,z world pos of block origin, em = world units per em, rot (rad), color [r,g,b,a], soft/outline/glow/fill.
   * each(i, g, o): optional per-glyph tweak, o = {dx,dy,dz (em units), s, sx, sy, r (rad), a (mult), soft, glow, outline, color?}
   */
  place({ x = 0, y = 0, z = 0, em = 0.1, rot = 0, color = [1, 1, 1, 1], soft = 0, outline = 0, glow = 0, fill = 1, each = null } = {}) {
    const L = this.layer.a, cs = Math.cos(rot), sn = Math.sin(rot);
    const o = { dx: 0, dy: 0, dz: 0, s: 1, sx: 1, sy: 1, r: 0, a: 1, soft: 0, glow: 0, outline: 0, color: null };
    this.glyphs.forEach((g, i) => {
      o.dx = 0; o.dy = 0; o.dz = 0; o.s = 1; o.sx = 1; o.sy = 1; o.r = 0; o.a = 1; o.soft = 0; o.glow = 0; o.outline = 0; o.color = null;
      if (each) each(i, g, o);
      const px = (g.cx + o.dx) * em, py = (g.y + 0.33 + o.dy) * em;
      const wx = x + cs * px - sn * py, wy = y + sn * px + cs * py;
      const id = g.idx, c = o.color || color;
      L.iPos.array[id * 3] = wx; L.iPos.array[id * 3 + 1] = wy; L.iPos.array[id * 3 + 2] = z + o.dz * em;
      L.iXf.array[id * 4] = em * o.s; L.iXf.array[id * 4 + 1] = rot + o.r; L.iXf.array[id * 4 + 2] = o.sx; L.iXf.array[id * 4 + 3] = o.sy;
      L.iCol.array[id * 4] = c[0]; L.iCol.array[id * 4 + 1] = c[1]; L.iCol.array[id * 4 + 2] = c[2]; L.iCol.array[id * 4 + 3] = (c[3] ?? 1) * o.a;
      L.iFx.array[id * 4] = soft + o.soft; L.iFx.array[id * 4 + 1] = outline + o.outline; L.iFx.array[id * 4 + 2] = glow + o.glow; L.iFx.array[id * 4 + 3] = fill;
    });
  }
}
