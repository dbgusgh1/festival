/* 학생 폰: 터치·퀴즈·그림 게임의 입력 화면. 교실 화면이 보낸 ask(무엇을 입력받을지)에 따라 그린다. */
const TAP_THEME = { mole: '#000', beat: '#0f1a3a', ten: '#000' };

function ripple(root, e) {
  const r = root.getBoundingClientRect(), d = el('div', { class: 'ripple' });
  d.style.left = e.clientX - r.left + 'px'; d.style.top = e.clientY - r.top + 'px';
  root.append(d); setTimeout(() => d.remove(), 500);
}

/* v3.7: 칸 판(두더지 구멍·진열대 칸)을 남은 공간의 가로와 세로 둘 다에 맞춘다.
   예전에는 가로 폭에만 맞춰서 가로 화면·태블릿에서 아래 줄이 화면 밖으로 잘렸다. ratio = 칸의 가로÷세로 */
function fitGrid(g, cols, rows, ratio) {
  let ro = null;
  const fit = () => {
    if (!g.isConnected) { if (ro) ro.disconnect(); else removeEventListener('resize', fit); return; }
    const r = g.getBoundingClientRect(); if (!r.width || !r.height) return;
    const cs = getComputedStyle(g), gx = parseFloat(cs.columnGap) || 8, gy = parseFloat(cs.rowGap) || 8;
    const w = Math.floor(Math.min((r.width - gx * (cols - 1)) / cols, ((r.height - gy * (rows - 1)) / rows) * ratio));
    g.style.gridTemplateColumns = `repeat(${cols}, ${Math.max(36, w)}px)`;
    g.style.gridAutoRows = Math.max(28, Math.floor(w / ratio)) + 'px';
  };
  if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(g); } else addEventListener('resize', fit);
  requestAnimationFrame(fit);
}

