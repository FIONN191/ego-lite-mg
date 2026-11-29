// Screen-space glass "lens discs" — the ego(lite) mark rendered as refractive glass.
// A disc = circle squashed by cos(theta) (rotation about the vertical axis) with a bevelled rim, procedural studio
// environment reflections, chromatic refraction of whatever is behind it, rim light and anamorphic flares.
import { THREE } from './gl.js';

const FRAG = /* glsl */`
uniform sampler2D tBg;
uniform vec4 uA[4];   // x, y, R, theta
uniform vec4 uB[4];   // roll, refraction, alpha, rimGain
uniform vec4 uC[4];   // glass tint rgb, env gain
uniform vec4 uD[4];   // flare amount, dispersion, body darkness, light angle
uniform int uN; uniform float uTime; varying vec2 vUv;

vec3 env(vec3 r, float la){
  vec3 c = vec3(.004, .006, .014);
  // soft box, upper left (rotates with light angle)
  vec3 L1 = normalize(vec3(-.55*cos(la), .62*sin(la) + .1, .62));
  c += vec3(1., .97, .93) * smoothstep(.5, .98, dot(r, L1)) * 1.45;
  // sky band below a slanted horizon: blue -> white -> peach/orange (the "sunset" in the real render)
  float hz = r.y + .13*r.x + .06;
  float band = 1. - smoothstep(-.02, .035, hz);
  float g = clamp(-hz/.62, 0., 1.);
  vec3 sky = mix(vec3(.08, .22, .75), vec3(.55, .75, 1.), smoothstep(.0, .35, g));
  sky = mix(sky, vec3(1., .97, .95), smoothstep(.3, .62, g));
  sky = mix(sky, vec3(1., .55, .32), smoothstep(.66, 1., g));
  c += sky*band*1.25;
  c += vec3(1.)*smoothstep(.94, .995, r.y)*.8;               // crisp top light
  return c;
}
vec3 bgS(vec2 uv, vec2 o, float disp){
  return vec3(texture2D(tBg, uv + o*(1. + disp)).r, texture2D(tBg, uv + o).g, texture2D(tBg, uv + o*(1. - disp)).b);
}
void main(){
  vec2 uv = vUv, p = uv - .5;
  vec3 col = texture2D(tBg, uv).rgb;
  vec3 add = vec3(0.);
  for (int i = 0; i < 4; i++) { if (i >= uN) break;
    vec4 A = uA[i], B = uB[i], C = uC[i], D = uD[i];
    vec2 d = rot(-B.x) * (p - A.xy);
    float ct = max(abs(cos(A.w)), .012);
    vec2 q = vec2(d.x/(A.z*ct), d.y/A.z);
    float r = length(q);
    float aa = fwidth(r)*1.15 + 1e-4;
    float mask = 1. - smoothstep(1. - aa, 1. + aa, r);
    if (mask > .002 && B.z > 0.) {
      float bev = smoothstep(.78, 1., r);
      vec3 nl = normalize(vec3(q*.34 + normalize(q + 1e-5)*bev*bev*2.1, 1.));
      float cs = cos(A.w), sn = sin(A.w);
      vec3 n = vec3(nl.x*cs + nl.z*sn, nl.y, -nl.x*sn + nl.z*cs);
      vec3 rf = reflect(vec3(0., 0., -1.), n);
      float F = .05 + .95*pow(1. - clamp(n.z, 0., 1.), 3.);
      vec3 refl = env(rf, D.w)*C.w;
      vec2 off = -n.xy*B.y*(.3 + bev*1.6);
      vec3 refr = bgS(uv, off, D.y) * C.rgb * (1. - D.z*(.45 + .55*r));
      vec3 body = refr*(1. - F) + refl*(F + .16);
      // bevel glint + hairline rim (chromatic)
      float rw = .016 + .02*(1. - ct);
      float rimG = smoothstep(1. - rw*2.2, 1. - rw*.4, r)*(1. - smoothstep(1. - rw*.15, 1. + aa, r));
      float ang = atan(q.y, q.x);
      float lightA = .22 + .78*pow(.5 + .5*cos(ang - 2.25 + D.w*.5), 3.);
      vec3 rimC = mix(vec3(.5, .72, 1.), vec3(1., .86, .74), .5 + .5*cos(ang + .9));
      float rimR = smoothstep(.984, .996, r)*(1. - smoothstep(.996, 1.012, r));
      float rimB = smoothstep(.972, .986, r)*(1. - smoothstep(.986, 1.002, r));
      body += rimC*rimG*B.w*lightA*1.7 + vec3(rimR*.9, 0., rimB*.9)*B.w*lightA*.7;
      col = mix(col, body, mask*B.z);
    }
    // flares at the two lens poles
    if (D.x > .001) {
      for (int k = 0; k < 2; k++) {
        vec2 fp = A.xy + rot(B.x)*vec2(0., (k == 0 ? 1. : -1.)*A.z);
        vec2 dd = p - fp;
        float streak = exp(-abs(dd.y)*240.) * exp(-abs(dd.x)*5.5);
        float star = exp(-length(dd)*46.);
        float cross = exp(-abs(dd.x)*260.) * exp(-abs(dd.y)*14.)*.35;
        vec3 fc = k == 0 ? vec3(.62, .82, 1.) : vec3(1., .66, .42);
        add += fc*(streak*1.25 + star*.9 + cross)*D.x*(k == 0 ? 1. : .7);
      }
    }
  }
  gl_FragColor = vec4(col + add, 1.);
}`;

