// Post-processing: dual-filter bloom, composite (chromatic aberration, zoom blur, shockwaves, glitch, flash),
// sub-frame accumulation (true motion blur) and the output pass (soft shoulder, grain, dither).
import { THREE } from './gl.js';

export class Bloom {
  constructor(gl, size, levels = 6) {
    this.gl = gl; this.levels = levels;
    this.down = []; this.up = [];
    let s = size >> 1;
    for (let i = 0; i < levels; i++) { this.down.push(gl.rt(s, s)); if (i < levels - 1) this.up.push(gl.rt(s, s)); s = Math.max(2, s >> 1); }
    this.sizes = this.down.map((r) => r.width);
    this.pre = gl.pass(/* glsl */`
      uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThr; uniform float uKnee; varying vec2 vUv;
      vec3 pf(vec3 c){ float br = max(c.r, max(c.g, c.b)); float soft = clamp(br - uThr + uKnee, 0., 2.*uKnee); soft = soft*soft/(4.*uKnee + 1e-4);
        float k = max(soft, br - uThr) / max(br, 1e-4); return c*k; }
      void main(){
        vec3 c = pf(texture2D(tMap, vUv).rgb)*4.;
        c += pf(texture2D(tMap, vUv + uTexel*vec2(-1.,-1.)).rgb) + pf(texture2D(tMap, vUv + uTexel*vec2(1.,-1.)).rgb)
           + pf(texture2D(tMap, vUv + uTexel*vec2(-1.,1.)).rgb) + pf(texture2D(tMap, vUv + uTexel*vec2(1.,1.)).rgb);
        gl_FragColor = vec4(c/8., 1.); }`, { tMap: null, uTexel: new THREE.Vector2(), uThr: 0.9, uKnee: 0.5 });
    this.dn = gl.pass(/* glsl */`
      uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tMap, vUv).rgb*4.;
        c += texture2D(tMap, vUv + uTexel*vec2(-1.,-1.)).rgb + texture2D(tMap, vUv + uTexel*vec2(1.,-1.)).rgb
           + texture2D(tMap, vUv + uTexel*vec2(-1.,1.)).rgb + texture2D(tMap, vUv + uTexel*vec2(1.,1.)).rgb;
        gl_FragColor = vec4(c/8., 1.); }`, { tMap: null, uTexel: new THREE.Vector2() });
    this.upp = gl.pass(/* glsl */`
      uniform sampler2D tLow; uniform sampler2D tHigh; uniform vec2 uTexel; uniform float uW; varying vec2 vUv;
      void main(){
        vec3 s = texture2D(tLow, vUv + uTexel*vec2(-1.,0.)).rgb + texture2D(tLow, vUv + uTexel*vec2(1.,0.)).rgb
               + texture2D(tLow, vUv + uTexel*vec2(0.,-1.)).rgb + texture2D(tLow, vUv + uTexel*vec2(0.,1.)).rgb;
        s += (texture2D(tLow, vUv + uTexel*vec2(-1.,-1.)).rgb + texture2D(tLow, vUv + uTexel*vec2(1.,-1.)).rgb
            + texture2D(tLow, vUv + uTexel*vec2(-1.,1.)).rgb + texture2D(tLow, vUv + uTexel*vec2(1.,1.)).rgb)*0.5;
        s /= 6.;
        gl_FragColor = vec4(texture2D(tHigh, vUv).rgb + s*uW, 1.); }`, { tLow: null, tHigh: null, uTexel: new THREE.Vector2(), uW: 1.0 });
  }
  run(srcTex, { thr = 0.9, knee = 0.5, spread = 1.0 } = {}) {
    const gl = this.gl, L = this.levels;
    this.pre.set({ tMap: srcTex, uTexel: new THREE.Vector2(1 / (this.sizes[0] * 2), 1 / (this.sizes[0] * 2)), uThr: thr, uKnee: knee });
    gl.run(this.pre, this.down[0]);
    for (let i = 1; i < L; i++) { this.dn.set({ tMap: this.down[i - 1].texture, uTexel: new THREE.Vector2(1 / this.sizes[i - 1], 1 / this.sizes[i - 1]) }); gl.run(this.dn, this.down[i]); }
    // up chain: U[L-2] = D[L-2] + up(D[L-1]); ... ; U[0]
    let low = this.down[L - 1];
    for (let i = L - 2; i >= 0; i--) {
      this.upp.set({ tLow: low.texture, tHigh: this.down[i].texture, uTexel: new THREE.Vector2(1 / low.width, 1 / low.width), uW: spread });
      gl.run(this.upp, this.up[i]); low = this.up[i];
    }
    return this.up[0].texture;
  }
}

