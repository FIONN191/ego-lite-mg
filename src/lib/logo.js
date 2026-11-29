// The real ego(lite) logo: vector path taken verbatim from lite.ego.app, rasterised crisply into canvas textures.
// Subpaths 0..2 = the disc mark, the rest = the "ego(lite)" wordmark.
export async function loadLogo(gl, { scale = 28 } = {}) {
  const j = await (await fetch('/assets/site/logo-path.json')).json();
  const parts = j.d.split(/(?=M)/);
  const markP = new Path2D(parts.slice(0, 3).join('')), wordP = new Path2D(parts.slice(3).join('')), allP = new Path2D(j.d);
  const mk = (path, x0, y0, w, h, color = '#fff') => {
    const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d'); g.scale(scale, scale); g.translate(-x0, -y0); g.fillStyle = color; g.fill(path);
    const t = gl.tex(c); t.userData.aspect = w / h; return t;
  };
  return {
    word: mk(wordP, 46, 1.5, 75, 21),               // "ego(lite)" letters only  (aspect ~3.57)
    mark: mk(markP, 0, 0, 40.4, 24),                 // flat three-shape mark
    lock: mk(allP, 0, 0, 120.41, 24),                // full lock-up
    wordDark: mk(wordP, 46, 1.5, 75, 21, '#0a1a5c'),
    lockDark: mk(allP, 0, 0, 120.41, 24, '#0a1a5c'),
    aspect: { word: 75 / 21, mark: 40.4 / 24, lock: 120.41 / 24 },
  };
}
