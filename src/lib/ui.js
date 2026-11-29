// Canvas2D UI painters (generic, brand-neutral "web app" UI + cursors) — all text in Mona Sans.
export const FONT = '"Mona Sans", system-ui, sans-serif';
export const INK = '#0b1330', BLUE = '#0880f7', BLUE2 = '#1d6bd5', RED = '#ef4444', GREEN = '#16b364', GRAY = '#6b7691', LINE = '#dfe5f2';

export function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
export function txt(c, s, x, y, { size = 24, weight = 500, color = INK, align = 'left', base = 'alphabetic', ls = 0 } = {}) {
  c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = base;
  if ('letterSpacing' in c) c.letterSpacing = `${ls}px`;
  c.fillText(s, x, y);
}
export function trafficLights(c, x, y, r = 7, gap = 22) {
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(x + i * gap, y, r, 0, Math.PI * 2); c.fill(); });
}
export function lockIcon(c, cx, cy, s, color = '#fff') {
  c.save(); c.translate(cx, cy); c.scale(s, s); c.fillStyle = color; c.strokeStyle = color; c.lineWidth = .16; c.lineCap = 'round';
  rr(c, -.42, -.08, .84, .62, .12); c.fill(); c.beginPath(); c.arc(0, -.12, .26, Math.PI, 0); c.stroke(); c.restore();
}
export function checkIcon(c, cx, cy, s, color = GREEN, lw = .16) {
  c.save(); c.translate(cx, cy); c.scale(s, s); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-.4, .02); c.lineTo(-.1, .32); c.lineTo(.42, -.3); c.stroke(); c.restore();
}
export function crossIcon(c, cx, cy, s, color = RED, lw = .16) {
  c.save(); c.translate(cx, cy); c.scale(s, s); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-.34, -.34); c.lineTo(.34, .34); c.moveTo(.34, -.34); c.lineTo(-.34, .34); c.stroke(); c.restore();
}
export function spinnerArc(c, cx, cy, r, a0, color = '#fff', lw = 5) {
  c.save(); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy, r, a0, a0 + Math.PI * 1.35); c.stroke(); c.restore();
}

/** pointer arrow (tip at x,y) with optional label pill; returns bounds */
export function drawCursor(c, x, y, { color = BLUE, label = null, scale = 1, labelColor = null } = {}) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.shadowColor = 'rgba(8,20,60,.35)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 46); c.lineTo(12, 35); c.lineTo(21, 54); c.lineTo(31, 50); c.lineTo(22, 31); c.lineTo(37, 30); c.closePath();
  c.fillStyle = color; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke();
  if (label) {
    c.font = `700 24px ${FONT}`; const w = c.measureText(label).width + 30;
    c.shadowColor = 'rgba(8,20,60,.3)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    rr(c, 34, 44, w, 38, 19); c.fillStyle = labelColor || color; c.fill(); c.shadowColor = 'transparent';
    txt(c, label, 34 + w / 2, 70, { size: 22, weight: 700, color: '#fff', align: 'center' });
  }
  c.restore();
}

/** generic web-app window frame: returns body y offset */
export function windowFrame(c, W, H, url = 'workspace.app/login', dark = false) {
  c.fillStyle = dark ? '#0f1730' : '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = dark ? '#16203f' : '#f1f4fa'; c.fillRect(0, 0, W, 64);
  trafficLights(c, 38, 32);
  rr(c, W / 2 - 190, 14, 380, 36, 18); c.fillStyle = dark ? '#0b1330' : '#fff'; c.fill();
  txt(c, url, W / 2, 39, { size: 19, weight: 500, color: GRAY, align: 'center' });
  c.strokeStyle = dark ? '#243158' : LINE; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 64); c.lineTo(W, 64); c.stroke();
  return 64;
}

