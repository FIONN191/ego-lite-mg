// GPU spark/streak particles: every burst is pre-generated once; positions are analytic functions of time (stateless, seek-safe).
import { THREE } from './gl.js';
import { rng } from './ease.js';

const VERT = /* glsl */`
uniform float uTime;
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aCol;
varying float vA; varying vec3 vCol; varying vec2 vQ;
vec3 posAt(float age){
  float drag = aA.w, sp = aA.z;
  float travel = sp*(1. - exp(-drag*age))/drag;
  vec2 dir = vec2(cos(aC.x), sin(aC.x));
  vec3 p = aB.xyz + vec3(dir*travel, 0.);
  p.y -= aC.z*age*age*.5;
  p.z += (aC.y - .5)*travel*.9;
  return p;
}
void main(){
  float age = uTime - aA.x;
  if (age < 0. || age > aA.y) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float k = age/aA.y;
  vec3 ph = posAt(age), pt = posAt(max(age - .03*aC.w, 0.));
  vec4 ch = projectionMatrix*viewMatrix*vec4(ph, 1.), ct = projectionMatrix*viewMatrix*vec4(pt, 1.);
  vec2 sh = ch.xy/ch.w, st = ct.xy/ct.w;
  vec2 dv = sh - st; float len = length(dv);
  vec2 dn = len > 1e-6 ? dv/len : vec2(1., 0.);
  vec2 nrm = vec2(-dn.y, dn.x);
  float wpx = aB.w*(1. - k*.65);
  vec2 base = mix(st, sh, position.x);
  vec2 ndc = base + nrm*position.y*wpx + dn*(position.x*2. - 1.)*wpx;
  float w = mix(ct.w, ch.w, position.x), z = mix(ct.z/ct.w, ch.z/ch.w, position.x);
  gl_Position = vec4(ndc*w, z*w, w);
  vA = pow(1. - k, 1.4)*aCol.a; vCol = aCol.rgb; vQ = vec2(position.x, position.y);
}`;
const FRAG = /* glsl */`
varying float vA; varying vec3 vCol; varying vec2 vQ;
void main(){
  float across = 1. - abs(vQ.y);
  float along = mix(.25, 1., vQ.x);
  float a = smoothstep(0., .7, across)*along*vA;
  if (a < .003) discard;
  gl_FragColor = vec4(vCol*a, 1.);
}`;

export class Sparks {
  /** bursts: [{t0,x,y,z,n,speed,spread,angle,width,life,drag,color,gravity,stretch,jitter,intensity}] */
  constructor(bursts, seed = 7) {
    const R = rng(seed);
    let N = 0; for (const b of bursts) N += b.n;
    const mk = (k) => new Float32Array(N * k);
    const A = mk(4), B = mk(4), C = mk(4), Col = mk(4);
    let i = 0;
    for (const b of bursts) {
      const col = b.color || [.6, .85, 1], jit = b.jitter ?? .75;
      for (let k = 0; k < b.n; k++, i++) {
        const sp = (b.speed || 1) * (1 - jit + R() * jit * 2) * (0.35 + 0.65 * R());
        A.set([b.t0 + R() * (b.delay || 0), (b.life || .8) * (.55 + .45 * R()), sp, b.drag ?? 2.6], i * 4);
        B.set([b.x || 0, b.y || 0, b.z || 0, (b.width || .004) * (.6 + .8 * R())], i * 4);
        C.set([(b.angle || 0) + (R() - .5) * (b.spread ?? Math.PI * 2), R(), b.gravity || 0, b.stretch ?? 1], i * 4);
        const tint = R();
        Col.set([col[0] * (.8 + .4 * tint), col[1] * (.8 + .4 * tint), col[2], (b.intensity ?? 1) * (.6 + .6 * R())], i * 4);
      }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(Col, 4));
    g.instanceCount = N;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.count = N;
  }
  update(t) { this.mat.uniforms.uTime.value = t; }
}
