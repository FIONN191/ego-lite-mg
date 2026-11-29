// WebGL plumbing on top of three.js: render targets, full-screen passes, texture helpers, shared GLSL.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;           // everything is authored in display-referred sRGB numbers
export { THREE };

export const FS_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0., 1.); }`;

// shared GLSL helpers (prepend to any fragment shader)
export const GLSL_COMMON = /* glsl */`
#define PI 3.14159265359
#define TAU 6.28318530718
float hash11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
vec2  hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
float fbm3(vec2 p){ float a = .5, s = 0.; for(int i=0;i<3;i++){ s += a*vnoise(p); p = p*2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
float sdRoundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdCircle(vec2 p, float r){ return length(p) - r; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 sat3(vec3 c, float s){ float l = dot(c, vec3(.299,.587,.114)); return mix(vec3(l), c, s); }
`;

export class Pass {
  constructor(frag, uniforms = {}, opts = {}) {
    const u = {};
    for (const k in uniforms) u[k] = { value: uniforms[k] };
    this.material = new THREE.ShaderMaterial({
      vertexShader: FS_VERT, fragmentShader: frag, uniforms: u,
      depthTest: false, depthWrite: false, transparent: !!opts.blending, blending: opts.blending || THREE.NoBlending,
    });
    this.u = u;
  }
  set(o) { for (const k in o) { if (this.u[k]) this.u[k].value = o[k]; else console.warn('unknown uniform', k); return this; } }
}
// (set() written long-hand so unknown uniforms are reported but all keys are applied)
Pass.prototype.set = function (o) { for (const k in o) { if (this.u[k]) this.u[k].value = o[k]; else console.warn('unknown uniform', k); } return this; };

export class GL {
  constructor(canvas, size) {
    this.size = size;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }));
    r.setPixelRatio(1); r.setSize(size, size, false);
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setClearColor(0x000000, 1);
    this.tri = new THREE.BufferGeometry();
    this.tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(this.tri, null); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.maxAniso = r.capabilities.getMaxAnisotropy();
    this.rts = [];
  }
  rt(w, h, o = {}) {
    const t = new THREE.WebGLRenderTarget(w, h, {
      type: o.type || THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: o.filter || THREE.LinearFilter, magFilter: o.filter || THREE.LinearFilter,
      depthBuffer: !!o.depth, stencilBuffer: false, samples: o.samples || 0, generateMipmaps: false,
    });
    t.texture.colorSpace = THREE.NoColorSpace; t.texture.wrapS = t.texture.wrapT = o.wrap || THREE.ClampToEdgeWrapping;
    this.rts.push(t); return t;
  }
  pass(frag, uniforms, opts) { return new Pass(GLSL_COMMON + frag, uniforms, opts); }
  run(pass, target) { this.quad.material = pass.material; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  clear(target, r = 0, g = 0, b = 0, a = 1) { const R = this.renderer; R.setRenderTarget(target); R.setClearColor(new THREE.Color(r, g, b), a); R.clear(true, true, false); }
  render(scene, camera, target) { this.renderer.setRenderTarget(target); this.renderer.render(scene, camera); }

  // ---- textures
  tex(img, { mip = true, aniso = true, repeat = false } = {}) {
    const t = img instanceof THREE.Texture ? img : (img.nodeName === 'CANVAS' ? new THREE.CanvasTexture(img) : new THREE.Texture(img));
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = aniso ? this.maxAniso : 1; t.flipY = true;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true; return t;
  }
  async loadTex(url, o) {
    const img = new Image(); img.decoding = 'async'; img.src = url; await img.decode();
    const t = this.tex(img, o); t.userData.w = img.naturalWidth; t.userData.h = img.naturalHeight; return t;
  }
}

// canvas helper
export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