function renderAsk(root, a, env) {
  root.onpointerdown = null; root.style.background = '';
  if (window.ASKX && window.ASKX[a.type]) return window.ASKX[a.type](root, a, env);   // v4.7: 다른 파일이 넣은 입력 화면(지뢰 찾기 mine · 붕어빵 bung) — 화면을 통째로 직접 그린다(마감 신호 때도 그대로 이어 감)
  root.className = 'ask';
  document.body.classList.remove('askfull');
  if (a.type === 'tap') {
    root.className = 'ask tap'; root.style.background = env.teamColor || TAP_THEME[a.theme] || '#000';
    const hint = el('div', { class: 'thint', text: a.hint || '' });
    root.replaceChildren(el('div', { class: 'tlab', text: a.label }), hint);
    let last = 0, once = false;
    root.onpointerdown = e => {
      e.preventDefault(); if (a.closed) return;
      const now = performance.now(); if (now - last < 120) return; last = now;
      if (a.once && once) return; once = true;
      env.send({ k: 'tap' }); ripple(root, e); if (navigator.vibrate) navigator.vibrate(20);
      if (a.once) hint.textContent = '눌렀어요! 결과를 기다려요';
    };
    return;
  }
  if (a.type === 'holes') {   // 두더지 중·상: 큰 화면과 같은 구멍을 탭
    root.className = 'ask holes';
    const btns = Array.from({ length: a.cols * a.rows }, (_, k) => {
      const b = el('button', { class: 'hole' }, [el('i'), el('b', { text: String(k + 1) })]);
      b.onpointerdown = e => { e.preventDefault(); if (a.closed) return; env.send({ k: 'tap', h: k }); b.classList.remove('bonk'); void b.offsetWidth; b.classList.add('bonk'); if (navigator.vibrate) navigator.vibrate(20); };
      return b;
    });
    const grid = el('div', { class: 'hgrid', style: `grid-template-columns:repeat(${a.cols},1fr)` }, btns);
    root.replaceChildren(el('div', { class: 'alab', text: a.label }), grid);
    fitGrid(grid, a.cols, a.rows, 1.25);
    return;
  }
  if (a.type === 'choice' || a.type === 'grid') {
    const sel = env.sel[a.key], locked = a.closed || (sel != null && !a.change);
    const n = a.type === 'grid' ? a.cols * a.rows : a.opts.length;
    const btns = Array.from({ length: n }, (_, k) => el('button', {
      class: 'ach' + (sel === k ? ' on' : ''), style: a.type === 'grid' ? '' : `background:${(a.colors && a.colors[k]) || OPTC[k % 4]}`, disabled: locked || null,   // v4.2 a.colors·a.syms: 선택지마다 색·기호(겹치면 사라지는 다리)
      onclick: () => { env.sel[a.key] = k; env.send({ k: 'ans', v: k }); renderAsk(root, a, env); }
    }, a.type === 'grid' ? [el('b', { text: String(k + 1) })] : [el('b', { text: (a.syms && a.syms[k]) || SYM[k % 4] }), el('span', { text: a.opts[k] })]));
    const box = el('div', { class: a.type === 'grid' ? 'agrid' : 'achoice' + (n > 2 ? ' four' : ''), style: a.type === 'grid' ? `grid-template-columns:repeat(${a.cols},1fr)` : '' }, btns);
    root.replaceChildren(el('div', { class: 'alab', text: a.label }), box,
      el('div', { class: 'hint', text: a.closed ? '마감됐어요' : sel != null ? (a.change ? '마감 전에는 바꿀 수 있어요' : '골랐어요') : '' }));
    if (a.type === 'grid') fitGrid(box, a.cols, a.rows, 1.4);
    return;
  }
  if (a.type === 'text') {
    if ((a.skip || []).includes(env.me)) { root.replaceChildren(el('div', { class: 'alab', text: '이미 맞혔어요! 친구들을 기다려요' })); return; }
    const done = env.sel[a.key], locked = a.closed || (done != null && !a.change);
    const inp = el('input', { type: 'text', maxlength: a.max || 20, placeholder: a.ph || '' }), err = el('div', { class: 'err' });   // v4.1: a.max(마음 별자리는 60자)
    if (done != null) inp.value = done; if (locked) inp.disabled = true;
    const go = () => { const v = inp.value.trim(); if (!v) { err.textContent = '답을 먼저 적어 주세요.'; return; } env.sel[a.key] = v; env.send({ k: 'ans', v }); inp.blur(); renderAsk(root, a, env); };
    inp.addEventListener('input', () => (err.textContent = '')); inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    root.replaceChildren(el('div', { class: 'alab', text: a.label }), a.sub ? el('div', { class: 'hint', text: a.sub }) : null, inp, err, el('button', { class: 'b pri', text: a.closed ? '마감됐어요' : done != null ? (a.change ? '바꿔서 다시 내기' : '냈어요') : '내기', disabled: locked || null, onclick: go }));
    return;
  }
  if (a.type === 'diff') { env.diff = diffViewer(root, env); return; }
  if (a.type === 'flags') {   // v4.0 청기 백기: 누를 때마다 올렸다↔내렸다, 바뀔 때마다 두 깃발 상태를 함께 보낸다
    root.className = 'ask flags';
    const st = env.sel[a.key] || { b: a.st ? a.st.b : 0, w: a.st ? a.st.w : 0 };
    const mk = (f, name) => el('button', { class: 'flagb ' + f + (st[f] ? ' up' : ''), disabled: a.closed || null, onpointerdown: e => {
      e.preventDefault(); if (a.closed) return; st[f] = st[f] ? 0 : 1; env.sel[a.key] = st; env.send({ k: 'flag', b: st.b, w: st.w }); if (navigator.vibrate) navigator.vibrate(15); renderAsk(root, a, env);
    } }, [el('i', { class: 'pole' }), el('b', { class: 'cloth' }), el('span', { text: name + (st[f] ? ' ▲ 올림' : ' ▼ 내림') })]);
    root.replaceChildren(el('div', { class: 'alab' + (a.big ? ' fcmd' : ''), text: a.label }), el('div', { class: 'flagrow' }, [mk('b', '청기'), mk('w', '백기')]),
      el('div', { class: 'hint', text: a.closed ? '판정 중…' : '누를 때마다 올렸다 ↔ 내렸다' }));
    return;
  }
  // wait / info: 내 캐릭터와 안내만
  const cv = el('canvas', { class: 'acv', width: 300, height: 300 });
  root.replaceChildren(cv, el('div', { class: 'alab', text: a.label || '' }));
  const c = cv.getContext('2d');
  cv.onpointerdown = () => env.emote && env.emote();   // 기다리는 동안 내 캐릭터를 누르면 이모션
  requestAnimationFrame(function l(ms) { if (!cv.isConnected) return; c.clearRect(0, 0, 300, 300); if (env.marble) { c.fillStyle = `hsl(${charHue(env.c)} 85% 60%)`; c.beginPath(); c.arc(150, 150, 120, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = '#2b2118'; c.stroke(); }
    const s = env.marble ? 70 : 90, co = { face: 'smile', hat: env.hat, bob: -Math.abs(Math.sin(ms / 250)) * 12, name: env.marble ? env.name : null }, em = env.emo && env.emo();
    if (emoteOn(em, Net.now())) { co.bob = 0; co.emoName = false; drawEmote(c, 150, 170, s * 0.85, env.c, co, em.i, (Net.now() - em.t) / 1000 / EMOTE_DUR); } else drawChar(c, 150, 160, s, env.c, co);
    requestAnimationFrame(l); });
}

/* 틀린 그림 폰 화면: 끌어서 이동, 두 손가락·버튼으로 1~10배 확대, 터치하면 붓 동그라미 */
function diffViewer(root, env) {
  const cv = el('canvas', { class: 'dcv' }), mm = el('canvas', { class: 'dmm', width: 160, height: 90 }), zl = el('span', { class: 'dzl' }), lt = el('div', { class: 'dlt' });
  const lockBox = el('div', { class: 'dlock hidden' }, [el('div', { class: 'big', text: '🔒 잠깐 쉬어요' }), el('div', { class: 'sub', text: '아무 데나 막 누르면 잠겨요' }), lt]);
  const setZ = v => { z = Math.max(1, Math.min(10, v)); };
  const bar = el('div', { class: 'dbar' }, [el('button', { class: 'b sm', text: '−', onclick: () => setZ(z - 1) }), zl, el('button', { class: 'b sm', text: '+', onclick: () => setZ(z + 1) })]);
  root.replaceChildren(el('div', { class: 'dwrap' }, [cv, mm, bar, lockBox]));
  let img = null, imgKey = null, z = 3, cx = 800, cy = 450, marks = [], lockUntil = 0, fixed = [];
  const patches = {}, c = cv.getContext('2d'), mc = mm.getContext('2d');
  const geo = () => { const W = cv.clientWidth, H = cv.clientHeight, s = Math.min(W / 1600, H / 900) * z; return { W, H, s }; };   // 1배 = 그림 전체가 보이는 크기(가로 화면 포함)
  const clampC = () => { const { W, H, s } = geo(), hw = W / 2 / s, hh = H / 2 / s; cx = hw >= 800 ? 800 : Math.max(hw, Math.min(1600 - hw, cx)); cy = hh >= 450 ? 450 : Math.max(hh, Math.min(900 - hh, cy)); };
  const pts = new Map(); let pinch = null, moved = 0, downT = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { moved = 0; downT = performance.now(); pinch = null; } if (pts.size === 2) { const a = [...pts.values()]; pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), z }; } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1 && !pinch) { const { s } = geo(); cx -= dx / s; cy -= dy / s; moved += Math.abs(dx) + Math.abs(dy); }
    else if (pts.size === 2 && pinch) { const a = [...pts.values()]; setZ(pinch.z * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / pinch.d); moved += 99; } e.preventDefault(); });
  const up = e => {
    if (!pts.has(e.pointerId)) return; const single = pts.size === 1 && !pinch; pts.delete(e.pointerId); if (!pts.size) pinch = pinch && null;
    if (!single || moved > 10 || performance.now() - downT > 450 || lockUntil > Net.now() || !img) return;
    const r = cv.getBoundingClientRect(), { W, H, s } = geo(), x = cx + (e.clientX - r.left - W / 2) / s, y = cy + (e.clientY - r.top - H / 2) / s;
    if (x < 0 || y < 0 || x > 1600 || y > 900) return;
    marks.push({ x, y, k: 'pend', t: performance.now() }); env.send({ k: 'tap', x: +(x / 1600).toFixed(4), y: +(y / 900).toFixed(4) });
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); setZ(z + (e.deltaY < 0 ? 0.5 : -0.5)); }, { passive: false });

  (function loop() {
    if (!cv.isConnected) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    clampC(); const { s } = geo(), ox = W / 2 - cx * s, oy = H / 2 - cy * s, now = performance.now();
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#2b2118'; c.fillRect(0, 0, W, H);
    if (img) c.drawImage(img, ox, oy, 1600 * s, 900 * s); else txt(c, '그림을 받는 중…', W / 2, H / 2, 20, '#fff');
    fixed.forEach(f => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(ox + f.x * s, oy + f.y * s, f.r * s, 0, 7); c.stroke(); c.strokeStyle = '#e63946'; c.lineWidth = 4; c.beginPath(); c.arc(ox + f.x * s, oy + f.y * s, f.r * s, 0, 7); c.stroke(); });
    marks = marks.filter(m => now - m.t < (m.k === 'pend' ? 3000 : m.k === 'hit' ? 1500 : 1300));
    marks.forEach(m => {
      const X = ox + m.x * s, Y = oy + m.y * s, k = Math.min(1, (now - m.t) / 300), R = 26;
      if (m.k === 'pend' || m.k === 'hit') { c.strokeStyle = m.k === 'hit' ? '#e63946' : 'rgba(43,33,24,.85)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(X, Y, R, -1.4, -1.4 + 6.6 * k); c.stroke(); }
      else if (m.k === 'miss') { c.globalAlpha = 1 - (now - m.t) / 1300; c.strokeStyle = '#e63946'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - 18, Y - 18); c.lineTo(X + 18, Y + 18); c.moveTo(X + 18, Y - 18); c.lineTo(X - 18, Y + 18); c.stroke(); c.globalAlpha = 1; }
      else { c.globalAlpha = 1 - (now - m.t) / 1300; c.strokeStyle = '#f5b301'; c.lineWidth = 6; c.beginPath(); c.arc(X, Y, R, 0, 7); c.stroke(); c.globalAlpha = 1; }
      c.lineCap = 'butt';
    });
    mc.clearRect(0, 0, 160, 90); if (img) mc.drawImage(img, 0, 0, 160, 90); mc.strokeStyle = '#e63946'; mc.lineWidth = 3; mc.strokeRect((cx - W / 2 / s) / 10, (cy - H / 2 / s) / 10, W / s / 10, H / s / 10);
    zl.textContent = (Math.round(z * 10) / 10) + '배';
    const left = Math.ceil((lockUntil - Net.now()) / 1000); lockBox.classList.toggle('hidden', !(left > 0)); if (left > 0) lt.textContent = left + '초';
    requestAnimationFrame(loop);
  })();
  return {
    alive: () => cv.isConnected,
    setImg(o) { if (!o || o.k === imgKey) return; imgKey = o.k; const im = new Image(); im.onload = () => (img = im); im.src = o.url; },
    key: () => imgKey,
    setFixed(list) { fixed = list || []; },
    mark(v) {
      if (v.r === 'lock') { lockUntil = v.until; }
      if (v.x == null) return;
      let m = null, bd = 60; marks.forEach(q => { if (q.k !== 'pend') return; const d = Math.hypot(q.x - v.x, q.y - v.y); if (d < bd) { bd = d; m = q; } });
      if (!m) { m = { x: v.x, y: v.y }; marks.push(m); }
      m.k = v.r === 'hit' ? 'hit' : v.r === 'already' ? 'already' : 'miss'; m.t = performance.now();
    }
  };
}
