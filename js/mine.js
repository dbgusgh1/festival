/* v4.7 ── 27 🏜 지뢰 찾기(숫자 사막) + 혼자 하는 게임 공통 틀(soloDef)
   실시간 대결이 아니다: 각자 폰에서 혼자 여러 판을 하고(최고 점수만 인정), 시간이 끝나면 교실 화면이 점수 순위를 발표한다.
   규칙(판정)은 js/sim5.js `Sim5.Mine`, 폰은 그 규칙으로 혼자 계산해서 점수만 보낸다(`ev`: k:'sc', s 최고 점수 · c 지금 판 · x 성공 수 · p 판 수).
   폰 입력 화면은 phone2.js의 `ASKX`(v4.7 고리)에 `mine` 종류로 넣는다. 붕어빵 타이쿤(js/bung.js)도 soloDef를 쓴다. */
var ASKX = window.ASKX = window.ASKX || {};
var SOLO_LIVE = {};   // 폰: 지금 받고 있는 판(ask.key)마다 내 진행 상태 — 마감 신호로 화면을 다시 그려도 이어 가려고
function soloKeep(key, uid, best) { try { if (best != null) sessionStorage.setItem('solo_' + key + uid, String(best)); else return +sessionStorage.getItem('solo_' + key + uid) || 0; } catch (e) { return 0; } }
function soloLeft(env, a) { const P = env.pub ? env.pub() : {}, sg = P.sg; return { left: sg && sg.until ? Math.max(0, (sg.until - Net.now()) / 1000) : a.dur, paused: !!P.paused, closed: !!(P.ask && P.ask.key === a.key && P.ask.closed) }; }
const mmss = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + ('0' + (s % 60)).slice(-2); };
const uidSeed = id => { let h = 7; for (let i = 0; i < String(id).length; i++) h = (h * 31 + String(id).charCodeAt(i)) | 0; return Math.abs(h) % 100000; };

/* 교실 화면 쪽 공통: 시간 재기 · 점수 받기 · 가상 참가자 · 결과(등수대로 축제 점수) */
function soloDef(o) {
  return {
    setup(ctx) {
      const lv = LVOF(ctx), dur = ctx.practice ? 60 : (+ctx.opts.solodur || o.dur), seed = 1 + ((Math.random() * 1e6) | 0);
      ctx.ask({ type: o.k, lv, seed, dur, label: o.title });
      ctx.setPub({ sg: { k: o.k, lv, dur, until: null, a: 0, b: 0, c: 0 } });
      return { lv, dur, seed, left: dur, until: 0, best: {}, x: {}, plays: {}, bots: {}, open: false, pushAt: 0, sig: '' };
    },
    begin(ctx, g) { g.open = true; g.until = ctx.now() + g.left * 1000; ctx.setPub({ ph: 'play', sg: Object.assign({}, ctx.P().sg, { until: g.until }), can: 'close', canLabel: '⏹ 시간 끝내기' }); },
    tick(ctx, g, dt) {
      if (!g.open) return;
      g.left -= dt;
      const sg = ctx.P().sg, now = ctx.now(), patch = {};
      if (Math.abs(g.until - (now + g.left * 1000)) > 500) { g.until = now + g.left * 1000; patch.until = g.until; }   // 일시정지 뒤에는 끝나는 시각을 다시 알린다
      if (now - g.pushAt > 2000) {   // 순위는 숨기고, 반 전체 숫자만 2초에 한 번
        g.pushAt = now; const ids = Object.keys(g.best), a = ids.length, b = ids.reduce((s, id) => s + (g.x[id] || 0), 0), c2 = ids.reduce((s, id) => s + (g.plays[id] || 0), 0);
        if (a !== sg.a || b !== sg.b || c2 !== sg.c) { patch.a = a; patch.b = b; patch.c = c2; }
      }
      if (Object.keys(patch).length) ctx.setPub({ sg: Object.assign({}, sg, patch) });
      if (g.left <= 0) this.close(ctx, g);
    },
    close(ctx, g) { if (!g.open) return; g.open = false; ctx.askClose(); ctx.setPub({ can: null }); ctx.beep(520, 0.25); ctx.after(2500, () => ctx.done()); },   // 2.5초: 폰이 마지막 점수를 보낼 시간
    cmd(ctx, g, m) { if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } },
    onEv(ctx, g, id, e) {
      if (e.k !== 'sc') return;
      const s = Math.max(0, Math.min(o.max(g), Math.round(+e.s || 0)));
      if (!(s >= (g.best[id] || 0))) return;
      g.best[id] = s; g.x[id] = Math.max(0, Math.min(999, e.x | 0)); g.plays[id] = Math.max(0, Math.min(999, e.p | 0));
    },
    bot(ctx, g, id) { if (!g.open) return; const b = g.bots[id] || (g.bots[id] = { best: 0, x: 0, p: 0, sent: -1, sk: 0.15 + Math.random() * 0.4 }); o.bot(g, b); if (b.best !== b.sent) { b.sent = b.best; ctx.botEv(id, { k: 'sc', s: b.best, x: b.x, p: b.p }); } },
    end(ctx, g) {
      const ids = ctx.active(), rows = Sim.rankBy(ids.map(id => ({ id, v: g.best[id] || 0 })), r => r.v, true);
      rows.forEach(r => { const p = Sim5.festPts(r.rank, rows.length, r.v); if (p) ctx.score(r.id, p); });
      return { type: 'solo', title: o.resTitle, unit: o.unit, rows };
    },
    draw: o.draw
  };
}

