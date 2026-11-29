// quick GPU / throughput probe for headless Chrome on this machine
import puppeteer from 'puppeteer-core';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SIZE = parseInt(process.argv[2] || '1080', 10);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl',
    '--enable-gpu-rasterization', '--enable-zero-copy', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounds', '--disable-backgrounding-occluded-windows',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--no-sandbox',
  ],
  defaultViewport: { width: SIZE, height: SIZE, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
await page.setContent(`<!doctype html><body style="margin:0;background:#000">
<canvas id=c width=${SIZE} height=${SIZE} style="width:${SIZE}px;height:${SIZE}px;display:block"></canvas></body>`);
const info = await page.evaluate((SIZE) => {
  const c = document.getElementById('c');
  const gl = c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: false });
  if (!gl) return { err: 'no webgl2' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const out = {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    floatRT: !!gl.getExtension('EXT_color_buffer_float'),
    halfFloatRT: !!gl.getExtension('EXT_color_buffer_half_float'),
    floatLinear: !!gl.getExtension('OES_texture_float_linear'),
  };
  // heavy-ish fullscreen shader: 6-octave fbm warp x3 ~ resembles our backgrounds
  const vs = `#version 300 es
  in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0,1);} `;
  const fs = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform float t;
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p*=2.02; a*=.5; } return s; }
  void main(){ vec2 p=uv*3.; float a=fbm(p+t); float b=fbm(p+a*2.+t*.5); float c=fbm(p+b*2.-t*.3);
    o=vec4(vec3(a,b,c)*c+.1,1); }`;
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  window.__draw = (t) => { gl.uniform1f(gl.getUniformLocation(pr, 't'), t); gl.viewport(0, 0, SIZE, SIZE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); };
  const t0 = performance.now(); for (let i = 0; i < 10; i++) window.__draw(i * 0.1); out.gpu_ms_per_draw = (performance.now() - t0) / 10;
  return out;
}, SIZE);
console.log(JSON.stringify(info, null, 1));

async function bench(label, opts, n = 6) {
  const t0 = performance.now();
  let bytes = 0;
  for (let i = 0; i < n; i++) {
    await page.evaluate((i) => window.__draw(i * 0.37), i);
    const buf = await page.screenshot(opts);
    bytes += buf.length;
  }
  const dt = (performance.now() - t0) / n;
  console.log(`${label.padEnd(34)} ${dt.toFixed(0)} ms/frame   ${(bytes / n / 1e6).toFixed(2)} MB/frame`);
}
await bench('png', { type: 'png' });
await bench('png optimizeForSpeed', { type: 'png', optimizeForSpeed: true });
await bench('jpeg q100', { type: 'jpeg', quality: 100 });
await bench('webp q100 (lossless-ish)', { type: 'webp', quality: 100 });
await browser.close();
