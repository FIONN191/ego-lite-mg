// Shatter transition: scene A breaks along radial fracture lines into ~600 shards that tumble in 3D, revealing scene B.
import { THREE } from './gl.js';
import { rng } from './ease.js';

const VERT = /* glsl */`
attribute vec2 aUv; attribute vec2 aCen; attribute vec4 aRnd; attribute vec3 aBary;
uniform float uP; uniform vec2 uImp; uniform float uSpeed; uniform float uSpin;
varying vec2 vUv; varying float vAlpha; varying vec3 vBary; varying float vHot;
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,-s, 0.,s,c); }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,s, 0.,1.,0., -s,0.,c); }
mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,-s,0., s,c,0., 0.,0.,1.); }
void main(){
  vUv = aUv; vBary = aBary;
  float dist = length(aCen - uImp);
  float delay = dist*.42 + aRnd.w*.08;
  float q = clamp((uP - delay)/(1. - delay*.9), 0., 1.);
  float qe = q*q*(1.4 - .4*q);
  vec2 dir = normalize(aCen - uImp + vec2(1e-4));
  vec3 cen3 = vec3((aCen - .5)*2., 0.);
  vec3 p = vec3((aUv - .5)*2., 0.) - cen3;
  mat3 R = rotZ(aRnd.x*6.28*qe*uSpin) * rotY((aRnd.y - .5)*9.*qe*uSpin) * rotX((aRnd.z - .5)*7.*qe*uSpin);
  p = R*p;
  vec3 disp = vec3(dir*(.5 + aRnd.y*1.5)*uSpeed*qe, (.25 + aRnd.z*1.6)*qe*1.4);
  disp.y -= qe*qe*.9;
  p += cen3 + disp;
  float w = 1. - p.z*.5;
  gl_Position = vec4(p.xy, 0., max(w, .25));
  vAlpha = 1. - smoothstep(.62, 1., q);
  vHot = smoothstep(0., .08, q)*(1. - smoothstep(.08, .45, q));
}`;
const FRAG = /* glsl */`
uniform sampler2D tA; varying vec2 vUv; varying float vAlpha; varying vec3 vBary; varying float vHot;
void main(){
  vec3 c = texture2D(tA, vUv).rgb;
  float e = min(vBary.x, min(vBary.y, vBary.z));
  float edge = 1. - smoothstep(0., .035, e);
  c += vec3(.75, .88, 1.)*edge*(.18 + vHot*1.1);
  c *= .9 + .1*vBary.x;
  gl_FragColor = vec4(c, vAlpha);
}`;

export class Shatter {
  constructor(gl, { spokes = 24, rings = 8, seed = 11, impact = [.5, .5] } = {}) {
    this.gl = gl; this.impact = impact;
    const R = rng(seed);
    const radii = [0, .05, .11, .19, .3, .45, .66, .95, 1.5].slice(0, rings + 1);
    const ang = []; for (let j = 0; j < spokes; j++) ang.push(((j + (R() - .5)*.7)/spokes)*Math.PI*2);
    const V = []; // V[k][j] = [x,y]
    for (let k = 0; k <= rings; k++) { V.push([]); for (let j = 0; j < spokes; j++) {
      const r = radii[k]*(k === 0 ? 0 : (1 + (R() - .5)*.32));
      const a = ang[j] + (R() - .5)*.05;
      V[k].push([impact[0] + Math.cos(a)*r, impact[1] + Math.sin(a)*r]);
    } }
    const pos = [], cen = [], rnd = [], bary = [], uvs = [];
    const tri = (a, b, c) => {
      const cx = (a[0] + b[0] + c[0])/3, cy = (a[1] + b[1] + c[1])/3, r = [R(), R(), R(), R()];
      [[a, [1, 0, 0]], [b, [0, 1, 0]], [c, [0, 0, 1]]].forEach(([v, bc]) => { pos.push(v[0], v[1], 0); uvs.push(v[0], v[1]); cen.push(cx, cy); rnd.push(...r); bary.push(...bc); });
    };
    for (let k = 0; k < rings; k++) for (let j = 0; j < spokes; j++) {
      const j2 = (j + 1) % spokes, a = V[k][j], b = V[k][j2], c = V[k + 1][j2], d = V[k + 1][j];
      if (k === 0) { tri(a, d, c); continue; }
      const C = [(a[0] + b[0] + c[0] + d[0])/4 + (R() - .5)*.01, (a[1] + b[1] + c[1] + d[1])/4 + (R() - .5)*.01];
      tri(a, b, C); tri(b, c, C); tri(c, d, C); tri(d, a, C);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('aCen', new THREE.Float32BufferAttribute(cen, 2));
    g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 4));
    g.setAttribute('aBary', new THREE.Float32BufferAttribute(bary, 3));
    // aUv / aCen are in uv space (0..1)
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { tA: { value: null }, uP: { value: 0 }, uImp: { value: new THREE.Vector2(...impact) }, uSpeed: { value: 1 }, uSpin: { value: 1 } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.copy = gl.pass(`uniform sampler2D tMap; uniform float uS; varying vec2 vUv; void main(){ vec2 u = (vUv - .5)/uS + .5; gl_FragColor = vec4(texture2D(tMap, u).rgb, 1.); }`, { tMap: null, uS: 1 });
  }
  run(target, texA, texB, p, { speed = 1, spin = 1, push = .06 } = {}) {
    const gl = this.gl;
    this.copy.set({ tMap: texB, uS: 1 + push*(1 - Math.min(1, p*1.4)) }); gl.run(this.copy, target);
    this.mat.uniforms.tA.value = texA; this.mat.uniforms.uP.value = p; this.mat.uniforms.uSpeed.value = speed; this.mat.uniforms.uSpin.value = spin;
    gl.renderer.setRenderTarget(target); gl.renderer.render(this.scene, this.cam);
  }
}