/* ═════ 27 지뢰 찾기 (숫자 사막) ═════ */
const MINE_NUMC = ['', '#1f4fff', '#1d8a2c', '#e02828', '#1a237e', '#8b1a1a', '#0b8f8f', '#111', '#777'];
/* 칸 하나(고전 모양: 볼록한 회색 단추 / 열린 칸 + 색깔 숫자). 교실 화면과 폰이 같이 쓴다 */
function mineCell(c, x, y, s, st, n) {   // st: 0 닫힘 · 1 열림 · 2 깃발 · 3 지뢰(보임) · 4 밟은 지뢰 · 5 잘못 꽂은 깃발
  const b = Math.max(2, s * 0.09);
  if (st === 0 || st === 2) {
    c.fillStyle = '#9fa9b8'; c.fillRect(x, y, s, s);
    c.fillStyle = '#e4e9f0'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y); c.lineTo(x + s - b, y + b); c.lineTo(x + b, y + b); c.lineTo(x + b, y + s - b); c.lineTo(x, y + s); c.fill();
    c.fillStyle = '#5f6875'; c.beginPath(); c.moveTo(x + s, y + s); c.lineTo(x, y + s); c.lineTo(x + b, y + s - b); c.lineTo(x + s - b, y + s - b); c.lineTo(x + s - b, y + b); c.lineTo(x + s, y); c.fill();
  } else { c.fillStyle = st === 4 ? '#ff5a4d' : '#f1f3f6'; c.fillRect(x, y, s, s); c.strokeStyle = '#a3aab5'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1); }
  const cx = x + s / 2, cy = y + s / 2;
  if (st === 1 && n) { c.font = '900 ' + Math.round(s * 0.62) + 'px "Noto Sans KR", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = MINE_NUMC[n]; c.fillText(String(n), cx, cy + s * 0.04); }
  if (st === 2 || st === 5) {
    c.fillStyle = '#222'; c.fillRect(cx - s * 0.03, cy - s * 0.26, s * 0.07, s * 0.52); c.fillRect(cx - s * 0.2, cy + s * 0.2, s * 0.42, s * 0.08);
    c.fillStyle = '#e02828'; c.beginPath(); c.moveTo(cx + s * 0.04, cy - s * 0.32); c.lineTo(cx - s * 0.3, cy - s * 0.13); c.lineTo(cx + s * 0.04, cy + s * 0.06); c.fill();
    if (st === 5) { c.strokeStyle = '#e02828'; c.lineWidth = Math.max(2, s * 0.08); c.beginPath(); c.moveTo(x + s * 0.18, y + s * 0.18); c.lineTo(x + s * 0.82, y + s * 0.82); c.moveTo(x + s * 0.82, y + s * 0.18); c.lineTo(x + s * 0.18, y + s * 0.82); c.stroke(); }
  }
  if (st === 3 || st === 4) {
    c.fillStyle = '#1b1b1f'; c.beginPath(); c.arc(cx, cy, s * 0.24, 0, 7); c.fill();
    c.strokeStyle = '#1b1b1f'; c.lineWidth = Math.max(2, s * 0.07); c.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; c.moveTo(cx - Math.cos(a) * s * 0.36, cy - Math.sin(a) * s * 0.36); c.lineTo(cx + Math.cos(a) * s * 0.36, cy + Math.sin(a) * s * 0.36); } c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - s * 0.08, cy - s * 0.08, s * 0.06, 0, 7); c.fill();
  }
}
function mineBoard(c, m, x0, y0, s, reveal) {
  for (let i = 0; i < m.n; i++) {
    const x = x0 + (i % m.w) * s, y = y0 + ((i / m.w) | 0) * s; let st = m.open[i] ? 1 : m.flag[i] ? 2 : 0;
    if (reveal && m.mine) { if (i === m.boomAt) st = 4; else if (m.mine[i] && !m.flag[i]) st = 3; else if (!m.mine[i] && m.flag[i]) st = 5; }
    mineCell(c, x, y, s, st, m.num[i]);
  }
}
var MINE_DEMO = null;   // 교실 화면 가운데에서 저절로 풀리는 구경용 큰 판
GAMEDEF.mine = soloDef({
  k: 'mine', dur: 180, title: '🏜 지뢰 찾기', resTitle: '지뢰 찾기 최고 점수', unit: '점',
  max: g => Sim5.mineMax(g.lv),
  bot(g, b) {
    if (!b.sim || (b.sim.st !== 'play' && (b.wait -= 0.25) <= 0)) { b.sim = new Sim5.Mine(g.lv, 1 + ((Math.random() * 1e6) | 0)); b.p++; b.wait = 3; }
    if (b.sim.st !== 'play') return;
    b.sim.sec += 0.25; if (Math.random() < b.sk) Sim5.mineAI(b.sim, 0.05);
    const s = b.sim.score(); if (s > b.best) b.best = s; if (b.sim.st === 'clear') b.x++;
  },
  draw(c, S, g) {
    const P = S.pub, sg = P.sg || {}, t = S.t;
    const sk = c.createLinearGradient(0, 0, 0, 900); sk.addColorStop(0, '#ffd98a'); sk.addColorStop(0.55, '#ffe9b8'); sk.addColorStop(1, '#f2c879'); c.fillStyle = sk; c.fillRect(0, 0, 1600, 900);
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(1380, 300, 70, 0, 7); c.fill();
    c.fillStyle = '#eab765'; c.beginPath(); c.ellipse(300, 900, 620, 190, 0, Math.PI, 0); c.ellipse(1250, 920, 700, 220, 0, Math.PI, 0); c.fill();
    c.fillStyle = '#dfa550'; c.beginPath(); c.ellipse(800, 960, 900, 150, 0, Math.PI, 0); c.fill();
    txt(c, '🌵', 70, 700, 80); txt(c, '🌵', 1545, 660, 64); txt(c, '🐪', 1500 - ((t * 12) % 300), 760, 54);
    head(c, P.ph === 'play' ? '각자 폰에서 지뢰를 피해 칸을 열어요!' : '숫자 사막 · 지뢰 찾기', P.ph === 'play' ? '여러 판 해도 돼요 · 가장 높은 점수만 남아요 · 순위는 끝나고 발표!' : null, '#c2410c');
    if (P.ph === 'play' && sg.until) timer(c, 1440, 100, Math.max(0, (sg.until - Net.now()) / 1000), sg.dur || 180);
    lvBadge(c, sg.lv || P.lv, 1580, 205, 24);
    // 구경용 판: 0.35초에 한 칸씩 저절로 풀린다
    const D = MINE_DEMO || (MINE_DEMO = { m: null, at: 0, hold: 0 });
    if (!D.m || (D.m.st !== 'play' && t - D.hold > 2.5)) { D.m = new Sim5.Mine(2, 1 + ((Math.random() * 1e6) | 0), { w: 15, h: 8, m: 20 }); D.at = t; }
    if (D.m.st === 'play' && t - D.at > 0.35 && !P.paused) { D.at = t; Sim5.mineAI(D.m, 0.04); if (D.m.st !== 'play') D.hold = t; }
    const s = 62, bx = 70, by = 232;
    rr(c, bx - 22, by - 22 + 10, 15 * s + 44, 8 * s + 44, 18, 'rgba(43,33,24,.5)'); rr(c, bx - 22, by - 22, 15 * s + 44, 8 * s + 44, 18, '#9aa1ac', INK, 6);
    mineBoard(c, D.m, bx, by, s, D.m.st !== 'play');
    if (D.m.st === 'boom') pill(c, '펑! 지뢰를 밟으면 그 판은 끝', bx + 15 * s / 2, by + 8 * s / 2, 40, '#ff5a5f', '#fff');
    else if (D.m.st === 'clear') pill(c, '🎉 다 열었다! +보너스', bx + 15 * s / 2, by + 8 * s / 2, 40, '#27b56a', '#fff');
    // 반 전체 숫자(순위는 숨김)
    card(c, 1050, 232, 490, 496, 26, '#fff', 5, 8);
    txt(c, '우리 반 지금', 1295, 282, 38, '#c2410c');
    [['📱', '점수를 낸 친구', (sg.a || 0) + '명'], ['🎉', '끝까지 연 판', (sg.b || 0) + '판'], ['🔁', '도전한 판', (sg.c || 0) + '판']].forEach(([ic, lab, v], k) => { const y = 372 + k * 108; rr(c, 1080, y - 44, 430, 88, 20, '#fff6dc', INK, 3); txt(c, ic, 1124, y, 44); txt(c, lab, 1160, y, 30, '#555', 'left'); txt(c, v, 1490, y, 42, '#222', 'right'); });
    txt(c, '연 칸 ×10점 · 다 열면 +300점 · 빠르면 더!', 1295, 690, 24, '#777');
    dressedCrowd(c, S, 835, 'explorer');
  }
});
GAMES.mine.ready = true;

