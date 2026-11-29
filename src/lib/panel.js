// Textured rounded-corner panels with soft SDF shadows — the "windows" of the 2.5D world.
import { THREE, GLSL_COMMON } from './gl.js';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`;
const FRAG = GLSL_COMMON + /* glsl */`
uniform sampler2D tMap; uniform vec2 uSize; uniform float uRadius; uniform float uOpacity; uniform float uBias;
uniform vec4 uTint; uniform float uEdge; uniform float uHasTex; uniform vec4 uCol; uniform vec4 uUvRect; uniform float uLum;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5)*uSize;
  float d = sdRoundBox(p, uSize*.5, uRadius);
  float aa = fwidth(d)*.9 + 1e-6;
  float m = 1. - smoothstep(-aa, aa, d);
  vec2 uv = uUvRect.xy + vUv*uUvRect.zw;
  vec4 t = uHasTex > .5 ? texture2D(tMap, uv, uBias) : uCol;
  vec3 c = mix(t.rgb, uTint.rgb, uTint.a) * uLum;
  c += exp(-pow((d + .0022)/.002, 2.))*uEdge;
  gl_FragColor = vec4(c, t.a*m*uOpacity);
}`;
const SFRAG = GLSL_COMMON + /* glsl */`
uniform vec2 uSize; uniform vec2 uBox; uniform float uRadius; uniform float uBlur; uniform float uOpacity; uniform vec3 uCol; varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5)*uSize;
  float d = sdRoundBox(p, uBox*.5, uRadius);
  float a = 1. - smoothstep(-uBlur*.25, uBlur, d); a *= a;
  gl_FragColor = vec4(uCol, a*uOpacity);
}`;

const planeGeo = new THREE.PlaneGeometry(1, 1);

export class Panel {
  constructor({ tex = null, w = 1, h = .6, radius = .02, color = [1, 1, 1, 1], shadow = true, blur = .06, shadowOpacity = .32, shadowCol = [.02, .05, .16], edge = 0, order = 0, uvRect = [0, 0, 1, 1] } = {}) {
    this.w = w; this.h = h; this.group = new THREE.Group();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false,
      uniforms: { tMap: { value: tex }, uSize: { value: new THREE.Vector2(w, h) }, uRadius: { value: radius }, uOpacity: { value: 1 }, uBias: { value: 0 },
        uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uEdge: { value: edge }, uHasTex: { value: tex ? 1 : 0 }, uCol: { value: new THREE.Vector4(...color) }, uUvRect: { value: new THREE.Vector4(...uvRect) }, uLum: { value: 1 } },
    });
    this.body = new THREE.Mesh(planeGeo, this.mat); this.body.scale.set(w, h, 1); this.body.renderOrder = order; this.group.add(this.body);
    if (shadow) {
      const pad = blur * 2.2;
      this.smat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SFRAG, transparent: true, depthWrite: false, depthTest: false,
        uniforms: { uSize: { value: new THREE.Vector2(w + pad * 2, h + pad * 2) }, uBox: { value: new THREE.Vector2(w, h) }, uRadius: { value: radius }, uBlur: { value: blur }, uOpacity: { value: shadowOpacity }, uCol: { value: new THREE.Vector3(...shadowCol) } } });
      this.shadow = new THREE.Mesh(planeGeo, this.smat); this.shadow.scale.set(w + pad * 2, h + pad * 2, 1); this.shadow.position.set(0, -h * .035, -.0005); this.shadow.renderOrder = order - 0.5; this.group.add(this.shadow);
    }
  }
  setTex(tex) { this.mat.uniforms.tMap.value = tex; this.mat.uniforms.uHasTex.value = tex ? 1 : 0; }
  /** x,y,z position; rx,ry,rz rotation (rad); s uniform scale; opacity; bias = mip blur; tint [r,g,b,amount]; lum brightness */
  set({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, opacity = 1, bias = 0, tint = null, shadow = null, lum = 1, edge = null } = {}) {
    const g = this.group; g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.set(s * sx, s * sy, 1);
    const u = this.mat.uniforms; u.uOpacity.value = opacity; u.uBias.value = bias; u.uLum.value = lum;
    if (tint) u.uTint.value.set(tint[0], tint[1], tint[2], tint[3]); else u.uTint.value.w = 0;
    if (edge !== null) u.uEdge.value = edge;
    if (this.smat) this.smat.uniforms.uOpacity.value = (shadow ?? this.baseShadow ?? this.smat.uniforms.uOpacity.value);
    if (this.smat && this.baseShadow === undefined) this.baseShadow = this.smat.uniforms.uOpacity.value;
    g.visible = opacity > 0.002;
    return this;
  }
}
