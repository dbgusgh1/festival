/* 그리기 모음: 캐릭터, 효과, 여행지 배경, 조이스틱 게임 화면. 교실 화면과 학생 폰이 같은 함수를 쓴다. */
const TEAM = [
  { n: '빨강', c: '#ff5a5f', d: '#b8323a', s: '▲' }, { n: '파랑', c: '#3d8bff', d: '#1c56b8', s: '●' },
  { n: '초록', c: '#27b56a', d: '#137a43', s: '■' }, { n: '노랑', c: '#f5b301', d: '#a87800', s: '★' },
  { n: '보라', c: '#9b5de5', d: '#6a32b8', s: '◆' }, { n: '분홍', c: '#ff6fb5', d: '#c23b80', s: '♥' }
];
const LVNAME = ['', '하', '중', '상'], LVCOL = ['', '#27b56a', '#f5a301', '#e63946'];
const INK = '#2b2118';
const FONT = 'Jua, "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = k => 1 - Math.pow(1 - clamp01(k), 3);
const easeBack = k => { k = clamp01(k); const s = 1.70158; return 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2); };
function txt(c, s, x, y, sz, col, al, stroke) {
  c.font = sz + 'px ' + FONT; c.textAlign = al || 'center'; c.textBaseline = 'middle';
  if (stroke) { c.lineWidth = Math.max(3, sz * 0.2); c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = col || '#333'; c.fillText(s, x, y);
}
function rr(c, x, y, w, h, r, fill, stroke, lw) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = lw || 4; c.strokeStyle = stroke; c.stroke(); }
}
// 스티커처럼 아래에 그림자가 진 판
function card(c, x, y, w, h, r, fill, lw, drop) {
  drop = drop == null ? 8 : drop;
  if (drop) rr(c, x, y + drop, w, h, r, 'rgba(43,33,24,.85)');
  rr(c, x, y, w, h, r, fill || '#fff', INK, lw || 5);
}
function pill(c, s, x, y, sz, bg, col, al) {
  c.font = sz + 'px ' + FONT; const w = c.measureText(s).width + sz * 1.1, h = sz * 1.55;
  const x0 = al === 'left' ? x : al === 'right' ? x - w : x - w / 2;
  rr(c, x0, y - h / 2, w, h, h / 2, bg || '#fff', INK, Math.max(2, sz * 0.12));
  txt(c, s, x0 + w / 2, y + 1, sz, col || INK);
  return w;
}
function wrapText(c, s, x, y, maxW, sz, col) {
  c.font = sz + 'px ' + FONT; const lines = []; let cur = '';
  for (const ch of String(s)) { if (c.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
  lines.push(cur);
  lines.forEach((l, i) => txt(c, l, x, y + (i - (lines.length - 1) / 2) * sz * 1.25, sz, col));
}
const nameOf = (pl, id) => (pl ? (pl.hide ? '친구' : pl.n) : '?');
function lvBadge(c, lv, x, y, sz) { if (!lv) return; pill(c, '난이도 ' + LVNAME[lv], x, y, sz || 26, LVCOL[lv], '#fff', 'right'); }

/* ── 효과: 꽃가루, 별, 먼지, +점수 글자, 화면 흔들림. 교실 화면에서만 켠다. ── */
const FX = (function () {
  const L = []; let shake = 0, last = 0;
  const add = o => { if (FX.on && L.length < 700) L.push(o); };
  const R = Math.random;
  return {
    on: false,
    burst(x, y, n, cols, sp) { cols = cols || ['#ff5a5f', '#ffd400', '#3d8bff', '#27b56a', '#ff8fd8']; for (let k = 0; k < (n || 20); k++) { const a = R() * 6.28, v = (sp || 380) * (0.4 + R()); add({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, t: 0, life: 0.7 + R() * 0.6, col: cols[k % cols.length], s: 7 + R() * 9, rot: R() * 6 }); } },
    stars(x, y, n, col) { for (let k = 0; k < (n || 8); k++) { const a = k / (n || 8) * 6.28, v = 220 + R() * 160; add({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.7, col: col || '#ffd400', s: 22 + R() * 14 }); } },
    pop(x, y, text, col, sz) { add({ k: 't', x, y, text, col: col || '#ff5a5f', sz: sz || 44, t: 0, life: 1.3 }); },
    ring(x, y, col, R0) { add({ k: 'r', x, y, col: col || '#fff', R: R0 || 90, t: 0, life: 0.55 }); },
    dust(x, y) { if (L.length < 250) add({ k: 'd', x: x + (R() - 0.5) * 10, y, vx: (R() - 0.5) * 40, vy: -20 - R() * 30, t: 0, life: 0.45, s: 5 + R() * 6 }); },
    confetti(n) { for (let k = 0; k < (n || 120); k++) add({ k: 'c', x: R() * 1600, y: -20 - R() * 500, vx: (R() - 0.5) * 120, vy: 180 + R() * 220, t: 0, life: 4.5, col: `hsl(${(R() * 360) | 0} 95% 60%)`, s: 8 + R() * 8, rot: R() * 6, w: 2 + R() * 4 }); },
    shake(a) { if (FX.on) shake = Math.max(shake, a); },
    // 게임 좌표(확대·축소된 그림 안)를 화면 좌표로 바꿔 준다
    at(c, x, y) { const m = c.getTransform(), k = c.canvas.width / 1600; return [(m.a * x + m.c * y + m.e) / k, (m.b * x + m.d * y + m.f) / k]; },
    pre(c) { if (shake > 0.5) c.translate((R() - 0.5) * shake, (R() - 0.5) * shake); },
    draw(c) {
      const now = performance.now() / 1000, dt = Math.min(0.05, last ? now - last : 0.016); last = now; shake *= Math.pow(0.02, dt);
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i]; p.t += dt; if (p.t >= p.life) { L.splice(i, 1); continue; }
        const k = p.t / p.life;
        if (p.k === 'p' || p.k === 's' || p.k === 'c' || p.k === 'd') { p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'p') p.vy += 900 * dt; if (p.k === 's') { p.vx *= 0.94; p.vy *= 0.94; } if (p.k === 'c') p.rot += dt * 5; }
        c.globalAlpha = p.k === 'c' ? 1 : 1 - k * k;
        if (p.k === 'p') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot + k * 8); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); c.restore(); }
        else if (p.k === 'c') { c.save(); c.translate(p.x + Math.sin(p.t * 3 + p.rot) * 30, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.w / 2, p.s, p.w * 2.5 * Math.abs(Math.cos(p.rot))); c.restore(); }
        else if (p.k === 's') txt(c, '★', p.x, p.y, p.s * (1 - k * 0.5), p.col, 'center', INK);
        else if (p.k === 'd') { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(p.x, p.y, p.s * (1 + k), 0, 7); c.fill(); }
        else if (p.k === 't') { const sc = k < 0.15 ? easeBack(k / 0.15) : 1; txt(c, p.text, p.x, p.y - k * 70, p.sz * sc, p.col, 'center', '#fff'); }
        else if (p.k === 'r') { c.strokeStyle = p.col; c.lineWidth = 10 * (1 - k); c.beginPath(); c.arc(p.x, p.y, p.R * easeOut(k), 0, 7); c.stroke(); }
      }
      c.globalAlpha = 1;
    },
    clear() { L.length = 0; shake = 0; }
  };
})();

/* ── 캐릭터 ── seed 하나로 색·귀 모양이 정해진다. 12번에 한 번은 황금색.
   o.walk(0~1): 걷는 세기 → 발이 번갈아 들리고 팔을 흔든다.  o.dir: 바라보는 방향(라디안) → 눈동자가 그쪽을 본다.
   o.face: smile / laugh / shock / dizzy / sad,  o.cheer: 두 팔 번쩍,  o.nofeet: 발 없이(지렁이 머리) */
