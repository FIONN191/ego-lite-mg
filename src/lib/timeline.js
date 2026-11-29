// Timeline: shots + transitions -> one texture per sub-frame. Transitions are GLSL passes between two shot render targets.
import { THREE } from './gl.js';
import { clamp } from './ease.js';

export const TT = { cut: 0, flash: 1, zoom: 2, whip: 3, glitch: 4, disc: 5, liquid: 6, mosaic: 7, push: 8 };

const TFRAG = /* glsl */`
uniform sampler2D tA; uniform sampler2D tB; uniform float uP; uniform int uType; uniform vec2 uC; uniform vec2 uDir; uniform float uSeed; uniform float uAmt;
varying vec2 vUv;
vec3 SA(vec2 uv){ return texture2D(tA, uv).rgb; }
vec3 SB(vec2 uv){ return texture2D(tB, uv).rgb; }
float ease(float x){ return x < .5 ? 4.*x*x*x : 1. - pow(-2.*x + 2., 3.)/2.; }
vec3 zbA(vec2 uv, vec2 c, float s){ vec3 a = vec3(0.); for (int i = 0; i < 16; i++){ float k = float(i)/15.; a += SA(c + (uv - c)*(1. - s*k)); } return a/16.; }
vec3 zbB(vec2 uv, vec2 c, float s){ vec3 a = vec3(0.); for (int i = 0; i < 16; i++){ float k = float(i)/15.; a += SB(c + (uv - c)*(1. - s*k)); } return a/16.; }
vec3 dbA(vec2 uv, vec2 d){ vec3 a = vec3(0.); for (int i = 0; i < 16; i++){ float k = float(i)/15. - .5; a += SA(uv + d*k); } return a/16.; }
vec3 dbB(vec2 uv, vec2 d){ vec3 a = vec3(0.); for (int i = 0; i < 16; i++){ float k = float(i)/15. - .5; a += SB(uv + d*k); } return a/16.; }
void main(){
  vec2 uv = vUv; float p = clamp(uP, 0., 1.); vec3 col;
  if (uType == 0) { col = p < .5 ? SA(uv) : SB(uv); }
  else if (uType == 1) { // hard flash cut: B from p>0.5, radial white burst
    col = p < .5 ? SA(uv) : SB(uv);
    float f = exp(-pow((p - .5)*5., 2.)); col += vec3(.9, .95, 1.)*f*uAmt;
  }
  else if (uType == 2) { // zoom-through: A rushes past camera, B arrives from depth
    float e = ease(p);
    float sa = 1. + e*e*uAmt*5.;                   // A scale
    float sb = mix(.5, 1., e);                     // B scale
    float bl = sin(p*3.14159);
    vec2 ua = uC + (uv - uC)/sa, ub = uC + (uv - uC)/sb;
    vec3 a = zbA(ua, uC, bl*.30), b = zbB(ub, uC, bl*.26);
    float m = smoothstep(.38, .62, p);
    col = mix(a, b, m) + vec3(.75, .86, 1.)*exp(-pow((p - .5)*4.2, 2.))*.35;
  }
  else if (uType == 3) { // whip pan with directional blur + chromatic split
    float e = ease(p); vec2 d = uDir;
    float bl = sin(p*3.14159)*.55;
    vec2 ua = uv + d*e, ub = uv - d*(1. - e);
    vec3 a, b;
    a = vec3(dbA(ua + d*.01, d*bl).r, dbA(ua, d*bl).g, dbA(ua - d*.01, d*bl).b);
    b = vec3(dbB(ub + d*.01, d*bl).r, dbB(ub, d*bl).g, dbB(ub - d*.01, d*bl).b);
    float edge = smoothstep(0., 1., dot(uv - .5, normalize(d + 1e-5))*1.2 + .5 - e*1.0 - .0);
    col = mix(a, b, smoothstep(.45, .55, p));
  }
  else if (uType == 4) { // glitch cut: horizontal slice displacement, rgb split, block noise
    float t = floor(p*14.);
    float band = floor(uv.y*(18. + 22.*hash11(t + uSeed)));
    float h = hash21(vec2(band, t + uSeed));
    float on = step(.45 - .35*sin(p*3.14159), h);
    float sh = (hash21(vec2(band, t + 4.2)) - .5)*.35*on*sin(p*3.14159);
    vec2 u2 = vec2(uv.x + sh, uv.y);
    float split = .02*sin(p*3.14159)*on;
    vec3 a = vec3(SA(u2 + vec2(split, 0.)).r, SA(u2).g, SA(u2 - vec2(split, 0.)).b);
    vec3 b = vec3(SB(u2 + vec2(split, 0.)).r, SB(u2).g, SB(u2 - vec2(split, 0.)).b);
    float blk = step(.5, hash21(floor(uv*vec2(10., 14.)) + t));
    float m = step(.5 + (blk - .5)*.6*sin(p*3.14159), p);
    col = mix(a, b, m);
    col += vec3(.2, .5, 1.)*on*.12*sin(p*3.14159);
  }
  else if (uType == 5) { // iris disc: B grows from the centre inside a refractive glass ring
    float e = ease(p);
    vec2 d = uv - uC; float r = length(d);
    float R = e*uAmt*1.25;
    float ring = exp(-pow((r - R)/.012, 2.));
    vec2 n = normalize(d + 1e-5);
    float lens = smoothstep(R*.6, R, r)*step(r, R);
    vec2 uvB = uC + d*(1. - lens*.22);
    vec2 off = n*ring*.018;
    vec3 b = vec3(SB(uvB + off).r, SB(uvB).g, SB(uvB - off).b);
    vec3 a = SA(uv + n*ring*.02*(1. - e));
    col = r < R ? b : a;
    col += vec3(.6, .8, 1.)*ring*1.2 + vec3(.3, .5, 1.)*exp(-pow((r - R)/.07, 2.))*.25;
  }
  else if (uType == 6) { // liquid dissolve through domain-warped noise
    float n = fbm(uv*3.2 + uSeed) + .35*fbm(uv*9. - uSeed);
    float edge = p*1.5 - .25;
    float m = smoothstep(edge - .12, edge + .02, n);
    vec2 w = vec2(fbm(uv*5. + p), fbm(uv*5. + 7. - p)) - .5;
    vec3 a = SA(uv + w*.05*p), b = SB(uv - w*.05*(1. - p));
    col = mix(b, a, m);
    col += vec3(.7, .85, 1.)*exp(-pow((n - edge)/.05, 2.))*.5;
  }
  else if (uType == 7) { // mosaic: pixelate up then down, switching in the middle
    float s = mix(1., 90., sin(p*3.14159));
    vec2 g = vec2(s); vec2 q = (floor(uv*g) + .5)/g;
    vec2 u2 = s < 2. ? uv : q;
    col = p < .5 ? SA(u2) : SB(u2);
  }
  else { // push (slide)
    float e = ease(p); vec2 d = uDir;
    vec2 ua = uv + d*e, ub = uv - d*(1. - e);
    bool inB = (dot(uv - .5, normalize(d + 1e-5)) + .5) > (1. - e)*1.0 - .0 - 0.0 ? true : false;
    col = (uv.x*d.x + uv.y*d.y + (d.x < 0. ? 1. : 0.) + (d.y < 0. ? 1. : 0.)) > 0. ? SB(ub) : SA(ua);
    col = mix(SA(clamp(ua, 0., 1.)), SB(clamp(ub, 0., 1.)), step(.5, p));
  }
  gl_FragColor = vec4(col, 1.);
}`;