/* ── 폰: 고전 지뢰 찾기 ── 살짝 누르면 열기, 길게 누르면(또는 🚩 깃발 방식) 깃발, 숫자를 누르면 둘레 한꺼번에 열기 */
ASKX.mine = function (root, a, env) {
  let L = SOLO_LIVE[a.key];
  if (L && L.root === root && L.cv.isConnected) return;   // 마감 신호로 다시 불렸을 때: 그대로 이어 감(반복 그리기 안에서 마감을 알아챔)
  const base = (a.seed || 1) + uidSeed(env.me);
  L = SOLO_LIVE = {}; L = SOLO_LIVE[a.key] = { root, best: soloKeep(a.key, env.me), plays: 0, clears: 0, mode: 'dig', sim: null, endAt: 0, sentSig: '', sentAt: 0, fin: false };
  document.body.classList.add('askfull'); root.className = 'ask full mine';
  const cv = el('canvas', { class: 'mncv' }), c = cv.getContext('2d'); L.cv = cv;
  const eM = el('b'), eT = el('b'), eS = el('b'), eB = el('b'), eL = el('b');
  const bar = el('div', { class: 'mnbar' }, [el('span', {}, ['💣 ', eM]), el('span', {}, ['⏱ ', eT]), el('span', { class: 'sc' }, ['점수 ', eS]), el('span', { class: 'bs' }, ['최고 ', eB]), el('span', { class: 'lf' }, ['⏳ ', eL])]);
  const oBig = el('div', { class: 'big' }), oSub = el('div', { class: 'sub' }), oBtn = el('button', { class: 'b pri', text: '다시 하기' }), over = el('div', { class: 'sover hidden' }, [oBig, oSub, oBtn]);
  const bDig = el('button', { class: 'on', text: '⛏ 열기' }), bFlag = el('button', { text: '🚩 깃발 꽂기' });
  const setMode = m => { L.mode = m; bDig.classList.toggle('on', m === 'dig'); bFlag.classList.toggle('on', m === 'flag'); };
  bDig.onclick = () => setMode('dig'); bFlag.onclick = () => setMode('flag');
  root.replaceChildren(bar, el('div', { class: 'mnwrap' }, [cv, over]), el('div', { class: 'mnmode' }, [bDig, bFlag]), el('div', { class: 'mnhint', text: '길게 누르면 깃발 · 숫자를 누르면 둘레를 한꺼번에 열어요' }));
  const fresh = () => { L.sim = new Sim5.Mine(a.lv, base + L.plays * 101 + 1); L.plays++; L.endAt = 0; over.classList.add('hidden'); setMode('dig'); };
  oBtn.onclick = () => { if (!L.fin) fresh(); };
  fresh();
  const report = force => {
    const cur = L.sim.score(); if (cur > L.best) { L.best = cur; soloKeep(a.key, env.me, L.best); }
    const sig = L.best + '|' + L.clears + '|' + L.plays, now = performance.now();
    if (sig === L.sentSig || (!force && now - L.sentAt < 3000)) return;
    L.sentSig = sig; L.sentAt = now; env.send({ k: 'sc', s: L.best, c: cur, x: L.clears, p: L.plays });
  };
  let geo = { s: 30, x0: 0, y0: 0 }, down = null, lock = false;
  const cellAt = e => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - geo.x0) / geo.s), y = Math.floor((e.clientY - r.top - geo.y0) / geo.s); return x < 0 || y < 0 || x >= L.sim.w || y >= L.sim.h ? -1 : y * L.sim.w + x; };
  const act = (i, flag) => {
    const m = L.sim; if (lock || m.st !== 'play' || i < 0) return;
    if (flag) { if (m.mark(i) && navigator.vibrate) navigator.vibrate(25); return; }
    const got = m.open[i] ? m.chord(i) : m.dig(i); if (!got.length) return;
    if (m.st === 'boom') { L.endAt = performance.now(); if (navigator.vibrate) navigator.vibrate([80, 40, 160]); report(true); }
    else if (m.st === 'clear') { L.clears++; L.endAt = performance.now(); if (navigator.vibrate) navigator.vibrate([30, 30, 30, 30, 90]); report(true); }
  };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); const i = cellAt(e); if (i < 0) return; down = { i, t: performance.now(), done: false }; const d = down; setTimeout(() => { if (down === d && !d.done && !L.sim.open[d.i]) { d.done = true; act(d.i, true); } }, 380); });
  const up = e => { const d = down; down = null; if (!d || d.done) return; d.done = true; if (cellAt(e) !== d.i) return; act(d.i, L.mode === 'flag' && !L.sim.open[d.i]); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => (down = null)); cv.addEventListener('contextmenu', e => e.preventDefault());
  let last = performance.now(), shownLeft = a.dur;
  (function loop(now) {
    if (!cv.isConnected) { if (SOLO_LIVE[a.key] === L) delete SOLO_LIVE[a.key]; return; }
    const dt = Math.min(0.25, (now - last) / 1000) || 0; last = now;
    const T = soloLeft(env, a), m = L.sim, ended = T.closed || T.left <= 0;
    if (!T.paused) shownLeft = T.left;
    lock = T.paused || ended;
    if (m.st === 'play' && m.mine && !lock) m.sec += dt;
    if (ended && !L.fin) { L.fin = true; report(true); }
    report(false);
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (W && H) {
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const s = Math.max(12, Math.floor(Math.min((W - 12) / m.w, (H - 12) / m.h))); geo = { s, x0: Math.round((W - s * m.w) / 2), y0: Math.round((H - s * m.h) / 2) };
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      c.fillStyle = '#7d848f'; c.fillRect(geo.x0 - 5, geo.y0 - 5, s * m.w + 10, s * m.h + 10);
      mineBoard(c, m, geo.x0, geo.y0, s, m.st === 'boom');
      if (down && !down.done && !m.open[down.i] && !lock) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(geo.x0 + (down.i % m.w) * s, geo.y0 + ((down.i / m.w) | 0) * s, s, s); }
    }
    const set = (e, v) => { v = String(v); if (e.textContent !== v) e.textContent = v; };
    set(eM, m.m - m.flags); set(eT, Math.floor(m.sec)); set(eS, m.score()); set(eB, Math.max(L.best, m.score())); set(eL, T.paused ? '멈춤' : mmss(shownLeft));
    const showOver = L.fin || (m.st !== 'play' && now - L.endAt > (m.st === 'boom' ? 900 : 500));
    if (showOver) {
      set(oBig, L.fin ? '⏰ 시간 끝!' : m.st === 'clear' ? '🎉 다 열었어요!' : '💥 펑! 지뢰예요');
      set(oSub, L.fin ? `내 최고 점수 ${L.best}점 · 큰 화면에서 순위 발표` : `이번 판 ${m.score()}점 · 최고 ${L.best}점`);
      set(oBtn, m.st === 'clear' ? '한 판 더!' : '다시 하기'); oBtn.classList.toggle('hidden', L.fin);
    }
    over.classList.toggle('hidden', !showOver);
    requestAnimationFrame(loop);
  })(performance.now());
};
