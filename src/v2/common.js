// v2 shared pieces: blue brush stroke, concentric "button" rings, vector ego app icon, glass dock pill.
import { THREE, makeCanvas } from '../lib/gl.js';
import { rr } from '../lib/ui.js';

export function makeStroke(gl) {
  return gl.pass(/* glsl */`
    uniform vec2 uP0; uniform vec2 uP1; uniform vec2 uP2; uniform vec2 uSeg; uniform float uW; uniform float uA; uniform vec3 uCol; varying vec2 vUv;
    vec2 bez(float t){ float u = 1. - t; return u*u*uP0 + 2.*u*t*uP1 + t*t*uP2; }
    void main(){
      vec2 p = vUv - .5; float best = 1e9, bt = 0.;
      for (int i = 0; i < 40; i++) { float t = mix(uSeg.x, uSeg.y, float(i)/39.); float d = length(p - bez(t)); if (d < best) { best = d; bt = t; } }
      float k = (bt - uSeg.x)/max(uSeg.y - uSeg.x, 1e-4);
      float w = uW*pow(clamp(sin(3.14159*clamp(k, 0., 1.)*.92 + .1), 0., 1.), .8);
      float core = 1. - smoothstep(w*.55, w, best);
      float glow = exp(-best*best/(w*w*7. + 1e-5))*.55;
      float a = clamp(core + glow*.6, 0., 1.)*uA;
      vec3 c = mix(uCol, vec3(.55, .78, 1.), clamp(glow*.9 - core*.3, 0., 1.));
      gl_FragColor = vec4(c, a);
    }`, { uP0: new THREE.Vector2(.5, .3), uP1: new THREE.Vector2(.1, .44), uP2: new THREE.Vector2(-.23, .05), uSeg: new THREE.Vector2(0, 1), uW: .03, uA: 1, uCol: new THREE.Vector3(.08, .33, 1.) }, { blending: THREE.NormalBlending });
}

export function makeRings(gl) {
  return gl.pass(/* glsl */`
    uniform vec2 uC; uniform float uR; uniform float uT; uniform float uPulse; uniform float uAmt; uniform float uPhase; varying vec2 vUv;
    void main(){
      vec2 p = vUv - .5 - uC; float d = length(p);
      float acc = 0.;
      float wt[5]; wt[0] = .62; wt[1] = .32; wt[2] = .2; wt[3] = .12; wt[4] = .07;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float r = uR*(1. + .24*fi + uPulse*(.045 + .022*fi));
        acc += (1. - smoothstep(r - .0035, r + .0035, d))*wt[i];
      }
      vec3 deep = vec3(.01, .04, .3), mid = vec3(.03, .15, .74), hot = vec3(.1, .34, .9);
      float core = exp(-d*d/(uR*uR)*1.6);
      vec3 col = mix(deep, mid, clamp(acc*1.1, 0., 1.))*acc*.85 + hot*core*.2*uAmt;
      // expanding hairline rings
      for (int k = 0; k < 3; k++) { float ph = fract(uPhase + float(k)/3.); float rr = uR*(1.05 + 1.5*ph); col += vec3(.25, .55, 1.)*exp(-pow((d - rr)/.006, 2.))*(1. - ph)*.5*uAmt; }
      gl_FragColor = vec4(col*uAmt, 1.);
    }`, { uC: new THREE.Vector2(0, 0), uR: .2, uT: 0, uPulse: 0, uAmt: 1, uPhase: 0 }, { blending: THREE.AdditiveBlending });
}

/** The real ego(lite) app icon, redrawn as vector: white squircle + dark gradient mark (from the official logo path). */
export function drawEgoIcon(canvas, markPath) {
  const S = canvas.width, g = canvas.getContext('2d'); g.clearRect(0, 0, S, S);
  const grd = g.createLinearGradient(0, 0, 0, S); grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#eceef2');
  rr(g, 0, 0, S, S, S * .225); g.fillStyle = grd; g.fill();
  g.save(); g.translate(S * .105, S * .5 - 24 * 17.0 * S / 1024 / 2 * 1.0); const k = S * .79 / 40.4; g.scale(k, k);
  const gr2 = g.createLinearGradient(0, 0, 0, 24); gr2.addColorStop(0, '#5a5a5e'); gr2.addColorStop(.45, '#17171a'); gr2.addColorStop(1, '#000');
  g.fillStyle = gr2; g.fill(markPath); g.lineWidth = .35; g.strokeStyle = 'rgba(120,120,130,.9)'; g.stroke(markPath); g.restore();
}
export function markPath2D(parts) { return new Path2D(parts.slice(0, 3).join('')); }

export function drawDockPill(canvas) {
  const W = canvas.width, H = canvas.height, g = canvas.getContext('2d'); g.clearRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,.16)');
  rr(g, 6, 6, W - 12, H - 12, H * .3); g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
}