function hat(c, s, k) {
  c.lineWidth = s * 0.09; c.strokeStyle = '#3a2a1a';
  if (k === 'band') { c.strokeStyle = '#e63946'; c.lineWidth = s * 0.2; c.beginPath(); c.arc(0, 0, s * 0.95, Math.PI * 1.18, Math.PI * 1.82); c.stroke(); c.fillStyle = '#e63946'; c.beginPath(); c.ellipse(s * 0.92, -s * 0.36, s * 0.12, s * 0.3, 0.6, 0, 7); c.fill(); }
  else if (k === 'gym') { c.strokeStyle = '#fff'; c.lineWidth = s * 0.22; c.beginPath(); c.arc(0, 0, s * 0.95, Math.PI * 1.18, Math.PI * 1.82); c.stroke(); c.strokeStyle = '#3d8bff'; c.lineWidth = s * 0.07; c.beginPath(); c.arc(0, 0, s * 0.95, Math.PI * 1.18, Math.PI * 1.82); c.stroke(); }
  else if (k === 'explorer' || k === 'desert') { c.fillStyle = k === 'desert' ? '#f1d9a0' : '#b98a4e'; c.beginPath(); c.ellipse(0, -s * 0.72, s * 1.15, s * 0.22, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -s * 0.78, s * 0.6, Math.PI, 0); c.fill(); c.stroke(); c.fillStyle = k === 'desert' ? '#e07a2f' : '#6b3d1f'; c.fillRect(-s * 0.6, -s * 0.86, s * 1.2, s * 0.12); }
  else if (k === 'city') { c.fillStyle = '#ffd400'; c.beginPath(); c.arc(0, -s * 0.62, s * 0.72, Math.PI, 0); c.fill(); c.stroke(); c.fillRect(-s * 0.9, -s * 0.66, s * 1.8, s * 0.14); c.strokeRect(-s * 0.9, -s * 0.66, s * 1.8, s * 0.14); }
  else if (k === 'sea') { c.fillStyle = 'rgba(160,230,255,.75)'; c.strokeStyle = '#0b5ea8'; c.beginPath(); c.roundRect(-s * 0.72, -s * 0.4, s * 1.44, s * 0.55, s * 0.2); c.fill(); c.stroke(); c.fillStyle = '#ffd400'; c.fillRect(s * 0.7, -s * 1.1, s * 0.14, s * 0.8); }
  else if (k === 'night') { c.strokeStyle = '#7a6cff'; c.beginPath(); c.moveTo(0, -s * 0.9); c.lineTo(0, -s * 1.35); c.stroke(); txt(c, '★', 0, -s * 1.5, s * 0.6, '#ffe45c'); }
  else if (k === 'party') { c.fillStyle = '#ff6fb5'; c.beginPath(); c.moveTo(-s * 0.4, -s * 0.8); c.lineTo(0, -s * 1.7); c.lineTo(s * 0.4, -s * 0.8); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = s * 0.08; c.beginPath(); c.moveTo(-s * 0.26, -s * 1.08); c.lineTo(s * 0.2, -s * 1.2); c.stroke(); c.fillStyle = '#ffe45c'; c.beginPath(); c.arc(0, -s * 1.7, s * 0.14, 0, 7); c.fill(); }
  else if (k === 'crown') { c.fillStyle = '#ffd400'; c.beginPath(); c.moveTo(-s * 0.55, -s * 0.75); c.lineTo(-s * 0.55, -s * 1.25); c.lineTo(-s * 0.27, -s * 1.0); c.lineTo(0, -s * 1.35); c.lineTo(s * 0.27, -s * 1.0); c.lineTo(s * 0.55, -s * 1.25); c.lineTo(s * 0.55, -s * 0.75); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ff5a5f'; c.beginPath(); c.arc(0, -s * 0.92, s * 0.09, 0, 7); c.fill(); }
  else if (k === 'chef') { c.fillStyle = '#fff'; c.beginPath(); c.arc(-s * 0.3, -s * 1.05, s * 0.3, 0, 7); c.arc(s * 0.3, -s * 1.05, s * 0.3, 0, 7); c.arc(0, -s * 1.2, s * 0.34, 0, 7); c.fill(); c.stroke(); c.fillRect(-s * 0.5, -s * 0.95, s, s * 0.26); c.strokeRect(-s * 0.5, -s * 0.95, s, s * 0.26); }
}
/* 캐릭터가 손에 드는 물건 — 코드로 그리는 그림
   drawItem(c, s, kind): 원점 = 캐릭터 오른손 중심, s = 캐릭터 크기(drawChar의 s). 물건은 대부분 위쪽으로 뻗는다. */
const ITEMS = {
  lolly:   { n: '막대사탕' },
  watergun:{ n: '물총' },
  cotton:  { n: '솜사탕' },
  icecream:{ n: '아이스크림' },
  balloon: { n: '풍선' },
  basket:  { n: '농구공' },
  soccer:  { n: '축구공' },
  badmin:  { n: '배드민턴 라켓' },
  pingpong:{ n: '탁구채' },
  mega:    { n: '확성기' },
  mic:     { n: '마이크' },
  wand:    { n: '별 요술봉' },
  flower:  { n: '해바라기' },
  flag:    { n: '응원 깃발' },
  trophy:  { n: '트로피' },
  hammer:  { n: '뿅망치' },
  bungeo:  { n: '붕어빵' },
  umbrella:{ n: '우산' }
};
function drawItem(c, s, k, seed) {
  const L = s * 0.07, ink = '#3a2c22', T = performance.now() / 1000;
  const O = (fill, lw) => { c.fillStyle = fill; c.fill(); c.lineWidth = lw || L; c.strokeStyle = ink; c.stroke(); };
  const circ = (x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); O(f); };
  const stick = (x1, y1, x2, y2, col, w) => { c.lineCap = 'round'; c.strokeStyle = ink; c.lineWidth = w + L * 1.4; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.lineCap = 'butt'; };
  const hue = charHue(seed || 1);   // v4.9: 캐릭터와 같은 색조
  c.save(); c.lineJoin = 'round';
  switch (k) {
    case 'lolly': {
      stick(0, s * 0.1, 0, -s * 0.8, '#fff', s * 0.1);
      circ(0, -s * 1.05, s * 0.42, `hsl(${hue + 180} 90% 62%)`);
      c.strokeStyle = '#fff'; c.lineWidth = s * 0.08; c.beginPath();
      for (let a = 0; a < 12; a += 0.2) { const r = a * s * 0.03; c.lineTo(Math.cos(a) * r, -s * 1.05 + Math.sin(a) * r); } c.stroke(); break;
    }
    case 'watergun': {
      c.rotate(-0.35);
      c.beginPath(); c.roundRect(-s * 0.15, -s * 0.5, s * 0.95, s * 0.36, s * 0.14); O('#ff8c1a');
      c.beginPath(); c.roundRect(s * 0.78, -s * 0.42, s * 0.25, s * 0.18, s * 0.06); O('#ffd400');
      c.beginPath(); c.roundRect(s * 0.05, -s * 0.85, s * 0.42, s * 0.36, s * 0.12); O('#7fd3ff');
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(s * 0.12, -s * 0.78, s * 0.08, s * 0.22);
      c.beginPath(); c.roundRect(-s * 0.1, -s * 0.2, s * 0.22, s * 0.38, s * 0.08); O('#ff8c1a'); break;
    }
    case 'cotton': {
      stick(0, s * 0.1, 0, -s * 0.7, '#fff', s * 0.08);
      c.beginPath(); [[0, -1.1, 0.4], [-0.3, -0.85, 0.3], [0.3, -0.85, 0.3], [-0.22, -1.35, 0.28], [0.25, -1.3, 0.3]].forEach(([x, y, r]) => c.arc(x * s, y * s, r * s, 0, 7)); O('#ffa8d8');
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-s * 0.15, -s * 1.2, s * 0.12, 0, 7); c.fill(); break;
    }
    case 'icecream': {
      c.beginPath(); c.moveTo(-s * 0.28, -s * 0.45); c.lineTo(s * 0.28, -s * 0.45); c.lineTo(0, s * 0.15); c.closePath(); O('#e7a85a');
      c.strokeStyle = 'rgba(120,70,20,.5)'; c.lineWidth = s * 0.04; c.beginPath(); c.moveTo(-s * 0.15, -s * 0.45); c.lineTo(s * 0.08, -s * 0.05); c.moveTo(s * 0.15, -s * 0.45); c.lineTo(-s * 0.08, -s * 0.05); c.stroke();
      circ(0, -s * 0.62, s * 0.3, '#ff9ec7'); circ(0, -s * 0.98, s * 0.26, '#9ee6ff');
      circ(s * 0.04, -s * 1.28, s * 0.1, '#e63946'); break;
    }
    case 'balloon': {
      c.strokeStyle = ink; c.lineWidth = s * 0.04; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.25, -s * 0.6, 0, -s * 1.1); c.stroke();
      const b = Math.sin(T * 2 + hue) * s * 0.05;
      c.beginPath(); c.ellipse(b, -s * 1.55, s * 0.42, s * 0.5, 0, 0, 7); O(`hsl(${hue + 120} 90% 60%)`);
      c.beginPath(); c.moveTo(b - s * 0.08, -s * 1.03); c.lineTo(b + s * 0.08, -s * 1.03); c.lineTo(b, -s * 1.1); c.closePath(); O(`hsl(${hue + 120} 90% 50%)`, L * 0.6);
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(b - s * 0.15, -s * 1.7, s * 0.08, s * 0.14, 0.4, 0, 7); c.fill(); break;
    }
    case 'basket': {
      circ(s * 0.05, -s * 0.45, s * 0.45, '#f2751c');
      c.strokeStyle = ink; c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(-s * 0.4, -s * 0.45); c.lineTo(s * 0.5, -s * 0.45); c.moveTo(s * 0.05, -s * 0.9); c.lineTo(s * 0.05, 0);
      c.moveTo(-s * 0.22, -s * 0.82); c.quadraticCurveTo(-s * 0.02, -s * 0.45, -s * 0.22, -s * 0.08); c.moveTo(s * 0.32, -s * 0.82); c.quadraticCurveTo(s * 0.12, -s * 0.45, s * 0.32, -s * 0.08); c.stroke(); break;
    }
    case 'soccer': {
      circ(s * 0.05, -s * 0.45, s * 0.45, '#fff');
      c.fillStyle = ink; c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; c.lineTo(s * 0.05 + Math.cos(a) * s * 0.17, -s * 0.45 + Math.sin(a) * s * 0.17); } c.fill();
      for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; c.beginPath(); c.arc(s * 0.05 + Math.cos(a) * s * 0.4, -s * 0.45 + Math.sin(a) * s * 0.4, s * 0.09, 0, 7); c.fill(); } break;
    }
    case 'badmin': {
      c.rotate(-0.25);
      stick(0, s * 0.15, 0, -s * 0.65, '#3d8bff', s * 0.1);
      c.beginPath(); c.ellipse(0, -s * 1.1, s * 0.32, s * 0.45, 0, 0, 7); O('rgba(255,255,255,.85)');
      c.strokeStyle = 'rgba(43,33,24,.35)'; c.lineWidth = s * 0.02; c.beginPath(); for (let k = -3; k <= 3; k++) { c.moveTo(k * s * 0.08, -s * 1.5); c.lineTo(k * s * 0.08, -s * 0.7); c.moveTo(-s * 0.3, -s * 1.1 + k * s * 0.11); c.lineTo(s * 0.3, -s * 1.1 + k * s * 0.11); } c.stroke();
      c.beginPath(); c.ellipse(0, -s * 1.1, s * 0.32, s * 0.45, 0, 0, 7); c.strokeStyle = '#3d8bff'; c.lineWidth = s * 0.08; c.stroke(); c.strokeStyle = ink; c.lineWidth = L * 0.6; c.stroke(); break;
    }
    case 'pingpong': {
      c.rotate(0.3);
      stick(0, s * 0.1, 0, -s * 0.35, '#c98b52', s * 0.16);
      circ(0, -s * 0.75, s * 0.4, '#e63946');
      c.beginPath(); c.arc(0, -s * 0.75, s * 0.3, 0, 7); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = s * 0.05; c.stroke();
      circ(s * 0.5, -s * 1.3, s * 0.11, '#fff'); break;
    }
    case 'mega': {
      c.rotate(-0.5);
      c.beginPath(); c.roundRect(-s * 0.08, -s * 0.2, s * 0.18, s * 0.34, s * 0.06); O('#555');
      c.beginPath(); c.moveTo(-s * 0.1, -s * 0.15); c.lineTo(-s * 0.1, -s * 0.45); c.lineTo(s * 0.7, -s * 0.8); c.lineTo(s * 0.7, s * 0.2); c.lineTo(s * 0.1, -s * 0.15); c.closePath(); O('#ffd400');
      c.beginPath(); c.ellipse(s * 0.7, -s * 0.3, s * 0.12, s * 0.5, 0, 0, 7); O('#fff3a8');
      c.fillStyle = '#e63946'; c.fillRect(s * 0.2, -s * 0.5, s * 0.25, s * 0.08);
      c.strokeStyle = '#ff5a5f'; c.lineWidth = s * 0.06; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { const p = (T * 2 + k / 3) % 1; c.globalAlpha = 1 - p; c.beginPath(); c.arc(s * 0.85, -s * 0.3, s * (0.2 + p * 0.5), -0.6, 0.6); c.stroke(); } c.globalAlpha = 1; c.lineCap = 'butt'; break;
    }
    case 'mic': {
      c.rotate(-0.2);
      c.beginPath(); c.moveTo(-s * 0.1, -s * 0.5); c.lineTo(s * 0.1, -s * 0.5); c.lineTo(s * 0.06, s * 0.15); c.lineTo(-s * 0.06, s * 0.15); c.closePath(); O('#3a3f4b');
      circ(0, -s * 0.72, s * 0.24, '#c9ced8');
      c.strokeStyle = 'rgba(43,33,24,.4)'; c.lineWidth = s * 0.03; c.beginPath(); for (let k = -2; k <= 2; k++) { c.moveTo(k * s * 0.08, -s * 0.92); c.lineTo(k * s * 0.08, -s * 0.52); } c.stroke();
      c.fillStyle = '#ff5a5f'; c.fillRect(-s * 0.1, -s * 0.48, s * 0.2, s * 0.06); break;
    }
    case 'wand': {
      c.rotate(-0.3);
      stick(0, s * 0.15, 0, -s * 0.8, '#b26bff', s * 0.09);
      c.save(); c.translate(0, -s * 1.05); c.rotate(Math.sin(T * 3) * 0.2);
      c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? s * 0.16 : s * 0.38, a = k * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); O('#ffd400'); c.restore();
      c.fillStyle = '#fff7c2'; for (let k = 0; k < 3; k++) { const a = T * 4 + k * 2.1; c.beginPath(); c.arc(Math.cos(a) * s * 0.55, -s * 1.05 + Math.sin(a) * s * 0.4, s * 0.06, 0, 7); c.fill(); } break;
    }
    case 'flower': {
      stick(0, s * 0.15, 0, -s * 0.75, '#3aa655', s * 0.08);
      c.beginPath(); c.ellipse(s * 0.18, -s * 0.4, s * 0.16, s * 0.07, -0.5, 0, 7); O('#3aa655', L * 0.6);
      for (let k = 0; k < 10; k++) { const a = k * 0.628; c.beginPath(); c.ellipse(Math.cos(a) * s * 0.28, -s * 1.05 + Math.sin(a) * s * 0.28, s * 0.16, s * 0.08, a, 0, 7); O('#ffcf1f', L * 0.6); }
      circ(0, -s * 1.05, s * 0.18, '#7a4a1a'); break;
    }
    case 'flag': {
      stick(0, s * 0.2, 0, -s * 1.5, '#c98b52', s * 0.07);
      const w = Math.sin(T * 6) * s * 0.06;
      c.beginPath(); c.moveTo(s * 0.04, -s * 1.5); c.quadraticCurveTo(s * 0.45, -s * 1.5 + w, s * 0.85, -s * 1.42); c.lineTo(s * 0.85, -s * 0.92); c.quadraticCurveTo(s * 0.45, -s * 1.0 - w, s * 0.04, -s * 0.95); c.closePath(); O(`hsl(${hue} 85% 60%)`);
      c.font = `${s * 0.36}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('★', s * 0.45, -s * 1.2); break;
    }
    case 'trophy': {
      c.beginPath(); c.roundRect(-s * 0.25, -s * 0.05, s * 0.5, s * 0.16, s * 0.04); O('#8a5a2b');
      c.beginPath(); c.roundRect(-s * 0.07, -s * 0.3, s * 0.14, s * 0.27, s * 0.03); O('#ffcf1f');
      c.beginPath(); c.arc(-s * 0.36, -s * 0.72, s * 0.14, 0, 7); c.arc(s * 0.36, -s * 0.72, s * 0.14, 0, 7); c.strokeStyle = ink; c.lineWidth = s * 0.08; c.stroke(); c.strokeStyle = '#ffcf1f'; c.lineWidth = s * 0.04; c.stroke();
      c.beginPath(); c.moveTo(-s * 0.36, -s * 0.95); c.lineTo(s * 0.36, -s * 0.95); c.quadraticCurveTo(s * 0.33, -s * 0.3, 0, -s * 0.3); c.quadraticCurveTo(-s * 0.33, -s * 0.3, -s * 0.36, -s * 0.95); O('#ffcf1f');
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-s * 0.2, -s * 0.88, s * 0.07, s * 0.35); break;
    }
    case 'hammer': {
      c.rotate(-0.4);
      stick(0, s * 0.15, 0, -s * 0.85, '#c98b52', s * 0.12);
      c.beginPath(); c.roundRect(-s * 0.5, -s * 1.25, s * 1.0, s * 0.48, s * 0.2); O('#ff5a5f');
      c.beginPath(); c.roundRect(-s * 0.5, -s * 1.25, s * 0.2, s * 0.48, [s * 0.2, 0, 0, s * 0.2]); O('#ffd400');
      c.beginPath(); c.roundRect(s * 0.3, -s * 1.25, s * 0.2, s * 0.48, [0, s * 0.2, s * 0.2, 0]); O('#ffd400'); break;
    }
    case 'bungeo': {
      c.rotate(-0.6);
      c.beginPath(); c.ellipse(s * 0.25, -s * 0.5, s * 0.5, s * 0.3, 0, 0, 7); O('#e09a45');
      c.beginPath(); c.moveTo(-s * 0.2, -s * 0.5); c.lineTo(-s * 0.48, -s * 0.78); c.lineTo(-s * 0.48, -s * 0.22); c.closePath(); O('#e09a45');
      c.strokeStyle = 'rgba(120,60,10,.55)'; c.lineWidth = s * 0.035; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(s * (0.05 + k * 0.16), -s * 0.5, s * 0.16, -1.1, 1.1); c.stroke(); }
      c.fillStyle = ink; c.beginPath(); c.arc(s * 0.55, -s * 0.58, s * 0.05, 0, 7); c.fill(); break;
    }
    case 'umbrella': {
      stick(0, s * 0.15, 0, -s * 1.15, '#555', s * 0.06);
      c.beginPath(); c.arc(0, -s * 1.15, s * 0.75, Math.PI, 0);
      for (let k = 3; k >= 0; k--) c.quadraticCurveTo(s * (-0.75 + (k + 0.5) * 0.375) , -s * 1.3, s * (-0.75 + k * 0.375), -s * 1.15);
      c.closePath(); O(`hsl(${hue + 60} 85% 62%)`);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = s * 0.04; c.beginPath(); c.moveTo(0, -s * 1.9); c.lineTo(0, -s * 1.22); c.moveTo(0, -s * 1.9); c.quadraticCurveTo(-s * 0.3, -s * 1.6, -s * 0.37, -s * 1.22); c.moveTo(0, -s * 1.9); c.quadraticCurveTo(s * 0.3, -s * 1.6, s * 0.37, -s * 1.22); c.stroke(); break;
    }
  }
  c.restore();
}
const ITEM_KEYS = Object.keys(ITEMS);
// 캐릭터 번호(seed)마다 들고 있는 물건. 학생이 포춘쿠키에서 고른 물건(players/<id>/it)이 있으면 그것, 없으면 seed로 정해진다
const CHAR_ITEM = {};
const itemOf = seed => CHAR_ITEM[seed] || ITEM_KEYS[(seed * 7 + 3) % ITEM_KEYS.length];
function noteItems(players) { for (const id in players || {}) { const p = players[id]; if (p && p.c && p.it && ITEMS[p.it]) CHAR_ITEM[p.c] = p.it; } }

/* v4.9 캐릭터 새 모습 「말랑이」: 찹쌀떡 같은 몸 + 입체 느낌(위 왼쪽에서 비치는 빛 · 배 · 아래쪽 그늘 · 반짝임) + 크고 반짝이는 눈.
   색은 고른 12가지만 쓴다(예전에는 seed × 47도 색이라 보라·자주가 많았음 → 보라 계열은 연보라 하나뿐). 몸 크기·발 자리·그림자·o 옵션은 예전과 같다. */
const CHAR_PAL = ['#ff8a7a', '#ffad66', '#ffd45e', '#b7e36a', '#6fdab0', '#69cfe8', '#79a8f5', '#ff9ec6', '#fff3df', '#d2a27c', '#c8d4e3', '#c4b3f6'];   // 산호·살구·병아리·연두·민트·하늘·파랑·분홍·크림·초코우유·구름·연보라
const CHAR_PAL_N = ['산호', '살구', '병아리', '연두', '민트', '하늘', '파랑', '분홍', '크림', '초코우유', '구름', '연보라'];
const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, k) => ('0' + Math.round(v + (B[k] - v) * t).toString(16)).slice(-2)).join(''); };
const hexHue = h => { const [r, g, b] = hexRgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (Math.round(H * 60) + 360) % 360; };
const charTone = base => [base, mixHex(base, '#2b2118', 0.52), mixHex(base, '#4a3350', 0.3), mixHex(base, '#ffffff', 0.6)];   // [몸, 테두리, 그늘·발, 밝은 곳]
const CHAR_TONES = CHAR_PAL.map(charTone), CHAR_GOLD = ['#ffd54a', '#a8740a', '#e5a92a', '#fff3b0'], CHAR_GHOST = ['#cfd3da', '#8a8f99', '#a9aeb7', '#eef0f3'];
const charIdx = seed => ((seed || 1) * 7) % CHAR_PAL.length;
const charHue = seed => (seed % 12 === 0 ? 46 : hexHue(CHAR_PAL[charIdx(seed)]));   // 구슬·효과처럼 hsl로 칠하는 곳이 캐릭터와 같은 색조를 쓰게
const charCol = (seed, ghost) => (ghost ? CHAR_GHOST : seed % 12 === 0 ? CHAR_GOLD : CHAR_TONES[charIdx(seed)]);
const CHAR_CACHE = new Map();
function drawChar(c, x, y, s, seed, o) {
  o = o || {}; seed = seed || 1;
  if (o.cache) return drawCharCached(c, x, y, s, seed, o);
  const T = performance.now() / 1000, ear = seed % 5, gold = seed % 12 === 0, m0 = c.getTransform(), lo = s * Math.hypot(m0.a, m0.b) < 15;   // 화면에서 작으면 잔무늬 생략
  const [body, line, dark, lite] = charCol(seed, o.ghost), LW = s * 0.075, EYE = '#2a1f1a';
  const walk = clamp01(o.walk || 0), ph = o.ph != null ? o.ph : T * 13 + seed * 1.7;
  const fx = o.dir != null ? Math.cos(o.dir) : 0, fy = o.dir != null ? Math.sin(o.dir) : 0;
  const bob = (o.bob || 0) - walk * Math.abs(Math.sin(ph)) * s * 0.16;
  const br = 1 + Math.sin(T * 2.6 + seed) * 0.03 * (1 - walk);
  c.save(); c.translate(x, y);
  if (o.alpha != null) c.globalAlpha = o.alpha;
  c.fillStyle = 'rgba(40,30,60,.17)'; c.beginPath(); c.ellipse(0, s * 1.02, s * 0.8 * (1 + bob / s * 0.3), s * 0.2, 0, 0, 7); c.fill();
  if (o.team != null) { c.strokeStyle = TEAM[o.team].c; c.lineWidth = s * 0.22; c.beginPath(); c.ellipse(0, s * 1.0, s * 1.05, s * 0.3, 0, 0, 7); c.stroke(); }
  c.translate(0, bob);
  c.lineWidth = LW; c.strokeStyle = line; c.lineJoin = 'round';
  // 발: 걸을 때 번갈아 들린다
  if (!o.nofeet) for (const d of [-1, 1]) {
    const lift = walk ? Math.max(0, Math.sin(ph + (d > 0 ? Math.PI : 0))) * s * 0.26 * walk : 0, X = d * s * 0.4 + fx * s * 0.12, Y = s * 0.87 - lift;
    c.fillStyle = dark; c.beginPath(); c.ellipse(X, Y, s * 0.27, s * 0.17, 0, 0, 7); c.fill(); c.stroke();
    if (!lo) { c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(X - s * 0.06, Y - s * 0.06, s * 0.12, s * 0.05, -0.3, 0, 7); c.fill(); }
  }
  c.rotate(fx * walk * 0.13 + (o.tilt || 0));
  if (o.sq) c.scale(1 + o.sq, 1 - o.sq);
  c.scale(2 - br, br);
  // 귀(몸 뒤): 고양이 · 토끼 · 곰 · 새싹 · 꼬마 뿔 — 안쪽은 연분홍
  const PINK = o.ghost ? '#e3e5ea' : '#ffc4d0';
  c.fillStyle = body;
  if (ear === 0) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * s * 0.9, -s * 0.3); c.quadraticCurveTo(d * s * 0.92, -s * 0.95, d * s * 0.74, -s * 1.12); c.quadraticCurveTo(d * s * 0.42, -s * 1.0, d * s * 0.2, -s * 0.78); c.closePath(); c.fill(); c.stroke(); if (!lo) { c.fillStyle = PINK; c.beginPath(); c.moveTo(d * s * 0.76, -s * 0.52); c.quadraticCurveTo(d * s * 0.78, -s * 0.88, d * s * 0.7, -s * 0.96); c.quadraticCurveTo(d * s * 0.52, -s * 0.9, d * s * 0.42, -s * 0.74); c.closePath(); c.fill(); c.fillStyle = body; } }
  if (ear === 1) for (const d of [-1, 1]) { const flop = walk * Math.sin(ph + d) * 0.2; c.beginPath(); c.ellipse(d * s * 0.38, -s * 1.18, s * 0.2, s * 0.54, d * 0.16 + flop, 0, 7); c.fill(); c.stroke(); if (!lo) { c.fillStyle = PINK; c.beginPath(); c.ellipse(d * s * 0.38, -s * 1.2, s * 0.09, s * 0.36, d * 0.16 + flop, 0, 7); c.fill(); c.fillStyle = body; } }
  if (ear === 2) for (const d of [-1, 1]) { c.beginPath(); c.arc(d * s * 0.66, -s * 0.74, s * 0.3, 0, 7); c.fill(); c.stroke(); if (!lo) { c.fillStyle = PINK; c.beginPath(); c.arc(d * s * 0.66, -s * 0.76, s * 0.15, 0, 7); c.fill(); c.fillStyle = body; } }
  if (ear === 3) { const sw = Math.sin(T * 4 + seed) * s * 0.1 + walk * Math.sin(ph) * s * 0.16; c.lineWidth = s * 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -s * 0.9); c.quadraticCurveTo(sw * 0.4, -s * 1.15, sw, -s * 1.3); c.stroke(); c.lineWidth = LW; c.lineCap = 'butt'; c.fillStyle = o.ghost ? '#dfe2e7' : '#8fd66b'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(sw + d * s * 0.2, -s * 1.38, s * 0.24, s * 0.13, d * -0.5, 0, 7); c.fill(); c.stroke(); } c.fillStyle = body; }
  if (ear === 4) for (const d of [-1, 1]) { c.fillStyle = o.ghost ? '#eef0f3' : '#fff6e0'; c.beginPath(); c.ellipse(d * s * 0.5, -s * 0.98, s * 0.14, s * 0.24, d * 0.4, 0, 7); c.fill(); c.stroke(); c.fillStyle = body; }
  // 몸: 찹쌀떡 모양(아래가 조금 넓고 납작)
  c.beginPath(); c.moveTo(0, -s * 0.95); c.bezierCurveTo(s * 0.66, -s * 0.95, s * 1.02, -s * 0.5, s, s * 0.08); c.bezierCurveTo(s * 0.98, s * 0.66, s * 0.6, s * 0.92, 0, s * 0.92); c.bezierCurveTo(-s * 0.6, s * 0.92, -s * 0.98, s * 0.66, -s, s * 0.08); c.bezierCurveTo(-s * 1.02, -s * 0.5, -s * 0.66, -s * 0.95, 0, -s * 0.95); c.closePath();
  if (lo) c.fillStyle = body; else { const g = c.createRadialGradient(-s * 0.38, -s * 0.5, s * 0.08, 0, 0, s * 1.35); g.addColorStop(0, lite); g.addColorStop(0.42, body); g.addColorStop(1, dark); c.fillStyle = g; }
  c.fill(); c.stroke();
  if (!lo) {
    c.globalAlpha *= 0.5; c.fillStyle = lite; c.beginPath(); c.ellipse(0, s * 0.42, s * 0.54, s * 0.38, 0, 0, 7); c.fill(); c.globalAlpha /= 0.5;                       // 배
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.ellipse(0, 0, s * 0.85, s * 0.78, 0, 0.1 * Math.PI, 0.4 * Math.PI); c.stroke();   // 아래 오른쪽 테두리 빛
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-s * 0.43, -s * 0.56, s * 0.25, s * 0.12, -0.6, 0, 7); c.fill(); c.beginPath(); c.arc(-s * 0.7, -s * 0.28, s * 0.05, 0, 7); c.fill();   // 반짝임
    c.lineCap = 'butt'; c.lineWidth = LW; c.strokeStyle = line;
  }
  // 손: 걸을 때 흔들고, 신나면 번쩍
  const item = o.item === undefined ? itemOf(seed) : o.item;
  if (!o.nofeet && (!lo || o.cheer)) for (const d of [-1, 1]) {
    let hx = d * s * 0.98, hy = s * 0.3;
    if (o.cheer) { hx = d * s * 1.0; hy = -s * 0.55 - Math.abs(Math.sin(T * 10 + d)) * s * 0.25; }
    else if (walk) { hy += Math.sin(ph + (d > 0 ? 0 : Math.PI)) * s * 0.18 * walk; hx += fx * s * 0.05; }
    // 오른손: 물건을 먼저 그리고 그 위에 손을 그려 쥐고 있는 것처럼 보이게
    if (d > 0 && item && ITEMS[item] && !o.ghost) { c.save(); c.translate(hx, hy); drawItem(c, s, item, seed); c.restore(); c.lineWidth = LW; c.strokeStyle = line; c.lineJoin = 'round'; }
    c.fillStyle = body; c.beginPath(); c.arc(hx, hy, s * 0.2, 0, 7); c.fill(); c.stroke();
    if (!lo) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(hx - s * 0.06, hy - s * 0.07, s * 0.06, 0, 7); c.fill(); }
  }
  if (!lo) { c.fillStyle = 'rgba(255,105,135,.4)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * s * 0.6, s * 0.3, s * 0.18, s * 0.11, 0, 0, 7); c.fill(); } }
  const f = o.face || 'smile', blink = !o.noblink && f === 'smile' && ((T + seed * 0.731) % 4.3) < 0.13;
  c.strokeStyle = EYE; c.fillStyle = EYE; c.lineWidth = s * 0.085; c.lineCap = 'round';
  const lx = fx * s * 0.07, ly = fy * s * 0.05;
  for (const d of [-1, 1]) {
    const ex = d * s * 0.36 + lx * 0.6, ey = s * 0.02 + ly * 0.6;
    if (f === 'laugh') { c.beginPath(); c.moveTo(ex - s * 0.16, ey + s * 0.06); c.quadraticCurveTo(ex, ey - s * 0.18, ex + s * 0.16, ey + s * 0.06); c.stroke(); }
    else if (f === 'shock') { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, s * 0.21, 0, 7); c.fill(); c.stroke(); c.fillStyle = EYE; c.beginPath(); c.arc(ex + lx * 0.5, ey + ly * 0.5, s * 0.07, 0, 7); c.fill(); }
    else if (f === 'dizzy') { c.beginPath(); c.moveTo(ex - s * 0.12, ey - s * 0.12); c.lineTo(ex + s * 0.12, ey + s * 0.12); c.moveTo(ex + s * 0.12, ey - s * 0.12); c.lineTo(ex - s * 0.12, ey + s * 0.12); c.stroke(); }
    else if (f === 'sad') { c.beginPath(); c.ellipse(ex, ey + s * 0.02, s * 0.11, s * 0.13, 0, 0, 7); c.fill(); if (!lo) { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - s * 0.03, ey - s * 0.03, s * 0.04, 0, 7); c.fill(); c.fillStyle = EYE; } c.beginPath(); c.moveTo(ex - d * s * 0.2, ey - s * 0.3); c.lineTo(ex + d * s * 0.02, ey - s * 0.22); c.stroke(); }
    else if (f === 'sleep') { c.beginPath(); c.arc(ex, ey - s * 0.02, s * 0.12, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
    else if (f === 'love') { txt(c, '♥', ex, ey + s * 0.02, s * 0.44, '#ff3d6e'); c.fillStyle = EYE; }
    else if (f === 'angry') { c.beginPath(); c.ellipse(ex, ey + s * 0.04, s * 0.11, s * 0.13, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(ex + d * s * 0.2, ey - s * 0.28); c.lineTo(ex - d * s * 0.1, ey - s * 0.14); c.stroke(); }
    else if (blink) { c.beginPath(); c.moveTo(ex - s * 0.13, ey); c.lineTo(ex + s * 0.13, ey); c.stroke(); }
    else { const px = ex + lx * 0.4, py = ey + ly * 0.4; c.beginPath(); c.ellipse(px, py, s * 0.135, s * 0.175, 0, 0, 7); c.fill(); if (!lo) { c.fillStyle = '#fff'; c.beginPath(); c.arc(px - s * 0.045, py - s * 0.065, s * 0.06, 0, 7); c.fill(); c.globalAlpha *= 0.85; c.beginPath(); c.arc(px + s * 0.05, py + s * 0.075, s * 0.03, 0, 7); c.fill(); c.globalAlpha /= 0.85; c.fillStyle = EYE; } }
  }
  if (f === 'laugh') { c.fillStyle = '#c2313e'; c.beginPath(); c.arc(lx * 0.5, s * 0.26, s * 0.26, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ff8fa3'; c.beginPath(); c.arc(lx * 0.5, s * 0.44, s * 0.12, Math.PI, 0); c.fill(); }
  else if (f === 'shock') { c.beginPath(); c.ellipse(lx * 0.5, s * 0.4, s * 0.09, s * 0.13, 0, 0, 7); c.fill(); }
  else if (f === 'sleep') { c.beginPath(); c.ellipse(lx * 0.5, s * 0.36, s * 0.06, s * 0.07, 0, 0, 7); c.fill(); }
  else if (f === 'dizzy' || f === 'sad' || f === 'angry') { c.beginPath(); c.arc(lx * 0.5, s * 0.48, s * 0.14, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke(); }
  else { c.beginPath(); c.arc(lx * 0.5, s * 0.2, s * 0.13, 0.12 * Math.PI, 0.88 * Math.PI); c.stroke(); }
  c.lineCap = 'butt';
  if (f === 'dizzy') for (let k = 0; k < 3; k++) { const a = T * 5 + k * 2.09; txt(c, '★', Math.cos(a) * s * 0.9, -s * 1.15 + Math.sin(a) * s * 0.25, s * 0.4, '#ffd400', 'center', INK); }
  if (o.hat) hat(c, s, o.hat);
  if (gold && !o.ghost) txt(c, '✦', s * 0.95, -s * 0.9 + Math.sin(T * 5) * s * 0.1, s * 0.5, '#fff7c2');
  c.restore();
  if (o.team != null) { c.fillStyle = TEAM[o.team].c; c.beginPath(); c.arc(x + s * 0.92, y + s * 0.62 + bob, s * 0.38, 0, 7); c.fill(); c.lineWidth = Math.max(1.5, s * 0.07); c.strokeStyle = '#fff'; c.stroke(); txt(c, TEAM[o.team].s, x + s * 0.92, y + s * 0.64 + bob, s * 0.5, '#fff'); }
  if (o.name) txt(c, o.name, x, y + s * 1.6 + (o.nameSize ? o.nameSize * 0.2 : 0), o.nameSize || Math.max(13, s * 0.62), o.nameCol || '#222', 'center', '#fff');
}

// 많은 캐릭터를 작게 그릴 때(땅따먹기 큰 화면): 걷는 모습 6장면 x 방향 5가지를 그림으로 저장해 두고 붙인다
function drawCharCached(c, x, y, s, seed, o) {
  const m = c.getTransform(), k = Math.hypot(m.a, m.b), es = Math.max(4, Math.round(s * k));
  const T = performance.now() / 1000, wf = (o.walk || 0) > 0.25 ? (((T * 13 + seed * 1.7) / (Math.PI / 3)) | 0) % 6 : -1;
  const fb = o.dir == null ? 0 : Math.round(Math.cos(o.dir) * 2), sb = o.dir == null ? 0 : Math.round(Math.sin(o.dir));
  const key = [seed, es, o.hat || '', o.face || '', o.team != null ? o.team : '', wf, fb, sb, o.cheer ? 1 : 0, o.item === undefined ? itemOf(seed) : o.item || '', o.nofeet ? 1 : 0, o.ghost ? 1 : 0].join(',');   // v4.0: 발 없는 모습(범퍼카)·회색(펑)도 따로 저장
  let sp = CHAR_CACHE.get(key);
  if (sp) { CHAR_CACHE.delete(key); CHAR_CACHE.set(key, sp); }   // 최근에 쓴 그림을 뒤로(오래 안 쓴 것부터 지운다)
  if (!sp) {
    if (CHAR_CACHE.size > 1500) CHAR_CACHE.delete(CHAR_CACHE.keys().next().value);
    const W = Math.ceil(es * 3.8), H = Math.ceil(es * 4.2);
    sp = document.createElement('canvas'); sp.width = W; sp.height = H;
    drawChar(sp.getContext('2d'), W / 2, H * 0.52, es, seed, Object.assign({}, o, { cache: false, name: null, noblink: true, walk: wf >= 0 ? 1 : 0, ph: wf >= 0 ? wf * Math.PI / 3 + 0.5 : 0, dir: o.dir == null ? null : Math.atan2(sb, fb / 2) }));
    CHAR_CACHE.set(key, sp);
  }
  const X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (o.alpha != null) c.globalAlpha = o.alpha; c.drawImage(sp, Math.round(X - sp.width / 2), Math.round(Y - sp.height * 0.52)); c.restore();
  if (o.name) txt(c, o.name, x, y + s * 1.6 + (o.nameSize ? o.nameSize * 0.2 : 0), o.nameSize || Math.max(13, s * 0.62), o.nameCol || '#222', 'center', '#fff');
}

/* ── 이모션: 대기 중인 캐릭터를 누르면 10가지 중 하나를 1.8초 동안 한다 ── */
const EMOTES = [['jump', '폴짝폴짝!'], ['spin', '빙글빙글~'], ['love', '사랑해♥'], ['sleep', '쿨쿨…'], ['shock', '깜짝이야!'], ['dance', '신나는 춤'], ['dizzy', '어질어질'], ['laugh', '깔깔깔'], ['angry', '부글부글'], ['cry', '엉엉…']];
const EMOTE_DUR = 1.8;
// i: 이모션 번호, k: 0~1 진행. o는 평소 drawChar 옵션. 캐릭터를 그리고 주변 효과까지 그린다
function drawEmote(c, x, y, s, seed, o, i, k) {
  const kind = (EMOTES[i] || EMOTES[0])[0], t = k * EMOTE_DUR, m = Object.assign({}, o, { noblink: true });
  const fade = k < 0.85 ? 1 : (1 - k) / 0.15;
  if (kind === 'jump') { m.face = 'laugh'; m.cheer = true; const h = Math.abs(Math.sin(k * Math.PI * 3)); m.bob = -h * s * 0.9; m.sq = h < 0.15 ? 0.12 : -0.05; }
  else if (kind === 'spin') { m.face = 'laugh'; m.tilt = easeOut(k) * Math.PI * 4; m.bob = -Math.sin(k * Math.PI) * s * 0.4; }
  else if (kind === 'love') { m.face = 'love'; m.bob = -Math.abs(Math.sin(t * 5)) * s * 0.12; }
  else if (kind === 'sleep') { m.face = 'sleep'; m.tilt = Math.sin(t * 2.4) * 0.18; m.sq = Math.sin(t * 3) * 0.04; }
  else if (kind === 'shock') { m.face = 'shock'; m.bob = k < 0.15 ? -Math.sin(k / 0.15 * Math.PI) * s * 0.5 : 0; m.sq = k < 0.15 ? -0.1 : Math.sin(t * 40) * 0.015; }
  else if (kind === 'dance') { m.face = 'laugh'; m.tilt = Math.sin(t * 9) * 0.35; m.bob = -Math.abs(Math.sin(t * 9)) * s * 0.25; m.cheer = Math.sin(t * 4.5) > 0; m.walk = 1; m.ph = t * 18; }
  else if (kind === 'dizzy') { m.face = 'dizzy'; m.tilt = Math.sin(t * 6) * 0.3; }
  else if (kind === 'laugh') { m.face = 'laugh'; m.sq = Math.sin(t * 30) * 0.06; m.bob = -Math.abs(Math.sin(t * 15)) * s * 0.08; }
  else if (kind === 'angry') { m.face = 'angry'; m.sq = Math.sin(t * 35) * 0.04; }
  else if (kind === 'cry') { m.face = 'sad'; m.sq = Math.sin(t * 8) * 0.03; }
  drawChar(c, x, y, s, seed, m);
  c.save(); c.globalAlpha = fade;
  if (kind === 'love') for (let n = 0; n < 5; n++) { const p = (k * 1.6 + n / 5) % 1; txt(c, '♥', x + Math.sin(n * 2.3 + t * 3) * s * 0.9, y - s * 0.8 - p * s * 1.6, s * (0.35 + n % 2 * 0.15), `rgba(255,${60 + n * 25},${110 + n * 10},${1 - p})`, 'center', '#fff'); }
  else if (kind === 'sleep') for (let n = 0; n < 3; n++) { const p = (k * 1.4 + n / 3) % 1; txt(c, 'Z', x - s * 0.7 - p * s * 0.6, y - s * 0.9 - p * s * 1.1, s * (0.3 + p * 0.25), `rgba(110,140,255,${1 - p})`, 'center', '#fff'); }
  else if (kind === 'shock') { txt(c, '!', x - s * 0.95, y - s * 1.15 - Math.max(0, 0.15 - k) * s * 3, s * 0.8, '#ff3b3b', 'center', '#fff'); txt(c, '!', x - s * 0.6, y - s * 1.3, s * 0.5, '#ffb000', 'center', '#fff'); }
  else if (kind === 'dance') for (let n = 0; n < 3; n++) { const p = (k * 1.5 + n / 3) % 1; txt(c, n % 2 ? '♪' : '♫', x + (n - 1) * s * 0.9 + Math.sin(t * 6 + n) * s * 0.2, y - s * 1.1 - p * s * 1.2, s * 0.5, `hsla(${n * 110 + 20},90%,55%,${1 - p})`, 'center', '#fff'); }
  else if (kind === 'laugh') { const q = Math.floor(t * 6) % 2; txt(c, 'ㅋㅋㅋ', x - s * (1.25 + q * 0.08), y - s * 1.0 - q * s * 0.08, s * 0.5, '#ff5a5f', 'center', '#fff'); }
  else if (kind === 'spin') for (let n = 0; n < 6; n++) { const a = t * 8 + n * 1.047; txt(c, '✦', x + Math.cos(a) * s * 1.35, y + Math.sin(a) * s * 0.5 - s * 0.2, s * 0.3, `hsl(${n * 60} 95% 60%)`); }
  else if (kind === 'angry') {
    const bx = x - s * 0.75, by = y - s * 0.85, r = s * 0.22 * (1 + Math.abs(Math.sin(t * 10)) * 0.2);
    c.strokeStyle = '#e63946'; c.lineWidth = s * 0.09; c.lineCap = 'round';
    for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2 + Math.PI / 4; c.beginPath(); c.moveTo(bx + Math.cos(a) * r * 0.35, by + Math.sin(a) * r * 0.35); c.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); c.stroke(); }
    c.lineCap = 'butt';
    for (let n = 0; n < 2; n++) { const p = (k * 2 + n / 2) % 1; c.fillStyle = `rgba(255,255,255,${0.9 - p * 0.9})`; c.beginPath(); c.arc(x + (n ? 1 : -1) * s * 0.55, y - s * 1.0 - p * s * 0.8, s * (0.12 + p * 0.15), 0, 7); c.fill(); }
  } else if (kind === 'cry') for (const d of [-1, 1]) for (let n = 0; n < 3; n++) { const p = (t * 1.6 + n / 3) % 1; c.fillStyle = `rgba(40,140,255,${0.95 - p * 0.8})`; c.beginPath(); c.ellipse(x + d * s * (0.4 + p * 0.5), y + p * s * 0.9, s * 0.07, s * 0.1, 0, 0, 7); c.fill(); }
  if (o.emoName !== false) pill(c, EMOTES[i][1], x, y - s * 2.45, Math.max(14, s * 0.32), '#fff', '#2b2118');
  c.restore();
}
const emoteOn = (e, now) => e && e.t && now - e.t < EMOTE_DUR * 1000 && now - e.t >= 0;

/* ── 부드러운 위치 보간 + 움직임 세기(걷는 모습용) ── */
/* 움직임 부드럽게: 새 위치가 올 때마다(교실 화면 1초 20번, 폰 1초 8번) 지금 보이는 자리에서 새 자리까지
   "위치가 오는 간격" 동안 일정한 속도로 미끄러지듯 옮긴다. 순간이동(300px 넘게)은 바로 옮긴다. (k는 예전 호환용) */
/* LERP.frame: 장면 번호(한 장면에서 같은 캐릭터를 두 번 계산하지 않게 — 카메라가 먼저 부르고 그리기가 다시 불러도 같은 값)
   LERP.ts: 폰이 받은 상태의 보낸 시각. 있으면 도착 간격(와이파이로 들쭉날쭉) 대신 보낸 간격으로 미끄러지는 시간을 정한다.
   VIEWBOX: 폰에서 지금 화면에 보이는 세계 좌표 범위. 있으면 그 밖의 캐릭터·물건은 그리지 않는다 */
const LERP = { frame: 0, ts: null, now: 0, DELAY: 200, me: null };
let VIEWBOX = null;
const inView = (x, y, m) => !VIEWBOX || (x > VIEWBOX.x0 - (m || 80) && x < VIEWBOX.x1 + (m || 80) && y > VIEWBOX.y0 - (m || 80) && y < VIEWBOX.y1 + (m || 80));
function lerpTo(disp, id, x, y, k) {
  const now = performance.now();
  let d = disp[id];
  if (d && LERP.frame && d.fr === LERP.frame) return d;
  if (!d) d = disp[id] = { x, y, mv: 0, dir: 0, fx: x, fy: y, tx: x, ty: y, tc: now, iv: 90, buf: [] };
  d.fr = LERP.frame;
  let nx, ny;
  if (LERP.own && id === LERP.me) { nx = LERP.own.x; ny = LERP.own.y; d.tx = x; d.ty = y; d.tc = now; }   // v5.1 내 캐릭터는 폰이 바로 움직인 자리 그대로(js/own.js)
  else if (LERP.ts != null && id !== LERP.me) {   // v4.3: 폰의 '나'는 늦추지 않는다(아래 else) — 범퍼카·얼음판처럼 미끄러지는 게임에서 내 조작이 0.2초 이상 늦게 보이던 랙을 줄임
    // 폰(친구·게·방해꾼 같은 시간선): 받은 위치를 (보낸 시각, x, y)로 모아 두고, 0.2초 전 시각의 위치를 앞뒤 두 위치 사이에서 계산한다.
    // 와이파이로 도착이 들쭉날쭉해도, 새 위치가 올 때마다 멈칫하지 않고 일정한 속도로 움직인다
    const B = d.buf, last = B[B.length - 1];
    if (!last || LERP.ts > last[0]) {
      if (last && (LERP.ts - last[0] > 500 || Math.hypot(x - last[1], y - last[2]) > 300)) B.length = 0;   // 오래 안 보였거나 순간이동: 옛 기록은 버린다
      B.push([LERP.ts, x, y]); if (B.length > 8) B.shift();
    }
    const rt = LERP.now - LERP.DELAY;
    if (B.length === 1 || rt <= B[0][0]) { nx = B[0][1]; ny = B[0][2]; if (B.length > 1 && rt < B[0][0] - 400) { nx = B[B.length - 1][1]; ny = B[B.length - 1][2]; } }
    else if (rt >= B[B.length - 1][0]) {   // 새 위치가 늦으면 마지막 속도로 0.08초까지만 이어 간다(급하게 꺾을 때 벽을 넘어 보이지 않게)
      const L = B[B.length - 1], P = B[B.length - 2], e = Math.min(80, rt - L[0]);
      if (P && L[0] > P[0] && Math.hypot(L[1] - P[1], L[2] - P[2]) < 150) { nx = L[1] + (L[1] - P[1]) / (L[0] - P[0]) * e; ny = L[2] + (L[2] - P[2]) / (L[0] - P[0]) * e; } else { nx = L[1]; ny = L[2]; }
    }
    else { let i = B.length - 2; while (i > 0 && B[i][0] > rt) i--; const A = B[i], C = B[i + 1], a = (rt - A[0]) / Math.max(1, C[0] - A[0]); nx = A[1] + (C[1] - A[1]) * a; ny = A[2] + (C[2] - A[2]) * a; }
  } else {
    // 교실 화면, 그리고 폰의 '나': 늦추지 않고 가장 최근 위치로 곧장 미끄러진다(내 조이스틱 반응이 늦지 않게). 새 위치가 오면 지금 보이는 자리에서 이어서(멈칫 없이) 미끄러진다
    if (x !== d.tx || y !== d.ty) {
      const gap = now - d.tc; if (gap > 15 && gap < d.iv * 2.5 + 60) d.iv = Math.min(260, Math.max(35, d.iv * 0.75 + gap * 0.25));
      d.fx = d.x; d.fy = d.y; d.tx = x; d.ty = y; d.tc = now - Math.min(16, d.iv * 0.3);
    }
    if (Math.hypot(x - d.x, y - d.y) > 300) { nx = x; ny = y; d.fx = x; d.fy = y; }
    else { const a = Math.min(1, (now - d.tc) / d.iv); nx = d.fx + (d.tx - d.fx) * a; ny = d.fy + (d.ty - d.fy) * a; }
  }
  const dx = nx - d.x, dy = ny - d.y, m = Math.hypot(dx, dy);
  d.mv = d.mv * 0.8 + Math.min(m, 30) * 0.2; if (m > 0.4) d.dir = Math.atan2(dy, dx);
  d.x = nx; d.y = ny;
  return d;
}
const motion = (d, scale) => ({ walk: clamp01(d.mv / (scale || 1.6)), dir: d.mv > 0.3 ? d.dir : null });
function dustFor(c, d, s) { if (FX.on && d.mv > 1.2 && Math.random() < 0.035) { const [X, Y] = FX.at(c, d.x, d.y + s * 0.95); FX.dust(X, Y); } }

function timer(c, x, y, left, max) {
  c.fillStyle = 'rgba(43,33,24,.85)'; c.beginPath(); c.arc(x, y + 7, 84, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 84, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
  if (left == null) { txt(c, '⏱', x, y, 64, '#999'); return; }
  const warn = left <= 3, pulse = warn ? 1 + Math.abs(Math.sin(performance.now() / 160)) * 0.08 : 1;
  c.strokeStyle = '#eee'; c.lineWidth = 16; c.beginPath(); c.arc(x, y, 66, 0, 7); c.stroke();
  c.strokeStyle = warn ? '#e63946' : left / max < 0.4 ? '#f5a301' : '#3d8bff'; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / max)); c.stroke(); c.lineCap = 'butt';
  txt(c, Math.ceil(left), x, y + 4, 76 * pulse, warn ? '#e63946' : '#222');
}
function cloud(c, x, y, s, col) { c.fillStyle = col || '#fff'; c.beginPath(); c.arc(x, y, s, 0, 7); c.arc(x + s * 0.9, y + s * 0.2, s * 0.75, 0, 7); c.arc(x - s * 0.9, y + s * 0.25, s * 0.7, 0, 7); c.arc(x + s * 0.3, y - s * 0.45, s * 0.7, 0, 7); c.fill(); }

/* ══════════ 09 체육 OX 서바이벌 — 3D 경기장(ox3d.js) 위에 올리는 글자판 ══════════ */
// 문제 칸 내용: 원본 setQBar와 같은 규칙 → [번호 칸, 문제 글, 시간 칸, 빨간색?]
function oxQbar(P, st) {
  const q = P.q; st = st || {};
  if (P.ph === 'reveal' && P.ans) { const n = P.nextAt ? Math.max(0, Math.ceil((P.nextAt - Net.now()) / 1000)) : null; return [`정답 ${P.ans}`, P.ex ? `${P.ans === 'O' ? '⭕' : '❌'} ${P.ex}` : `정답은 ${P.ans}!`, n != null ? String(n) : P.ans, P.ans === 'X']; }
  if (P.ph === 'closed' && q) return [`Q${q.n}`, q.text, '🔒', true];
  if (P.ph === 'play' && q) { const t = Math.max(0, Math.ceil(st.left || 0)); return [`Q${q.n}`, q.text, String(t), t <= 3]; }
  if (P.ph === 'count' && q) return ['대기', '곧 다음 문제가 나와요! 경기장 가운데로 모여요', '–', false];
  return ['대기', '선생님이 문제를 내면 정답 칸으로 달려가세요!', '–', false];
}
function drawOXHud(c, S) {
  const P = S.pub, st = S.st || {}, n = Object.keys(st.p || {}).filter(id => S.players[id]).length;
  if (P.ph === 'intro' || P.ph === 'result') return;
  // 왼쪽 위: 방 인원과 생존자 (원본 #stat 칩)
  c.font = '26px ' + FONT; const chip = `👥 ${n} · 🙋 생존 ${st.alive != null ? st.alive : n}`, cw = c.measureText(chip).width + 40;
  rr(c, 20, 18, cw, 50, 25, 'rgba(20,26,40,.82)'); txt(c, chip, 40, 44, 26, '#fff', 'left');
  // 응원 게이지: 탈락한 친구들이 별·풍선·정답 예측으로 채운다. 가득 차면 폭죽
  const G = st.g; if (G && Object.keys(st.p || {}).some(id => !(st.p[id][2] & 1))) {
    rr(c, 20, 76, 340, 44, 22, 'rgba(20,26,40,.82)'); txt(c, '📣 응원', 36, 99, 22, '#fff', 'left');
    rr(c, 130, 88, 214, 20, 10, '#3a4256'); rr(c, 130, 88, Math.max(20, 214 * Math.min(1, G.gg / G.gm)), 20, 10, '#ffd23f');
    if (G.bm) txt(c, '🎆×' + G.bm, 352, 99, 22, '#fff', 'left');
  }
  // 아래: 문제 칸 (원본 TV 모드의 #qbar)
  const [num, text, tm, warn] = oxQbar(P, st), x0 = 260, w = 1080, y0 = 700, h = 110;
  rr(c, x0, y0 + 7, w, h, 26, '#1d2433'); rr(c, x0, y0, w, h, 26, '#fff', '#1d2433', 5);
  c.font = '30px ' + FONT; const nw = c.measureText(num).width + 26;
  rr(c, x0 + 20, y0 + h / 2 - 24, nw, 48, 12, '#ffd23f', '#1d2433', 4); txt(c, num, x0 + 20 + nw / 2, y0 + h / 2 + 1, 30, '#1d2433');
  c.font = '34px ' + FONT; let t2 = text; const maxW = w - nw - 170; if (c.measureText(t2).width > maxW * 2) { while (c.measureText(t2 + '…').width > maxW * 2 && t2.length) t2 = t2.slice(0, -1); t2 += '…'; }
  wrapText(c, t2, x0 + 40 + nw + (maxW) / 2, y0 + h / 2, maxW, c.measureText(t2).width > maxW ? 30 : 36, '#1d2433');
  rr(c, x0 + w - 104, y0 + h / 2 - 38, 80, 76, 16, warn ? '#ef4b4b' : '#2fbf71', '#1d2433', 4); txt(c, tm, x0 + w - 64, y0 + h / 2 + 2, 44, '#fff');
  if (P.ph === 'reveal' && P.cnt) { const n = P.nextAt ? Math.max(0, Math.ceil((P.nextAt - Net.now()) / 1000)) : 0; pill(c, `생존 ${P.cnt.alive}명 · 이번에 탈락 ${P.cnt.out}명` + (P.paused ? ' · ⏸ 멈춤' : n ? ` · ${n}초 뒤 ${P.last ? '결과 발표' : '다음 문제'}` : ''), 800, 670, 26, '#fff', '#1d2433'); }
}
// 3D를 불러오지 못했을 때(인터넷이 막힌 경우)도 게임은 할 수 있게 위에서 내려다본 간단한 경기장
function drawOX2D(c, S, failed) {
  // 탈락한 친구가 다니는 경기장 밖(왼쪽 나무·체육관 옆·아래쪽)까지 한 화면에 보이도록 넓게 그린다
  const st = S.st || {}, k = 21, ox = 800 - 2 * k, oz = 465, X = x => ox + x * k, Z = z => oz + z * k, W = Sim.OX.W;
  c.fillStyle = '#97cf64'; c.fillRect(0, 0, 1600, 900);
  for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.03)'; c.fillRect(0, i * 50, 1600, 25); }
  rr(c, X(-23), Z(-30), 46 * k, 16.1 * k, 10, '#f1e2bd', '#9c5b43', 5); txt(c, '🏫 우 리 중 학 교', X(0), Z(-17), 40, '#9c5b43');
  rr(c, X(23), Z(-20), 14 * k, 16 * k, 14, '#e9eef3', '#2f6bff', 6); txt(c, '체육관', X(30), Z(-12), 34, '#2f6bff');
  rr(c, X(-19), Z(-17), 38 * k, 30 * k, 40, '#e4c891');
  [['O', '#b6bdca', '#2f6bff'], ['X', '#eda287', '#e04545']].forEach(([key, bg, fg]) => { const Zn = W.ZONES[key]; rr(c, X(Zn.x - 5.5), Z(Zn.z - 5), 11 * k, 10 * k, 16, bg, '#fff', 4); txt(c, key, X(Zn.x), Z(Zn.z), 130, fg); });
  if (['closed', 'reveal'].includes(S.pub.ph)) [['O', '#2f6bff'], ['X', '#ef4b4b']].forEach(([key, col]) => { const Zn = W.ZONES[key]; c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(X(Zn.x - 5.8), Z(Zn.z - 5.3), 11.6 * k, 10.6 * k); });
  rr(c, X(-16), Z(9.2), 32 * k, 4.4 * k, 12, '#b7c0cd'); txt(c, '📣 응 원 석', X(0), Z(11.3), 32, '#7f8a9b');
  [[-22, -16], [-24, -8], [-23, 0], [-22, 8], [24, 2], [22, 9], [-8, 21], [0, 22], [8, 21], [-17, 19], [17, 19], [-26, 14], [26, 14], [-30, -3], [34, 6]].forEach(([x, z]) => { c.fillStyle = '#3f9b4a'; c.beginPath(); c.arc(X(x), Z(z), 26, 0, 7); c.fill(); c.fillStyle = '#4fb35a'; c.beginPath(); c.arc(X(x) - 6, Z(z) - 6, 15, 0, 7); c.fill(); });
  const ps = st.p || {}, G = st.g || {}, PAD = W.PADS, ghosts = Object.keys(ps).some(id => !(ps[id][2] & 1));
  if (ghosts) [['O', 'rgba(47,107,255,.45)'], ['X', 'rgba(239,75,75,.45)']].forEach(([key, col]) => { const P = PAD[key]; rr(c, X(P.x0), Z(P.z0), (P.x1 - P.x0) * k, (P.z1 - P.z0) * k, 10, col, '#fff', 3); txt(c, key + ' 예측석', X((P.x0 + P.x1) / 2), Z((P.z0 + P.z1) / 2), 26, '#fff', 'center', 'rgba(0,0,0,.4)'); });
  // 발자국(이 화면에서만 계산): 탈락해 돌아다니는 친구가 지나간 자리
  S.fp = (S.fp || []).filter(f => S.t - f.t < 8);
  S.fp.forEach(f => { c.globalAlpha = Math.min(1, (8 - (S.t - f.t)) / 2) * 0.8; c.fillStyle = f.col; c.beginPath(); c.ellipse(f.x, f.y, 4, 6, f.a, 0, 7); c.fill(); }); c.globalAlpha = 1;
  const sv = G.s || []; for (let n = 0; n < sv.length; n += 3) txt(c, '★', X(sv[n] / 100), Z(sv[n + 1] / 100) + Math.sin(S.t * 3 + n) * 3, 30, '#ffd23f', 'center', INK);
  const bv = G.b || []; for (let n = 0; n < bv.length; n += 4) { const bx = X(bv[n] / 100), by = Z(bv[n + 1] / 100) - 18 + Math.sin(S.t * 2 + n) * 4; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by + 14); c.lineTo(bx, by + 34); c.stroke(); c.fillStyle = ['#ff5a5f', '#3d8bff', '#27b56a', '#ffd23f', '#a05cff', '#ff8fd8'][bv[n + 2] % 6]; c.beginPath(); c.ellipse(bx, by, 12, 15, 0, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
  Object.keys(ps).forEach(id => {
    const pl = S.players[id]; if (!pl) return; const [x, z, f] = ps[id], d = lerpTo(S.disp, id, X(x / 100), Z(z / 100), 0.35);
    if (!(f & 1) && !(f & 8)) { const fp = (S.fpl = S.fpl || {})[id]; if (!fp || Math.hypot(d.x - fp.x, d.y - fp.y) > 14) { S.fpl[id] = { x: d.x, y: d.y }; if (fp) S.fp.push({ x: d.x, y: d.y + 12, a: Math.atan2(d.y - fp.y, d.x - fp.x) + Math.PI / 2, col: `hsl(${(pl.c * 47) % 360} 80% 55%)`, t: S.t }); } }
    drawChar(c, d.x, d.y, 14, pl.c, Object.assign(motion(d), { ghost: !(f & 1), cheer: !(f & 1) && !(f & 8), name: nameOf(pl), nameSize: 14 }));
    if ((f & 1) && ps[id][6]) pill(c, '♥ ' + ps[id][6], d.x, d.y - 34, 14, '#fff', '#ff3d6e');
  });
  pill(c, failed ? '3D 경기장을 불러오지 못해 간단한 화면으로 보여 줘요 (인터넷 연결 확인)' : '3D 경기장 불러오는 중…', 800, 30, 22, '#fff', '#1d2433');
}

/* ══════════ 10 무궁화 꽃 — 체육관 ══════════ */
// 노래 속도마다 화면에 나오는 글자(진행에 맞춰 한 글자씩 나온다. 물결이 많을수록 길게 끈다)
// | 는 목소리 두 조각의 경계(화면에는 안 나온다). 앞 조각이 끝나면 글자도 멈췄다가 뒤 조각과 함께 다시 나온다
const RED_CHANT = { n: '무궁화 꽃이 피었습니다', s: '무궁~~화 꽃이~~~ |피었습니다!', f: '무궁화꽃이피었습니다!', h: '무궁화 꽃이 피었…|습니다!', q: '무궁화꽃이 |피이~ 었~ 습니다아~' };
function redChantLine(st) {
  const raw = RED_CHANT[st.pat] || RED_CHANT.n, k = raw.indexOf('|'), full = raw.replace('|', ''), p = st.prog || 0, cut = st.cut;
  if (k < 0 || !cut) return [full.slice(0, Math.max(1, Math.ceil(full.length * p))), full];
  const n1 = k, n2 = full.length - k;
  const n = p < cut[0] ? n1 * p / Math.max(0.01, cut[0]) : p < cut[1] ? n1 : n1 + n2 * (p - cut[1]) / Math.max(0.01, 1 - cut[1]);
  return [full.slice(0, Math.max(1, Math.min(full.length, Math.ceil(n)))), full];
}
function drawRed(c, S) {
  const st = S.st || {}, t = S.t, W = 1600, H = 900, fx = W - 190;
  c.fillStyle = '#f0c27b'; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(150,90,30,.22)'; c.lineWidth = 3; for (let y = 150; y < H; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  for (let x = 0; x < W; x += 260) { c.strokeStyle = 'rgba(150,90,30,.12)'; c.beginPath(); c.moveTo(x, 140); c.lineTo(x, H); c.stroke(); }
  c.fillStyle = '#5b8def'; c.fillRect(0, 0, W, 130); for (let x = 60; x < W; x += 200) { rr(c, x, 26, 120, 70, 10, '#dff1ff', INK, 4); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x + 14, 34, 18, 54); }
  for (let k = 0; k < 18; k++) { c.fillStyle = TEAM[k % 4].c; c.beginPath(); c.moveTo(k * 92, 120); c.lineTo(k * 92 + 92, 120); c.lineTo(k * 92 + 46, 150 + Math.sin(t * 2 + k) * 4); c.fill(); }
  c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(W / 2, 520, 170, 0, 7); c.stroke(); c.beginPath(); c.moveTo(90, 150); c.lineTo(90, H); c.stroke();
  for (let y = 150; y < H; y += 40) for (let k = 0; k < 2; k++) { c.fillStyle = ((y / 40 + k) | 0) % 2 ? '#222' : '#fff'; c.fillRect(fx + k * 20, y, 20, 40); }
  pill(c, '결승선', fx + 20, 178, 22, '#fff', '#e63946');
  // 술래: 커다란 장승 「무궁화대장군」 (이 앱만의 캐릭터). 등을 보이고 노래하다가, 돌아볼 때는 몸 전체가 휙 돈다.
  // 돌아보면 눈이 빨갛게 빛나고 운동장을 훑는다. 움직이다 걸린 친구에게는 눈빛이 '찌릿!'
  const look = st.it === 'look', peek = st.it === 'peek', front = look || peek, cx = W - 74, top = 112, JW = 0.84;   // JW: 장승 폭 비율(결승선과 화면 끝 사이에 들어가게)
  S.shots = (S.shots || []).filter(o => t - o.t < 0.7);
  if (!S.jt || S.jt.to !== front) { S.jt = { from: S.jt ? S.jt.to : false, to: front, t0: t }; if (front && look && FX.on) FX.shake(7); }
  const tk = clamp01((t - S.jt.t0) / 0.32), side = tk < 0.5 ? S.jt.from : S.jt.to, sx = Math.max(0.06, Math.abs(Math.cos(Math.PI * tk))) * (peek && tk >= 1 ? 0.62 : 1);
  const eyeY = top + 150;
  if (look && tk >= 1) {   // 눈빛으로 운동장 훑기
    const sw = Math.sin(t * 2.2) * 0.4; c.save(); c.translate(cx, eyeY); c.rotate(Math.PI + sw);
    const gr = c.createLinearGradient(0, 0, 1500, 0); gr.addColorStop(0, 'rgba(255,40,60,.42)'); gr.addColorStop(1, 'rgba(255,40,60,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.lineTo(1500, -280); c.lineTo(1500, 280); c.closePath(); c.fill(); c.restore();
  }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(cx, 868, 90, 18, 0, 0, 7); c.fill();
  c.save(); c.translate(cx, 0); c.scale(sx * JW, 1);
  const wood = '#c08a52', woodD = '#8a5a2b';
  // 몸통 기둥과 나뭇결
  rr(c, -60, top + 250, 120, 510, 18, wood, INK, 6);
  c.strokeStyle = 'rgba(90,50,20,.35)'; c.lineWidth = 3; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(-40 + k * 16, top + 262); c.bezierCurveTo(-48 + k * 16, top + 420, -30 + k * 16, top + 560, -42 + k * 16, top + 748); c.stroke(); }
  // 머리
  rr(c, -80, top + 70, 160, 210, 64, wood, INK, 6);
  // 관(모자)
  rr(c, -64, top - 12, 128, 92, 22, '#2b2118', INK, 5); rr(c, -96, top + 66, 192, 24, 12, '#2b2118', INK, 5);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-50, top, 12, 62);
  if (side) {   // 앞모습: 부리부리한 눈, 큰 코, 이를 드러낸 웃음, 세로 글씨
    const glow = look && tk >= 1;
    c.strokeStyle = INK; c.lineWidth = 9; c.lineCap = 'round';
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 64, top + 108); c.quadraticCurveTo(d * 40, top + 92, d * 14, top + 112); c.stroke(); }
    for (const d of [-1, 1]) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(d * 36, eyeY - 12, 23, 0, 7); c.fill(); c.lineWidth = 5; c.stroke();
      if (glow) { c.fillStyle = `rgba(255,40,60,${0.35 + Math.abs(Math.sin(t * 8)) * 0.3})`; c.beginPath(); c.arc(d * 36, eyeY - 12, 34, 0, 7); c.fill(); }
      c.fillStyle = glow ? '#ff2d45' : INK; c.beginPath(); c.arc(d * 36 + (peek ? -8 : 0), eyeY - 10, glow ? 13 : 11, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(d * 36 - 4, eyeY - 15, 4, 0, 7); c.fill();
    }
    c.fillStyle = '#a8703c'; c.beginPath(); c.moveTo(0, eyeY - 6); c.quadraticCurveTo(-30, eyeY + 44, -24, eyeY + 52); c.quadraticCurveTo(0, eyeY + 62, 24, eyeY + 52); c.quadraticCurveTo(30, eyeY + 44, 0, eyeY - 6); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#7a1f1f'; c.beginPath(); c.moveTo(-50, eyeY + 74); c.quadraticCurveTo(0, eyeY + 126, 50, eyeY + 74); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-44, eyeY + 76); c.lineTo(44, eyeY + 76); c.lineTo(38, eyeY + 92); c.lineTo(-38, eyeY + 92); c.closePath(); c.fill();
    c.lineWidth = 3; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(k * 11, eyeY + 76); c.lineTo(k * 11, eyeY + 92); c.stroke(); }
    c.lineCap = 'butt';
    rr(c, -34, top + 300, 68, 420, 12, '#e2b27a', woodD, 4);
    '무궁화대장군'.split('').forEach((ch, k) => txt(c, ch, 0, top + 338 + k * 68, 50, '#2b2118'));
    if (peek && tk >= 1) txt(c, '?', -110 / sx, top + 40, 70, '#fff', 'center', INK);
  } else {      // 뒷모습: 나뭇결과 옹이, 노래하는 음표
    c.strokeStyle = 'rgba(90,50,20,.4)'; c.lineWidth = 4; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(0, top + 175, 20 + k * 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    c.fillStyle = '#7a4a22'; c.beginPath(); c.ellipse(-20, top + 470, 12, 18, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(24, top + 610, 9, 14, 0, 0, 7); c.fill();
  }
  c.restore();
  if (!side && tk >= 1 && st.ph === 'play') for (let k = 0; k < 3; k++) { const ph = (t * (st.pat === 'f' ? 2.6 : st.pat === 's' ? 0.7 : 1.2) + k / 3) % 1; txt(c, k % 2 ? '♪' : '♫', cx - 60 - ph * 140 + k * 20, top + 80 - ph * 70, 40, `rgba(255,255,255,${1 - ph})`, 'center', INK); }
  if (tk > 0 && tk < 1) for (let k = 0; k < 3; k++) { c.strokeStyle = `rgba(255,255,255,${0.8 - tk * 0.6})`; c.lineWidth = 6; c.beginPath(); c.arc(cx, top + 300 + k * 140, 110 + k * 10, Math.PI * 0.75, Math.PI * 1.25); c.stroke(); }   // 휙 도는 바람
  // 눈빛 '찌릿!': 움직이다 걸린 친구에게 번개 줄기
  S.shots.forEach(o => {
    const k = (t - o.t) / 0.7, reach = Math.min(1, k * 4), ex = cx - 20 + (o.x - cx + 20) * reach, ey = eyeY - 10 + (o.y - eyeY + 10) * reach;
    c.save(); c.globalAlpha = 1 - Math.max(0, k - 0.5) * 2; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, w] of [['#ff2d45', 14], ['#fff3a8', 5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(cx - 20, eyeY - 10); for (let n = 1; n <= 8; n++) { const q = n / 8; c.lineTo(cx - 20 + (ex - cx + 20) * q + (n < 8 ? Math.sin(n * 2.7 + o.t * 9) * 18 : 0), eyeY - 10 + (ey - eyeY + 10) * q + (n < 8 ? Math.cos(n * 1.9 + o.t * 7) * 18 : 0)); } c.stroke(); }
    if (reach >= 1) for (let n = 0; n < 10; n++) { const a = n * 0.63, r = 14 + (k - 0.25) * 90; c.fillStyle = n % 2 ? '#ffd400' : '#fff'; c.beginPath(); c.arc(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r * 0.7, 6, 0, 7); c.fill(); }
    c.restore();
  });
  if (look) { c.fillStyle = `rgba(230,57,70,${0.06 + Math.abs(Math.sin(t * 6)) * 0.05})`; c.fillRect(0, 140, W, H); }
  const [sung, chant] = redChantLine(st);
  card(c, 340, 14, 900, 104, 26, look ? '#e63946' : peek ? '#ffd400' : '#fff');
  if (st.ph === 'play') {
    const line = look ? '멈춰!!  움직이면 찌릿!' : peek ? '어? 돌아보나…?' : sung;
    c.font = '58px ' + FONT; const fs = Math.min(58, 58 * 840 / Math.max(1, c.measureText(look || peek ? line : chant).width));   // 긴 노래(느리게)도 칸 안에
    txt(c, line, 790, 68, fs, look ? '#fff' : peek ? '#222' : ({ f: '#e63946', s: '#3d6fd6', h: '#8a3ffc', q: '#d9480f' }[st.pat] || '#222'));
  }
  else txt(c, S.pub.ph === 'intro' ? '장승이 노래할 때만 조이스틱을 밀어요' : S.pub.ph === 'roundend' ? `${S.pub.round}판 끝!` : '준비!', 790, 68, 44, '#222');
  // 목소리 출처 표기(타입캐스트 무료 플랜 조건)
  txt(c, '목소리: 타입캐스트(typecast.ai)', 800, H - 12, 15, 'rgba(60,35,10,.6)');
  timer(c, 1335, 70, st.ph === 'play' ? st.left : null, S.pub.rdur || 40);
  if (S.pub.round) pill(c, `${S.pub.round} / ${S.pub.rounds}판`, 180, 68, 34, '#fff');
  const ps = st.p || {};
  Object.keys(ps).sort((a, b) => ps[a][1] - ps[b][1]).forEach(id => {
    const [x, y, s, rank] = ps[id], pl = S.players[id]; if (!pl) return;
    const d = lerpTo(S.disp, id, x, y, 0.35);
    if (s === 'out') {
      const k = Math.min(1, ((S.fallT[id] = S.fallT[id] || t), t - S.fallT[id]) / 0.9), hue = charHue(pl.c);
      if (k < 1) for (let n = 0; n < 24; n++) { const a = n * 2.4, r = 6 + k * (40 + (n % 5) * 14); c.fillStyle = `hsla(${hue},85%,${55 + n % 3 * 10}%,${1 - k * 0.75})`; c.fillRect(d.x + Math.cos(a) * r - 6, d.y + Math.sin(a) * r - 6 + k * k * 30, 12, 12); }
      drawChar(c, d.x, d.y, 20, pl.c, { ghost: true, face: 'dizzy', alpha: 0.55 });
      txt(c, nameOf(pl), d.x, d.y + 40, 18, '#888', 'center', '#fff');
    } else {
      delete S.fallT[id];
      const m = motion(d, 1.2);
      drawChar(c, d.x, d.y, 24, pl.c, Object.assign(m, { hat: 'gym', name: (s === 'fin' ? rank + '등 ' : '') + nameOf(pl), face: s === 'fin' ? 'laugh' : look ? 'shock' : 'smile', cheer: s === 'fin' }));
      dustFor(c, d, 24);
      if (id === S.me) txt(c, '▼', d.x, d.y - 50, 26, '#e63946', 'center', '#fff');
    }
  });
}

/* ══════════ 11 미로 — 보물섬 ══════════
   v4.9.2 새 디자인(선생님 요청, 길 찾기 규칙은 그대로): 바다 위의 섬 · 밀림이 덮인 바위 벽(위에서 비스듬히 본 입체) · 모래길 · 유적·횃불·보물.
   바닥 그림은 2배 크기로 한 번만 그려 둔다(폰은 크게 확대해 보므로 흐려지지 않게). 움직이는 것(횃불·반짝임·물결)만 매 장면. */
const mazeCache = {}, MZK = 2;
function mzTile(c, x, y, w, h, r) {   // 모서리마다 둥글기가 다른 네모 [왼위, 오위, 오아래, 왼아래]
  c.moveTo(x + r[0], y); c.lineTo(x + w - r[1], y); if (r[1]) c.quadraticCurveTo(x + w, y, x + w, y + r[1]); c.lineTo(x + w, y + h - r[2]); if (r[2]) c.quadraticCurveTo(x + w, y + h, x + w - r[2], y + h);
  c.lineTo(x + r[3], y + h); if (r[3]) c.quadraticCurveTo(x, y + h, x, y + h - r[3]); c.lineTo(x, y + r[0]); if (r[0]) c.quadraticCurveTo(x, y, x + r[0], y);
}
function mzPalm(c, x, y, s, a) {
  c.fillStyle = 'rgba(20,50,20,.35)'; c.beginPath(); c.ellipse(x + s * 0.16, y + s * 0.3, s * 0.85, s * 0.6, 0, 0, 7); c.fill();
  for (let k = 0; k < 8; k++) { const g = a + k * 0.785 + (k % 2) * 0.12, ex = x + Math.cos(g) * s, ey = y + Math.sin(g) * s * 0.85, px = -Math.sin(g) * s * 0.24, py = Math.cos(g) * s * 0.24, mx = (x + ex) / 2, my = (y + ey) / 2 - s * 0.14;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + px, my + py, ex, ey); c.quadraticCurveTo(mx - px, my - py, x, y); c.fillStyle = k % 2 ? '#5fc04f' : '#3fa544'; c.fill(); c.strokeStyle = '#1f6a35'; c.lineWidth = s * 0.05; c.stroke();
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey); c.strokeStyle = 'rgba(220,255,170,.55)'; c.lineWidth = s * 0.04; c.stroke(); }
  for (const [dx, dy] of [[-0.1, 0.05], [0.1, 0.07], [0, -0.08]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, s * 0.11, 0, 7); c.fillStyle = '#8a5a2b'; c.fill(); c.strokeStyle = '#4e2f12'; c.lineWidth = s * 0.03; c.stroke(); }
}
function mzTotem(c, x, y, s) {   // 돌 얼굴 유적
  c.fillStyle = 'rgba(20,40,20,.35)'; c.beginPath(); c.ellipse(x + s * 0.08, y + s * 0.5, s * 0.42, s * 0.14, 0, 0, 7); c.fill();
  const g = c.createLinearGradient(x - s * 0.35, 0, x + s * 0.35, 0); g.addColorStop(0, '#d3d0c2'); g.addColorStop(1, '#8f8d84'); c.fillStyle = g; c.strokeStyle = '#4b4a44'; c.lineWidth = s * 0.05;
  c.beginPath(); mzTile(c, x - s * 0.32, y - s * 0.55, s * 0.64, s * 1.02, [s * 0.16, s * 0.16, s * 0.1, s * 0.1]); c.fill(); c.stroke();
  c.fillStyle = '#4b4a44'; c.fillRect(x - s * 0.24, y - s * 0.26, s * 0.48, s * 0.07); for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * s * 0.13, y - s * 0.1, s * 0.07, 0, 7); c.fillStyle = '#2d2c28'; c.fill(); c.beginPath(); c.arc(x + d * s * 0.13, y - s * 0.1, s * 0.03, 0, 7); c.fillStyle = '#ffd94a'; c.fill(); }
  c.fillStyle = '#6d6b63'; c.fillRect(x - s * 0.05, y - s * 0.14, s * 0.1, s * 0.24); c.fillStyle = '#2d2c28'; c.fillRect(x - s * 0.16, y + s * 0.2, s * 0.32, s * 0.09); c.fillStyle = 'rgba(80,160,70,.8)'; c.beginPath(); c.arc(x - s * 0.22, y - s * 0.5, s * 0.1, 0, 7); c.arc(x - s * 0.08, y - s * 0.54, s * 0.08, 0, 7); c.fill();
}
function mazeLayer(seed, size) {
  size = size || [20, 11]; const key = seed + ':' + size;
  if (mazeCache[key]) return mazeCache[key];
  for (const k in mazeCache) delete mazeCache[k];   // 큰 그림이라 하나만 갖고 있는다
  const m = Sim.genMaze(seed, size[0], size[1], size[2] ? 0 : 0.12), T = 1600 / m.tw, cv = document.createElement('canvas'), W = 1600, H = Math.ceil(m.th * T); cv.width = W * MZK; cv.height = H * MZK;
  // v5.0.2 willReadFrequently: 그래픽칩이 아니라 CPU로 그린다. 일부 태블릿에서 벽·나무가 통째로 빠지고 모래만 남던 문제(길 모양 오려내기가 안 풀림)를 막는다
  const c = cv.getContext('2d', { willReadFrequently: true }), r = Sim.rng(seed + 5), fx = [], TW = m.tw, TH = m.th; c.scale(MZK, MZK); c.lineJoin = c.lineCap = 'round';
  const edge = (x, y) => x <= 0 || y <= 0 || x >= TW - 1 || y >= TH - 1, wall = (x, y) => x < 0 || y < 0 || x >= TW || y >= TH || !!m.t[y * TW + x], jung = (x, y) => wall(x, y) && !edge(x, y);
  const each = (f, fn) => { for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) if (f(x, y)) fn(x, y, x * T, y * T); }, open = (x, y) => !wall(x, y);
  // 1) 바다: 바깥 한 줄. 섬 쪽으로 갈수록 얕고 밝다
  const sea = c.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#1c86cf'); sea.addColorStop(0.5, '#2aa5dd'); sea.addColorStop(1, '#1676bd'); c.fillStyle = sea; c.fillRect(0, 0, W, H);
  const isle = p => { c.beginPath(); mzTile(c, T - p, T - p, W - 2 * T + 2 * p, H - 2 * T + 2 * p, [T * 0.5, T * 0.5, T * 0.5, T * 0.5]); };
  c.fillStyle = 'rgba(120,226,232,.55)'; isle(T * 0.42); c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = T * 0.07; isle(T * 0.2); c.stroke(); c.fillStyle = '#f0d48e'; isle(T * 0.1); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = T * 0.05; for (let k = 0; k < 90; k++) { const s = (r() * 4) | 0, a = r(), x = s < 2 ? a * W : s === 2 ? T * 0.25 : W - T * 0.25, y = s === 0 ? T * 0.22 : s === 1 ? H - T * 0.22 : a * H; c.beginPath(); c.arc(x, y, T * 0.12, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  // 2) 모래길
  const sand = c.createLinearGradient(0, 0, W, H); sand.addColorStop(0, '#fbe9b4'); sand.addColorStop(0.5, '#f4d995'); sand.addColorStop(1, '#f8e2a6');
  c.fillStyle = sand; c.beginPath(); each(open, (x, y, X, Y) => c.rect(X - 0.6, Y - 0.6, T + 1.2, T + 1.2)); c.fill();
  c.save(); c.beginPath(); c.rect(T, T, W - 2 * T, H - 2 * T); c.clip();   // 섬 네모로만 오린다(길 모양으로 오리면 기기에 따라 안 풀렸다). 벽 자리로 넘친 무늬는 벽이 덮는다
  for (let k = 0; k < 220; k++) { c.fillStyle = k % 2 ? 'rgba(255,248,215,.35)' : 'rgba(206,158,82,.14)'; c.beginPath(); c.ellipse(r() * W, r() * H, T * (0.5 + r()), T * (0.25 + r() * 0.4), r() * 3, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(160,112,48,.4)'; for (let k = 0; k < 5200; k++) { const z = 0.6 + r() * 1.1; c.fillRect(r() * W, r() * H, z, z); } c.fillStyle = 'rgba(255,255,240,.75)'; for (let k = 0; k < 2200; k++) c.fillRect(r() * W, r() * H, 1, 1);
  c.strokeStyle = 'rgba(178,130,62,.35)'; c.lineWidth = 1.1; for (let k = 0; k < 420; k++) { const x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + T * 0.2, y - T * 0.09, x + T * 0.4, y); c.stroke(); }
  c.restore();
  // 3) 길 위의 작은 것들: 조개·불가사리·자갈·발자국·나무다리
  const near = (x, y, p) => Math.abs(x - p[0]) + Math.abs(y - p[1]) < 3;
  each(open, (x, y, X, Y) => {
    if (near(x, y, m.start) || near(x, y, m.exit)) return; const q = r(), cx = X + T * (0.3 + r() * 0.4), cy = Y + T * (0.35 + r() * 0.35), hz = open(x - 1, y) && open(x + 1, y) && wall(x, y - 1) && wall(x, y + 1), vt = open(x, y - 1) && open(x, y + 1) && wall(x - 1, y) && wall(x + 1, y);
    if (q < 0.055 && (hz || vt)) {   // 나무다리(밑은 물웅덩이)
      c.save(); c.translate(X + T / 2, Y + T / 2); if (vt) c.rotate(Math.PI / 2); c.fillStyle = '#49bcd6'; c.fillRect(-T * 0.42, -T / 2, T * 0.84, T); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-T * 0.42, -T / 2, T * 0.05, T); c.fillRect(T * 0.37, -T / 2, T * 0.05, T);
      for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#b9793c' : '#cb8b49'; c.strokeStyle = '#7a4a1e'; c.lineWidth = T * 0.025; const bx = -T * 0.5 + k * T * 0.167; c.fillRect(bx, -T * 0.4, T * 0.15, T * 0.8); c.strokeRect(bx, -T * 0.4, T * 0.15, T * 0.8); } c.restore();
    } else if (q < 0.10) { c.fillStyle = ['#ff8f7a', '#ffb14e', '#ff7fa8'][(r() * 3) | 0]; c.strokeStyle = 'rgba(140,50,30,.7)'; c.lineWidth = T * 0.025; const a = r() * 6; c.beginPath(); for (let k = 0; k < 10; k++) { const R = T * (k % 2 ? 0.075 : 0.17), g = a + k * 0.628; c.lineTo(cx + Math.cos(g) * R, cy + Math.sin(g) * R); } c.closePath(); c.fill(); c.stroke(); }
    else if (q < 0.15) { const s = T * 0.14; c.fillStyle = r() < 0.5 ? '#fff3ec' : '#ffd9e4'; c.strokeStyle = '#b9806f'; c.lineWidth = T * 0.022; c.beginPath(); c.arc(cx, cy, s, Math.PI, 0); c.lineTo(cx + s * 0.25, cy + s * 0.7); c.lineTo(cx - s * 0.25, cy + s * 0.7); c.closePath(); c.fill(); c.stroke(); for (const d of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(cx, cy + s * 0.6); c.lineTo(cx + d * s * 1.2, cy - s * 0.75); c.stroke(); } }
    else if (q < 0.24) for (let k = 0; k < 3; k++) { const px = X + T * (0.2 + r() * 0.6), py = Y + T * (0.35 + r() * 0.5), s = T * (0.04 + r() * 0.05); c.fillStyle = 'rgba(120,85,40,.35)'; c.beginPath(); c.ellipse(px + s * 0.4, py + s * 0.6, s, s * 0.6, 0, 0, 7); c.fill(); c.fillStyle = '#c9c2ae'; c.beginPath(); c.ellipse(px, py, s, s * 0.8, 0, 0, 7); c.fill(); }
    else if (q < 0.32 && (hz || vt)) { c.fillStyle = 'rgba(170,120,55,.4)'; for (let k = 0; k < 4; k++) { const u = X + T * (0.12 + k * 0.24), v = Y + T * (k % 2 ? 0.42 : 0.58); c.beginPath(); if (hz) c.ellipse(u, v, T * 0.07, T * 0.045, 0, 0, 7); else c.ellipse(X + (v - Y), Y + (u - X), T * 0.045, T * 0.07, 0, 0, 7); c.fill(); } }
  });
  // 4) 벽 그림자 → 바위 앞면 → 밀림 윗면
  const FH = T * 0.36, RR = T * 0.3;
  const cor = (x, y) => [!jung(x, y - 1) && !jung(x - 1, y) ? RR : 0, !jung(x, y - 1) && !jung(x + 1, y) ? RR : 0, !jung(x, y + 1) && !jung(x + 1, y) ? RR : 0, !jung(x, y + 1) && !jung(x - 1, y) ? RR : 0];
  const body = (dx, dy, g) => { c.beginPath(); each(jung, (x, y, X, Y) => mzTile(c, X + dx - g, Y + dy - g, T + 2 * g, T + 2 * g, cor(x, y))); };
  c.save(); c.beginPath(); c.rect(T, T, W - 2 * T, H - 2 * T); c.clip(); c.fillStyle = 'rgba(92,58,16,.20)'; body(T * 0.2, T * 0.26, 0); c.fill(); c.fillStyle = 'rgba(92,58,16,.24)'; body(T * 0.1, T * 0.13, 0); c.fill(); c.restore();
  c.fillStyle = '#5b3c20'; body(0, 0, 0.8); c.fill(); c.fillStyle = '#a3754a'; body(0, 0, -T * 0.02); c.fill();
  each((x, y) => jung(x, y) && !jung(x, y + 1), (x, y, X, Y) => {   // 앞면: 층이 진 바위 + 덩굴
    const y0 = Y + T - FH, l = jung(x - 1, y) ? 0 : RR * 0.55, w = T - l - (jung(x + 1, y) ? 0 : RR * 0.55); const g = c.createLinearGradient(0, y0, 0, Y + T); g.addColorStop(0, 'rgba(60,34,14,.55)'); g.addColorStop(0.45, 'rgba(255,214,150,.12)'); g.addColorStop(1, 'rgba(60,34,14,.42)'); c.fillStyle = g; c.fillRect(X + l * 0.5, y0, w + l * 0.5, FH - T * 0.02);
    c.strokeStyle = 'rgba(74,44,20,.6)'; c.lineWidth = T * 0.022; for (let k = 0; k < 2; k++) { const u = X + l + r() * w; c.beginPath(); c.moveTo(u, y0 + FH * 0.25); c.lineTo(u + (r() - 0.5) * T * 0.1, Y + T - FH * 0.12); c.stroke(); } c.beginPath(); c.moveTo(X + l, y0 + FH * 0.62); c.lineTo(X + l + w, y0 + FH * (0.55 + r() * 0.15)); c.stroke();
    if (r() < 0.45) { const u = X + l + r() * w, n = 2 + ((r() * 3) | 0); c.strokeStyle = '#2f7d3a'; c.lineWidth = T * 0.035; c.beginPath(); c.moveTo(u, y0); c.lineTo(u, y0 + n * FH * 0.2); c.stroke(); c.fillStyle = '#5dbb52'; for (let k = 0; k <= n; k++) { c.beginPath(); c.ellipse(u + (k % 2 ? 1 : -1) * T * 0.045, y0 + k * FH * 0.19, T * 0.05, T * 0.032, k % 2 ? 0.6 : -0.6, 0, 7); c.fill(); } }
  });
  const top = g => { c.beginPath(); each(jung, (x, y, X, Y) => { const R = cor(x, y), s = jung(x, y + 1); mzTile(c, X - g, Y - T * 0.08 - g, T + 2 * g, (s ? T * 1.08 + 1 : T * 1.08 - FH) + 2 * g, s ? [R[0], R[1], 0, 0] : [Math.min(R[0], T * 0.3), Math.min(R[1], T * 0.3), jung(x + 1, y) ? 0 : RR * 0.8, jung(x - 1, y) ? 0 : RR * 0.8]); }); };
  c.fillStyle = '#1d5a30'; top(T * 0.045); c.fill(); c.fillStyle = '#3a9a45'; top(0); c.fill();
  c.save(); top(0); c.clip();
  each(jung, (x, y, X, Y) => { for (let k = 0; k < 7; k++) { const u = X + r() * T, v = Y - T * 0.05 + r() * T, s = T * (0.13 + r() * 0.13); c.fillStyle = '#2b7f3b'; c.beginPath(); c.arc(u, v + s * 0.35, s, 0, 7); c.fill(); c.fillStyle = ['#4fb04a', '#5fbf50', '#45a548'][k % 3]; c.beginPath(); c.arc(u, v, s, 0, 7); c.fill(); c.fillStyle = 'rgba(205,245,140,.5)'; c.beginPath(); c.arc(u - s * 0.28, v - s * 0.32, s * 0.38, 0, 7); c.fill(); } });
  c.restore();
  c.strokeStyle = 'rgba(214,250,150,.65)'; c.lineWidth = T * 0.045; each((x, y) => jung(x, y) && !jung(x, y - 1), (x, y, X, Y) => { const R = cor(x, y); c.beginPath(); c.moveTo(X + R[0], Y - T * 0.04); c.lineTo(X + T - R[1], Y - T * 0.04); c.stroke(); });
  // 5) 벽 위의 장식: 꽃·야자수·돌 유적·횃불(횃불 불꽃은 움직임)
  const used = new Set(); each(jung, (x, y, X, Y) => {
    const q = r(), s = !jung(x, y + 1), cy = Y + (s ? T * 0.26 : T * 0.42), cx = X + T / 2, lone = ![[-1, 0], [0, -1], [-1, -1], [1, -1]].some(d => used.has((x + d[0]) + ':' + (y + d[1])));
    if (q < 0.12 && lone) { used.add(x + ':' + y); mzPalm(c, cx, cy, T * 0.56, r() * 6); }
    else if (q < 0.155 && lone) { used.add(x + ':' + y); mzTotem(c, cx, cy - T * 0.05, T * 0.72); }
    else if (q < 0.20 && s && lone && fx.length < 18) { used.add(x + ':' + y); const u = cx, v = Y + T - FH * 0.55; c.fillStyle = '#5b3516'; c.fillRect(u - T * 0.045, v - T * 0.2, T * 0.09, T * 0.34); c.fillStyle = '#d6a53a'; c.fillRect(u - T * 0.085, v - T * 0.23, T * 0.17, T * 0.07); fx.push([u, v - T * 0.27, r() * 6]); }
    else if (q < 0.42) { const col = ['#ff6fa3', '#fff', '#ffd23f', '#b98bff'][(r() * 4) | 0]; for (let n = 0; n < 2 + r() * 2; n++) { const u = X + T * (0.2 + r() * 0.6), v = cy + T * (r() - 0.5) * 0.4, z = T * 0.05; for (let k = 0; k < 5; k++) { c.fillStyle = col; c.beginPath(); c.arc(u + Math.cos(k * 1.257) * z, v + Math.sin(k * 1.257) * z, z * 0.7, 0, 7); c.fill(); } c.fillStyle = '#ffb300'; c.beginPath(); c.arc(u, v, z * 0.55, 0, 7); c.fill(); } }
  });
  // 6) 바다 위 배·통 (바깥 줄)
  for (let k = 0; k < 7; k++) { const x = W * (0.08 + 0.13 * k) + r() * 30, y = k % 2 ? T * 0.36 : H - T * 0.34, s = T * 0.26; c.fillStyle = '#b06a30'; c.strokeStyle = '#5b3212'; c.lineWidth = T * 0.03; if (k % 3) { c.beginPath(); c.ellipse(x, y, s * 0.62, s * 0.75, 0.3, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - s * 0.55, y - s * 0.15); c.lineTo(x + s * 0.6, y - s * 0.05); c.moveTo(x - s * 0.55, y + s * 0.3); c.lineTo(x + s * 0.5, y + s * 0.36); c.stroke(); } else { c.beginPath(); c.moveTo(x - s * 1.5, y); c.lineTo(x + s * 1.5, y); c.lineTo(x + s, y + s * 0.65); c.lineTo(x - s, y + s * 0.65); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff7e2'; c.beginPath(); c.moveTo(x + s * 0.05, y - s * 1.15); c.lineTo(x + s * 0.95, y - s * 0.12); c.lineTo(x + s * 0.05, y - s * 0.12); c.closePath(); c.fill(); c.stroke(); } }
  // 7) 체크포인트: 길 칸마다 초록 깔개, 위아래 끝에는 큰 깃발. 이 줄을 넘으면 게에 잡혀도 여기서 다시 출발
  Sim.mazeCps(TW).forEach((cx, n) => {
    const X = cx * T; for (let y = 0; y < TH; y++) if (open(cx, y)) { const Y = y * T; c.fillStyle = 'rgba(39,190,106,.55)'; c.fillRect(X + T * 0.12, Y, T * 0.76, T); c.strokeStyle = '#eafff0'; c.lineWidth = T * 0.09; for (const u of [0.32, 0.56]) { c.beginPath(); c.moveTo(X + T * u, Y + T * 0.24); c.lineTo(X + T * (u + 0.15), Y + T * 0.5); c.lineTo(X + T * u, Y + T * 0.76); c.stroke(); } }
    for (const fy of [T * 0.95, H - T * 0.12]) { const px = X + T * 0.5; c.strokeStyle = '#5a3e1b'; c.lineWidth = T * 0.08; c.beginPath(); c.moveTo(px, fy); c.lineTo(px, fy - T * 0.86); c.stroke(); c.fillStyle = '#1fae62'; c.strokeStyle = '#0c6b38'; c.lineWidth = T * 0.03; c.beginPath(); c.moveTo(px + 1, fy - T * 0.86); c.quadraticCurveTo(px + T * 0.45, fy - T * 0.98, px + T * 0.8, fy - T * 0.76); c.lineTo(px + T * 0.62, fy - T * 0.6); c.lineTo(px + T * 0.8, fy - T * 0.4); c.quadraticCurveTo(px + T * 0.4, fy - T * 0.56, px + 1, fy - T * 0.42); c.closePath(); c.fill(); c.stroke(); txt(c, String(n + 1), px + T * 0.32, fy - T * 0.64, T * 0.36, '#fff'); }
  });
  // 8) 출발 광장과 보물 상자
  const sx = (m.start[0] + 0.5) * T, sy = (m.start[1] + 0.5) * T; c.strokeStyle = '#e63946'; c.lineWidth = T * 0.07; c.setLineDash([T * 0.16, T * 0.14]); c.beginPath(); c.arc(sx, sy, T * 0.4, 0, 7); c.stroke(); c.setLineDash([]);
  rr(c, sx - T * 0.95, sy - T * 1.12, T * 1.5, T * 0.55, T * 0.1, '#c98a4a', '#6b3f17', 3); txt(c, '출발', sx - T * 0.2, sy - T * 0.83, T * 0.4, '#fff', 'center', '#6b3f17');
  const ex = (m.exit[0] + 0.32) * T, ey = (m.exit[1] + 0.5) * T, z = T * 0.92; const gl = c.createRadialGradient(ex, ey, 0, ex, ey, T * 1.3); gl.addColorStop(0, 'rgba(255,240,140,.95)'); gl.addColorStop(1, 'rgba(255,220,80,0)'); c.fillStyle = gl; c.fillRect(ex - T * 1.3, ey - T * 1.3, T * 2.6, T * 2.6);
  c.strokeStyle = '#5b2f0d'; c.lineWidth = z * 0.06; c.fillStyle = '#8f4f1d'; c.beginPath(); mzTile(c, ex - z * 0.5, ey - z * 0.55, z, z * 0.42, [z * 0.2, z * 0.2, 0, 0]); c.fill(); c.stroke();
  for (let k = 0; k < 16; k++) { c.fillStyle = k % 3 ? '#ffd23f' : '#fff09a'; c.strokeStyle = '#b57a06'; c.lineWidth = z * 0.025; c.beginPath(); c.ellipse(ex - z * 0.38 + r() * z * 0.76, ey - z * (0.05 + r() * 0.22), z * 0.09, z * 0.075, 0, 0, 7); c.fill(); c.stroke(); } for (const [u, q] of [[-0.2, '#ff4d6d'], [0.22, '#3fc1ff']]) { c.fillStyle = q; c.beginPath(); c.moveTo(ex + u * z, ey - z * 0.34); c.lineTo(ex + u * z + z * 0.09, ey - z * 0.23); c.lineTo(ex + u * z, ey - z * 0.1); c.lineTo(ex + u * z - z * 0.09, ey - z * 0.23); c.closePath(); c.fill(); }
  c.strokeStyle = '#5b2f0d'; c.lineWidth = z * 0.06; c.fillStyle = '#b96a2b'; c.beginPath(); mzTile(c, ex - z * 0.52, ey - z * 0.02, z * 1.04, z * 0.46, [0, 0, z * 0.08, z * 0.08]); c.fill(); c.stroke(); c.fillStyle = '#ffd23f'; for (const u of [-0.42, 0.28]) c.fillRect(ex + u * z, ey, z * 0.14, z * 0.42); c.beginPath(); c.arc(ex, ey + z * 0.14, z * 0.12, 0, 7); c.fill(); c.stroke();
  const walls = []; each(jung, (x, y, X, Y) => walls.push([X + T / 2, Y + T * 0.42, x, y]));
  return (mazeCache[key] = { cv, c, m, T, H, fx, walls, chest: [ex, ey, z], key, chk: 0, bad: 0 });
}
/* 그림이 멀쩡한지 가끔 본다: 벽 한가운데가 모래색·투명이면 벽이 빠진 것. 다시 그려 보고, 그래도 안 되면 벽을 매번 직접 그린다 */
const mzTry = {};
function mazeOk(L) {
  const now = performance.now(); if (L.chk && now - L.chk < 2000) return !L.bad; const first = !L.chk; L.chk = now;
  let miss = 0, n = 0; const step = Math.max(1, (L.walls.length / (first ? 24 : 8)) | 0);
  try { for (let k = (Math.random() * step) | 0; k < L.walls.length; k += step) { const d = L.c.getImageData(L.walls[k][0] * MZK, L.walls[k][1] * MZK, 1, 1).data; n++; if (d[3] < 200 || (d[0] > 215 && d[1] > 185 && d[2] > 95 && d[2] < 215 && d[0] > d[1] + 6)) miss++; } } catch (e) { return !L.bad; }
  if (n && miss / n > 0.5) { mzTry[L.key] = (mzTry[L.key] || 0) + 1; if (mzTry[L.key] <= 2) { delete mazeCache[L.key]; return null; } L.bad = 1; } else L.bad = 0;
  return !L.bad;
}
function mazePlain(c, L) {   // 비상용: 보이는 벽만 간단한 모양으로 바로 그린다
  const T = L.T; c.fillStyle = '#f4d995'; c.fillRect(T, T, 1600 - 2 * T, L.H - 2 * T);
  for (const [cx, cy, x, y] of L.walls) { if (!inView(cx, cy, T)) continue; const X = x * T, Y = y * T; c.fillStyle = '#8a5f38'; c.fillRect(X, Y, T + 0.5, T + 0.5); c.fillStyle = '#3a9a45'; c.fillRect(X, Y - T * 0.06, T + 0.5, T * 0.8); c.fillStyle = '#5fbf50'; c.fillRect(X, Y - T * 0.06, T + 0.5, T * 0.14); }
  const [ex, ey, z] = L.chest; txt(c, '🎁', ex, ey, z);
}
function mazeGlow() { return sprite('mzglow', 96, 96, (c, w) => { const g = c.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, 'rgba(255,214,96,.75)'); g.addColorStop(0.4, 'rgba(255,170,50,.28)'); g.addColorStop(1, 'rgba(255,150,30,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }); }
function mazeFx(c, L, t) {   // 움직이는 것: 횃불 불꽃, 보물 반짝임
  const T = L.T, G = mazeGlow();
  for (const [x, y, p] of L.fx) { if (!inView(x, y, T * 1.5)) continue; const f = 1 + Math.sin(t * 9 + p) * 0.12, R = T * 1.05 * f; c.drawImage(G, x - R, y - R, 2 * R, 2 * R);
    for (const [k, col] of [[1, '#ff8a1f'], [0.6, '#ffe27a']]) { const h = T * 0.3 * k * f, w = T * 0.11 * k; c.fillStyle = col; c.beginPath(); c.moveTo(x + Math.sin(t * 11 + p) * T * 0.04, y - h); c.quadraticCurveTo(x + w * 1.5, y - h * 0.2, x, y + T * 0.07); c.quadraticCurveTo(x - w * 1.5, y - h * 0.2, x + Math.sin(t * 11 + p) * T * 0.04, y - h); c.fill(); } }
  const [ex, ey, z] = L.chest; if (inView(ex, ey, T * 2)) for (let k = 0; k < 6; k++) { const u = (t * 0.7 + k / 6) % 1, a = k * 2.4, x = ex + Math.cos(a) * z * 0.6, y = ey - z * 0.1 - u * z * 0.75, s = z * 0.12 * Math.sin(u * Math.PI); c.fillStyle = '#fffbe0'; c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x + s * 0.35, y - s * 0.35); c.lineTo(x + s * 1.6, y); c.lineTo(x + s * 0.35, y + s * 0.35); c.lineTo(x, y + s * 1.6); c.lineTo(x - s * 0.35, y + s * 0.35); c.lineTo(x - s * 1.6, y); c.lineTo(x - s * 0.35, y - s * 0.35); c.closePath(); c.fill(); }
}
function drawCrab(c, x, y, s, dx, t) {
  c.save(); c.translate(x, y); const w = Math.sin(t * 14) * 0.25;
  c.strokeStyle = INK; c.lineWidth = s * 0.08;
  for (const d of [-1, 1]) for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(d * s * 0.4, s * 0.1 + k * s * 0.12); c.lineTo(d * s * 0.8, s * 0.25 + k * s * 0.15 + (k % 2 ? w : -w) * s * 0.3); c.stroke(); }
  c.fillStyle = '#ff4d3d'; for (const d of [-1, 1]) { c.save(); c.translate(d * s * 0.65, -s * 0.35); c.rotate(d * (0.4 + w)); c.beginPath(); c.ellipse(0, 0, s * 0.26, s * 0.2, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.moveTo(d * s * 0.05, 0); c.lineTo(d * s * 0.3, -s * 0.05); c.lineTo(d * s * 0.05, -s * 0.06); c.fill(); c.restore(); c.fillStyle = '#ff4d3d'; }
  c.beginPath(); c.ellipse(0, 0, s * 0.5, s * 0.36, 0, 0, 7); c.fill(); c.stroke();
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * s * 0.15, -s * 0.3); c.lineTo(d * s * 0.18, -s * 0.5); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(d * s * 0.18, -s * 0.55, s * 0.1, 0, 7); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(d * s * 0.18 + dx * s * 0.04, -s * 0.55, s * 0.04, 0, 7); c.fill(); }
  c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(-s * 0.15, s * 0.08); c.lineTo(-s * 0.05, s * 0.02); c.lineTo(s * 0.05, s * 0.08); c.lineTo(s * 0.15, s * 0.02); c.stroke();
  c.restore();
}
function drawMaze(c, S) {
  let L = mazeLayer(S.pub.seed, S.pub.mz), ok = mazeOk(L); if (ok === null) { L = mazeLayer(S.pub.seed, S.pub.mz); ok = mazeOk(L); if (ok === null) { L = mazeLayer(S.pub.seed, S.pub.mz); ok = mazeOk(L); } }
  const st = S.st || {}, t = S.t;
  if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(L.H, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(L.cv, x0 * MZK, y0 * MZK, (x1 - x0) * MZK, (y1 - y0) * MZK, x0, y0, x1 - x0, y1 - y0); }
  else c.drawImage(L.cv, 0, 0, 1600, L.H);
  if (!ok) mazePlain(c, L); else mazeFx(c, L, t);
  const cr = st.cr || [];
  for (let k = 0; k < cr.length; k += 3) {
    if (!inView(cr[k], cr[k + 1], 60)) continue; const d = lerpTo(S.disp, 'crab' + k, cr[k], cr[k + 1], 0.4);
    drawCrab(c, d.x, d.y, L.T * 0.6, cr[k + 2] || 0, t);
  }
  const ps = st.p || {};
  Object.keys(ps).forEach(id => {
    const [x, y, s, rank, safe] = ps[id], pl = S.players[id]; if (!pl) return;
    if (s === 'fin' || !inView(x, y, 60)) return;
    const d = lerpTo(S.disp, id, x, y, 0.35);
    drawChar(c, d.x, d.y, L.T * 0.3, pl.c, Object.assign(motion(d, 1.0), { cache: !!S.phone, hat: 'explorer', alpha: safe && Math.floor(t * 10) % 2 ? 0.4 : 1, name: S.phone ? (id === S.me ? '나' : '') : nameOf(pl), nameSize: S.phone ? 14 : 15 }));
    if (id === S.me) txt(c, '▼', d.x, d.y - L.T * 0.78, 18, '#e63946', 'center', '#fff');
  });
}
/* 교실 화면 미로: 위쪽 64px 띠에 시간·난이도·보물 찾은 순서를 두고, 미로는 그 아래에 줄여 그린다(가리는 것 없음) */
const MAZE_BOX = { y: 64, s: (900 - 64) / 900, x: (1600 - 1600 * (900 - 64) / 900) / 2 };
function hudMaze(c, S) {
  const st = S.st || {}, ps = st.p || {};
  c.fillStyle = '#8a5426'; c.fillRect(0, 0, 1600, 64); c.fillStyle = '#a5682f'; c.fillRect(0, 0, 1600, 20); c.fillRect(0, 42, 1600, 19); c.fillStyle = '#5b3212'; c.fillRect(0, 60, 1600, 4); c.fillRect(0, 20, 1600, 2); c.fillRect(0, 41, 1600, 2);   // 나무 판자
  txt(c, '🏝 보물섬 미로', 24, 33, 30, '#fff', 'left', '#4a270c');
  if (S.pub.lv) pill(c, '난이도 ' + LVNAME[S.pub.lv], 250, 32, 22, LVCOL[S.pub.lv], '#fff', 'left');
  const sl = Math.ceil(st.left || 0), warn = st.left <= 10 && st.ph === 'play';
  card(c, 1336, 6, 252, 52, 18, warn ? '#ffe3e3' : '#fff', 3, 3);
  txt(c, st.ph === 'play' ? '남은 시간 ' + (sl >= 60 ? ((sl / 60) | 0) + '분 ' + String(sl % 60).padStart(2, '0') + '초' : sl + '초') : '준비', 1462, 33, 28, warn ? '#e63946' : '#222');
  const fin = Object.keys(ps).filter(id => ps[id][2] === 'fin').sort((a, b) => ps[a][3] - ps[b][3]).slice(0, 5);
  txt(c, fin.length ? '🏆 ' + fin.map(id => `${ps[id][3]}등 ${nameOf(S.players[id])}`).join(' · ') : '오른쪽 끝 보물 상자를 찾아라!', 860, 33, 24, '#ffe27a', 'center', '#4a270c');
}

/* ══════════ 13 땅따먹기 — 4가지 큰 맵 ══════════ */
const TERR_VIEW = { s: 812 / 1350, x: (1600 - 2400 * 812 / 1350) / 2, y: 84 };   // 교실 화면에서 맵을 놓는 자리
const terrToScreen = (x, y) => [TERR_VIEW.x + x * TERR_VIEW.s, TERR_VIEW.y + y * TERR_VIEW.s];
const THEMES = {
  city: { name: '흑백 도시', hat: 'city', ground: '#a3a7ae', grid: 'rgba(0,0,0,.06)', rock: '#5c6272', rockLine: '#363a46', slow: '#8a7562', fast: '#4c505a', haz: '청소 로봇', lm: ['🗼', '🎡', '🏛', '⛲', '🎠'], slowName: '공사장', fastName: '큰길' },
  desert: { name: '사막', hat: 'desert', ground: '#ebd194', grid: 'rgba(150,100,30,.08)', rock: '#c07a44', rockLine: '#7d4620', slow: '#c99a55', fast: '#f3a95f', haz: '모래 회오리', lm: ['🏺', '🐫', '🗿', '🌵', '⛺'], slowName: '모래늪', fastName: '바람길' },
  sea: { name: '바닷속', hat: 'sea', ground: '#1a5d8f', grid: 'rgba(255,255,255,.05)', rock: '#6f8796', rockLine: '#33424d', slow: '#14435f', fast: '#2f86c4', haz: '상어', lm: ['💎', '🐚', '⚓', '🐙', '🐠'], slowName: '미역 숲', fastName: '해류' },
  night: { name: '밤하늘', hat: 'night', ground: '#1d1d4a', grid: 'rgba(255,255,255,.04)', rock: '#6b6a8c', rockLine: '#36354f', slow: '#4b2a72', fast: '#2b3f8f', haz: '혜성', lm: ['🌙', '🪐', '⭐', '☄', '🛸'], slowName: '성운', fastName: '별똥길' }
};
const ITEM_ICON = { bolt: ['⚡', '#ffd400', '번개'], shield: ['🛡', '#7fd3ff', '방패'], snow: ['❄', '#e8f6ff', '눈송이'], portal: ['🏠', '#c59bff', '귀환'], paint: ['🎨', '#ff9ad5', '페인트 폭탄'] };
const terrCache = {};
const spriteCache = {};
function sprite(key, w, h, fn) {   // 자주 그리는 작은 그림(이모지 등)은 한 번 그려 두고 붙여 쓴다
  let cv = spriteCache[key]; if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return (spriteCache[key] = cv);
}
function terrPic(theme) {  // 칠하면 드러나는 숨은 큰 그림 (2400 x 1350)
  if (terrCache['pic' + theme]) return terrCache['pic' + theme];
  const cv = document.createElement('canvas'); cv.width = 2400; cv.height = 1350; const c = cv.getContext('2d'), r = Sim.rng(theme.length * 977 + 3);
  c.scale(1.5, 1.5);
  if (theme === 'city') {
    const g = c.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#7fd2ff'); g.addColorStop(1, '#ffe3f1'); c.fillStyle = g; c.fillRect(0, 0, 1600, 900); c.fillStyle = '#ffe45c'; c.beginPath(); c.arc(1350, 150, 90, 0, 7); c.fill();
    for (let x = 0; x < 1600; x += 110) { const h = 250 + r() * 420; c.fillStyle = `hsl(${r() * 360} 80% 65%)`; c.fillRect(x + 6, 900 - h, 98, h); c.fillStyle = '#fff8c9'; for (let y = 900 - h + 20; y < 860; y += 46) for (let k = 0; k < 3; k++) c.fillRect(x + 18 + k * 28, y, 16, 24); }
    for (let k = 0; k < 7; k++) cloud(c, 100 + k * 230, 80 + r() * 120, 30);
  } else if (theme === 'desert') {
    c.fillStyle = '#ffb74d'; c.fillRect(0, 0, 1600, 900); c.fillStyle = '#ff7043'; c.beginPath(); c.arc(800, 260, 150, 0, 7); c.fill();
    for (const [x, w] of [[300, 520], [800, 700], [1280, 480]]) { c.fillStyle = '#c98a2b'; c.beginPath(); c.moveTo(x - w / 2, 900); c.lineTo(x, 900 - w * 0.75); c.lineTo(x + w / 2, 900); c.fill(); c.fillStyle = '#e0a84a'; c.beginPath(); c.moveTo(x, 900 - w * 0.75); c.lineTo(x + w / 2, 900); c.lineTo(x + w * 0.1, 900); c.fill(); }
    for (let k = 0; k < 14; k++) txt(c, ['🌵', '☀', '🐪', '✺', '🦂'][k % 5], 80 + r() * 1440, 60 + r() * 300, 50, '#6d3b00');
  } else if (theme === 'sea') {
    c.fillStyle = '#19c2d8'; c.fillRect(0, 0, 1600, 900);
    for (let k = 0; k < 40; k++) { const x = r() * 1600, h = 80 + r() * 260; c.fillStyle = `hsl(${[340, 20, 50, 290, 160][k % 5]} 90% 65%)`; c.beginPath(); c.roundRect(x, 900 - h, 26, h, 13); c.fill(); c.beginPath(); c.roundRect(x - 30, 900 - h * 0.6, 26, h * 0.4, 13); c.fill(); }
    for (let k = 0; k < 26; k++) { const x = r() * 1600, y = 60 + r() * 600; c.fillStyle = `hsl(${r() * 360} 95% 60%)`; c.beginPath(); c.ellipse(x, y, 34, 18, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 30, y); c.lineTo(x - 56, y - 16); c.lineTo(x - 56, y + 16); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 16, y - 4, 5, 0, 7); c.fill(); }
  } else {
    c.fillStyle = '#3b2a8f'; c.fillRect(0, 0, 1600, 900); c.fillStyle = '#ff7ac8'; c.globalAlpha = 0.35; for (let k = 0; k < 9; k++) { c.beginPath(); c.ellipse(r() * 1600, r() * 900, 320, 120, r() * 3, 0, 7); c.fill(); } c.globalAlpha = 1;
    const pts = []; for (let k = 0; k < 60; k++) pts.push([r() * 1600, r() * 900]);
    c.strokeStyle = '#fff7c2'; c.lineWidth = 3; c.beginPath(); pts.forEach((p, k) => (k % 6 ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
    pts.forEach((p, k) => txt(c, '★', p[0], p[1], 26 + (k % 4) * 10, '#ffe45c'));
    c.fillStyle = '#fff7c2'; c.beginPath(); c.arc(1300, 180, 100, 0, 7); c.fill(); c.fillStyle = '#3b2a8f'; c.beginPath(); c.arc(1340, 150, 90, 0, 7); c.fill();
  }
  return (terrCache['pic' + theme] = cv);
}
function terrMapOf(P) {
  const key = 'map' + [P.seed, P.theme, P.lv, P.nt].join(':');
  return terrCache[key] || (terrCache[key] = Sim.terrMap(P.seed, P.theme, P.lv, P.nt));
}
function terrStatic(P) {   // 바뀌지 않는 바닥: 땅, 바위, 느린 땅, 빠른 길
  const key = 'st' + [P.seed, P.theme, P.lv, P.nt].join(':');
  if (terrCache[key]) return terrCache[key];
  const M = terrMapOf(P), th = THEMES[P.theme] || THEMES.city, GW = Sim.Terr.GW, GH = Sim.Terr.GH, C = Sim.Terr.CELL;
  const cv = document.createElement('canvas'); cv.width = GW * C; cv.height = GH * C; const c = cv.getContext('2d'), r = Sim.rng(P.seed + 17);
  c.fillStyle = th.ground; c.fillRect(0, 0, cv.width, cv.height);
  // 바닥 무늬
  for (let k = 0; k < 900; k++) {
    const x = r() * cv.width, y = r() * cv.height;
    if (P.theme === 'city') { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x, y, 3, 3); }
    else if (P.theme === 'desert') { c.strokeStyle = 'rgba(160,110,40,.18)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 14, 3.6, 5.8); c.stroke(); }
    else if (P.theme === 'sea') { c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.arc(x, y, 2 + r() * 4, 0, 7); c.fill(); }
    else { c.fillStyle = `rgba(255,255,230,${0.2 + r() * 0.5})`; c.fillRect(x, y, 2, 2); }
  }
  c.strokeStyle = th.grid; c.lineWidth = 1;
  for (let x = 0; x <= GW; x++) { c.beginPath(); c.moveTo(x * C, 0); c.lineTo(x * C, cv.height); c.stroke(); } for (let y = 0; y <= GH; y++) { c.beginPath(); c.moveTo(0, y * C); c.lineTo(cv.width, y * C); c.stroke(); }
  const T = M.tile, at = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? 1 : T[y * GW + x]);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const v = at(x, y), X = x * C, Y = y * C;
    if (v === 2) {
      c.fillStyle = th.slow; c.fillRect(X, Y, C, C);
      if (P.theme === 'sea') { if ((x * 3 + y) % 4 === 0) { c.strokeStyle = '#3fbf6a'; c.lineWidth = 4; c.beginPath(); c.moveTo(X + 8, Y + C); c.quadraticCurveTo(X + 18, Y + 12, X + 8, Y - 6); c.stroke(); } }
      else { c.fillStyle = 'rgba(255,255,255,.16)'; if ((x + y) % 2) { c.beginPath(); c.arc(X + C / 2, Y + C / 2, 5, 0, 7); c.fill(); } }
    }
    else if (v === 3) {
      c.fillStyle = th.fast; c.fillRect(X, Y, C, C);
      const horiz = at(x - 1, y) === 3 || at(x + 1, y) === 3;
      c.strokeStyle = P.theme === 'city' || P.theme === 'desert' ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.45)'; c.lineWidth = 3;
      if ((horiz ? x : y) % 3 === 0) { c.beginPath(); if (horiz) { c.moveTo(X + 6, Y + 6); c.lineTo(X + 16, Y + C / 2); c.lineTo(X + 6, Y + C - 6); } else { c.moveTo(X + 6, Y + 6); c.lineTo(X + C / 2, Y + 16); c.lineTo(X + C - 6, Y + 6); } c.stroke(); }
    }
  }
  // 바위: 덩어리 테두리를 굵게, 위쪽에 밝은 면
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (at(x, y) === 1) { c.fillStyle = th.rock; c.fillRect(x * C, y * C, C, C); }
  c.strokeStyle = th.rockLine; c.lineWidth = 4; c.lineCap = 'round';
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (at(x, y) === 1) {
    const X = x * C, Y = y * C; c.beginPath();
    if (at(x, y - 1) !== 1) { c.moveTo(X, Y); c.lineTo(X + C, Y); } if (at(x, y + 1) !== 1) { c.moveTo(X, Y + C); c.lineTo(X + C, Y + C); }
    if (at(x - 1, y) !== 1) { c.moveTo(X, Y); c.lineTo(X, Y + C); } if (at(x + 1, y) !== 1) { c.moveTo(X + C, Y); c.lineTo(X + C, Y + C); }
    c.stroke();
    if (at(x, y + 1) !== 1 && y < GH - 1) { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(X, Y + C, C, 7); }
    // 테마별 장식
    if (P.theme === 'city') { c.fillStyle = r() < 0.35 ? '#ffe680' : '#3f4452'; c.fillRect(X + 7, Y + 6, 11, 12); }
    else if (P.theme === 'desert') { if (r() < 0.25) { c.strokeStyle = 'rgba(90,40,10,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X + 5, Y + 8); c.lineTo(X + 12, Y + 14); c.lineTo(X + 18, Y + 10); c.stroke(); c.strokeStyle = th.rockLine; c.lineWidth = 4; } }
    else if (P.theme === 'sea') { c.fillStyle = `hsl(${[340, 20, 45, 290][(x * 7 + y) % 4]} 90% 70%)`; c.beginPath(); c.arc(X + C / 2, Y + C / 2, 6 + r() * 3, 0, 7); c.fill(); }
    else { if (r() < 0.4) { c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(X + 6 + r() * 12, Y + 6 + r() * 12, 3 + r() * 4, 0, 7); c.fill(); } }
  }
  c.lineCap = 'butt';
  return (terrCache[key] = cv);
}
function terrBoard(S) {  // 칸 주인 판: 바뀐 칸(과 그 이웃)만 다시 칠한다. 처음 한 번만 전체를 그린다
  const P = S.pub, g = S.grid || {}, base = [P.seed, P.theme, P.lv, P.nt].join(':'), ver = g.v || 0;
  if (S.board && S.boardBase === base && S.boardVer === ver) return S.board;
  const GW = Sim.Terr.GW, GH = Sim.Terr.GH, C = Sim.Terr.CELL, BASE = Sim.Terr.BASE, M = terrMapOf(P), st = terrStatic(P), pic = terrPic(P.theme);
  const own = Sim.gridParse(g.s || '');
  if (!g.s) M.bases.forEach(([bx, by], tm) => { for (let y = by; y < by + BASE; y++) for (let x = bx; x < bx + BASE; x++) own[y * GW + x] = tm; });
  let cv = S.board, list, isFull = false;
  if (!cv || S.boardBase !== base || !S.boardOwn) {
    isFull = true;
    cv = document.createElement('canvas'); cv.width = GW * C; cv.height = GH * C; cv.getContext('2d').drawImage(st, 0, 0);
    list = []; for (let i = 0; i < own.length; i++) if (own[i] >= 0) list.push(i);
  } else {
    const prev = S.boardOwn, mark = new Uint8Array(GW * GH); list = [];
    for (let i = 0; i < own.length; i++) if (own[i] !== prev[i]) { const x = i % GW, y = (i / GW) | 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const j = ny * GW + nx; if (!mark[j]) { mark[j] = 1; list.push(j); } } }
  }
  const c = cv.getContext('2d'), B = 4, bb = [1e9, 1e9, -1, -1];   // bb: 이번에 다시 칠한 칸의 범위(교실 화면 작은 판도 그만큼만 다시 줄인다)
  const paint = i => {   // 칸 하나는 자기 칸 안쪽만 칠한다(테두리도 칸 안쪽 띠로) → 칠하는 순서와 상관없이 늘 같은 그림
    const gx = i % GW, gy = (i / GW) | 0, X = gx * C, Y = gy * C, o = own[i];
    if (gx < bb[0]) bb[0] = gx; if (gy < bb[1]) bb[1] = gy; if (gx > bb[2]) bb[2] = gx; if (gy > bb[3]) bb[3] = gy;
    c.drawImage(st, X, Y, C, C, X, Y, C, C);
    if (o < 0) return;
    c.drawImage(pic, X, Y, C, C, X, Y, C, C); c.fillStyle = TEAM[o].c; c.globalAlpha = 0.42; c.fillRect(X, Y, C, C); c.globalAlpha = 1;
    c.fillStyle = TEAM[o].d;
    if (gy === 0 || own[i - GW] !== o) c.fillRect(X, Y, C, B); if (gy === GH - 1 || own[i + GW] !== o) c.fillRect(X, Y + C - B, C, B);
    if (gx === 0 || own[i - 1] !== o) c.fillRect(X, Y, B, C); if (gx === GW - 1 || own[i + 1] !== o) c.fillRect(X + C - B, Y, B, C);
  };
  for (const i of list) paint(i);
  // 기지 표시(점선 테두리·팀 기호): 기지 근처가 다시 칠해졌을 때만, 기지 칸을 먼저 새로 칠한 뒤 그 위에 한 번 그린다(겹쳐 진해지지 않게)
  M.bases.forEach(([bx, by], tm) => {
    const hit = isFull || list.some(i => { const x = i % GW, y = (i / GW) | 0; return x >= bx && x < bx + BASE && y >= by && y < by + BASE; });
    if (!hit) return;
    for (let y = by; y < by + BASE; y++) for (let x = bx; x < bx + BASE; x++) paint(y * GW + x);
    const Bw = BASE * C; c.lineWidth = 8; c.strokeStyle = '#fff'; c.setLineDash([16, 10]); c.strokeRect(bx * C + 4, by * C + 4, Bw - 8, Bw - 8); c.setLineDash([]); txt(c, TEAM[tm].s, bx * C + Bw / 2, by * C + Bw / 2, 110, 'rgba(255,255,255,.8)', 'center', TEAM[tm].d);
  });
  const d0 = S.boardDirty;
  S.boardDirty = isFull || d0 === 'full' ? 'full' : bb[2] < 0 ? d0 : d0 ? [Math.min(d0[0], bb[0]), Math.min(d0[1], bb[1]), Math.max(d0[2], bb[2]), Math.max(d0[3], bb[3])] : bb;
  S.boardOwn = own; S.board = cv; S.boardBase = base; S.boardVer = ver; S.boardRev = (S.boardRev || 0) + 1;
  S.boardKey = base + ':' + ver; S.boardT = S.boardRev;
  return cv;
}
function drawHazard(c, theme, x, y, dir, t) {
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(230,57,70,.16)'; c.beginPath(); c.arc(0, 0, 42 + Math.sin(t * 6) * 3, 0, 7); c.fill();
  if (theme === 'sea') {
    c.scale(dir || 1, 1); c.fillStyle = '#8fa3b5'; c.strokeStyle = INK; c.lineWidth = 4;
    c.beginPath(); c.ellipse(0, 0, 34, 18, 0, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-28, 0); c.lineTo(-48, -16 + Math.sin(t * 12) * 4); c.lineTo(-48, 16 + Math.sin(t * 12) * 4); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-4, -16); c.lineTo(6, -34); c.lineTo(14, -16); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(12, 6); for (let k = 0; k < 4; k++) { c.lineTo(16 + k * 4, 12); c.lineTo(18 + k * 4, 6); } c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(20, -5, 3.5, 0, 7); c.fill();
  } else if (theme === 'desert') {
    for (let k = 0; k < 5; k++) { c.strokeStyle = `rgba(150,100,40,${0.9 - k * 0.12})`; c.lineWidth = 6; c.beginPath(); c.ellipse(Math.sin(t * 8 + k) * 6, -24 + k * 12, 30 - k * 5, 7, 0, t * 6 + k, t * 6 + k + 4.5); c.stroke(); }
    c.fillStyle = INK; c.beginPath(); c.arc(-7, -10, 3, 0, 7); c.arc(7, -10, 3, 0, 7); c.fill();
  } else if (theme === 'night') {
    const g = c.createLinearGradient(0, 0, -70 * (dir || 1), 0); g.addColorStop(0, 'rgba(255,230,120,.9)'); g.addColorStop(1, 'rgba(255,120,200,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -18); c.lineTo(-80 * (dir || 1), 0); c.lineTo(0, 18); c.fill();
    c.fillStyle = '#ffe680'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(-6, -3, 3, 0, 7); c.arc(6, -3, 3, 0, 7); c.fill();
  } else {
    c.fillStyle = '#ffd400'; c.strokeStyle = INK; c.lineWidth = 4; rr(c, -30, -20, 60, 36, 10, '#ffd400', INK, 4);
    c.fillStyle = INK; for (let k = -2; k < 3; k++) c.fillRect(k * 12 - 3, -20, 6, 36);
    c.fillStyle = Math.floor(t * 6) % 2 ? '#ff3b3b' : '#ffb0b0'; c.beginPath(); c.arc(0, -26, 8, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#555'; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 18, 20, 9, 0, 7); c.fill(); c.stroke(); }
    rr(c, -36, 22, 72, 10, 4, '#888', INK, 3);
  }
  c.restore();
}
// 교실 화면용: 큰 판을 화면 크기로 한 번 줄여 두고 그대로 붙인다(매 장면마다 줄이면 느리다)
// v3.6: 땅이 바뀔 때마다 큰 판(2400x1350) 전체를 다시 줄이던 것을, 바뀐 칸 둘레만 다시 줄이도록 바꿨다(땅따먹기 렉의 주범)
function terrBoardSmall(S) {
  const big = terrBoard(S), w = Math.round(Sim.Terr.TW * TERR_VIEW.s), h = Math.round(Sim.Terr.TH * TERR_VIEW.s), key = S.boardKey + ':' + S.boardT;
  if (S.boardSmall && S.boardSmallKey === key) return S.boardSmall;
  let cv = S.boardSmall; const d = S.boardDirty; S.boardDirty = null;
  S.boardPart = (S.boardPart || 0) + 1;
  if (!cv || cv.width !== w || cv.height !== h || !d || d === 'full' || S.boardPart % 30 === 0) {   // 가끔은 전체를 다시(아주 작은 번짐이 쌓이지 않게)
    if (!cv) cv = document.createElement('canvas');
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cv.getContext('2d').drawImage(big, 0, 0, w, h);
  } else {
    const C = Sim.Terr.CELL, sx = w / big.width, sy = h / big.height;
    const dx0 = Math.max(0, Math.floor((d[0] - 1) * C * sx)), dy0 = Math.max(0, Math.floor((d[1] - 1) * C * sy)), dx1 = Math.min(w, Math.ceil((d[2] + 2) * C * sx)), dy1 = Math.min(h, Math.ceil((d[3] + 2) * C * sy));
    if (dx1 > dx0 && dy1 > dy0) cv.getContext('2d').drawImage(big, dx0 / sx, dy0 / sy, (dx1 - dx0) / sx, (dy1 - dy0) / sy, dx0, dy0, dx1 - dx0, dy1 - dy0);
  }
  S.boardSmall = cv; S.boardSmallKey = key; return cv;
}
function drawTerr(c, S, noBoard) {
  const st = S.st || {}, t = S.t, P = S.pub, th = THEMES[P.theme] || THEMES.city, C = Sim.Terr.CELL, GW = Sim.Terr.GW, M = terrMapOf(P);
  if (!noBoard) {   // 폰: 보이는 부분만 옮겨 그린다(2400x1350 판 전체를 매 장면 그리지 않게)
    const Bd = terrBoard(S);
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(Bd.width, Math.ceil(VIEWBOX.x1)), y1 = Math.min(Bd.height, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Bd, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Bd, 0, 0);
  }
  // 랜드마크
  const lm = st.lm || [];
  M.landmarks.forEach((L, k) => {
    const x = (L.x + L.w / 2) * C, y = (L.y + L.h / 2) * C, o = lm[k] != null ? lm[k] : -1, b = Math.sin(t * 2 + k) * 4; if (!inView(x, y, 90)) return;
    const sp = sprite(['lm', P.theme, k, o].join(':'), 140, 140, (g) => {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(70, 118, 46, 12, 0, 0, 7); g.fill();
      g.fillStyle = o >= 0 ? TEAM[o].c : 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(70, 74, 44, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = o >= 0 ? '#fff' : INK; g.stroke();
      txt(g, th.lm[k % th.lm.length], 70, 76, 50);
      txt(g, '★', 106, 40, 34, o >= 0 ? '#ffd400' : '#fff', 'center', INK);
    });
    c.drawImage(sp, x - 70, y - 74 + b);
  });
  // 포털
  M.portals.forEach(([a, b], k) => [a, b].forEach(cell => {
    const x = (cell % GW + 0.5) * C, y = (((cell / GW) | 0) + 0.5) * C, col = k ? '#ff9f1c' : '#b26bff'; if (!inView(x, y, 50)) return;
    for (let n = 0; n < 3; n++) { c.strokeStyle = col; c.globalAlpha = 0.9 - n * 0.25; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 14 + n * 9, t * 4 + n, t * 4 + n + 4.2); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
  }));
  // 그리는 중인 선
  // 폰: 방금 차지한 칸(cp)은 새 땅 지도가 오기 전까지 팀 색으로 먼저 칠해 둔다(땅이 늦게 나타나지 않게)
  if (S.phone && st.cp && st.cp.length && ((S.grid && S.grid.v) || 0) < (st.gv || 0)) for (let k = 0; k < st.cp.length; k += 2) { const x = (st.cp[k] % GW) * C, y = ((st.cp[k] / GW) | 0) * C; if (!inView(x, y, 30)) continue; c.fillStyle = TEAM[st.cp[k + 1]].c; c.globalAlpha = 0.55; c.fillRect(x, y, C, C); c.globalAlpha = 1; }
  let tr = st.tr || [];
  if (S.ownTr && S.ownTr.length && st.p && st.p[S.me]) {   // v5.1 내가 방금 지나온 칸은 폰이 먼저 선으로 그린다
    const g = S.grid || {}; if (S.gpV !== g.v) { S.gpV = g.v; S.gp = Sim.gridParse(g.s); } const tm = st.p[S.me][2]; tr = tr.slice(); S.ownTr.forEach(([q]) => { if (!S.gp || S.gp[q] !== tm) tr.push(q, tm); });
  }
  for (let tm = 0; tm < 4; tm++) for (const [col, R0] of [['d', 12], ['c', 9]]) {   // 팀마다 한 번에 칠한다
    c.beginPath(); let any = false;
    for (let k = 0; k < tr.length; k += 2) { if (tr[k + 1] !== tm) continue; const x = (tr[k] % GW + 0.5) * C, y = (((tr[k] / GW) | 0) + 0.5) * C; if (!inView(x, y, 20)) continue; c.moveTo(x + R0, y); c.arc(x, y, R0, 0, 6.2832); any = true; }
    if (any) { c.fillStyle = TEAM[tm][col]; c.fill(); }
  }
  // 아이템
  (st.it || []).forEach(([cell, k]) => {
    const x = (cell % GW) * C + 12.5, y = ((cell / GW) | 0) * C + 12.5, ic = ITEM_ICON[k] || ITEM_ICON.bolt, b = Math.sin(t * 4 + cell) * 4; if (!inView(x, y, 40)) return;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y + 22, 16, 5, 0, 0, 7); c.fill();
    c.drawImage(sprite('it:' + k, 52, 52, g => { g.fillStyle = ic[1]; g.beginPath(); g.arc(26, 26, 21, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); txt(g, ic[0], 26, 27, 24, INK); }), x - 26, y + b - 26);
  });
  // 방해꾼
  const hz = st.hz || [];
  for (let k = 0; k < hz.length; k += 3) { if (!inView(hz[k], hz[k + 1], 120)) continue; const d = lerpTo(S.disp, 'hz' + k, hz[k], hz[k + 1], 0.4); drawHazard(c, P.theme, d.x, d.y, hz[k + 2], t); }
  const ps = st.p || {};
  Object.keys(ps).sort((a, b) => ps[a][1] - ps[b][1]).forEach(id => {
    const [x, y, tm, bolt, shield, slow] = ps[id], pl = S.players[id]; if (!pl || !inView(x, y, 60)) return;
    const d = lerpTo(S.disp, id, x, y, 0.35);
    if (shield > 0) { c.strokeStyle = '#7fd3ff'; c.lineWidth = 5; c.beginPath(); c.arc(d.x, d.y, 34, 0, 7); c.stroke(); c.fillStyle = 'rgba(127,211,255,.2)'; c.fill(); }
    if (bolt > 0) txt(c, '⚡', d.x - 28, d.y - 26, 24, '#ffd400', 'center', INK);
    if (slow > 0) txt(c, '❄', d.x + 28, d.y - 26, 24, '#e8f6ff', 'center', INK);
    const me = id === S.me;
    drawChar(c, d.x, d.y, me ? 24 : 21, pl.c, Object.assign(motion(d, 1.4), { hat: th.hat, team: tm, face: slow > 0 ? 'shock' : 'smile', name: S.phone ? (me ? '나' : '') : nameOf(pl), nameCol: '#111', nameSize: S.phone ? 16 : 22, cache: true }));
    dustFor(c, d, 21);
  });
}
function hudTerr(c, S) {
  const st = S.st || {}, P = S.pub, pc = st.pc || [], th = THEMES[P.theme] || THEMES.city, lm = st.lm || [], n = Math.max(2, pc.length || P.nt || 4);
  const w = 170 * n + 220, x0 = 800 - w / 2;
  c.fillStyle = '#2b2118'; c.fillRect(0, 0, 1600, 84); for (let x = 0; x < 1600; x += 40) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(x, 0, 20, 84); }
  card(c, x0, 6, w, 70, 22, '#fff', 4, 0);
  for (let tm = 0; tm < n; tm++) {
    const x = x0 + 14 + tm * 170, stars = lm.filter(o => o === tm).length;
    rr(c, x, 14, 160, 54, 14, TEAM[tm].c, TEAM[tm].d, 3);
    txt(c, `${TEAM[tm].s} ${pc[tm] || 0}%`, x + (stars ? 60 : 80), 42, 26, '#fff', 'center', 'rgba(0,0,0,.3)');
    if (stars) txt(c, '★' + stars, x + 128, 42, 24, '#ffd400', 'center', INK);
  }
  txt(c, st.ph === 'play' ? Math.ceil(st.left) + '초' : th.name, x0 + w - 104, 42, 34, st.left <= 10 && st.ph === 'play' ? '#e63946' : '#222');
  txt(c, th.name, 20, 42, 28, '#fff', 'left'); if (P.lv) lvBadge(c, P.lv, 1580, 42, 22);
  if (st.ph === 'play' && st.left <= 10) txt(c, Math.ceil(st.left), 800, 450, 320, 'rgba(230,57,70,.35)');
  terrLegend(c, S);
}
/* 아이템 설명: 맵 양옆의 빈 띠(폭 약 78px)에만 그려서 맵을 가리지 않는다. 왼쪽 4개, 오른쪽 3개 */
const TERR_LEGEND = [
  ['⚡', '#ffd400', '번개', 'SPEED'], ['🛡', '#7fd3ff', '방패', 'DEFENSE'], ['❄', '#e8f6ff', '눈송이', 'SLOW'], ['🏠', '#c59bff', '귀환', 'HOME'],
  ['🎨', '#ff9ad5', '페인트', '+α'], ['🌀', '#9be7ff', '포털', 'WARP'], ['★', '#ffd400', '랜드마크', '+3']
];
function terrLegend(c, S) {
  if (S.phone) return;
  const top = 96, colW = TERR_VIEW.x, rows = [TERR_LEGEND.slice(0, 4), TERR_LEGEND.slice(4)];
  rows.forEach((list, side) => {
    const cx = side ? 1600 - colW / 2 : colW / 2, h = list.length * 150 + 34, y0 = top;
    rr(c, cx - colW / 2 + 4, y0, colW - 8, h, 16, 'rgba(255,255,255,.88)', '#2b2118', 3);
    txt(c, '아이템', cx, y0 + 18, 15, '#7a6f60');
    list.forEach(([ic, col, name, tag], k) => {
      const y = y0 + 34 + k * 150;
      if (name === '포털') { c.strokeStyle = '#b9b2a6'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - colW / 2 + 12, y - 30); c.lineTo(cx + colW / 2 - 12, y - 30); c.stroke(); txt(c, '지도', cx, y - 15, 15, '#7a6f60'); }
      c.fillStyle = col; c.beginPath(); c.arc(cx, y + 30, 27, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#2b2118'; c.stroke();
      txt(c, ic, cx, y + 31, 30, '#2b2118');
      txt(c, name, cx, y + 78, name.length > 3 ? 16 : 19, '#2b2118');
      txt(c, tag, cx, y + 104, tag.length > 5 ? 15 : 20, '#e63946');
    });
  });
}

/* ══════════ 14 지렁이 — 사탕 나라 ══════════ */
let wormBg = null;   // 사탕 나라 바닥은 한 번만 그려 두고 매 장면 붙여 쓴다(렉 방지)
function wormBack() {
  if (wormBg) return wormBg;
  const MW = Sim.Worm.MW, MH = Sim.Worm.MH, cv = document.createElement('canvas'); cv.width = MW; cv.height = MH; const c = cv.getContext('2d');
  c.fillStyle = '#ffe3f1'; c.fillRect(0, 0, MW, MH);
  c.fillStyle = 'rgba(255,255,255,.7)'; for (let y = 0; y < MH; y += 150) for (let x = (y / 150 % 2) * 75; x < MW; x += 150) { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(255,170,210,.25)'; for (let k = 0; k < 28; k++) { c.beginPath(); c.arc((k * 397) % MW, (k * 241) % MH, 90 + (k % 3) * 40, 0, 7); c.fill(); }
  c.lineWidth = 18; c.strokeStyle = '#ff8fc7'; c.strokeRect(9, 9, MW - 18, MH - 18); c.setLineDash([30, 30]); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(9, 9, MW - 18, MH - 18); c.setLineDash([]);
  return (wormBg = cv);
}
/* 지렁이 부드럽게: 폰은 1초에 8번 위치를 받는다. 받을 때마다 몸이 툭 옮겨지면 어지러우므로,
   지금 보이는 머리 자리에서 새로 받은 몸길(자기 꼬리 자국)을 따라 다음 소식이 올 때까지 일정한 속도로 미끄러지게 그린다.
   wormSync(S)는 장면마다 한 번 부르면 되고(같은 장면에서 여러 번 불러도 같은 결과), S.wsm[id] = { path, hx, hy, dir }를 만든다. */
/* Firebase는 빈 목록([])을 지우고 중간이 빈 목록을 객체로 바꾼다 → 지렁이 자료를 늘 [길이, 상태, 몸좌표[], 부활] 모양으로 맞춘다 */
function wormFix(v) { if (!v || !v.w) return; for (const id in v.w) { let a = v.w[id]; if (!a) { delete v.w[id]; continue; } if (Array.isArray(a) && Array.isArray(a[2])) continue; if (!Array.isArray(a)) a = [a[0], a[1], a[2], a[3]]; if (!Array.isArray(a[2])) a[2] = a[2] ? Object.values(a[2]) : []; a[0] = a[0] || 0; a[1] = a[1] || 0; v.w[id] = a; } }
function wormSync(S) {
  wormFix(S.st);
  const st = S.st || {}, ws = st.w || {}, now = performance.now(), M = (S.wsm = S.wsm || {});
  for (const id in M) if (!ws[id] || ws[id][1]) delete M[id];
  for (const id in ws) {
    const pts = ws[id][2]; if (ws[id][1] || !pts || pts.length < 4) continue;
    let r = M[id];
    if (!r || r.src !== pts) {
      const n = pts.length / 2, cum = new Float32Array(n);
      for (let k = 1; k < n; k++) cum[k] = cum[k - 1] + Math.hypot(pts[2 * k] - pts[2 * k - 2], pts[2 * k + 1] - pts[2 * k - 1]);
      let d = 0;
      if (r && r.hx != null) {   // 지금 보이는 머리가 새 몸길 위 어디쯤인지 찾는다
        let best = 1e9;
        for (let k = 0; k < Math.min(n - 1, 40); k++) {
          const ax = pts[2 * k], ay = pts[2 * k + 1], bx = pts[2 * k + 2], by = pts[2 * k + 3], L = cum[k + 1] - cum[k] || 1e-6;
          let u = ((r.hx - ax) * (bx - ax) + (r.hy - ay) * (by - ay)) / (L * L); u = u < 0 ? 0 : u > 1 ? 1 : u;
          const dd = Math.hypot(ax + (bx - ax) * u - r.hx, ay + (by - ay) * u - r.hy);
          if (dd < best) { best = dd; d = cum[k] + L * u; }
        }
        if (best > 90) d = 0;   // 다시 태어남 같은 순간이동
        const gap = now - r.t; if (gap > 15 && gap < r.iv * 3 + 80) r.iv = Math.min(320, Math.max(40, r.iv * 0.8 + gap * 1.3 * 0.2));
      }
      r = M[id] = { src: pts, cum, d, t: now - 16, iv: r ? r.iv : 130, hx: r ? r.hx : pts[0], hy: r ? r.hy : pts[1], dir: r ? r.dir : 0, at: -1 };
    }
    if (r.at === now) continue; r.at = now;
    const a = Math.min(1, (now - r.t) / r.iv), s0 = r.d * (1 - a), cum = r.cum, n = cum.length;
    let k = 0; while (k < n - 2 && cum[k + 1] < s0) k++;
    const L = cum[k + 1] - cum[k] || 1e-6, u = Math.min(1, Math.max(0, (s0 - cum[k]) / L));
    const ax = pts[2 * k], ay = pts[2 * k + 1], bx = pts[2 * k + 2], by = pts[2 * k + 3];
    r.hx = ax + (bx - ax) * u; r.hy = ay + (by - ay) * u; r.dir = Math.atan2(ay - by, ax - bx);
    const path = [r.hx, r.hy]; for (let j = k + 1; j < n; j++) path.push(pts[2 * j], pts[2 * j + 1]);
    r.path = path;
  }
  if (S.wOwn && S.me && ws[S.me] && !ws[S.me][1]) M[S.me] = Object.assign({ src: null, cum: [0], d: 0, t: now, iv: 130, at: now }, S.wOwn);   // v5.1 내 지렁이는 폰이 움직인 그대로
  return M;
}
function drawWorm(c, S) {
  const st = S.st || {}, t = S.t, WS = wormSync(S);
  if (VIEWBOX) { const Wb = wormBack(), x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(Wb.width, Math.ceil(VIEWBOX.x1)), y1 = Math.min(Wb.height, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
  else c.drawImage(wormBack(), 0, 0);
  const ob = st.ob || [];
  for (let k = 0; k < ob.length; k += 3) {
    if (ob[k] < 0 || !inView(ob[k], ob[k + 1], 30)) continue; const ea = S.ate && S.ate[k]; if (ea && ea.x === ob[k] && ea.y === ob[k + 1] && performance.now() - ea.t < 1200) continue;
    const big = ob[k + 2], R = big ? 20 : 11, b = big ? Math.sin(t * 5 + k) * 3 : 0;
    if (big) { c.fillStyle = '#fff'; c.beginPath(); c.arc(ob[k], ob[k + 1] + b, R + 5, 0, 7); c.fill(); for (let n = 0; n < 6; n++) { c.fillStyle = `hsl(${n * 60} 90% 60%)`; c.beginPath(); c.moveTo(ob[k], ob[k + 1] + b); c.arc(ob[k], ob[k + 1] + b, R, n * 1.047 + t, (n + 1) * 1.047 + t); c.fill(); } c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.arc(ob[k], ob[k + 1] + b, R, 0, 7); c.stroke(); continue; }
    c.fillStyle = `hsl(${(k * 53) % 360} 90% 60%)`; c.beginPath(); c.arc(ob[k], ob[k + 1], R, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(ob[k] - 3, ob[k + 1] - 4, 3.5, 0, 7); c.fill();
  }
  const mn = st.mn || [];
  for (let k = 0; k < mn.length; k += 2) {
    const x = mn[k], y = mn[k + 1]; if (!inView(x, y, 40)) continue; c.save(); c.translate(x, y); c.rotate(t * 0.8);
    c.fillStyle = '#6b4bd6'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); for (let n = 0; n < 16; n++) { const r = n % 2 ? 18 : 32, a = n * Math.PI / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke();
    c.restore(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 6, y - 3, 5, 0, 7); c.arc(x + 6, y - 3, 5, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(x - 6, y - 2, 2.5, 0, 7); c.arc(x + 6, y - 2, 2.5, 0, 7); c.fill();
  }
  const ws = st.w || {};
  Object.keys(ws).forEach(id => {
    const [len, dead, raw] = ws[id], pl = S.players[id]; if (!pl || dead || !raw || raw.length < 2) return;
    const sm = WS[id], pts = sm && sm.path && sm.path.length >= 4 ? sm.path : raw;
    if (VIEWBOX) { let vis = false; for (let k = 0; k < pts.length; k += 6) if (inView(pts[k], pts[k + 1], 40)) { vis = true; break; } if (!vis) return; }
    const [body, line] = charCol(pl.c);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]);
    const F = Sim.Worm.fat(len);   // v4.9.2 길수록 굵게
    c.strokeStyle = line; c.lineWidth = 34 * F; c.stroke(); c.strokeStyle = body; c.lineWidth = 34 * F - 8; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 6 * F; c.setLineDash([10, 30]); c.lineDashOffset = -t * 40; c.stroke(); c.setLineDash([]);
    const dir = sm && sm.path ? sm.dir : pts.length >= 4 ? Math.atan2(pts[1] - pts[3], pts[0] - pts[2]) : 0;
    drawChar(c, pts[0], pts[1], 21 * F, pl.c, { face: 'smile', dir, nofeet: true, name: S.phone ? (id === S.me ? '나 ' + len : '') : nameOf(pl) + ' ' + len, nameCol: id === S.me ? '#e63946' : '#222', nameSize: S.phone ? 16 : 32 });
  });
}
function hudWorm(c, S) {
  const st = S.st || {}, ws = st.w || {};
  const top = Object.keys(ws).filter(id => S.players[id]).sort((a, b) => ws[b][0] - ws[a][0]).slice(0, 5);
  card(c, 1330, 12, 258, 60 + top.length * 36, 18, 'rgba(255,255,255,.95)', 4, 5); txt(c, '지금 상위 5명', 1459, 38, 24, '#e6398b');
  top.forEach((id, k) => txt(c, `${['👑', '2.', '3.', '4.', '5.'][k]} ${nameOf(S.players[id])}  ${ws[id][0]}`, 1348, 78 + k * 36, 26, '#222', 'left'));
  card(c, 12, 12, 190, 70, 18, 'rgba(255,255,255,.95)', 4, 5); txt(c, st.ph === 'play' ? Math.ceil(st.left) + '초' : '사탕 나라', 107, 48, 36, '#222');
  if (S.pub.lv) lvBadge(c, S.pub.lv, 330, 47, 22);
  if (st.ph === 'play' && st.left <= 10) txt(c, Math.ceil(st.left), 800, 450, 360, 'rgba(230,57,70,.45)');
}

/* ══════════ 세계지도 ══════════ */
const ISLANDS = [[330, 300, 290, 190, '#8fdc6a'], [250, 640, 190, 170, '#f6d37a'], [820, 240, 250, 150, '#ffb7d5'], [800, 560, 180, 130, '#fff3c4'], [1250, 330, 280, 200, '#b9e87a'], [1300, 700, 240, 140, '#cdb7ff'], [640, 780, 190, 90, '#9be3d0']];
function drawWorld(c, S, GAMES, from, to, k) {
  const t = S.t;
  const sea = c.createRadialGradient(800, 450, 100, 800, 450, 950); sea.addColorStop(0, '#7fdcff'); sea.addColorStop(1, '#3ba8e6'); c.fillStyle = sea; c.fillRect(0, 0, 1600, 900);
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 4; for (let y = 60; y < 900; y += 90) for (let x = (y % 180) + ((t * 14) % 180) - 180; x < 1600; x += 180) { c.beginPath(); c.arc(x, y, 22, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  ISLANDS.forEach(([x, y, w, h, col], i) => {
    const r = Sim.rng(i * 7 + 1);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); for (let a = 0; a < 6.3; a += 0.3) { const q = 1 + Math.sin(a * 3 + i) * 0.06 + Math.sin(t * 1.5 + a * 2) * 0.012; c.lineTo(x + Math.cos(a) * (w + 18) * q, y + Math.sin(a) * (h + 16) * q); } c.fill();
    c.fillStyle = '#f6e3a1'; c.beginPath(); for (let a = 0; a < 6.3; a += 0.3) { const q = 1 + Math.sin(a * 3 + i) * 0.06; c.lineTo(x + Math.cos(a) * (w + 4) * q, y + Math.sin(a) * (h + 4) * q); } c.fill();
    c.fillStyle = col; c.beginPath(); for (let a = 0; a < 6.3; a += 0.3) { const q = 1 + Math.sin(a * 3 + i) * 0.06; c.lineTo(x + Math.cos(a) * (w - 12) * q, y + Math.sin(a) * (h - 12) * q); } c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; for (let n = 0; n < 6; n++) { c.beginPath(); c.arc(x + (r() - 0.5) * w * 1.3, y + (r() - 0.5) * h * 1.1, 10 + r() * 18, 0, 7); c.fill(); }
  });
  // 배와 구름
  const bx = (t * 30) % 1900 - 150; txt(c, '⛵', bx, 520 + Math.sin(t * 2) * 6, 40);
  c.globalAlpha = 0.85; cloud(c, (t * 18) % 1900 - 150, 130, 30); cloud(c, (t * 12 + 900) % 1900 - 150, 820, 24); c.globalAlpha = 1;
  const vis = S.visited || {};
  Object.keys(GAMES).forEach(id => {
    const g = GAMES[id], [x, y] = g.xy, on = g.ready, sel = id === to;
    c.globalAlpha = on ? 1 : 0.55;
    const R0 = sel ? 46 + Math.sin(t * 6) * 4 : 38;
    c.fillStyle = 'rgba(43,33,24,.75)'; c.beginPath(); c.arc(x, y + 6, R0, 0, 7); c.fill();
    c.fillStyle = sel ? '#ff5a5f' : on ? '#fff' : '#e8e8e8'; c.beginPath(); c.arc(x, y, R0, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    txt(c, g.icon, x, y + 2, sel ? 46 : 38, '#222');
    pill(c, g.place + (on ? '' : ' (준비 중)'), x, y + 62, 20, sel ? '#ff5a5f' : '#fff', sel ? '#fff' : INK);
    if (vis[id]) { c.save(); c.translate(x + 30, y - 30); c.rotate(-0.25); c.fillStyle = '#27b56a'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); txt(c, '✓', 0, 1, 22, '#fff'); c.restore(); }
    c.globalAlpha = 1;
  });
  const a = GAMES[from] ? GAMES[from].xy : [800, 450], b = GAMES[to] ? GAMES[to].xy : [800, 450];
  card(c, 735, 410, 130, 80, 16, '#fff', 5, 6); txt(c, '🏫 교실', 800, 450, 30, '#222');
  if (to != null) {
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e - Math.sin(e * Math.PI) * 120;
    c.setLineDash([14, 14]); c.lineDashOffset = -t * 30; c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 240, b[0], b[1]); c.stroke(); c.setLineDash([]);
    // 반 전체가 탄 열기구
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 3) * 0.06);
    c.fillStyle = '#ff5a5f'; c.beginPath(); c.arc(0, -70, 62, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#ffd400'; c.beginPath(); c.ellipse(0, -70, 22, 62, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#3d8bff'; c.beginPath(); c.ellipse(-44, -70, 10, 50, 0.2, 0, 7); c.ellipse(44, -70, 10, 50, -0.2, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-40, -24); c.lineTo(-22, 8); c.moveTo(40, -24); c.lineTo(22, 8); c.stroke(); rr(c, -26, 6, 52, 34, 8, '#b5651d', INK, 5);
    const ids = Object.keys(S.players).filter(i => S.players[i].c).slice(0, 3); ids.forEach((i, n) => drawChar(c, -16 + n * 16, 4, 11, S.players[i].c, { face: 'laugh', cheer: true, nofeet: true }));
    c.restore();
    card(c, 400, 20, 800, 90, 26); txt(c, GAMES[to] ? `${GAMES[to].place}(으)로 날아가는 중!` : '', 800, 66, 46, '#222');
  } else { card(c, 350, 20, 900, 90, 26); txt(c, '다음 여행지는 어디일까요?', 800, 66, 46, '#222'); }
}

/* ══════════ 교실(대기실·마지막 장면) ══════════ */
function drawClassroom(c, S, face, cx, span) {
  const t = S.t; cx = cx || 800; span = span || 1400;
  c.fillStyle = '#fff1cf'; c.fillRect(0, 0, 1600, 900);
  c.fillStyle = '#ffe2a8'; for (let x = 0; x < 1600; x += 80) c.fillRect(x, 0, 40, 640);
  c.fillStyle = '#e8b979'; c.fillRect(0, 640, 1600, 260); c.fillStyle = '#d9a566'; for (let x = 0; x < 1600; x += 120) c.fillRect(x, 640, 4, 260); c.fillStyle = '#c98b52'; c.fillRect(0, 632, 1600, 12);
  rr(c, 330, 60, 940, 300, 14, '#2f7d5b', '#8a5a2b', 14);
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(360 + k * 150, 80); c.lineTo(420 + k * 140, 340); c.stroke(); }
  c.fillStyle = '#fff'; c.fillRect(1180, 352, 50, 10); c.fillStyle = '#ffd400'; c.fillRect(1240, 352, 30, 10);
  for (let k = 0; k < 4; k++) { const wx = 60 + (k > 1 ? 1280 : 0) + (k % 2) * 110; rr(c, wx, 90, 90, 150, 8, '#a8e0ff', '#8a5a2b', 8); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(wx + 12, 100, 14, 130); cloud(c, wx + 45 + Math.sin(t * 0.5 + k) * 10, 140, 10); }
  for (let k = 0; k < 16; k++) { c.fillStyle = `hsl(${k * 47} 90% 65%)`; c.beginPath(); c.moveTo(k * 100, 0); c.lineTo(k * 100 + 100, 0); c.lineTo(k * 100 + 50, 60 + Math.sin(t * 2 + k) * 6); c.fill(); }
  const ids = Object.keys(S.players).filter(i => S.players[i].c), n = ids.length, per = Math.max(8, Math.ceil(n / (n > 90 ? 4 : 3)));
  const ts = S.pub && S.pub.tsel; if (ts && ts.on && !face) return drawTeamZones(c, S, ids, ts.n || 4, cx, span);
  ids.forEach((id, k) => {
    const row = (k / per) | 0, col = k % per, cnt = Math.min(per, n - row * per), s = n > 90 ? 18 : n > 60 ? 22 : n > 36 ? 27 : n > 24 ? 32 : 36;
    const x = cx + (col - (cnt - 1) / 2) * Math.min(150, span / cnt), y = 455 + row * (s * 3.4);
    const born = S.born[id] = S.born[id] || t, pop = Math.min(1, (t - born) / 0.5);
    if (pop < 1 && FX.on && !S.popped) S.popped = {};
    if (pop >= 1 && FX.on && S.popped && !S.popped[id]) { S.popped[id] = 1; FX.burst(x, y, 12); }
    const laugh = face === 'laugh';
    const co = { face: face || 'smile', hat: laugh ? 'party' : null, cheer: laugh && k % 2 === 0, name: nameOf(S.players[id]), bob: laugh ? -Math.abs(Math.sin(t * 7 + k)) * 18 : Math.sin(t * 2 + k) * 4, sq: laugh ? Math.sin(t * 14 + k) * 0.05 : 0, walk: laugh ? 0 : 0.0 };
    const em = S.players[id].emo, nowMs = Net.now();   // 학생이 폰에서 캐릭터를 누르면 교실 화면의 캐릭터도 같은 이모션을 한다
    if (pop >= 1 && emoteOn(em, nowMs)) { co.bob = 0; co.sq = 0; drawEmote(c, x, y, s, S.players[id].c, co, em.i, (nowMs - em.t) / 1000 / EMOTE_DUR); }
    else drawChar(c, x, y - (1 - easeOut(pop)) * 200, s * (0.4 + 0.6 * pop), S.players[id].c, co);
    if (laugh && (k + Math.floor(t * 2)) % 5 === 0) txt(c, ['ㅋㅋㅋ', '하하하', '꺄르르', '푸하하'][k % 4], x + s, y - s * 1.6, 22, '#ff5a5f', 'center', '#fff');
  });
  if (face === 'laugh') for (let k = 0; k < 70; k++) { c.fillStyle = `hsl(${k * 37} 95% 60%)`; c.fillRect((k * 131 + t * 30) % 1600, (k * 67 + t * (90 + k % 7 * 20)) % 900, 12, 18); }
}

/* 교실(입장) 화면 모둠 편성: 모둠마다 색 칸을 나눠 그 안에 모인 친구들을 보여 준다. 아직 안 고른 친구는 아래 줄에 */
function drawTeamZones(c, S, ids, n, cx, span) {
  const t = S.t, x0 = cx - span / 2, gap = 12, w = (span - gap * (n - 1)) / n, top = 350, bot = 790;
  const by = Array.from({ length: n }, () => []), none = [];
  ids.forEach(id => { const tm = S.players[id].tm; if (tm != null && tm < n) by[tm].push(id); else none.push(id); });
  by.forEach((list, tm) => {
    const T = TEAM[tm], x = x0 + tm * (w + gap);
    rr(c, x, top, w, bot - top, 18, T.c + '33', T.d, 5);
    rr(c, x, top, w, 54, 18, T.c, T.d, 5);
    txt(c, `${T.s} ${T.n} ${list.length}명`, x + w / 2, top + 28, Math.min(30, w / 6), '#fff', 'center', 'rgba(0,0,0,.25)');
    const cols = Math.max(1, Math.floor(w / 78)), s = list.length > cols * 5 ? 17 : 22;
    list.forEach((id, k) => {
      const col = k % cols, row = (k / cols) | 0, px = x + (col + 0.5) * (w / cols), py = top + 110 + row * (s * 3.6);
      if (py > bot - 20) return;
      drawChar(c, px, py, s, S.players[id].c, { face: 'smile', team: tm, name: nameOf(S.players[id]), bob: Math.sin(t * 3 + k) * 3 });
    });
  });
  if (S.pub.tsel && S.pub.tsel.lock) {   // 🧊 얼음: 서리가 끼고 얼음 띠가 뜬다
    c.save(); c.globalAlpha = 0.28; rr(c, x0 - 8, top - 8, span + 16, bot - top + 16, 22, '#bfeaff'); c.restore();
    for (let k = 0; k < 14; k++) txt(c, '❄', x0 + (k * 83 + 20) % span, top + 70 + (k * 137 + t * 14) % (bot - top - 90), 20 + k % 3 * 8, 'rgba(255,255,255,.85)');
  }
  if (none.length) {
    txt(c, S.pub.tsel && S.pub.tsel.lock ? `모둠 없음 ${none.length}명` : `모둠 고르는 중 ${none.length}명`, x0, bot + 28, 24, '#7a4a12', 'left');
    none.slice(0, 22).forEach((id, k) => drawChar(c, x0 + 230 + k * 44, bot + 50, 14, S.players[id].c, { face: 'shock', bob: -Math.abs(Math.sin(t * 6 + k)) * 6 }));
  }
}

/* ══════════ 모둠 순위(v5.0) ══════════
   A = { t: 시작 시각, fin: 꼴찌부터 한 모둠씩 공개, rows: [{ tm, rank, v: 메달 수, m: [금,은,동], n: 인원 }] (1등부터) } */
const AW_WAIT = 2500, AW_STEP = 2200;
function awardShown(A, now) { const n = A.rows.length; return !A.fin ? n : Math.max(0, Math.min(n, Math.floor((now - A.t - AW_WAIT) / AW_STEP) + 1)); }
function drawAward(c, S, A, now) {
  const rows = A.rows || [], n = rows.length, k = awardShown(A, now), t = S.t;
  c.fillStyle = 'rgba(20,14,40,.72)'; c.fillRect(0, 0, 1600, 900);
  card(c, 130, 60, 1340, 800, 40, '#fff', 8, 12);
  rr(c, 430, 28, 740, 80, 40, '#ff5a5f', INK, 6); txt(c, A.fin ? '🏆 모둠 순위 발표' : '📊 지금까지 모둠 순위', 800, 69, 44, '#fff');
  txt(c, '게임마다 1·2·3등 안에 든 친구의 메달을 모았어요', 800, 142, 30, '#6b5a45');
  if (!n) { txt(c, '아직 모둠이 없어요', 800, 450, 60, '#888'); return; }
  const gap = 12, h = Math.min(124, (660 - gap * (n - 1)) / n), top = 176 + (660 - (h * n + gap * (n - 1))) / 2;
  rows.forEach((r, i) => {
    const y = top + i * (h + gap), T = TEAM[r.tm] || TEAM[0], open = i >= n - k, first = r.rank === 1;
    if (!open) { rr(c, 170, y, 1260, h, 24, '#ece7de', '#cfc6b8', 4); txt(c, '?', 800 + (i === n - k - 1 ? Math.sin(t * 40) * 6 : 0), y + h / 2 + 2, h * 0.6, '#b3a894'); return; }
    const age = A.fin ? Math.min(1, (now - A.t - AW_WAIT - (n - 1 - i) * AW_STEP) / 350) : 1, dx = (1 - easeOut(Math.max(0, age))) * 500;
    c.save(); c.translate(dx, 0); c.globalAlpha = Math.max(0, age);
    rr(c, 170, y, 1260, h, 24, T.c, first ? '#ffd400' : T.d, first ? 9 : 4);
    txt(c, `${r.rank}등`, 250, y + h / 2 + 2, h * 0.5, '#fff', 'center', 'rgba(0,0,0,.35)');
    txt(c, `${T.s} ${T.n}팀`, 345, y + h / 2 + 2, h * 0.42, '#fff', 'left', 'rgba(0,0,0,.35)');
    const mates = Object.keys(S.players).filter(id => S.players[id] && S.players[id].c && S.players[id].tm === r.tm).slice(0, 8);
    mates.forEach((id, q) => drawChar(c, 610 + q * 46, y + h * 0.56, Math.min(20, h * 0.19), S.players[id].c, { face: first ? 'laugh' : 'smile', cheer: first, hat: first && q === 0 ? 'crown' : null, bob: first ? -Math.abs(Math.sin(t * 6 + q)) * 8 : 0, nofeet: true }));
    rr(c, 975, y + h * 0.17, 290, h * 0.66, 18, 'rgba(255,255,255,.92)');
    ['🥇', '🥈', '🥉'].forEach((e, q) => { txt(c, e, 1008 + q * 94, y + h / 2 + 2, 34, '#222'); txt(c, String(r.m[q]), 1046 + q * 94, y + h / 2 + 2, 34, '#222'); });
    txt(c, `${r.v}개`, 1405, y + h / 2 + 2, h * 0.5, '#fff', 'right', 'rgba(0,0,0,.35)');
    c.restore();
  });
}
