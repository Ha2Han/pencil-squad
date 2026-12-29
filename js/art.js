/* 모든 그림. 볼펜으로 그린 낙서처럼 선이 조금씩 떨린다(boil).
   아군은 색연필로 칠한 문구류, 적은 검은 잉크 덩어리라 작은 화면에서도 편이 갈린다. */
const Art = (() => {
  const INK = '#2b2a33', BLOT = '#211d38';
  let c, J = 0, K = 0, tint = null, pen = INK; // pen: 대전 상대는 빨간 볼펜 선으로 그린다
  const hs = n => { const x = Math.sin(n * 127.1 + J * 311.7) * 43758.5; return x - Math.floor(x) - .5; };
  const j = () => hs(++K) * 1.5;
  /* pts: 평평한 좌표 배열. o.s=부드럽게, o.open=열린 선, o.w=선 굵기, o.l=선 색 */
  function P(pts, fill, o = {}) {
    const n = pts.length / 2, q = []; for (let i = 0; i < n; i++) q.push([pts[i * 2] + j(), pts[i * 2 + 1] + j()]);
    c.beginPath();
    if (o.s && !o.open) { let a = q[n - 1], b = q[0]; c.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let i = 0; i < n; i++) { a = q[i]; b = q[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } c.closePath(); }
    else if (o.s) { c.moveTo(...q[0]); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); c.lineTo(...q[n - 1]); }
    else { c.moveTo(...q[0]); for (let i = 1; i < n; i++) c.lineTo(...q[i]); if (!o.open) c.closePath(); }
    if (fill) { c.fillStyle = tint || fill; c.fill(); }
    if (o.l !== 0) { c.strokeStyle = o.l || pen; c.lineWidth = o.w || 2.4; c.stroke(); }
  }
  function O(x, y, rx, ry, fill, o = {}) { const p = [], n = o.n || 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283; p.push(x + Math.cos(a) * rx * 1.05, y + Math.sin(a) * ry * 1.05); } P(p, fill, { s: 1, ...o }); }
  const L = (pts, o) => P(pts, null, { open: 1, ...o });
  const dot = (x, y, r = 2, col = INK) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); };
  const rect = (x, y, w, h, f, o) => P([x, y, x + w, y, x + w, y + h, x, y + h], f, o);
  // 얼굴. m: 0 평소, 1 공격, 2 아픔
  function face(x, y, m, g = 5) {
    if (m === 2) { L([x - g - 2, y - 2, x - g + 2, y + 1, x - g - 2, y + 3], { w: 1.8 }); L([x + g + 2, y - 2, x + g - 2, y + 1, x + g + 2, y + 3], { w: 1.8 }); O(x, y + 7, 2.2, 2.6, '#a33', { w: 1.2, n: 6 }); return; }
    dot(x - g, y, 2.1); dot(x + g, y, 2.1);
    if (m === 1) { L([x - g - 3, y - 6, x - g + 3, y - 4], { w: 2 }); L([x + g - 3, y - 4, x + g + 3, y - 6], { w: 2 }); O(x, y + 6.5, 3.2, 2.6, '#a33', { w: 1.3, n: 6 }); } else L([x - 3, y + 5, x, y + 7, x + 3, y + 5], { w: 1.8, s: 1 });
  }
  function legs(x, w, a, col = INK) { const s = Math.sin(a) * 5, z = Math.cos(a) * 3; L([x - w, -9, x - w + s * .5, -4, x - w + s, -Math.max(0, z), x - w + s + 4, -Math.max(0, z)], { w: 2.6, l: col }); L([x + w, -9, x + w - s * .5, -4, x + w - s, -Math.max(0, -z), x + w - s + 4, -Math.max(0, -z)], { w: 2.6, l: col }); }
  const eyeW = (x, y, r, m, dx = -1) => { O(x, y, r, r * 1.1, '#fff', { l: 0, n: 7 }); if (m === 2) { L([x - r * .6, y - r * .5, x + r * .6, y + r * .5], { w: 1.8 }); L([x + r * .6, y - r * .5, x - r * .6, y + r * .5], { w: 1.8 }); } else dot(x + dx * r * .3, y + r * .15, r * .45, BLOT); };
  const lean = (a, px = 0, py = 0) => { c.translate(px, py); c.rotate(a); c.translate(-px, -py); };

  /* p: {a 걷기 위상, k 공격 진행 -1(준비)~0~1(타격 직후), m 표정, t 시간} */
  const U = {
    mong(p) { lean(p.k * .55); legs(0, 6, p.a); L([10, -22, 17, -18 - p.k * 8], { w: 2.4 }); L([-10, -22, -15, -15], { w: 2.4 });
      P([-12, -40, 12, -40, 11, -9, -11, -9], '#ffcf33'); L([-4, -39, -4, -34], { w: 1.4 }); L([5, -39, 5, -34], { w: 1.4 }); rect(-12, -14, 24, 5, '#f58c9b', { w: 1.8 });
      P([-12, -40, -4, -36, 4, -41, 12, -38, 3, -56, -3, -56], '#f3d3a4'); P([-4.5, -52, 4.5, -52, 0, -62], INK); face(1, -28, p.m); },
    mal(p) { lean(p.k * .3); legs(0, 11, p.a); P([-22, -44, 17, -46, 22, -40, 22, -10, -20, -8, -24, -14], '#fffdf6'); P([-23, -26, 22, -28, 22, -10, -20, -8, -24, -13], '#4d8fe0'); L([-22, -20, 22, -22], { w: 3, l: '#fff' });
      L([22, -26, 29, -30 - p.k * 4], { w: 2.6 }); L([-22, -26, -28, -20], { w: 2.6 }); face(3, -36, p.m, 6); dot(-14, -38, 1, '#bbb'); dot(-17, -34, 1.4, '#bbb'); },
    chal(p) { const o = p.k < 0 ? .5 * -p.k : .12; legs(-2, 9, p.a); P([-24, -18, 24, -18, 27, -12, 24, -8, -24, -8], '#5b5f6e'); rect(-20, -22, 38, 5, '#c9ced8', { w: 1.8 });
      c.save(); c.translate(-20, -20); c.rotate(-o); P([-4, 0, -4, -18, 6, -22, 40, -16, 47, -8, 45, -2, 6, 0], '#e8503e', { s: 0 }); face(22, -11, p.m); c.restore(); dot(-20, -19, 3); },
    pin(p) { const h = p.air ? 0 : Math.abs(Math.sin(p.a)) * 9; c.translate(0, -h); lean(.25 + p.k * .7, 0, -16); P([-2, -20, 2, -20, 0, 0], '#c9ced8', { w: 2 }); P([-13, -22, 13, -22, 10, -17, -10, -17], '#2f9e5b'); P([-7, -22, 7, -22, 8, -34, -8, -34], '#3cc274'); O(0, -38, 13, 7, '#3cc274'); face(2, -29, p.m, 4); },
    ja(p) { lean(p.k > 0 ? p.k * 1.15 : p.k * .3); legs(0, 6, p.a); P([-11, -86, 11, -87, 11, -8, -11, -8], '#d9ef7a'); for (let i = 0; i < 12; i++) L([11, -82 + i * 6, 11 - (i % 5 ? 4 : 8), -82 + i * 6], { w: 1.4 });
      L([11, -36, 19, -44], { w: 2.4 }); L([-11, -36, -18, -30], { w: 2.4 }); face(-1, -56, p.m, 4); L([-8, -47, -4, -50, -1, -47, 2, -50, 6, -47], { w: 2.6, s: 1 }); },
    pul(p) { lean(p.k * .35); legs(0, 7, p.a); rect(-13, -40, 26, 32, '#ff8fb1'); rect(-13, -26, 26, 9, '#fff', { w: 1.6 }); rect(-11, -47, 22, 8, '#e9e4f5', { w: 2 }); P([-9, -47, 9, -47, 8, -58, 3, -61 - p.k * 4, -7, -57], '#fffbe0', { s: 0 }); face(1, -34, p.m); L([13, -28, 20, -34 - p.k * 10], { w: 2.4 }); dot(21, -36 - p.k * 10, 3.5, '#fff7c4'); },
    dol(p) { const r = p.a * .5; legs(0, 7, p.a); O(0, -30, 23, 23, '#54c6c0', { n: 11 }); O(0, -30, 15, 15, '#eefaf7', { n: 9 }); for (let i = 0; i < 5; i++) { const a = r + i * 1.257; L([Math.cos(a) * 17, -30 + Math.sin(a) * 17, Math.cos(a) * 21, -30 + Math.sin(a) * 21], { w: 1.4 }); } P([18, -44, 30 + p.k * 8, -48, 33 + p.k * 8, -40, 22, -34], '#bdeeea', { w: 1.8 }); face(1, -32, p.m); },
    ssak(p) { const o = p.k < 0 ? .42 : p.k > 0 ? .04 : .18; lean(p.k > 0 ? .5 * p.k : 0); for (const s of [-1, 1]) { c.save(); c.translate(0, -34); c.rotate(o * s); P([-4 * s, 2, 5 * s, 0, 1.5 * s, -44, -1 * s, -46], '#dfe5ee', { w: 2.2 }); c.restore(); }
      for (const s of [-1, 1]) { const w = Math.sin(p.a) * 3 * s; O(9 * s + w, -13, 9, 12, '#ff9a3c'); O(9 * s + w, -13, 4, 6.5, '#fffaf0', { w: 1.8, n: 7 }); } O(0, -33, 12, 10, '#ff9a3c'); face(1, -34, p.m, 4); },
    beon(p) { lean(p.k * -.12); legs(-2, 9, p.a); P([-24, -36, 14, -38, 14, -11, -24, -10], '#ffe93b'); rect(-24, -36, 9, 26, '#5b5f6e'); P([14, -34, 23, -31, 23, -17, 14, -14], '#4a4d5a'); P([23, -29, 34, -31, 30, -19, 23, -19], p.k ? '#fffb9a' : '#e7ff3a'); face(2, -26, p.m); },
    man(p) { lean(p.k * .22); P([-8, -62, -34 - Math.sin(p.t * 5) * 4, -38, -30 - Math.sin(p.t * 5 + 1) * 5, -10, -10, -16], '#d8433b', { s: 0 }); legs(0, 8, p.a); P([-15, -66, 15, -66, 17, -30, 11, -8, -11, -8, -17, -30], '#27407e'); L([-16, -32, 16, -32], { w: 4, l: '#f2c14b' }); P([-15, -66, -11, -82, 0, -90, 11, -82, 15, -66], '#27407e'); L([-15, -66, 15, -66], { w: 4, l: '#f2c14b' });
      P([-9, -60, 11, -60, 11, -46, -9, -46], '#f6e3c8', { w: 2 }); face(2, -55, p.m, 4); L([4, -88, -4, -100, -14, -98], { w: 3, s: 1, l: '#d8433b' });
      c.save(); c.translate(17, -36); c.rotate(p.k * .75 - .35); P([0, -4, 26, -6, 36, -10, 56, 0, 36, 10, 26, 6, 0, 4], '#f2c14b'); L([34, 0, 54, 0], { w: 1.6 }); dot(33, 0, 2.4); c.restore(); },
  };
  // 적은 왼쪽을 본다
  const drip = (x, y, w, h, n, seed, t) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = 1 + Math.sin(i * 2.4 + seed) * .1 + Math.sin(t * 5 + i * 1.7) * .035; p.push(x + Math.cos(a) * w * r, y + Math.sin(a) * h * r); } return p; };
  const F = {
    drop(p) { const q = Math.abs(Math.sin(p.a)) * 4; lean(-p.k * .4); P([0, -44 - q, 9, -30, 17, -14, 12, -2, -12, -2, -17, -14, -9, -30], BLOT, { s: 1, l: BLOT }); eyeW(-8, -18, 5, p.m); eyeW(4, -18, 5, p.m); if (p.k) O(-4, -8, 4, 3, '#e06a7a', { l: 0 }); dot(7, -30, 2, '#6d66a0'); },
    run(p) { c.transform(1, 0, .25, 1, 0, 0); const w = Math.sin(p.a * 1.4) * 3; P([-22, -12, -14, -24, 4, -22 + w, 34, -30, 22, -17, 40, -14 - w, 20, -8, 30, -2, -12, -1], BLOT, { s: 0, l: BLOT, w: 3 }); eyeW(-12, -14, 4.4, p.m); eyeW(-3, -15, 4.4, p.m); L([-18, -21, -9, -18], { w: 2, l: '#fff' }); },
    crum(p) { lean(Math.sin(p.a) * .12 - p.k * .3, 0, -22); P([-24, -30, -12, -48, 6, -44, 22, -50, 28, -26, 20, -4, -2, -1, -22, -6, -29, -18], '#d9d6cf', { w: 2.6 }); L([-12, -48, -2, -32, -20, -20], { w: 1.4 }); L([22, -50, 10, -30, 28, -26], { w: 1.4 }); L([10, -30, 6, -14, 20, -4], { w: 1.4 }); O(-10, -27, 6, 6, BLOT, { l: 0 }); O(4, -26, 6, 6, BLOT, { l: 0 }); dot(-12, -27, 2, '#fff'); dot(2, -26, 2, '#fff'); L([-13, -13, -7, -16, -1, -13, 5, -16], { w: 2.2 }); if (p.m === 2) L([-18, -37, -4, -33], { w: 2.4 }); },
    spit(p) { const s = p.k < 0 ? 1.15 : 1; P(drip(3, -21, 18 * s, 19 * s, 9, 2, p.t), BLOT, { s: 1, l: BLOT }); P([-10, -24, -30 + p.k * 7, -27, -30 + p.k * 7, -15, -10, -13], BLOT, { l: BLOT }); O(-30 + p.k * 7, -21, 3.5, 7, '#6d66a0', { w: 1.4 }); eyeW(-2, -31, 5.5, p.m); eyeW(9, -30, 4, p.m); L([-6, -3, -8, 0], { w: 4, l: BLOT }); L([12, -4, 14, 0], { w: 4, l: BLOT }); },
    snake(p) { const q = []; for (let i = 0; i < 46; i++) { const u = i / 45, a = u * 20 + p.a * .6; q.push(34 - u * 50 + Math.cos(a) * 9, -14 - u * 12 + Math.sin(a) * 13); } L(q, { w: 3.6, s: 1, l: BLOT }); O(-20 - Math.max(0, p.k) * 24, -34, 13, 11, BLOT, { l: BLOT }); eyeW(-26 - Math.max(0, p.k) * 24, -37, 4.4, p.m); eyeW(-16 - Math.max(0, p.k) * 24, -37, 4.4, p.m); L([-30 - Math.max(0, p.k) * 24, -28, -40 - Math.max(0, p.k) * 24, -27], { w: 2.4, l: '#e2453c' }); },
    coffee(p) { lean(Math.sin(p.a) * .1, 0, -26); O(0, -27, 25, 25, null, { w: 9, l: '#7a4a25', n: 12 }); O(1, -27, 27, 26, null, { w: 1.6, l: '#a9764a', n: 12 }); for (const x of [-8, 6]) { O(x, -28, 5.5, 6, '#fff', { w: 1.6, l: '#7a4a25', n: 7 }); dot(x - 1, -27, 1.6, '#5a3216'); L([x - 5, -34, x + 5, -33], { w: 2, l: '#7a4a25' }); } L([-6, -17, 4, -17], { w: 2.4, l: '#7a4a25' }); for (const x of [-9, 8]) { const s = Math.sin(p.t * 3 + x) * 4; L([x, -58, x + s, -65, x - s, -72, x, -80], { w: 2, s: 1, l: '#a9764a' }); } },
    ghost(p) { const f = Math.sin(p.t * 3) * 4; c.translate(0, -8 + f); P([-18, -4, -20, -34, -8, -54, 10, -54, 21, -34, 20, -6, 12, -14, 5, -2, -3, -13, -10, -1], '#fff', { s: 0, w: 2.8 }); O(-8, -35, 4.5, 7, BLOT, { l: 0 }); O(6, -35, 4.5, 7, BLOT, { l: 0 }); O(-2, -21, 4 + Math.abs(p.k) * 3, 4 + Math.abs(p.k) * 4, BLOT, { l: 0 }); rect(-7, -66, 15, 12, '#4d8fe0', { w: 2 }); },
    blot(p) { const s = p.k < 0 ? 1.06 : 1; lean(-p.k * .14); P(drip(0, -56, 60 * s, 56 / s, 14, 1, p.t), BLOT, { s: 1, l: BLOT }); for (const x of [-38, -12, 22, 42]) L([x, -18, x + Math.sin(p.a + x) * 3, 0], { w: 11, l: BLOT }); eyeW(-24, -68, 13, p.m); eyeW(12, -66, 10, p.m); L([-42, -88, -16, -80], { w: 4, l: '#fff' }); L([2, -78, 24, -84], { w: 4, l: '#fff' }); P([-38, -40, -24, -30, -10, -40, 4, -30, 18, -40, 4, -20, -24, -20], '#e06a7a', { w: 2, l: '#fff' }); P([-26, -108, -32, -132, -16, -120, -4, -138, 8, -120, 24, -132, 18, -108], '#ffcf33'); },
    redpen(p) { lean(-p.k * .3); legs(0, 13, p.a, '#8b1d1d'); P([-20, -108, 20, -110, 22, -26, 8, -10, -8, -10, -22, -26], '#e2453c', { w: 3 }); rect(-23, -132, 46, 26, '#8b1d1d', { w: 3 }); L([20, -128, 32, -124, 30, -84], { w: 5, l: '#8b1d1d' }); eyeW(-11, -84, 9, p.m); eyeW(9, -84, 9, p.m); L([-24, -99, -4, -92], { w: 4 }); L([20, -99, 2, -92], { w: 4 }); P([-14, -62, 14, -62, 9, -50, -9, -50], '#fff', { w: 2.4 }); L([-5, -62, -5, -50], { w: 1.6 }); L([4, -62, 4, -50], { w: 1.6 });
      c.save(); c.translate(-22, -58); c.rotate(-p.k * .9 + .2); L([0, 0, -26, -10], { w: 5, l: '#8b1d1d' }); O(-42, -16, 18, 18, null, { w: 4, l: '#e2453c' }); L([-52, -24, -34, -8], { w: 4, l: '#e2453c' }); L([-34, -25, -50, -7], { w: 4, l: '#e2453c' }); c.restore(); },
    octo(p) { for (let i = 0; i < 6; i++) { const x = -46 + i * 18, s = Math.sin(p.a + i * 1.1) * 7, up = i < 2 ? -Math.max(0, p.k) * 34 : 0; L([x * .6, -44, x, -24, x + s - (i < 2 ? 14 : 0), -4 + up, x + s - 12, -3 + up * 1.4], { w: 13, s: 1, l: BLOT }); dot(x * .85, -26, 3, '#6d66a0'); } P(drip(2, -92, 54, 58, 13, 4, p.t * .7), BLOT, { s: 1, l: BLOT }); O(16, -122, 14, 8, '#403a66', { l: 0 }); eyeW(-24, -84, 14, p.m); eyeW(12, -84, 12, p.m); L([-42, -104, -12, -96], { w: 4, l: '#fff' }); L([2, -97, 26, -103], { w: 4, l: '#fff' }); O(-8, -58, 9, 7 + Math.abs(p.k) * 5, '#6d66a0', { w: 3, l: '#fff' }); },
  };
  const SIZE = { blot: 140, redpen: 134, octo: 152, man: 100, ja: 88, ssak: 80, coffee: 74 };

  function actor(ctx, id, p) { // 발끝이 (0,0)
    c = ctx; J = p.boil || 0; K = (p.seed || 0) * 97 % 991; tint = p.flash ? '#fff' : null; pen = p.rival ? '#c4231b' : INK; c.lineJoin = c.lineCap = 'round';
    p = { a: 0, k: 0, m: 0, t: 0, ...p }; c.save(); (U[id] || F[id])(p); c.restore(); tint = null; pen = INK;
  }
  function portrait(cv, id, px = 64, opt = {}) {
    const d = Math.min(3, window.devicePixelRatio || 1), h = SIZE[id] || 66; cv.width = cv.height = px * d; if (!opt.fluid) cv.style.width = cv.style.height = px + 'px';
    const x = cv.getContext('2d'), k = px * d / (h + 12); x.translate(px * d / 2, px * d * .94); x.scale(k, k); if (opt.dark) x.globalAlpha = .9;
    actor(x, id, { seed: 3, k: id === 'ja' ? 0 : 0 });
    if (opt.dark) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#b9b3a6'; x.fillRect(0, 0, 999, 999); } return cv;
  }

  /* 배경 종이. ch: 0 줄공책 1 모눈 2 스케치북. w,h는 화면 크기, cam은 왼쪽 끝 세계 좌표, z는 배율, gy는 땅 높이 */
  const DOODLE = [['가', '나', '다', '라', '받침', '띄어쓰기', '참 잘했어요'], ['3×7=21', 'x+y=9', '½', 'π', '√16', '7÷0=?', '∴'], ['하늘', '바다', '노을', '별']];
  function paper(ctx, ch, w, h, cam, z, gy, L0) {
    c = ctx; J = 0; tint = null; c.fillStyle = ['#fdfaf0', '#f8fbf6', '#f6efdf'][ch]; c.fillRect(0, 0, w, h);
    const sx = x => (x - cam) * z;
    if (ch === 2) { // 크레용 언덕
      const hill = (y, amp, f, par, col) => { c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) { const u = (x / z + cam * par) * f; c.lineTo(x, gy - (y + Math.sin(u) * amp + Math.sin(u * 2.3) * amp * .4) * z); } c.lineTo(w, h); c.fillStyle = col; c.fill(); };
      hill(120, 30, .006, .3, '#cfe3ea'); hill(62, 22, .009, .55, '#d5e5c4'); c.fillStyle = '#ecdcb9'; c.fillRect(0, gy, w, h - gy);
      c.strokeStyle = 'rgba(150,120,70,.13)'; c.lineWidth = 1; for (let i = -h; i < w; i += 11) { c.beginPath(); c.moveTo(i, gy + 2); c.lineTo(i + (h - gy) * .7, h); c.stroke(); }
    } else {
      const g = ch ? 26 * z : 38 * z; c.strokeStyle = ch ? '#d3e6d6' : '#c5dff0'; c.lineWidth = Math.max(1, 1.2 * z); c.beginPath();
      for (let y = gy % g; y < h; y += g) { c.moveTo(0, y); c.lineTo(w, y); } if (ch) for (let x = -((cam * z) % g); x < w; x += g) { c.moveTo(x, 0); c.lineTo(x, h); } c.stroke();
      if (!ch) { c.strokeStyle = '#f0a9a5'; c.lineWidth = 2; for (const x of [sx(-52), sx(-47)]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }
    }
    c.textAlign = 'center'; c.textBaseline = 'middle'; const D = DOODLE[ch];
    for (let i = 0; i < 9; i++) { const x = (i * 210 + 90 - cam * .7) * z, y = gy - (150 + (i * 83 % 130)) * z; if (x < -120 || x > w + 120 || y < 8) continue; c.save(); c.translate(x, y); c.rotate(((i * 37 % 20) - 10) * .012); c.font = `700 ${(30 + i * 13 % 22) * z}px Gaegu,sans-serif`; c.fillStyle = 'rgba(70,80,110,.13)'; c.fillText(D[i % D.length], 0, 0); c.restore(); }
    K = 5; c.lineCap = 'round'; const q = []; for (let x = Math.max(-80, cam - 20); x < Math.min(L0 + 90, cam + w / z + 40); x += 40) q.push(sx(Math.round(x / 40) * 40), gy + Math.sin(Math.round(x / 40) * 2.1) * 1.6); if (q.length > 3) P(q, null, { open: 1, w: 3.4 * z });
  }
  function base(ctx, side, r, t, hit, rival) { // 필통과 잉크병. r=남은 체력 비율
    c = ctx; J = (t * 6 | 0) % 3; K = side > 0 ? 40 : 80; tint = hit ? '#fff' : null; c.lineJoin = c.lineCap = 'round'; c.save();
    if (side > 0) {
      for (const [x, col, h, a] of [[-22, '#4d8fe0', 58, -.2], [-6, '#ffcf33', 76, -.04], [10, '#e2453c', 64, .1], [24, '#3cc274', 50, .24]]) { c.save(); c.translate(x, -66); c.rotate(a); P([-7, 0, -7, -h + 14, 0, -h, 7, -h + 14, 7, 0], col); P([-3, -h + 7, 0, -h, 3, -h + 7], INK, { w: 1 }); c.restore(); }
      P([-46, -4, -44, -72, -34, -80, 34, -80, 46, -72, 44, -2], rival ? '#e58a7f' : '#6c7fd8', { w: 3.2 }); P([-46, -62, 45, -62, 46, -72, 34, -80, -34, -80, -44, -72], rival ? '#b8443a' : '#4a5cb8', { w: 2.4 }); for (let i = 0; i < 9; i++) L([-38 + i * 9.5, -65, -38 + i * 9.5, -59], { w: 2, l: '#f2c14b' }); O(38, -54, 4, 7, '#f2c14b', { w: 2 }); O(-2, -32, 19, 15, '#fffdf6', { w: 2.2 }); face(-2, -35, r < .35 ? 2 : 0, 6);
      if (r < .7) L([-40, -20, -30, -30, -34, -40], { w: 2 }); if (r < .4) { L([24, -8, 30, -22, 22, -30, 32, -44], { w: 2.4 }); rect(-34, -20, 18, 8, '#f3dfb6', { w: 1.6 }); }
    } else {
      P(drip(0, -2, 62, 9, 12, 3, t), BLOT, { s: 1, l: BLOT }); P([-42, -6, -46, -56, -34, -74, -18, -80, -18, -98, 20, -98, 20, -80, 36, -74, 46, -56, 42, -4], '#bcd0de', { w: 3.2 }); const y = -10 - 54 * Math.max(.06, r), s = Math.sin(t * 2) * 2; P([-41, -8, -44, y + s, -14, y - s, 16, y + s, 44, y - s, 41, -7], BLOT, { w: 1.6 }); rect(-23, -112, 46, 16, '#40384f', { w: 3 });
      P([-26, -52, 24, -54, 26, -26, -25, -24], '#fffdf6', { w: 2 }); L([-14, -44, -4, -34], { w: 3.4 }); L([-4, -44, -14, -34], { w: 3.4 }); L([6, -44, 16, -34], { w: 3.4 }); L([16, -44, 6, -34], { w: 3.4 });
      if (r < .7) L([30, -70, 22, -58, 32, -48], { w: 2 }); if (r < .4) { L([-38, -66, -26, -56, -36, -44, -28, -34], { w: 2.4 }); L([10, -92, 4, -84, 12, -76], { w: 2 }); }
    } c.restore(); tint = null;
  }
  function shot(ctx, k, x, y, a, boil) { c = ctx; J = boil; K = 7; c.save(); c.translate(x, y); c.rotate(a);
    if (k === 'staple') L([-6, 5, -6, -3, 6, -3, 6, 5], { w: 2.6, l: '#6a7180' }); if (k === 'glue') O(0, 0, 8, 7, '#fff7c4', { w: 2 }); if (k === 'ink') P([-11, 0, 0, -6, 8, 0, 0, 6], BLOT, { s: 1, l: BLOT }); if (k === 'white') O(0, 0, 11, 9, '#fff', { w: 2.4 }); c.restore(); }
  function splat(ctx, x, y, r, seed, col = BLOT) { c = ctx; J = 0; K = seed % 500; const p = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = r * (.65 + Math.abs(hs(seed + i)) * 1.1); p.push(x + Math.cos(a) * q, y + Math.sin(a) * q * .34); } P(p, col, { s: 1, l: 0 }); for (let i = 0; i < 4; i++) dot(x + hs(seed + i * 3) * r * 3.4, y + hs(seed + i * 5) * r * .9, 1 + Math.abs(hs(seed + i)) * 5, col); }
  function star(ctx, x, y, r, fill, rot = 0) { c = ctx; const p = []; for (let i = 0; i < 10; i++) { const a = rot - 1.571 + i * .628, q = i % 2 ? r * .46 : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } P(p, fill, { w: 2 }); }
  function pencil(ctx, x, y, s, col) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); P([-6, -60, 6, -60, 6, -16, 0, 0, -6, -16], col); P([-6, -16, 6, -16, 0, 0], '#f3d3a4', { w: 1.6 }); P([-2, -6, 2, -6, 0, 0], INK, { w: 1 }); c.restore(); }
  return { INK, BLOT, SIZE, actor, portrait, paper, base, shot, splat, star, pencil, setBoil: n => { J = n; } };
})();