export class Timeline {
  constructor(ctx, shots, transitions) {
    this.ctx = ctx; this.shots = shots; this.trans = transitions;
    const gl = ctx.gl;
    this.rtA = gl.rt(ctx.size, ctx.size, { depth: true, samples: 4 });
    this.rtB = gl.rt(ctx.size, ctx.size, { depth: true, samples: 4 });
    this.rtC = gl.rt(ctx.size, ctx.size);
    this.tp = gl.pass(TFRAG, { tA: null, tB: null, uP: 0, uType: 0, uC: new THREE.Vector2(.5, .5), uDir: new THREE.Vector2(1, 0), uSeed: 0, uAmt: 1 });
    this.inited = false;
  }
  async init() { for (const s of this.shots) { await s.init(this.ctx); } this.inited = true; }
  shotAt(t) { let best = this.shots[0]; for (const s of this.shots) if (t >= s.t0) best = s; return best; }
  render(t) {
    const { gl } = this.ctx, tr = this.trans.find((x) => t >= x.t0 && t < x.t1);
    if (tr) {
      const p = (t - tr.t0) / (tr.t1 - tr.t0);
      this.ctx.target = this.rtA; tr.from.render(t, this.ctx);
      this.ctx.target = this.rtB; tr.to.render(t, this.ctx);
      if (tr.type === 'shatter') {
        this.ctx.shatter.run(this.rtC, this.rtA.texture, this.rtB.texture, p, tr.opts || {});
        if (tr.fx) tr.fx(p, this.ctx.fx, t);
        return this.rtC.texture;
      }
      const P = this.tp;
      P.set({ tA: this.rtA.texture, tB: this.rtB.texture, uP: p, uType: TT[tr.type] ?? 0, uC: new THREE.Vector2(...(tr.c || [.5, .5])), uDir: new THREE.Vector2(...(tr.dir || [1, 0])), uSeed: tr.seed || 0, uAmt: tr.amt ?? 1 });
      gl.run(P, this.rtC);
      if (tr.fx) tr.fx(p, this.ctx.fx, t);
      return this.rtC.texture;
    }
    const s = this.shotAt(t);
    this.ctx.target = this.rtA; s.render(t, this.ctx);
    return this.rtA.texture;
  }
}

// Base class for shots
export class Shot {
  constructor(name, t0, t1) { this.name = name; this.t0 = t0; this.t1 = t1; this.sfx = []; }
  async init(ctx) {}
  render(t, ctx) {}
}