export class Composite {
  constructor(gl) {
    this.gl = gl;
    this.pass = gl.pass(/* glsl */`
      uniform sampler2D tScene; uniform sampler2D tBloom; uniform vec2 uRes; uniform float uTime;
      uniform float uCA; uniform vec2 uCAdir; uniform float uZoom; uniform vec2 uZoomC; uniform vec2 uShake;
      uniform float uGlitch; uniform float uSeed; uniform vec4 uShock[4]; uniform float uShockW;
      uniform float uBloomGain; uniform vec4 uFlash; uniform float uVig; uniform float uExposure; uniform float uSat; uniform float uPix;
      uniform float uBarrel; uniform vec3 uTint; uniform float uTwirl; varying vec2 vUv;
      void main(){
        vec2 uv = vUv + uShake;
        // barrel / pincushion
        if (abs(uBarrel) > 1e-4) { vec2 d = uv - .5; uv = .5 + d*(1. + uBarrel*dot(d,d)*4.); }
        if (abs(uTwirl) > 1e-4) { vec2 q = uv - .5; float rq = length(q); float ang = uTwirl*smoothstep(.04, .55, rq)*(1. - smoothstep(.62, 1.05, rq)); uv = .5 + rot(ang)*q; }
        if (uPix > 0.5) { vec2 g = uRes/uPix; uv = (floor(uv*g) + .5)/g; }
        vec3 glow = vec3(0.);
        for (int i = 0; i < 4; i++) { vec4 s = uShock[i];
          if (s.w > 1e-4) { vec2 d = uv - s.xy; float r = length(d); float x = (r - s.z)/uShockW; float ring = exp(-x*x);
            uv += normalize(d + 1e-6)*ring*s.w*0.036; glow += ring*s.w*vec3(.55,.78,1.)*.55; } }
        if (uGlitch > 1e-3) {
          float rows = 36.; float band = floor(uv.y*rows); float h = hash21(vec2(band, uSeed));
          float on = step(1. - uGlitch*.65, h);
          uv.x += (hash21(vec2(band, uSeed + 3.1)) - .5)*.22*on*uGlitch;
          float bl = floor(uv.y*7.); float on2 = step(1. - uGlitch*.4, hash21(vec2(bl, uSeed + 9.7)));
          uv.y += (hash21(vec2(bl, uSeed + 1.3)) - .5)*.06*on2; }
        vec2 c = uZoomC; vec2 dir = uv - c;
        int N = uZoom > 1e-3 ? 14 : 1;
        vec3 acc = vec3(0.);
        for (int i = 0; i < 14; i++) { if (i >= N) break;
          float k = N > 1 ? float(i)/float(N-1) : 0.;
          vec2 p = c + dir*(1. - uZoom*k);
          vec2 o = (p - .5)*uCA + uCAdir + (uGlitch > 1e-3 ? vec2(uGlitch*.012*(hash21(vec2(floor(p.y*36.), uSeed)) - .5), 0.) : vec2(0.));
          acc += vec3(texture2D(tScene, p + o).r, texture2D(tScene, p).g, texture2D(tScene, p - o).b); }
        vec3 col = acc/float(N);
        col += texture2D(tBloom, uv).rgb*uBloomGain;
        col += glow;
        col += uFlash.rgb*uFlash.a;
        col *= uTint;
        col *= uExposure;
        col = sat3(col, uSat);
        float vr = length(vUv - .5)*1.4142; col *= 1. - uVig*smoothstep(.6, 1.2, vr);
        gl_FragColor = vec4(col, 1.); }`, {
      tScene: null, tBloom: null, uRes: new THREE.Vector2(1, 1), uTime: 0, uCA: 0, uCAdir: new THREE.Vector2(), uZoom: 0, uZoomC: new THREE.Vector2(.5, .5), uShake: new THREE.Vector2(),
      uGlitch: 0, uSeed: 0, uShock: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)], uShockW: 0.03,
      uBloomGain: 0.5, uFlash: new THREE.Vector4(1, 1, 1, 0), uVig: 0.35, uExposure: 1, uSat: 1, uPix: 0, uBarrel: 0, uTint: new THREE.Vector3(1, 1, 1), uTwirl: 0,
    });
  }
}

export class Accum {
  constructor(gl, size) {
    this.gl = gl;
    this.rt = gl.rt(size, size, { type: THREE.FloatType });
    this.add = gl.pass(/* glsl */`uniform sampler2D tMap; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tMap, vUv).rgb*uW, 1.); }`,
      { tMap: null, uW: 1 }, { blending: THREE.AdditiveBlending });
  }
  begin() { this.gl.clear(this.rt, 0, 0, 0, 0); }
  push(tex, w) { this.add.set({ tMap: tex, uW: w }); this.gl.run(this.add, this.rt); }
}

export class Output {
  constructor(gl) {
    this.gl = gl;
    this.pass = gl.pass(/* glsl */`
      uniform sampler2D tAcc; uniform float uGrain; uniform float uSeed; varying vec2 vUv;
      vec3 shoulder(vec3 x){ vec3 t = max(x - .9, 0.); return (min(x, vec3(.9)) + .1*tanh(t/.1))*1.0245; }
      void main(){
        vec3 c = texture2D(tAcc, vUv).rgb;
        c = shoulder(max(c, 0.));
        float n = hash21(gl_FragCoord.xy + uSeed*61.7) - .5, n2 = hash21(gl_FragCoord.xy*1.37 + uSeed*17.3 + 9.1) - .5;
        float l = dot(c, vec3(.299,.587,.114));
        c += (n + .5*n2)*uGrain*(.25 + .75*(1. - abs(l*2. - 1.)));
        c += (hash21(gl_FragCoord.xy + 3.1 + uSeed*7.7) - .5)/255.;
        gl_FragColor = vec4(c, 1.); }`, { tAcc: null, uGrain: 0.05, uSeed: 0 });
  }
}
