// Background shaders: pearl marble (light world), blue void (heavy sections) and the site's navy→blue→white horizon.
import { THREE } from './gl.js';

export class Backgrounds {
  constructor(gl) {
    this.gl = gl;
    // ---- light "liquid pearl" marble (reference-video vibe): domain-warped fbm, ridged veins, soft specular
    this.marble = gl.pass(/* glsl */`
      uniform float uT; uniform float uPulse; uniform vec3 uCa; uniform vec3 uCb; uniform vec3 uCc; uniform vec2 uOff; uniform float uScale; uniform float uSheen; uniform float uExpo;
      varying vec2 vUv;
      float H(vec2 p, float t, out float vein){
        vec2 q = vec2(fbm(p + vec2(0., t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 3.4*q + vec2(1.7, 9.2) + t*1.3), fbm(p + 3.4*q + vec2(8.3, 2.8) - t));
        float f = fbm(p + 3.2*r);
        vein = 1. - abs(2.*fbm(p*1.35 + 2.2*r + t*.6) - 1.);
        vein = pow(vein, 5.);
        return f + .22*vein;
      }
      void main(){
        vec2 p = (vUv - .5)*uScale + uOff;
        float t = uT*.075, vein;
        float h = H(p, t, vein);
        vec3 col = mix(uCa, uCb, smoothstep(.2, .85, h));
        col = mix(col, uCc, vein*.42);
        // pseudo normal from screen-space derivatives -> soft specular like crumpled pearl foil
        vec2 g = vec2(dFdx(h), dFdy(h))*800.;
        vec3 n = normalize(vec3(-g, 1.));
        vec3 L = normalize(vec3(-.4, .6, .7));
        float spec = pow(max(dot(reflect(-L, n), vec3(0., 0., 1.)), 0.), 18.);
        float dif = dot(n, L)*.5 + .5;
        col *= .9 + .22*dif;
        col += vec3(1., .99, 1.)*spec*uSheen*(.35 + .65*uPulse);
        col *= uExpo;
        gl_FragColor = vec4(col, 1.);
      }`, { uT: 0, uPulse: 0, uCa: new THREE.Vector3(.91, .94, .995), uCb: new THREE.Vector3(.66, .76, .95), uCc: new THREE.Vector3(1, 1, 1), uOff: new THREE.Vector2(0, 0), uScale: 1.55, uSheen: .75, uExpo: 1 });

    // ---- blue void: near-black navy with radial glows + faint nebula (+ optional ring/horizon lines)
    this.voidp = gl.pass(/* glsl */`
      uniform float uT; uniform vec3 uBase; uniform vec3 uGlowA; uniform vec3 uGlowB; uniform vec2 uC; uniform float uSpread; uniform float uNeb; uniform float uPump; uniform float uRing; uniform float uRingR;
      varying vec2 vUv;
      void main(){
        vec2 p = vUv - .5 - uC; float r = length(p);
        vec3 col = uBase;
        col += uGlowA*exp(-r*r*uSpread)*(1. + .35*uPump);
        float n = fbm(p*2.6 + vec2(uT*.03, -uT*.02));
        col += uGlowB*n*exp(-r*1.8)*uNeb;
        if (uRing > 0.) { float rr = abs(r - uRingR); col += uGlowB*exp(-rr*rr*9000.)*uRing + uGlowA*exp(-rr*rr*500.)*uRing*.2; }
        float v = smoothstep(.95, .2, length(vUv - .5)*1.1); col *= .6 + .4*v;
        col += (hash21(gl_FragCoord.xy*.7 + uT) - .5)*.004;
        gl_FragColor = vec4(col, 1.);
      }`, { uT: 0, uBase: new THREE.Vector3(.008, .02, .07), uGlowA: new THREE.Vector3(.02, .16, .58), uGlowB: new THREE.Vector3(.05, .28, .9), uC: new THREE.Vector2(0, 0), uSpread: 9, uNeb: 1, uPump: 0, uRing: 0, uRingR: .3 });

    // ---- the site's hero: deep navy -> electric blue -> white horizon with a glass-lens arc
    this.horizon = gl.pass(/* glsl */`
      uniform float uT; uniform float uRise; uniform float uPulse; uniform vec2 uFlare; varying vec2 vUv;
      void main(){
        vec2 p = vUv - .5;
        float y = vUv.y;
        vec3 navy = vec3(.045, .09, .26), deep = vec3(.06, .22, .72), blue = vec3(.05, .36, .98), ice = vec3(.82, .9, 1.), white = vec3(.97, .985, 1.);
        // arc: large circle whose top edge crosses the frame
        vec2 cc = vec2(0., -.98 + uRise*.0); float R = 1.28;
        float dist = length(p - cc) - R;                     // <0 inside the lens disc
        float h = clamp((y - .0)*1.0, 0., 1.);
        vec3 sky = mix(deep, navy, smoothstep(.15, .95, y));
        vec3 inner = mix(white, blue, smoothstep(-.12, .62, y + (dist < 0. ? -dist*.35 : 0.)));
        inner = mix(inner, ice, .25*(1. - smoothstep(.0, .4, y)));
        float inside = 1. - smoothstep(-.004, .004, dist);
        vec3 col = mix(sky + vec3(.0, .03, .12)*exp(-dist*dist*60.), inner, inside);
        // glassy rim: bright hairline + soft outer halo
        col += vec3(.7, .85, 1.)*exp(-dist*dist*52000.)*1.1 + vec3(.25, .45, 1.)*exp(-dist*dist*1500.)*.22;
        // flare on the rim
        vec2 d = p - uFlare; col += vec3(.85, .93, 1.)*(exp(-abs(d.y)*190.)*exp(-abs(d.x)*7.5)*1.6 + exp(-length(d)*34.)*.9);
        col = mix(col, col*1.12, uPulse*.3);
        col += (hash21(gl_FragCoord.xy*.7 + uT) - .5)*.004;
        gl_FragColor = vec4(col, 1.);
      }`, { uT: 0, uRise: 0, uPulse: 0, uFlare: new THREE.Vector2(.33, .31) });
  }
}