/** login-wall window variants (1024x704). st: {dots, banner(0..1), press, spin(angle) or null, caret} */
export function paintLogin(c, variant, st = {}) {
  const W = 1024, H = 704; c.clearRect(0, 0, W, H);
  windowFrame(c, W, H, variant === 'verify' ? 'workspace.app/challenge' : variant === 'code' ? 'workspace.app/2fa' : 'workspace.app/login');
  const cx = W / 2;
  const icon = (col, glyph = 'lock') => {
    const g = c.createLinearGradient(cx - 40, 110, cx + 40, 190); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    c.fillStyle = g; c.beginPath(); c.arc(cx, 148, 44, 0, 7); c.fill();
    if (glyph === 'lock') lockIcon(c, cx, 150, 44); else if (glyph === 'cross') crossIcon(c, cx, 148, 52, '#fff', .15); else if (glyph === 'check') checkIcon(c, cx, 148, 52, '#fff', .15);
  };
  const field = (y, label, val, dots = -1, caret = false, bad = false) => {
    rr(c, 232, y, 560, 62, 16); c.fillStyle = '#f8faff'; c.fill(); c.lineWidth = 2; c.strokeStyle = bad ? RED : LINE; c.stroke();
    txt(c, label, 252, y - 10, { size: 17, weight: 600, color: GRAY });
    if (dots >= 0) { c.fillStyle = INK; for (let i = 0; i < dots; i++) { c.beginPath(); c.arc(266 + i * 22, y + 31, 6.5, 0, 7); c.fill(); } if (caret) { c.fillRect(262 + dots * 22, y + 17, 2.5, 28); } }
    else txt(c, val, 252, y + 40, { size: 24, weight: 500, color: INK });
  };
  const button = (y, label, { color = BLUE, press = 0, spin = null, disabled = false } = {}) => {
    c.save(); c.translate(cx, y + 31); const s = 1 - press * .03; c.scale(s, s);
    rr(c, -280, -31, 560, 62, 16); c.fillStyle = disabled ? '#c9d1e3' : (press > .3 ? BLUE2 : color); c.fill();
    if (spin !== null) spinnerArc(c, 0, 0, 14, spin, '#fff', 4.5); else txt(c, label, 0, 9, { size: 24, weight: 700, color: '#fff', align: 'center' });
    c.restore();
  };
  if (variant === 'signin' || variant === 'signin2') {
    icon([BLUE, BLUE2]);
    txt(c, 'Sign in', cx, 262, { size: 58, weight: 800, align: 'center', ls: -1.5 });
    txt(c, variant === 'signin2' ? 'Please sign in again to continue' : 'Use your work account to continue', cx, 304, { size: 22, weight: 500, color: GRAY, align: 'center' });
    field(352, 'Email', 'alex@acme.com'); field(436, 'Password', '', st.dots ?? 0, !!st.caret);
    button(522, 'Continue', { press: st.press || 0, spin: st.spin ?? null });
    txt(c, 'Forgot password?', cx, 626, { size: 20, weight: 600, color: BLUE, align: 'center' });
  } else if (variant === 'expired') {
    icon([RED, '#c81e1e'], 'cross');
    txt(c, 'Session expired', cx, 262, { size: 58, weight: 800, align: 'center', ls: -1.5 });
    txt(c, 'For your security you were signed out', cx, 304, { size: 22, weight: 500, color: GRAY, align: 'center' });
    field(352, 'Email', 'alex@acme.com'); field(436, 'Password', '', 0, true);
    button(522, 'Sign in again', { color: RED });
  } else if (variant === 'verify') {
    icon([BLUE, BLUE2]);
    txt(c, 'Verify you’re human', cx, 262, { size: 52, weight: 800, align: 'center', ls: -1.2 });
    txt(c, 'One more step before you continue', cx, 304, { size: 22, weight: 500, color: GRAY, align: 'center' });
    rr(c, 232, 340, 560, 110, 18); c.fillStyle = '#f8faff'; c.fill(); c.lineWidth = 2; c.strokeStyle = LINE; c.stroke();
    rr(c, 262, 370, 50, 50, 10); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#b4bdd3'; c.stroke();
    spinnerArc(c, 287, 395, 15, st.spin ?? 1.2, BLUE, 5);
    txt(c, 'I’m not a robot', 336, 405, { size: 30, weight: 600 }); txt(c, 'Select all images with traffic lights', 336, 436, { size: 18, weight: 500, color: GRAY });
    button(478, 'Verify', { disabled: true });
  } else if (variant === 'code') {
    icon([BLUE, BLUE2]);
    txt(c, 'Enter the 6-digit code', cx, 262, { size: 48, weight: 800, align: 'center', ls: -1 });
    txt(c, 'We sent it to a***@acme.com', cx, 304, { size: 22, weight: 500, color: GRAY, align: 'center' });
    for (let i = 0; i < 6; i++) { const x = 212 + i * 100; rr(c, x, 346, 84, 100, 16); c.fillStyle = '#f8faff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = i < 3 ? BLUE : LINE; c.stroke(); if (i < 3) txt(c, ['4', '8', '2'][i], x + 42, 414, { size: 50, weight: 800, align: 'center' }); }
    button(484, 'Verify');
    txt(c, 'Resend code in 0:27', cx, 590, { size: 20, weight: 600, color: GRAY, align: 'center' });
  } else if (variant === 'attempts') {
    icon([RED, '#c81e1e'], 'lock');
    txt(c, 'Too many attempts', cx, 262, { size: 52, weight: 800, align: 'center', ls: -1.2 });
    txt(c, 'Try again in', cx, 306, { size: 22, weight: 500, color: GRAY, align: 'center' });
    txt(c, '14:59', cx, 420, { size: 110, weight: 800, color: RED, align: 'center', ls: -3 });
    button(478, 'Contact support', { disabled: true });
  } else if (variant === 'device') {
    icon([BLUE, BLUE2], 'lock');
    txt(c, 'New device detected', cx, 262, { size: 50, weight: 800, align: 'center', ls: -1.2 });
    txt(c, 'Is this you signing in from a Chrome on macOS?', cx, 304, { size: 21, weight: 500, color: GRAY, align: 'center' });
    rr(c, 232, 360, 270, 70, 16); c.fillStyle = BLUE; c.fill(); txt(c, 'It’s me', 367, 405, { size: 26, weight: 700, color: '#fff', align: 'center' });
    rr(c, 522, 360, 270, 70, 16); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = LINE; c.stroke(); txt(c, 'Not me', 657, 405, { size: 26, weight: 700, align: 'center' });
  }
  if (st.banner > 0.001) {                                   // red error toast sliding in
    const b = st.banner, y = -80 + b * 168;
    c.save(); c.shadowColor = 'rgba(200,30,30,.35)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
    rr(c, 160, y, 704, 74, 20); c.fillStyle = RED; c.fill(); c.restore();
    crossIcon(c, 206, y + 37, 34, '#fff', .17); txt(c, 'Session expired — sign in again', 244, y + 47, { size: 28, weight: 700, color: '#fff' });
  }
}