export class LensPass {
  constructor(gl, size) {
    this.gl = gl;
    this.tmp = gl.rt(size, size);
    this.copy = gl.pass(`uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tMap, vUv).rgb, 1.); }`, { tMap: null });
    const v4 = () => [0, 1, 2, 3].map(() => new THREE.Vector4());
    this.pass = gl.pass(FRAG, { tBg: null, uA: v4(), uB: v4(), uC: v4(), uD: v4(), uN: 0, uTime: 0 });
  }
  /** discs: [{x,y,r,theta,roll,refr,alpha,rim,tint:[r,g,b],env,flare,disp,dark,light}] (x,y in frame-height units, centre = 0) */
  draw(target, srcTex, discs) {
    const gl = this.gl, P = this.pass, n = Math.min(4, discs.length);
    this.copy.set({ tMap: srcTex }); gl.run(this.copy, this.tmp);
    for (let i = 0; i < n; i++) {
      const d = discs[i], t = d.tint || [.9, .95, 1];
      P.u.uA.value[i].set(d.x, d.y, d.r, d.theta || 0);
      P.u.uB.value[i].set(d.roll || 0, d.refr ?? .05, d.alpha ?? 1, d.rim ?? 1);
      P.u.uC.value[i].set(t[0], t[1], t[2], d.env ?? 1);
      P.u.uD.value[i].set(d.flare || 0, d.disp ?? .35, d.dark ?? .55, d.light ?? 0);
    }
    P.u.uN.value = n; P.u.tBg.value = this.tmp.texture;
    gl.run(P, target);
  }
}

// The official mark as a glass-disc layout (measured from the brand's 3D render: big circle + two rotated discs)
export function logoDiscs({ cx = 0, cy = 0, s = 1, unfold = 1, spin = 0, theta2 = 1.146, theta3 = 1.41 } = {}) {
  // unfold 0 = all discs stacked at centre (full circles), 1 = final logo arrangement
  const u = unfold;
  return [
    { x: cx + s * -0.154 * u, y: cy, r: s * 0.184, theta: 0 + spin, },
    { x: cx + s * 0.093 * u, y: cy, r: s * 0.203, theta: theta2 * u + spin * .6, },
    { x: cx + s * 0.270 * u, y: cy, r: s * 0.203, theta: theta3 * u + spin * .3, },
  ];
}
