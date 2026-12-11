/* 터치·퀴즈·그림 게임 (v4.0: 무인도 '답이 겹치면 0점'은 지움 — 아이들이 엉뚱한 답을 적어서). 교실 화면(심판)에서 돌아가며, 학생 폰에는 '무엇을 입력받을지(ask)'와 개인 결과만 보낸다. */
const TASTE_DEFAULT = [['탕수육 부먹', '탕수육 찍먹'], ['짜장면', '짬뽕'], ['여름', '겨울'], ['산', '바다'], ['강아지', '고양이'], ['아침형 인간', '저녁형 인간'], ['민트초코 좋아', '민트초코 싫어'], ['떡볶이', '순대'], ['순간이동 능력', '투명인간 능력'], ['평생 라면만', '평생 치킨만'], ['체육 시간 피구', '체육 시간 축구'], ['급식 빨리 먹기', '급식 천천히 먹기']].map(([a, b]) => ({ a, b }));
const TQ_DEFAULT = [
  { q: '선생님이 방학 첫날 가장 먼저 할 일은?', o: ['늦잠 자기', '여행 가기', '운동하기', '밀린 드라마 보기'] },
  { q: '선생님이 주말에 주로 하는 일은?', o: ['운동', '낮잠', '요리', '게임'] },
  { q: '선생님이 올해 가장 기뻤던 순간은?', o: ['체육대회', '현장체험학습', '방학식', '첫 만남'] },
  { q: '선생님이 가장 자주 하는 말은?', o: ['조용히!', '잘했어!', '다시 한번', '밥 먹으러 가자'] },
  { q: '선생님이 다시 태어나면 되고 싶은 동물은?', o: ['고양이', '독수리', '돌고래', '나무늘보'] }
];
const STORE_ITEMS = [['🍙', '삼각김밥'], ['🥛', '우유'], ['🍫', '초콜릿'], ['🍜', '컵라면'], ['🧃', '주스'], ['🍞', '빵'], ['🍦', '아이스크림'], ['🍬', '사탕'], ['🥤', '탄산음료'], ['🍪', '쿠키'], ['🧻', '휴지'], ['🔋', '건전지'], ['🍌', '바나나'], ['🥚', '달걀'], ['🧀', '치즈'], ['🍭', '막대사탕'], ['🍕', '피자'], ['🌭', '핫도그']];
const SYM = ['▲', '●', '■', '★'], OPTC = ['#ff5a5f', '#3d8bff', '#27b56a', '#f5b301'];
const shuffle = (a, r) => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = ((r ? r() : Math.random()) * (k + 1)) | 0; [a[k], a[j]] = [a[j], a[k]]; } return a; };
const key = () => Math.random().toString(36).slice(2, 9);
const secs = (ctx, until) => Math.max(0, (until - ctx.now()) / 1000);
const LVOF = ctx => (ctx.opts.lv === 1 || ctx.opts.lv === 3 ? ctx.opts.lv : 2);

/* 공통 그리기 */
function head(c, text, sub, col) {
  rr(c, 60, 24, 1220, 150, 28, '#fff', '#2b2118', 6);
  if (sub) { txt(c, sub, 100, 54, 28, col || '#e63946', 'left'); wrapText(c, text, 670, 118, 1140, 46, '#222'); }
  else wrapText(c, text, 670, 100, 1140, 50, '#222');
}
function sky(c, top, bottom) { c.fillStyle = top; c.fillRect(0, 0, 1600, 900); if (bottom) { c.fillStyle = bottom; c.fillRect(0, 620, 1600, 280); } }
function choiceTiles(c, opts, y, h, dist, ans, total) {
  const n = opts.length, w = (1480 - (n - 1) * 20) / n;
  opts.forEach((o, k) => {
    const x = 60 + k * (w + 20), win = ans != null && (Array.isArray(ans) ? ans.includes(k) : ans === k), dim = ans != null && !win;
    c.globalAlpha = dim ? 0.45 : 1;
    rr(c, x, y, w, h, 26, OPTC[k % 4], '#2b2118', win ? 10 : 5);
    txt(c, SYM[k % 4], x + 44, y + 44, 40, '#fff');
    wrapText(c, o, x + w / 2, y + h / 2 - (dist ? 16 : 0), w - 60, n > 2 ? 40 : 54, '#fff');
    if (dist) { const v = dist[k] || 0; txt(c, v + '명', x + w / 2, y + h - 40, 44, '#fff', 'center', 'rgba(0,0,0,.35)'); if (total) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 20, y + h - 14, (w - 40) * v / total, 8); } }
    c.globalAlpha = 1;
  });
}
function dressedCrowd(c, S, y, hat, face) {
  const ids = Object.keys(S.players).filter(i => S.players[i].c).slice(0, 40), n = ids.length;
  ids.forEach((id, k) => drawChar(c, 60 + (k + 0.5) * (1480 / Math.max(n, 1)), y + (k % 2) * 16 - Math.abs(Math.sin(S.t * 3 + k)) * 6, Math.min(26, 700 / Math.max(n, 1)), S.players[id].c, { hat, face: face || 'smile', cache: true }));   // v4.0: 그려 둔 그림을 붙여 30명도 가볍게(통통 튀는 건 y로)
}

const GAMEDEF = {
  /* ═════ 01 두더지 선착순 ═════
     하: 두더지가 나오면 폰 아무 곳이나 탭 (한 마리씩).
     중: 폰에 구멍 12개(4×3), 두 마리씩 → 큰 화면과 같은 구멍을 탭. 다른 구멍 1초 쉬기. 황금 +20, 💣 폭탄 -5점·2초 쉬기.
     상: 구멍 16개, 두 마리씩 나오고 빨리 숨는다. 💣 폭탄 두더지를 누르면 -5점·2초 쉬기. */
  mole: {
    CFG: [null,
      { cols: 3, rows: 3, up: 2200, gap: [1200, 2200], max: 1, gold: 0, bomb: 0, n: 10, any: true },
      { cols: 4, rows: 3, up: 1450, gap: [350, 1000], max: 2, gold: 0.15, bomb: 0.16, n: 18 },
      { cols: 4, rows: 4, up: 1300, gap: [250, 900], max: 2, gold: 0.12, bomb: 0.22, n: 20 }],
    setup(ctx) {
      const lv = LVOF(ctx), cf = this.CFG[lv], holes = [];
      const fw = cf.cols === 4 ? 250 : 320, fh = cf.cols === 4 ? (cf.rows === 4 ? 140 : 160) : 175, x0 = 800 - (cf.cols - 1) * fw / 2, y0 = cf.cols === 4 ? (cf.rows === 4 ? 345 : 390) : 390;
      for (let r = 0; r < cf.rows; r++) for (let q = 0; q < cf.cols; q++) holes.push([x0 + q * fw, y0 + r * fh]);
      if (cf.any) ctx.ask({ type: 'tap', theme: 'mole', label: '🔨 뿅망치', hint: '두더지가 나오면 화면 아무 곳이나 탭!' });
      else ctx.ask({ type: 'holes', cols: cf.cols, rows: cf.rows, label: '🔨 큰 화면과 같은 구멍을 탭!' });
      ctx.setPub({ ml: { cols: cf.cols, rows: cf.rows, holes, list: [], total: ctx.practice ? 3 : (ctx.opts.n || cf.n), n: 0, lv } });
      return { cf, lv, holes, total: ctx.practice ? 3 : (ctx.opts.n || cf.n), spawned: 0, moles: {}, pts: {}, catches: {}, lock: {}, early: {}, mid: 0 };
    },
    begin(ctx, g) { ctx.setPub({ ph: 'play' }); ctx.after(900, () => this.spawn(ctx, g)); },
    live(g) { return Object.values(g.moles).filter(m => m.st === 'up'); },
    push(ctx, g) {
      const now = ctx.now(), list = Object.values(g.moles).filter(m => m.st === 'up' || now - (m.endAt || now) < 1600).map(m => ({ id: m.id, h: m.h, k: m.k, st: m.st, by: m.by || null, t0: m.upAt, t1: m.endAt || 0 }));
      ctx.setPub({ ml: Object.assign({}, ctx.P().ml, { list, n: g.spawned }) });
    },
    spawn(ctx, g) {
      if (g.spawned >= g.total) { if (!this.live(g).length) ctx.after(1200, () => ctx.done()); return; }
      if (this.live(g).length < g.cf.max) {
        const busy = new Set(this.live(g).map(m => m.h)), free = g.holes.map((_, k) => k).filter(k => !busy.has(k));
        const h = free[(Math.random() * free.length) | 0], r = Math.random();
        const k = g.spawned >= 1 && r < g.cf.bomb ? 'bomb' : r < g.cf.bomb + g.cf.gold ? 'gold' : 'norm';
        const m = { id: ++g.mid, h, k, st: 'up', upAt: ctx.now(), taps: [], early: g.cf.any ? Object.assign({}, g.early) : {} };
        if (k !== 'bomb') g.spawned++;
        g.early = {}; g.moles[m.id] = m; ctx.beep(k === 'gold' ? 1200 : k === 'bomb' ? 300 : 700, 0.06);
        this.push(ctx, g);
        ctx.after(g.cf.up * (k === 'gold' ? 0.8 : 1), () => { if (m.st === 'up') this.hide(ctx, g, m); });
      }
      const [a, b] = g.cf.gap; ctx.after(a + Math.random() * (b - a) + (g.cf.any ? g.cf.up : 0), () => this.spawn(ctx, g));
    },
    hide(ctx, g, m) {   // 숨을 시간: 잡혔으면 잡은 사람, 아니면 도망
      if (m.st !== 'up') return;
      const w = m.k === 'bomb' ? null : Sim2.moleWinner(m.taps, m.upAt, m.upAt + g.cf.up + 300, m.early);
      m.endAt = ctx.now(); g.lastSt = null;
      if (w) {
        const p = m.k === 'gold' ? 20 : 10;
        m.st = 'hit'; m.by = ctx.name(w); g.catches[w] = (g.catches[w] || 0) + 1; g.pts[w] = (g.pts[w] || 0) + p; ctx.score(w, p); ctx.stat(w, 'mole');
        ctx.tell(w, { k: 'msg', b: m.k === 'gold' ? '황금 두더지! 잡았닭!' : '잡았어요! 잡았닭!', s: ctx.practice ? '연습판' : `+${p}점`, c: 'green' }); ctx.beep(990, 0.1);
        const [x, y] = g.holes[m.h]; FX.stars(x, y - 60, m.k === 'gold' ? 14 : 8, m.k === 'gold' ? '#ffd400' : '#fff'); FX.pop(x + 70, y - 90, `+${p}`, m.k === 'gold' ? '#d48a00' : '#e63946', 40);
        [...new Set(m.taps.map(t => t.id))].forEach(id => { if (id !== w) ctx.tell(id, { k: 'msg', b: '먼저 잡혔어요!', s: m.by + '이(가) 먼저', c: 'red' }); });
      } else m.st = m.k === 'bomb' ? 'gone' : 'miss';
      this.push(ctx, g);
    },
    onEv(ctx, g, id, e) {
      if (e.k !== 'tap') return;
      const now = ctx.now();
      if (g.lock[id] > now) return ctx.tell(id, { k: 'msg', b: '잠깐 쉬는 중', s: Math.ceil((g.lock[id] - now) / 1000) + '초 뒤에 다시', c: 'warn' });
      if (g.cf.any) {
        const m = this.live(g)[0];
        if (!m) {
          const prev = Object.values(g.moles).sort((p, q) => (q.endAt || 0) - (p.endAt || 0))[0];
          if (prev && now - (prev.endAt || 0) < 1200) { if (prev.st === 'hit' && !prev.taps.some(t => t.id === id)) ctx.tell(id, { k: 'msg', b: '먼저 잡혔어요!', s: (prev.by || '') + '이(가) 먼저', c: 'red' }); return; }
          if (!g.early[id]) { g.early[id] = 1; ctx.tell(id, { k: 'msg', b: '너무 빨랐어요!', s: '이번 두더지는 못 잡아요', c: 'warn' }); } return;
        }
        if (m.early[id]) return;
        m.taps.push({ id, at: e.at, n: e.n }); if (!m.pend) { m.pend = 1; ctx.after(300, () => this.hide(ctx, g, m)); }
        return;
      }
      const h = e.h | 0, m = this.live(g).find(q => q.h === h);
      if (!m) { g.lock[id] = now + 1000; return ctx.tell(id, { k: 'msg', b: '헛방!', s: '두더지가 없는 구멍이에요 · 1초 쉬기', c: 'red' }); }
      if (m.k === 'bomb') {
        if (m.boomed && m.boomed[id]) return; (m.boomed = m.boomed || {})[id] = 1;
        g.lock[id] = now + 2000; g.pts[id] = (g.pts[id] || 0) - 5; ctx.score(id, -5);
        const [x, y] = g.holes[m.h]; FX.burst(x, y - 40, 14, ['#333', '#ff9f1c', '#ff3b3b']); FX.pop(x, y - 120, '펑! -5', '#333', 34); FX.shake(6);
        return ctx.tell(id, { k: 'msg', b: '펑! 폭탄 두더지', s: ctx.practice ? '연습판' : '-5점 · 2초 쉬기', c: 'red' });
      }
      m.taps.push({ id, at: e.at, n: e.n }); if (!m.pend) { m.pend = 1; ctx.after(250, () => this.hide(ctx, g, m)); }
    },
    bot(ctx, g, id) {
      const L = this.live(g);
      if (g.cf.any) { if (L.length && Math.random() < 0.25) ctx.botEv(id, { k: 'tap' }); else if (!L.length && Math.random() < 0.02) ctx.botEv(id, { k: 'tap' }); return; }
      if (L.length && Math.random() < 0.18) ctx.botEv(id, { k: 'tap', h: Math.random() < 0.7 ? L[0].h : (Math.random() * g.holes.length) | 0 });
    },
    end(ctx, g) { return { type: 'solo', title: '두더지 점수', unit: '점', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.pts[id] || 0 })), o => o.v, true) }; },
    draw(c, S, g) {
      const P = S.pub, ml = P.ml || { holes: [], list: [] }, t = S.t, now = Net.now();
      const sky = c.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#7fd3ff'); sky.addColorStop(1, '#d8f3ff'); c.fillStyle = sky; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = '#ffe45c'; c.beginPath(); c.arc(1460, 90, 60, 0, 7); c.fill(); cloud(c, (t * 15) % 1900 - 150, 200, 30); cloud(c, (t * 10 + 800) % 1900 - 150, 160, 24);
      c.fillStyle = '#8fd46a'; c.beginPath(); c.ellipse(300, 330, 500, 110, 0, Math.PI, 0); c.ellipse(1300, 340, 520, 120, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#7cc95b'; c.fillRect(0, 300, 1600, 600);
      for (let x = 20; x < 1600; x += 60) { c.fillStyle = '#a5672f'; c.fillRect(x, 270, 10, 60); } c.fillStyle = '#c48a4e'; c.fillRect(0, 282, 1600, 10); c.fillRect(0, 306, 1600, 10);
      const cols = ml.cols || 3, rows = ml.rows || 3, fw = cols === 4 ? 250 : 320, fh = cols === 4 ? 140 : 175, hs = cols === 4 ? 0.64 : 0.86;
      for (let k = 0; k < 14; k++) { const x = 90 + k * 110; if (x > 260 && x < 1340) continue; c.fillStyle = '#ff8a1f'; c.beginPath(); c.moveTo(x - 12, 830); c.lineTo(x + 12, 830); c.lineTo(x, 890); c.fill(); c.fillStyle = '#3aa655'; c.beginPath(); c.ellipse(x - 8, 820, 6, 16, -0.4 + Math.sin(t * 2 + k) * 0.1, 0, 7); c.ellipse(x + 8, 820, 6, 16, 0.4 + Math.sin(t * 2 + k) * 0.1, 0, 7); c.fill(); }
      const holes = ml.holes || [];
      if (holes.length) { const x0 = holes[0][0] - fw / 2 - 20, y0 = holes[0][1] - fh / 2 - 40; rr(c, x0, y0 + 10, fw * cols + 40, fh * rows + 70, 50, 'rgba(0,0,0,.18)'); rr(c, x0, y0, fw * cols + 40, fh * rows + 70, 50, '#a5672f', '#6b3d1f', 6); c.fillStyle = 'rgba(255,255,255,.07)'; for (let k = 0; k < 40; k++) { c.beginPath(); c.arc(x0 + ((k * 137) % (fw * cols)), y0 + ((k * 89) % (fh * rows)), 6, 0, 7); c.fill(); } }
      const byHole = {}; (ml.list || []).forEach(m => (byHole[m.h] = m));
      holes.forEach(([x, y], k) => {
        c.save(); c.translate(x, y); c.scale(hs, hs);
        c.fillStyle = '#4a2a12'; c.beginPath(); c.ellipse(0, 40, 110, 34, 0, 0, 7); c.fill();
        if (ml.lv !== 1) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(-118, 30, 22, 0, 7); c.fill(); txt(c, String(k + 1), -118, 32, 28, '#6b3d1f'); }
        const m = byHole[k];
        if (m) {
          const age = (now - m.t0) / 1000, gone = m.st !== 'up', ga = gone ? (now - m.t1) / 1000 : 0;
          let rise = easeBack(Math.min(1, age / 0.18)); if (gone) rise = m.st === 'hit' ? Math.max(0, 1 - Math.max(0, ga - 0.6) / 0.25) : Math.max(0, 1 - ga / 0.25);
          c.save(); c.beginPath(); c.rect(-130, -230, 260, 270); c.clip();
          const yy = 10 + 90 * (1 - rise), col = m.k === 'gold' ? '#ffcc33' : m.k === 'bomb' ? '#3b3b4a' : '#8a5a3c', ln = m.k === 'gold' ? '#a87800' : '#3a2a1a';
          c.fillStyle = col; c.beginPath(); c.ellipse(0, yy - 60, 72, 84, 0, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = ln; c.stroke();
          c.fillStyle = m.k === 'bomb' ? '#5a5a6e' : '#f5c6a5'; c.beginPath(); c.ellipse(0, yy - 40, 42, 32, 0, 0, 7); c.fill();
          for (const d of [-1, 1]) { c.fillStyle = col; c.beginPath(); c.ellipse(d * 58, yy - 4, 22, 14, d * 0.4, 0, 7); c.fill(); c.stroke(); }
          c.fillStyle = '#ff6f91'; c.beginPath(); c.arc(0, yy - 54, 12, 0, 7); c.fill();
          c.fillStyle = '#fff'; c.fillRect(-8, yy - 36, 7, 10); c.fillRect(1, yy - 36, 7, 10);
          if (m.st === 'hit') { txt(c, '✕', -24, yy - 86, 34, ln); txt(c, '✕', 24, yy - 86, 34, ln); for (let n = 0; n < 3; n++) { const a = t * 6 + n * 2.1; txt(c, '★', Math.cos(a) * 60, yy - 150 + Math.sin(a) * 14, 30, '#ffd400', 'center', INK); } }
          else { c.fillStyle = '#111'; c.beginPath(); c.arc(-24, yy - 86, 9, 0, 7); c.arc(24, yy - 86, 9, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-27, yy - 89, 3, 0, 7); c.arc(21, yy - 89, 3, 0, 7); c.fill(); }
          if (m.k === 'bomb') { c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(0, yy - 150, 18, Math.PI, 0); c.fill(); c.stroke(); c.strokeStyle = '#a87800'; c.beginPath(); c.moveTo(0, yy - 168); c.quadraticCurveTo(14, yy - 190, 4, yy - 200); c.stroke(); txt(c, '✸', 4 + Math.sin(t * 30) * 2, yy - 204, 26, '#ff9f1c'); txt(c, '💣', 54, yy - 120, 34); }
          else if (m.k === 'gold') { c.save(); c.translate(0, yy - 60); hat(c, 80, 'crown'); c.restore(); for (let n = 0; n < 2; n++) txt(c, '✦', Math.sin(t * 7 + n * 3) * 70, yy - 100 + Math.cos(t * 5 + n) * 30, 26, '#fff7c2'); }
          else { c.fillStyle = '#ffd400'; c.beginPath(); c.arc(0, yy - 100, 64, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = ln; c.lineWidth = 5; c.stroke(); c.fillStyle = '#fff6b0'; c.beginPath(); c.arc(0, yy - 150, 10, 0, 7); c.fill(); c.stroke(); }
          c.restore();
          if (m.st === 'hit' && ga < 0.6) {   // 뿅망치
            const sw = Math.min(1, ga / 0.12);
            c.save(); c.translate(70, -150); c.rotate(-1.2 + sw * 1.2); rr(c, -8, 0, 16, 120, 6, '#c98b52', INK, 4); rr(c, -60, -30, 120, 56, 22, '#ff5a5f', INK, 5); rr(c, -60, -30, 22, 56, [22, 0, 0, 22], '#ffd400', INK, 4); c.restore();
          }
          if (m.st === 'hit' && m.by) pill(c, m.by, 0, -230 + Math.max(0, 0.3 - ga) * 60, 26, '#fff', '#e63946');
          if (m.st === 'miss' && ga < 0.6) txt(c, '쏙!', 0, -60 - ga * 60, 36, '#fff', 'center', INK);
        }
        c.fillStyle = '#6b3d1f'; c.beginPath(); c.ellipse(0, 50, 120, 26, 0, 0, Math.PI); c.fill();
        c.restore();
      });
      card(c, 60, 24, 1220, 120, 28);
      const last = (ml.list || []).filter(m => m.st !== 'up').sort((a, b) => b.t1 - a.t1)[0];
      if (last && now - last.t1 < 1500) txt(c, last.st === 'hit' ? `잡았닭! ${last.by}` : last.k === 'bomb' ? '폭탄 두더지가 들어갔어요' : '두더지가 도망갔어요!', 670, 84, 56, last.st === 'hit' ? '#e63946' : '#888');
      else txt(c, P.ph === 'play' ? (ml.lv === 1 ? '두더지가 나오면 폰을 탭!' : '두더지가 나온 구멍 번호를 폰에서 탭!') : '당근밭 두더지 선착순', 670, 84, 52, '#222');
      pill(c, `${Math.min(ml.n || 0, ml.total || 0)} / ${ml.total || ''}마리`, 1440, 64, 34, '#fff');
      lvBadge(c, ml.lv, 1580, 120, 24);
      if (g) { const top = Object.keys(g.pts).sort((a, b) => g.pts[b] - g.pts[a]).slice(0, 5); if (top.length) { card(c, 1330, 330, 250, 60 + top.length * 48, 20, 'rgba(255,255,255,.95)', 4, 6); txt(c, '두더지 점수', 1455, 360, 26, '#e63946'); } top.forEach((id, k) => txt(c, `${k + 1}. ${nameOf(S.players[id])} ${g.pts[id]}점`, 1350, 405 + k * 48, 26, '#222', 'left')); }
    }
  },

  /* ═════ 02 우리 반 박자 맞추기 ═════ */
  beat: {
    setup(ctx) { return { R: ctx.practice ? 1 : (ctx.opts.n || 5), r: 0, rec: [] }; },
    begin(ctx, g) { ctx.setPub({ ph: 'play' }); this.round(ctx, g); },
    round(ctx, g) {
      if (g.r >= g.R) return ctx.done();
      g.r++; g.press = {};
      const lv = LVOF(ctx), k = g.r - 1;
      const dur = lv === 1 ? Math.max(2400, 3800 - k * 300) : lv === 3 ? Math.max(1300, 2800 - k * 350) : Math.max(1600, 3200 - k * 350);
      const w = lv === 1 ? Math.max(0.13, 0.2 - k * 0.015) : lv === 3 ? Math.max(0.06, 0.11 - k * 0.012) : Math.max(0.07, 0.15 - k * 0.02);
      const a = 0.42 + Math.random() * (0.88 - 0.42 - w);
      g.cur = { t0: ctx.now() + 2000, dur, zone: [+a.toFixed(3), +(a + w).toFixed(3)], r: g.r, R: g.R, st: 'run', hide: lv === 3 ? [+(a - 0.14).toFixed(3), +(a + w + 0.04).toFixed(3)] : null };
      ctx.ask({ type: 'tap', theme: 'beat', label: '🔔 커다란 종', hint: '큰 화면의 바늘이 노란 구간에 오면 한 번만 탭!', once: true });
      ctx.setPub({ beat: g.cur });
      ctx.after(2000 + dur + 700, () => {
        const ids = ctx.active(); let ok = 0;
        ids.forEach(id => {
          const ct = g.press[id], hit = ct != null && Sim2.beatHit(g.cur.t0, g.cur.dur, g.cur.zone, ct);
          if (hit) ok++;
          ctx.tell(id, hit ? { k: 'msg', b: '딩동! 성공', s: '우리 반 기록에 +1', c: 'green' } : { k: 'msg', b: ct == null ? '안 눌렀어요' : '아쉬워요', s: ct == null ? '' : (Sim2.beatPos(g.cur.t0, g.cur.dur, ct) < g.cur.zone[0] ? '조금 빨랐어요' : '조금 늦었어요'), c: 'red' });
        });
        g.rec.push({ ok, of: ids.length }); g.cur = Object.assign({}, g.cur, { st: 'done', ok, of: ids.length });
        ctx.setPub({ beat: g.cur }); ctx.beep(ok * 2 >= ids.length ? 990 : 300, 0.2);
        ctx.after(3000, () => this.round(ctx, g));
      });
    },
    onEv(ctx, g, id, e) { if (e.k === 'tap' && g.cur && g.cur.st === 'run' && g.press[id] == null) { g.press[id] = e.ct; ctx.tell(id, { k: 'msg', b: '눌렀어요!', s: '결과를 기다려요', c: '' }); } },
    bot(ctx, g, id) { if (g.cur && g.cur.st === 'run' && g.press[id] == null) { const p = Sim2.beatPos(g.cur.t0, g.cur.dur, ctx.now()); if (p > g.cur.zone[0] - 0.08 && Math.random() < 0.35) ctx.botEv(id, { k: 'tap' }); } },
    end(ctx, g) {
      const ok = g.rec.reduce((a, b) => a + b.ok, 0), of = g.rec.reduce((a, b) => a + b.of, 0);
      return { type: 'class', title: '우리 반 박자 기록', big: `${of}번 중 ${ok}번 성공`, lines: g.rec.map((r, k) => `${k + 1}라운드 · ${r.of}명 중 ${r.ok}명 성공`) };
    },
    draw(c, S, g, ctx) {
      const b = S.pub.beat, t = S.t;
      sky(c, '#ffe3a8', '#c7e9a0'); c.fillStyle = '#c28a4e'; c.fillRect(640, 120, 320, 520); c.beginPath(); c.moveTo(600, 120); c.lineTo(800, 10); c.lineTo(1000, 120); c.fillStyle = '#8b3a2b'; c.fill();
      for (let k = 0; k < 6; k++) { c.fillStyle = `hsl(${k * 60} 70% 70%)`; c.fillRect(80 + k * 90, 470 - (k % 3) * 40, 70, 170 + (k % 3) * 40); c.fillRect(1100 + k * 80, 480 - (k % 2) * 50, 60, 160 + (k % 2) * 50); }
      const cx = 800, cy = 560, R = 420;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, R, Math.PI, 0); c.closePath(); c.fill(); c.lineWidth = 10; c.strokeStyle = '#2b2118'; c.stroke();
      if (b) {
        const ang = p => Math.PI + p * Math.PI;
        c.fillStyle = '#ffd400'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R - 8, ang(b.zone[0]), ang(b.zone[1])); c.closePath(); c.fill();
        txt(c, '여기!', cx + Math.cos(ang((b.zone[0] + b.zone[1]) / 2)) * (R + 40), cy + Math.sin(ang((b.zone[0] + b.zone[1]) / 2)) * (R + 40), 36, '#e63946', 'center', '#fff');
        for (let k = 0; k <= 10; k++) { const a = ang(k / 10); c.strokeStyle = '#2b2118'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 30), cy + Math.sin(a) * (R - 30)); c.lineTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8)); c.stroke(); }
        const p = Math.max(0, Math.min(1, (Net.now() - b.t0) / b.dur)), a = ang(b.st === 'run' ? p : 1);
        const hid = b.hide && b.st === 'run' && p >= b.hide[0] && p <= b.hide[1];
        if (!hid) { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + 6, cy + 6); c.lineTo(cx + 6 + Math.cos(a) * (R - 40), cy + 6 + Math.sin(a) * (R - 40)); c.stroke(); c.strokeStyle = '#e63946'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (R - 40), cy + Math.sin(a) * (R - 40)); c.stroke(); c.lineCap = 'butt'; }
        if (b.hide && b.st === 'run' && p > b.hide[0] - 0.08 && p < b.hide[1] + 0.08) { const al = Math.min(1, Math.min(p - b.hide[0] + 0.08, b.hide[1] + 0.08 - p) / 0.08); c.globalAlpha = al; const mid = ang((b.hide[0] + b.hide[1]) / 2); for (let n = 0; n < 4; n++) cloud(c, cx + Math.cos(mid) * (R * 0.55) + (n - 1.5) * 70, cy + Math.sin(mid) * (R * 0.55) + Math.sin(n * 2) * 30, 70, '#f4f7ff'); c.globalAlpha = 1; }
        c.fillStyle = '#2b2118'; c.beginPath(); c.arc(cx, cy, 26, 0, 7); c.fill();
        rr(c, 260, 650, 1080, 200, 30, '#fff', '#2b2118', 6);
        if (b.st === 'done') { txt(c, `${b.of}명 중 ${b.ok}명 성공`, 800, 730, 90, '#e63946'); txt(c, `${b.r} / ${b.R} 라운드`, 800, 812, 34, '#888'); }
        else txt(c, Net.now() < b.t0 ? `${b.r}라운드 준비… 바늘을 보세요` : '노란 구간에서 한 번만 탭!', 800, 750, 58, '#222');
      } else { rr(c, 260, 650, 1080, 200, 30, '#fff', '#2b2118', 6); txt(c, '시계탑 마을 박자 맞추기', 800, 750, 58, '#222'); }
      lvBadge(c, S.pub.lv, 1580, 40, 26);
      if (S.pub.ph === 'play') dressedCrowd(c, S, 600, 'band');
    }
  },

  /* ═════ 03 공통 취향 맞추기 ═════ */
  taste: {
    setup(ctx) { return { qs: ctx.pool('taste', ctx.practice ? 1 : (ctx.opts.n || 5)), i: -1, tot: {} }; },
    begin(ctx, g) { this.q(ctx, g); },
    q(ctx, g) {
      g.i++; if (g.i >= g.qs.length) return ctx.done();
      const q = g.qs[g.i], T = [0, 15000, 12000, 8000][LVOF(ctx)]; g.votes = {}; g.until = ctx.now() + T; g.open = true; g.T = T;
      ctx.ask({ type: 'choice', opts: [q.a, q.b], label: '두 가게 중 하나에 줄 서기', change: true });
      ctx.setPub({ ph: 'play', tq: { a: q.a, b: q.b, n: g.i + 1, total: g.qs.length, until: g.until, T: T / 1000 }, tres: null, can: null });
      ctx.after(T, () => this.close(ctx, g));
    },
    close(ctx, g) {
      g.open = false; ctx.askClose();
      const r = Sim2.tasteScore(g.votes);
      r.winners.forEach(id => { ctx.score(id, 10); g.tot[id] = (g.tot[id] || 0) + 10; });
      ctx.active().forEach(id => ctx.tell(id, g.votes[id] == null ? { k: 'msg', b: '투표를 안 했어요', s: '0점', c: '' } : r.winners.includes(id) ? { k: 'msg', b: '우리 반 취향 적중!', s: ctx.practice ? '연습판' : '+10점', c: 'green' } : { k: 'msg', b: '소수 취향이네요', s: '0점', c: 'red' }));
      ctx.setPub({ ph: 'reveal', tres: { n: r.n, win: r.win }, can: 'next', canLabel: g.i + 1 < g.qs.length ? '다음 질문' : '결과 보기' });
    },
    cmd(ctx, g, m) { if (m.t === 'next' && ctx.P().ph === 'reveal') { this.q(ctx, g); return true; } if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } },
    onEv(ctx, g, id, e) { if (e.k === 'ans' && g.open && e.q === ctx.P().ask.key && (e.v === 0 || e.v === 1)) g.votes[id] = e.v; },
    bot(ctx, g, id) { if (g.open && g.votes[id] == null && Math.random() < 0.3) ctx.botEv(id, { k: 'ans', v: Math.random() < 0.6 ? 0 : 1 }); },
    end(ctx, g) { return { type: 'solo', title: '취향 적중 점수', unit: '점', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.tot[id] || 0 })), o => o.v, true) }; },
    draw(c, S, g, ctx) {
      const P = S.pub, q = P.tq;
      sky(c, '#2a1f5c', '#3b2a1a'); for (let k = 0; k < 30; k++) { c.fillStyle = `hsl(${k * 37} 90% 65%)`; c.beginPath(); c.arc(30 + k * 53, 30 + Math.sin(k) * 10, 12, 0, 7); c.fill(); }
      if (!q) { head(c, '야시장 먹자골목 · 우리 반 공통 취향 맞추기'); return; }
      head(c, `${q.a}  vs  ${q.b}`, `질문 ${q.n} / ${q.total}`);
      [q.a, q.b].forEach((o, k) => {
        const x = k ? 860 : 80, R = P.tres, win = R && R.win.includes(k);
        rr(c, x, 220, 660, 120, 20, k ? '#3d8bff' : '#ff5a5f', '#2b2118', 6); txt(c, (k ? '● ' : '▲ ') + o, x + 330, 280, 50, '#fff');
        c.fillStyle = '#b5651d'; c.fillRect(x + 40, 340, 580, 30); c.fillStyle = '#fff1cf'; c.fillRect(x + 20, 370, 620, 300);
        c.strokeStyle = '#2b2118'; c.lineWidth = 6; c.strokeRect(x + 20, 370, 620, 300);
        if (R) { txt(c, R.n[k] + '명', x + 330, 520, 130, win ? '#e63946' : '#888'); if (win) txt(c, R.win.length === 2 ? '동점! 모두 +10' : '다수 취향! +10', x + 330, 630, 44, '#27b56a'); }
        else txt(c, '?', x + 330, 520, 160, '#c9b18a');
      });
      if (!P.tres) timer(c, 1440, 100, secs({ now: Net.now }, q.until), q.T || 12);
      dressedCrowd(c, S, 780, null);
    }
  },

  /* ═════ 04 선생님 퀴즈 ═════ */
  tquiz: {
    setup(ctx) {
      const pick = (Array.isArray(ctx.opts.tqPick) ? ctx.opts.tqPick : []).filter(q => q && typeof q.q === 'string' && Array.isArray(q.o) && q.o.length >= 2 && q.o.length <= 4).slice(0, 30);
      return { qs: ctx.practice ? (pick.length ? pick.slice(0, 1) : ctx.pool('tq', 1)) : pick.length ? pick : ctx.pool('tq', ctx.opts.n || 5), i: -1, tot: {} };
    },
    begin(ctx, g) { this.q(ctx, g); },
    q(ctx, g) {
      g.i++; if (g.i >= g.qs.length) return ctx.done();
      const q = g.qs[g.i]; g.ans = (q.a === 0 || q.a > 0) ? +q.a : null; g.votes = {}; g.open = false;
      ctx.setPub({ ph: g.ans == null ? 'teacher' : 'play', tqz: { q: q.q, o: q.o, n: g.i + 1, total: g.qs.length }, dist: null, ans: null, can: null });
      ctx.priv({ need: g.ans == null ? 'tans' : null, q: q.q, o: q.o });
      ctx.ask({ type: 'wait', label: '선생님이 답을 고르는 중이에요' });
      if (g.ans != null) this.open(ctx, g);
    },
    open(ctx, g) {
      const q = g.qs[g.i], T = [0, 20000, 15000, 10000][LVOF(ctx)]; g.open = true; g.until = ctx.now() + T;
      ctx.priv({ need: null, q: q.q, o: q.o, picked: true });
      ctx.ask({ type: 'choice', opts: q.o, label: '선생님의 답을 예상해요', change: true });
      ctx.setPub({ ph: 'play', until: g.until, udur: T / 1000 });
      ctx.after(T, () => this.close(ctx, g));
    },
    close(ctx, g) { if (!g.open) return; g.open = false; ctx.askClose(); ctx.setPub({ ph: 'closed', can: 'reveal', canLabel: '선생님 답 공개' }); },
    reveal(ctx, g) {
      const q = g.qs[g.i], dist = q.o.map(() => 0);
      for (const id in g.votes) dist[g.votes[id]]++;
      ctx.active().forEach(id => { const hit = g.votes[id] === g.ans; if (hit) { ctx.score(id, 10); g.tot[id] = (g.tot[id] || 0) + 10; } ctx.tell(id, g.votes[id] == null ? { k: 'msg', b: '고르지 않았어요', s: '', c: '' } : hit ? { k: 'msg', b: '선생님 마음을 읽었어요!', s: ctx.practice ? '연습판' : '+10점', c: 'green' } : { k: 'msg', b: '선생님 답은 ' + q.o[g.ans], s: '0점', c: 'red' }); });
      ctx.setPub({ ph: 'reveal', dist, ans: g.ans, can: 'next', canLabel: g.i + 1 < g.qs.length ? '다음 문제' : '결과 보기' });
    },
    cmd(ctx, g, m) {
      const P = ctx.P();
      if (m.t === 'tans' && P.ph === 'teacher' && m.v >= 0 && m.v < 4) { g.ans = m.v; this.open(ctx, g); return true; }
      if (m.t === 'close' && g.open) { this.close(ctx, g); return true; }
      if (m.t === 'reveal' && P.ph === 'closed') { this.reveal(ctx, g); return true; }
      if (m.t === 'next' && P.ph === 'reveal') { this.q(ctx, g); return true; }
    },
    onEv(ctx, g, id, e) { if (e.k === 'ans' && g.open && e.q === ctx.P().ask.key && e.v >= 0 && e.v < 4) g.votes[id] = e.v; },
    bot(ctx, g, id) { if (g.open && g.votes[id] == null && Math.random() < 0.3) ctx.botEv(id, { k: 'ans', v: (Math.random() * 4) | 0 }); },
    end(ctx, g) { return { type: 'solo', title: '선생님 마음 읽기 점수', unit: '점', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.tot[id] || 0 })), o => o.v, true) }; },
    draw(c, S) {
      const P = S.pub, q = P.tqz, t = S.t;
      sky(c, '#3b1d6e', '#2b2118'); for (let k = 0; k < 7; k++) { c.fillStyle = `hsla(${k * 50},100%,70%,.25)`; c.beginPath(); c.moveTo(100 + k * 230, 0); c.lineTo(40 + k * 230 + Math.sin(t + k) * 80, 900); c.lineTo(200 + k * 230 + Math.sin(t + k) * 80, 900); c.fill(); }
      if (!q) { head(c, '퀴즈쇼 스튜디오 · 선생님 퀴즈'); return; }
      head(c, q.q, `문제 ${q.n} / ${q.total}`);
      drawChar(c, 800, 330, 70, 7, { hat: 'party', face: P.ph === 'reveal' ? 'laugh' : 'smile', bob: -Math.abs(Math.sin(t * 2)) * 8, name: '선생님' });
      if (P.ph === 'teacher') { rr(c, 360, 450, 880, 110, 30, '#ffd400', '#2b2118', 6); txt(c, '선생님이 몰래 답을 고르는 중…', 800, 505, 48, '#2b2118'); }
      else if (P.ph === 'play') timer(c, 1440, 100, Math.max(0, (P.until - Net.now()) / 1000), P.udur || 15);
      choiceTiles(c, q.o, 590, 270, P.dist, P.ph === 'reveal' ? P.ans : null, P.dist ? P.dist.reduce((a, b) => a + b, 0) : 0);
      if (P.ph === 'closed') txt(c, '마감! 선생님의 답은?', 800, 540, 44, '#fff', 'center', '#2b2118');
    }
  },

  /* ═════ 05 기억력 구조대 ═════ */
  memory: {
    setup(ctx) { return { R: ctx.practice ? 1 : (ctx.opts.n || 4), r: 0, tot: {} }; },
    begin(ctx, g) { this.round(ctx, g); },
    round(ctx, g) {
      if (g.r >= g.R) return ctx.done();
      g.r++; g.votes = {};
      const lv = LVOF(ctx), [cols, rows, show] = [null, [3, 3, 10000], [4, 3, 10000], [4, 4, 10000]][lv], N = cols * rows;
      const items = shuffle(STORE_ITEMS).slice(0, N), kind = lv === 3 ? (g.r % 3 ? 'where' : 'what') : g.r % 2 ? 'what' : 'where';
      const corners = [0, cols - 1, N - cols, N - 1], cell = kind === 'what' ? (lv === 3 ? (Math.random() * N) | 0 : corners[(Math.random() * 4) | 0]) : (Math.random() * N) | 0;
      const CN = { [corners[0]]: '맨 왼쪽 위', [corners[1]]: '맨 오른쪽 위', [corners[2]]: '맨 왼쪽 아래', [corners[3]]: '맨 오른쪽 아래' };
      const pos = i => { const row = (i / cols) | 0, col = i % cols; return CN[i] || `위에서 ${row + 1}번째 줄, 왼쪽에서 ${col + 1}번째 칸`; };
      g.cols = cols; g.rows = rows;
      let q, opts, ans;
      if (kind === 'what') { const wrong = shuffle(items.filter((_, i) => i !== cell)).slice(0, 3); opts = shuffle([items[cell], ...wrong]); ans = opts.indexOf(items[cell]); q = `${pos(cell)}에는 무엇이 있었나요?`; }
      else { ans = cell; q = `${items[cell][1]}(${items[cell][0]})은(는) 어디에 있었나요?`; }
      g.cur = { items, kind, cell, ans, q, opts };
      ctx.ask({ type: 'wait', label: '큰 화면의 진열대를 잘 기억해요' });
      g.showUntil = ctx.now() + show;
      ctx.setPub({ ph: 'show', mem: { items, r: g.r, R: g.R, until: g.showUntil, cols, rows, sd: show / 1000 }, memq: null, memans: null, can: null });
      ctx.after(show, () => {
        g.open = true; g.until = ctx.now() + 12000;
        ctx.ask(kind === 'what' ? { type: 'choice', opts: opts.map(o => o[0] + ' ' + o[1]), label: q, change: true } : { type: 'grid', cols, rows, label: q, change: true });
        ctx.setPub({ ph: 'play', memq: { q, until: g.until }, mem: { items: null, r: g.r, R: g.R, cols, rows } });
        ctx.after(12000, () => this.close(ctx, g));
      });
    },
    close(ctx, g) {
      if (!g.open) return; g.open = false; ctx.askClose();
      let ok = 0;
      ctx.active().forEach(id => { const hit = g.votes[id] === g.cur.ans; if (hit) { ok++; ctx.score(id, 10); g.tot[id] = (g.tot[id] || 0) + 10; } ctx.tell(id, hit ? { k: 'msg', b: '정답! 기억력 최고', s: ctx.practice ? '연습판' : '+10점', c: 'green' } : { k: 'msg', b: g.votes[id] == null ? '답하지 않았어요' : '아쉬워요', s: '큰 화면에서 정답을 확인해요', c: 'red' }); });
      ctx.setPub({ ph: 'reveal', mem: { items: g.cur.items, r: g.r, R: g.R, cols: g.cols, rows: g.rows }, memans: { cell: g.cur.kind === 'what' ? g.cur.cell : g.cur.ans, ok, of: ctx.active().length }, can: 'next', canLabel: g.r < g.R ? '다음 문제' : '결과 보기' });
    },
    cmd(ctx, g, m) { if (m.t === 'next' && ctx.P().ph === 'reveal') { this.round(ctx, g); return true; } if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } },
    onEv(ctx, g, id, e) { if (e.k === 'ans' && g.open && e.q === ctx.P().ask.key) g.votes[id] = e.v; },
    bot(ctx, g, id) { if (g.open && g.votes[id] == null && Math.random() < 0.3) ctx.botEv(id, { k: 'ans', v: Math.random() < 0.6 ? g.cur.ans : (Math.random() * (g.cur.kind === 'what' ? 4 : g.cols * g.rows)) | 0 }); },
    end(ctx, g) { return { type: 'solo', title: '기억력 점수', unit: '점', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.tot[id] || 0 })), o => o.v, true) }; },
    draw(c, S) {
      const P = S.pub, m = P.mem, t = S.t;
      sky(c, '#e8f7ff', '#d6d6d6'); c.fillStyle = '#27b56a'; c.fillRect(0, 0, 1600, 16); c.fillStyle = '#ff8a1f'; c.fillRect(0, 16, 1600, 16);
      if (P.memq) head(c, P.memq.q, `문제 ${m.r} / ${m.R}`); else head(c, m ? (m.items ? (P.ph === 'reveal' ? '정답 공개! 원래 진열대' : '잘 기억해요! 곧 셔터가 내려가요') : '') : '편의점 기억력 구조대', m ? `문제 ${m.r} / ${m.R}` : null);
      const cols = (m && m.cols) || 4, rows = (m && m.rows) || 3, cw = cols === 3 ? 300 : 270, ch = rows === 4 ? 160 : 210, x0 = 800 - cols * cw / 2, y0 = 210, sc = ch / 210;
      for (let row = 0; row < rows; row++) { c.fillStyle = '#b5651d'; c.fillRect(x0 - 20, y0 + row * ch + ch - 22, cw * cols + 40, 22); }
      for (let i = 0; i < cols * rows; i++) {
        const row = (i / cols) | 0, col = i % cols, x = x0 + col * cw, y = y0 + row * ch;
        rr(c, x + 10, y + 6, cw - 20, ch - 34, 18, '#fff', '#2b2118', 4);
        if (m && m.items) { txt(c, m.items[i][0], x + cw / 2, y + 80 * sc, 90 * sc); txt(c, m.items[i][1], x + cw / 2, y + 150 * sc, 26, '#555'); }
        else { for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#9aa3ad' : '#b9c1ca'; c.fillRect(x + 12, y + 8 + k * 26 * sc, cw - 24, 26 * sc); } }
        txt(c, String(i + 1), x + 30, y + 30, 22, '#999');
        if (P.memans && P.memans.cell === i) { c.lineWidth = 12; c.strokeStyle = '#e63946'; c.strokeRect(x + 4, y, cw - 8, ch - 22); }
      }
      if (P.ph === 'show' && m && m.until) timer(c, 1440, 100, Math.max(0, (m.until - Net.now()) / 1000), m.sd || 6);
      lvBadge(c, P.lv, 1580, 220, 24);
      if (P.ph === 'play' && P.memq) timer(c, 1440, 100, Math.max(0, (P.memq.until - Net.now()) / 1000), 12);
      if (P.memans) { rr(c, 1330, 360, 250, 130, 24, '#fff', '#2b2118', 5); txt(c, `${P.memans.of}명 중`, 1455, 400, 34, '#222'); txt(c, `${P.memans.ok}명 정답`, 1455, 450, 40, '#e63946'); }
    }
  },

  /* ═════ 07 사진 확대 탐정 ═════ */
  zoom: {
    setup(ctx) {
      // 기본 문제는 실제 사진(Unsplash 무료 사진). 고른 난이도 사진이 먼저 나온다. 연습판은 가벼운 그림 한 장
      const mine = ctx.photos('zoom'), lv = LVOF(ctx);
      // v4.1: 사진 9장 전체에서 무작위(예전에는 고른 난이도의 3장만 먼저 나와서 같은 사진이 되풀이됐다). 난이도는 확대 정도로만 정한다
      const ZW = [null, [0.1, 0.35, 1], [0.08, 0.3, 1], [0.07, 0.28, 1]][lv];
      const defs = ctx.practice ? shuffle(ART.ZOOM.map((z, k) => Object.assign({ def: k }, z))) : shuffle(ZOOM_PHOTOS).sort((a, b) => (ZOOM_SEEN[a.photo] || 0) - (ZOOM_SEEN[b.photo] || 0)).map(p => Object.assign({}, p, { w: ZW }));   // 이번 행사에서 덜 나온 사진부터
      let list = ctx.opts.src === 'mine' && mine.length ? mine : ctx.opts.src === 'mix' ? shuffle(defs.slice(0, 6).concat(mine)) : defs;
      list = list.slice(0, ctx.practice ? 1 : (ctx.opts.n || 3));
      list.forEach(p => { if (p.photo) ZOOM_SEEN[p.photo] = (ZOOM_SEEN[p.photo] || 0) + 1; });
      return { list, i: -1, tot: {}, cv: document.createElement('canvas') };
    },
    begin(ctx, g) { this.item(ctx, g); },
    async item(ctx, g) {
      g.i++; if (g.i >= g.list.length) return ctx.done();
      const it = g.list[g.i]; g.cv.width = 1600; g.cv.height = 900; const c = g.cv.getContext('2d');
      if (it.photo) { const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = it.photo; }); if (img) ART.cover(c, img); else { c.fillStyle = '#333'; c.fillRect(0, 0, 1600, 900); } }
      else if (it.draw) it.draw(c); else { const img = await ctx.loadImg(it.id); if (img) ART.cover(c, img); else { c.fillStyle = '#333'; c.fillRect(0, 0, 1600, 900); } }
      g.done = {}; g.stage = 0; this.stage(ctx, g);
    },
    stage(ctx, g) {
      g.stage++; g.sub = {};
      const it = g.list[g.i], pts = [30, 20, 10][g.stage - 1], lv = LVOF(ctx), T = [0, 20000, 15000, 12000][lv];
      g.open = true; g.until = ctx.now() + T;
      ctx.ask({ type: 'text', label: `단서 ${g.stage} · 맞히면 ${pts}점`, ph: '정답을 적어요', skip: Object.keys(g.done) });
      ctx.setPub({ ph: 'play', zm: { i: g.i + 1, n: g.list.length, stage: g.stage, pts, until: g.until, T: T / 1000, f: [0, 1.6, 1, 0.7][lv], right: Object.keys(g.done).length }, can: 'close', canLabel: '이 단서 마감' });
      clearTimeout(g.tm); g.tm = ctx.after(T, () => this.closeStage(ctx, g));
    },
    closeStage(ctx, g) {
      if (!g.open) return; g.open = false; ctx.askClose();
      const it = g.list[g.i], ans = [it.ans].concat(it.alts || []).map(Sim2.norm), pts = [30, 20, 10][g.stage - 1];
      for (const id in g.sub) {
        if (g.done[id]) continue;
        if (ans.includes(Sim2.norm(g.sub[id]))) { g.done[id] = g.stage; ctx.score(id, pts); g.tot[id] = (g.tot[id] || 0) + pts; ctx.tell(id, { k: 'msg', b: '정답! 명탐정', s: ctx.practice ? '연습판' : `+${pts}점`, c: 'green' }); }
        else ctx.tell(id, { k: 'msg', b: '아니에요', s: g.stage < 3 ? '다음 단서에서 다시 도전!' : '', c: 'red' });
      }
      if (g.stage < 3) { ctx.setPub({ zm: Object.assign({}, ctx.P().zm, { right: Object.keys(g.done).length }) }); ctx.after(1500, () => this.stage(ctx, g)); }
      else { ctx.setPub({ ph: 'reveal', zm: Object.assign({}, ctx.P().zm, { ans: it.ans, right: Object.keys(g.done).length }), can: 'next', canLabel: g.i + 1 < g.list.length ? '다음 사진' : '결과 보기' }); }
    },
    cmd(ctx, g, m) { if (m.t === 'close' && g.open) { this.closeStage(ctx, g); return true; } if (m.t === 'next' && ctx.P().ph === 'reveal') { this.item(ctx, g); return true; } },
    onEv(ctx, g, id, e) { if (e.k === 'ans' && g.open && e.q === ctx.P().ask.key && g.sub[id] == null && !g.done[id]) { g.sub[id] = String(e.v || '').slice(0, 30); ctx.tell(id, { k: 'msg', b: '제출했어요', s: '단서가 끝나면 채점해요', c: '' }); } },
    bot(ctx, g, id) { if (g.open && g.sub[id] == null && !g.done[id] && Math.random() < 0.15) ctx.botEv(id, { k: 'ans', v: Math.random() < 0.3 * g.stage ? g.list[g.i].ans : '모르겠다' }); },
    end(ctx, g) { return { type: 'solo', title: '명탐정 점수', unit: '점', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.tot[id] || 0 })), o => o.v, true) }; },
    draw(c, S, g) {
      const P = S.pub, z = P.zm;
      c.fillStyle = '#4b3621'; c.fillRect(0, 0, 1600, 900); c.fillStyle = '#5d4329'; for (let x = 0; x < 1600; x += 80) c.fillRect(x, 0, 40, 900);
      if (!z || !g) { head(c, '탐정 사무소 · 사진 확대 탐정'); return; }
      const it = g.list[g.i]; if (!it) return; const full = P.ph === 'reveal';
      const f = z.f || 1, wf = full ? 1 : Math.min(1, it.w[z.stage - 1] * (z.stage === 1 ? f : z.stage === 2 ? Math.sqrt(f) : 1)), vw = 1600 * wf, vh = vw * 9 / 16;
      let sx = it.cx - vw / 2, sy = it.cy - vh / 2; sx = Math.max(0, Math.min(1600 - vw, sx)); sy = Math.max(0, Math.min(900 - vh, sy));
      const bx = 230, by = 190, bw = 1140, bh = 641;
      rr(c, bx - 18, by - 18, bw + 36, bh + 36, 30, '#2b2118');
      c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, 20); c.clip(); c.drawImage(g.cv, sx, sy, vw, vh, bx, by, bw, bh); c.restore();
      rr(c, 60, 24, 1220, 140, 28, '#fff', '#2b2118', 6);
      if (full) { txt(c, `정답은 「${z.ans}」`, 670, 94, 66, '#e63946'); }
      else { txt(c, `단서 ${z.stage} / 3 · 지금 맞히면 ${z.pts}점`, 670, 70, 44, '#222'); txt(c, `사진 ${z.i} / ${z.n} · 무엇일까요? 폰에 적어요`, 670, 128, 30, '#888'); }
      if (!full) timer(c, 1440, 100, Math.max(0, (z.until - Net.now()) / 1000), z.T || 15);
      txt(c, `지금까지 ${z.right}명 정답`, 1490, 860, 30, '#fff', 'right', '#2b2118');
      drawChar(c, 120, 780, 60, 23, { hat: 'explorer', face: full ? 'laugh' : 'smile' }); txt(c, '🔍', 190, 720, 70);
    }
  },

  /* ═════ 08 마음속으로 초 세기 — 깜깜한 동굴 ═════
     "준비!!!"(4초) → "시작!!!" 신호부터 마음속으로 센다. 1판 10초 → 2판 13초 → 3판 15초.
     화면에는 시간을 짐작할 수 있는 움직임(캐릭터 줄, 진행 막대)을 두지 않는다. */
  ten: {
    SECS: [10, 13, 15],
    READY: 4000,
    setup(ctx) { return { R: ctx.practice ? 1 : (ctx.opts.n || 3), r: 0, best: {}, recs: {} }; },
    begin(ctx, g) { this.round(ctx, g); },
    round(ctx, g) {
      if (g.r >= g.R) return ctx.done();
      g.r++; g.press = {}; g.t0 = ctx.now() + this.READY; g.open = true;
      g.sec = this.SECS[Math.min(g.r, this.SECS.length) - 1];
      const lv = LVOF(ctx), fl = [];
      if (lv === 3) for (let k = 0; k < 7; k++) { const at = 1300 + Math.random() * (g.sec * 1000 + 500); fl.push(Math.round(at)); ctx.after(this.READY + at, () => { if (g.open) ctx.beep(300 + Math.random() * 700, 0.09, 'triangle'); }); }
      ctx.ask({ type: 'tap', theme: 'ten', label: `🔦 손전등 스위치 · ${g.sec}초`, hint: `"시작!!!"이 나오면 마음속으로 ${g.sec}초를 세고 한 번 탭!`, once: true });
      ctx.setPub({ ph: 'play', ten: { t0: g.t0, r: g.r, R: g.R, sec: g.sec, rows: null, lv, fl }, can: 'close', canLabel: '지금 마감' });
      ctx.after(this.READY, () => ctx.beep(880, 0.35));
      clearTimeout(g.tm); g.tm = ctx.after(this.READY + (g.sec + 10) * 1000, () => this.close(ctx, g));
    },
    close(ctx, g) {
      if (!g.open) return; g.open = false; clearTimeout(g.tm);
      const rows = Sim2.tenGrade(g.t0, g.press, g.sec);
      rows.forEach(r => {
        const prev = g.best[r.id]; if (!prev || r.diff < prev.diff) g.best[r.id] = Object.assign({ sec: g.sec }, r);
        (g.recs[r.id] = g.recs[r.id] || []).push(Sim2.fmt2(r.rec));
        ctx.tell(r.id, { k: 'msg', b: `${Sim2.fmt2(r.rec)}초`, s: `목표 ${g.sec}초와 ${Sim2.fmt2(r.diff)}초 차이 · ${r.rank}등`, c: r.rank === 1 ? 'green' : '' });
      });
      Object.keys(g.press).forEach(id => { if (!rows.find(r => r.id === id)) ctx.tell(id, { k: 'msg', b: '너무 빨랐어요!', s: '"시작!!!" 전에 눌렀어요', c: 'warn' }); });
      ctx.setPub({ ph: 'reveal', ten: { t0: g.t0, r: g.r, R: g.R, sec: g.sec, rows: rows.slice(0, 12).map(r => ({ id: r.id, rec: r.rec, diff: r.diff, rank: r.rank })), n: rows.length }, can: 'next', canLabel: g.r < g.R ? `다음 판 (${this.SECS[Math.min(g.r + 1, this.SECS.length) - 1]}초)` : '결과 보기' });
    },
    cmd(ctx, g, m) { if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } if (m.t === 'next' && ctx.P().ph === 'reveal') { this.round(ctx, g); return true; } },
    onEv(ctx, g, id, e) {
      if (e.k !== 'tap' || !g.open || g.press[id] != null) return;
      g.press[id] = e.ct;
      ctx.tell(id, e.ct < g.t0 ? { k: 'msg', b: '너무 빨랐어요!', s: '이번 판 기록은 없어요', c: 'warn' } : { k: 'msg', b: '찰칵! 기록했어요', s: '결과는 모두 누른 뒤에', c: '' });
      if (ctx.active().every(i => g.press[i] != null) && ctx.now() > g.t0 + 3000) ctx.after(800, () => this.close(ctx, g));
    },
    bot(ctx, g, id) { if (g.open && g.press[id] == null && ctx.now() > g.t0 + (g.sec - 2) * 1000 && Math.random() < 0.12) ctx.botEv(id, { k: 'tap' }); },
    end(ctx, g) {
      const rows = Sim.rankBy(Object.values(g.best).map(r => ({ id: r.id, v: `${Sim2.fmt2(r.rec)}초 (목표 ${r.sec}초)`, d: r.diff })), o => o.d, false);
      return { type: 'solo', title: '목표 초에 가장 가까운 기록', unit: '', rows };
    },
    draw(c, S) {
      const P = S.pub, tn = P.ten, now = Net.now();
      c.fillStyle = '#0d0b14'; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = '#1e1a2b'; for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(k * 200, 0); c.lineTo(k * 200 + 100, 140 + (k % 3) * 40); c.lineTo(k * 200 + 200, 0); c.fill(); }
      if (!tn) { head(c, '깜깜한 동굴 · 마음속으로 초 세기'); txt(c, '1판 10초 → 2판 13초 → 3판 15초', 800, 520, 56, '#ffd400'); return; }
      const sec = tn.sec || 10, badge = () => { rr(c, 560, 40, 480, 96, 30, '#ffd400', '#2b2118', 6); txt(c, `${tn.r}판 / ${tn.R}판 · 목표 ${sec}초`, 800, 89, 46, '#2b2118'); };
      if (P.ph === 'play') {
        if (now < tn.t0) {
          badge();
          txt(c, '준비!!!', 800, 380, 190, '#fff');
          txt(c, `"시작!!!"이 나오면 마음속으로 ${sec}초를 세요`, 800, 570, 54, '#ffd400');
          txt(c, `${sec}초가 됐다고 생각하면 폰을 한 번만 탭!`, 800, 650, 42, '#aaa');
        } else {
          const el = now - tn.t0, k = Math.max(0, 1 - el / 1500);
          c.fillStyle = `rgba(255,230,120,${k})`; c.fillRect(0, 0, 1600, 900);
          badge();
          if (tn.lv === 1 && el < 3000) txt(c, String(Math.floor(el / 1000) + 1), 800, 430, 260, '#ffd400', 'center', '#2b2118');
          else txt(c, '시작!!!', 800, 430, 220, k > 0.2 ? '#2b2118' : '#3a3550');
          txt(c, tn.lv === 1 && el < 3000 ? `숫자가 사라져도 ${sec}까지 계속 세요!` : `마음속으로 ${sec}초…`, 800, 650, 54, '#6a6488');
          (tn.fl || []).forEach(f => { const d = el - f; if (d > 0 && d < 220) { c.fillStyle = `rgba(${[255, 120, 200][f % 3]},${[120, 200, 255][f % 3]},255,${0.45 * (1 - d / 220)})`; c.fillRect(0, 0, 1600, 900); txt(c, ['삐!', '뿅!', '딩!', '똑!'][f % 4], 300 + (f * 37) % 1000, 200 + (f * 13) % 500, 90, '#fff', 'center', '#2b2118'); } });
        }
      } else {
        rr(c, 200, 60, 1200, 790, 30, '#fff', '#2b2118', 6);
        txt(c, `${tn.r}판 결과 · 목표 ${sec}초 · ${tn.n}명 기록`, 800, 120, 46, '#222');
        (tn.rows || []).forEach((r, k) => { const x = k < 6 ? 260 : 830, y = 210 + (k % 6) * 105, pl = S.players[r.id]; if (!pl) return; drawChar(c, x + 30, y, 32, pl.c, { face: r.rank === 1 ? 'laugh' : 'smile', hat: 'explorer' }); txt(c, `${r.rank}등 ${nameOf(pl)}`, x + 80, y - 16, 32, '#222', 'left'); txt(c, `${Sim2.fmt2(r.rec)}초 (차이 ${Sim2.fmt2(r.diff)})`, x + 80, y + 22, 28, r.rank === 1 ? '#e63946' : '#666', 'left'); });
      }
    }
  },

  /* ═════ 15 통통! 행운 낙하 ═════ */
  marble: {
    setup(ctx) {
      const ids = ctx.active(), seed = 1 + ((Math.random() * 1e9) | 0);
      const sim = new Sim2.Marble(ids, { seed, dur: ctx.practice ? 60 : 120, lv: LVOF(ctx), spd: 2, laps: 2 });   // v4.1: 2배속 · 코스 2바퀴(예전 4바퀴의 절반) · 최대 2분 (30명 시험: 하 약 1분, 중 1분 15초, 상 1분 55초에 모두 골인)
      ctx.ask({ type: 'info', label: '내 구슬을 응원해요!' });
      const lottery = ctx.opts.mode === 'lottery', K = Math.max(1, Math.min(ids.length, ctx.opts.k || 3));
      ctx.setPub({ mb: { lottery, K, ord: [] } });
      return { sim, lottery, K, cam: 300 };
    },
    begin(ctx, g) { g.sim.start(); ctx.setPub({ ph: 'play' }); },
    tick(ctx, g, dt) {
      if (ctx.P().ph !== 'play') return;
      g.sim.step(dt);
      g.sim.takeEvents().forEach(e => {
        if (e.t === 'kick') { this.fx(g, e.x, e.y, '슝!', '#ff5a5f'); ctx.beep(380, 0.12, 'square'); return; }
        if (e.t === 'warp') { this.fx(g, e.x, e.y, '되돌이!', '#a05cff'); return; }
        if (e.t === 'lift') { const b = g.sim.b[g.sim.idx[e.id]]; if (b) this.fx(g, b.x, b.y, '엘리베이터!', '#2a9d8f', 22); return; }
        if (e.t !== 'fin') return;
        const win = g.lottery && e.rank <= g.K; ctx.tell(e.id, { k: 'msg', b: win ? `당첨! ${e.rank}번째 골인` : `${e.rank}번째로 골인!`, s: g.lottery ? (win ? '행운의 주인공' : '아쉽지만 다음 기회에') : '', c: (g.lottery ? win : e.rank <= 3) ? 'green' : '' }); ctx.setPub({ mb: { lottery: g.lottery, K: g.K, ord: g.sim.order.slice(0, 10) } }); ctx.beep(e.rank <= 3 ? 990 : 660, 0.06); });
      if (g.sim.ph === 'done' || (g.lottery && g.sim.order.length >= g.K)) ctx.done();
    },
    end(ctx, g) {
      if (g.lottery) return { type: 'lottery', title: `행운 추첨 당첨자 ${g.K}명`, ids: g.sim.order.slice(0, g.K) };
      const rk = g.sim.ranking();
      rk.forEach(r => { if (!r.done) ctx.tell(r.id, { k: 'msg', b: `${r.rank}등`, s: '결승선 가까이까지 왔어요', c: '' }); });
      return { type: 'solo', title: '구슬 경주 도착 순서', unit: '', rows: rk.map(r => ({ id: r.id, rank: r.rank, v: r.done ? '골인' : '도착 못 함' })) };
    },
    // 전광판의 큰 화면 위에 잠깐 뜨는 글자(코스 좌표)
    fx(g, x, y, text, col, sz) { (g.pops = g.pops || []).push({ x, y, text, col, sz: sz || 30, t: performance.now() }); if (g.pops.length > 20) g.pops.shift(); },
    draw(c, S, g) {
      if (!g) return;
      const sim = g.sim, C = sim.course, CW = Sim2.Marble.CW, FIN = sim.FIN, CH = sim.CH, t = S.t, players = S.players, BR = Sim2.Marble.BR;
      c.fillStyle = '#eaf6ff'; c.fillRect(0, 0, 1600, 900);
      // 카메라: 아직 달리는 구슬 중 앞쪽 무리를 따라간다
      const run = sim.b.filter(b => !b.fin).sort((a, b) => b.y - a.y), tgt = run.length ? run[Math.min(2, run.length - 1)].y - 380 : FIN - 600;
      g.cam += (Math.max(0, Math.min(FIN - 700, tgt)) - g.cam) * 0.22;
      const sc = 0.9, ox = 330, oy = -g.cam * sc;
      // 코스 그리기. y0~y1: 그릴 범위(보이는 곳만), minimal: 작은 지도용
      const drawCourse = (s, ox, oy, minimal, y0, y1) => {
        c.save(); c.translate(ox, oy); c.scale(s, s);
        c.fillStyle = '#ffffff'; c.fillRect(0, y0, CW, y1 - y0); c.fillStyle = '#d7ecff'; for (let y = Math.floor(y0 / 400) * 400; y < y1; y += 400) c.fillRect(0, y, CW, 200);
        const vis = (a, b) => b >= y0 - 60 && a <= y1 + 60;
        // 장치 바닥 표시: 엘리베이터·컨베이어·발사대·되돌이 파이프
        for (const z of C.zones) {
          if (z.k === 'warp') { if (!vis(z.y - 40, z.y + 40)) continue; c.fillStyle = '#2b2118'; c.beginPath(); c.ellipse(z.x, z.y, z.r * 1.2, z.r * 0.7, 0, 0, 7); c.fill(); c.strokeStyle = '#a05cff'; c.lineWidth = 8; c.stroke(); if (!minimal) { txt(c, '↺ 되돌이', z.x, z.y - 44, 26, '#a05cff', 'center', '#fff'); c.setLineDash([12, 12]); c.strokeStyle = 'rgba(160,92,255,.35)'; c.lineWidth = 5; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(z.tx, z.ty); c.stroke(); c.setLineDash([]); } continue; }
          if (!vis(z.y0, z.y1)) continue;
          if (z.k === 'lift') {
            c.fillStyle = z.on ? 'rgba(42,157,143,.28)' : 'rgba(42,157,143,.1)'; c.fillRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
            if (!minimal) { for (let y = z.y1 - ((t * (z.on ? 160 : 20)) % 80); y > z.y0; y -= 80) txt(c, '▲', (z.x0 + z.x1) / 2, y, 36, z.on ? '#2a9d8f' : '#9fd6cf'); txt(c, z.on ? '엘리베이터 ▲' : '엘리베이터 (쉬는 중)', (z.x0 + z.x1) / 2, z.y1 + 24, 22, '#2a9d8f', 'center', '#fff'); }
          } else if (z.k === 'conv') {
            if (!minimal) for (let x = z.x0 + ((t * 120 * z.dir) % 60 + 60) % 60; x < z.x1; x += 60) txt(c, z.dir > 0 ? '›' : '‹', x, (z.y0 + z.y1) / 2 - 22, 34, '#f4a261');
          } else if (z.k === 'kick') {
            const f = z.fire > 0, cx = (z.x0 + z.x1) / 2; rr(c, cx - 70, z.y1 - 26, 140, 28, 10, f ? '#ff5a5f' : '#ffb3b5', '#2b2118', 4);
            if (!minimal) { c.strokeStyle = '#2b2118'; c.lineWidth = 4; c.beginPath(); for (let k = 0; k < 5; k++) { c.lineTo(cx - 40 + k * 20, z.y1 + (k % 2 ? 10 : 30)); } c.stroke(); txt(c, f ? '슝!!' : '병목 발사대', cx, z.y1 + 54, f ? 40 : 22, '#ff5a5f', 'center', '#fff'); if (f) txt(c, '↑ ↑ ↑', cx, z.y0, 48, '#ff5a5f', 'center', '#fff'); }
          }
        }
        c.lineCap = 'round';
        for (const sg of C.segs) {
          if (!vis(Math.min(sg.y1, sg.y2), Math.max(sg.y1, sg.y2))) continue;
          if (sg.k === 'gate') { c.strokeStyle = sg.open ? 'rgba(230,57,70,.25)' : '#e63946'; c.lineWidth = 14; if (sg.open) c.setLineDash([10, 14]); c.beginPath(); c.moveTo(sg.x1, sg.y1); c.lineTo(sg.x2, sg.y2); c.stroke(); c.setLineDash([]); if (!minimal) txt(c, sg.open ? '문 열림' : '문 닫힘!', (sg.x1 + sg.x2) / 2, sg.y1 + 34, 22, '#e63946', 'center', '#fff'); continue; }
          if (sg.k === 'slide') continue;
          c.strokeStyle = sg.k === 'belt' ? '#f4a261' : '#8a5a2b'; c.lineWidth = sg.k === 'belt' ? 18 : 14; c.beginPath(); c.moveTo(sg.x1, sg.y1); c.lineTo(sg.x2, sg.y2); c.stroke();
        }
        for (const sg of C.movers) { if (!vis(sg.y1, sg.y1)) continue; c.strokeStyle = '#3d8bff'; c.lineWidth = 18; c.beginPath(); c.moveTo(sg.x1, sg.y1); c.lineTo(sg.x2, sg.y2); c.stroke(); if (!minimal) { c.fillStyle = '#fff'; c.beginPath(); c.arc((sg.x1 + sg.x2) / 2, sg.y1, 6, 0, 7); c.fill(); } }
        C.bumps.forEach(o => { if (!vis(o.y - o.r, o.y + o.r)) return; c.fillStyle = o.k === 'bumper' ? '#ff4d6d' : '#5e60ce'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fill(); if (!minimal && o.k === 'bumper') { c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, o.r * 0.5, 0, 7); c.fill(); } });
        C.mills.forEach(m => {
          if (!vis(m.y - m.L, m.y + m.L)) return;
          c.strokeStyle = m.osc ? '#e76f51' : '#2a9d8f'; c.lineWidth = 16; sim.millSegs(m).forEach(sg => { c.beginPath(); c.moveTo(sg.x1, sg.y1); c.lineTo(sg.x2, sg.y2); c.stroke(); });
          if (m.osc) { const ex = m.x + Math.cos(m.a) * m.L, ey = m.y + Math.sin(m.a) * m.L; c.fillStyle = '#e76f51'; c.beginPath(); c.arc(ex, ey, 26, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = '#2b2118'; c.stroke(); }
          c.fillStyle = '#264653'; c.beginPath(); c.arc(m.x, m.y, 14, 0, 7); c.fill();
        });
        if (vis(FIN, FIN + 30)) for (let x = 0; x < CW; x += 40) { c.fillStyle = (x / 40) % 2 ? '#222' : '#fff'; c.fillRect(x, FIN, 40, 30); }
        c.lineCap = 'butt'; c.restore();
      };
      // 왼쪽 전체 지도: 코스가 길어 2~3줄로 나눠 그린다
      const cols = Math.max(1, Math.min(3, Math.floor(Math.sqrt(280 * CH / 860000)))), ms = 860 * cols / CH, part = CH / cols, cw = CW * ms;
      if (!g.mini || g.miniKey !== cols + ':' + CH) {   // 작은 지도의 바탕(움직이지 않는 부분)은 한 번만 그려 둔다
        g.mini = document.createElement('canvas'); g.mini.width = cols * (cw + 12); g.mini.height = 862; g.miniKey = cols + ':' + CH;
        const m2 = g.mini.getContext('2d'), keep = c; c = m2;
        for (let k = 0; k < cols; k++) { c.save(); c.beginPath(); c.rect(k * (cw + 12), 0, cw, 862); c.clip(); drawCourse(ms, k * (cw + 12), -k * part * ms + 1, true, k * part, (k + 1) * part); c.restore(); }
        c = keep;
      }
      c.drawImage(g.mini, 40, 20);
      const mpos = (x, y) => { const k = Math.min(cols - 1, Math.floor(y / part)); return [40 + k * (cw + 12) + x * ms, 20 + (y - k * part) * ms]; };
      sim.b.forEach(b => { const pl = players[b.id], [mx, my] = mpos(b.x, Math.min(b.y, FIN)); c.fillStyle = pl ? `hsl(${(pl.c * 47) % 360} 85% 55%)` : '#999'; c.beginPath(); c.arc(mx, my, 3, 0, 7); c.fill(); });
      { const [vx, vy] = mpos(0, g.cam); c.strokeStyle = '#e63946'; c.lineWidth = 3; c.strokeRect(vx, vy, cw, 900 / sc * ms); }
      // 가운데 큰 화면
      c.save(); c.beginPath(); c.rect(ox, 0, CW * sc, 900); c.clip();
      drawCourse(sc, ox, oy, false, g.cam - 50, g.cam + 900 / sc + 50);
      sim.b.forEach(b => { if (b.fin) return; const pl = players[b.id], x = ox + b.x * sc, y = oy + b.y * sc; if (y < -40 || y > 940) return; const hue = pl ? (pl.c * 47) % 360 : 0; c.fillStyle = `hsl(${hue} 85% 60%)`; c.beginPath(); c.arc(x, y, BR * sc, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = `hsl(${hue} 55% 30%)`; c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x - 4, y - 4, 4, 0, 7); c.fill(); if (pl) txt(c, nameOf(pl), x, y - 22, 16, '#222', 'center', '#fff'); });
      const now = performance.now(); g.pops = (g.pops || []).filter(p => now - p.t < 1100);
      g.pops.forEach(p => { const k = (now - p.t) / 1100; c.globalAlpha = 1 - k * k; txt(c, p.text, ox + p.x * sc, oy + p.y * sc - 20 - k * 50, p.sz, p.col, 'center', '#fff'); c.globalAlpha = 1; });
      c.restore(); c.strokeStyle = '#2b2118'; c.lineWidth = 6; c.strokeRect(ox, 0, CW * sc, 900);
      // 오른쪽 도착 순서
      const P = S.pub, mb = P.mb || {};
      rr(c, 1250, 20, 330, 860, 24, '#fff', '#2b2118', 5);
      txt(c, mb.lottery ? `행운 추첨 · ${mb.K}명` : '도착 순서', 1415, 60, 32, '#e63946');
      (mb.ord || []).forEach((id, k) => { const pl = players[id]; if (!pl) return; const y = 120 + k * 72; drawChar(c, 1300, y, 24, pl.c, { face: 'laugh' }); txt(c, `${k + 1}. ${nameOf(pl)}`, 1340, y, 30, mb.lottery && k < mb.K ? '#e63946' : '#222', 'left'); });
      if (P.ph === 'play') { const sl = Math.ceil(Math.max(0, sim.left)); txt(c, (sl >= 60 ? ((sl / 60) | 0) + '분 ' + String(sl % 60).padStart(2, '0') + '초' : sl + '초'), 1415, 840, 34, '#888'); }
    }
  },

  /* ═════ 16 틀린 그림 찾기 ═════ */
  diff: {
    setup(ctx) {
      // v4: 내가 그린 그림 장면은 쓰지 않고 진짜 사진만 (하·중·상 각각 DIFF_PHOTOS의 lv). 선생님 사진(내 사진)은 그대로 쓸 수 있음
      const mine = ctx.photos('diff'), lv0 = ctx.practice ? 1 : LVOF(ctx);
      const photos = shuffle(Object.keys(DIFF_PHOTOS).filter(k => DIFF_PHOTOS[k].lv === lv0)).map(k => ({ photo: k }));
      let list = ctx.opts.src === 'mine' && mine.length ? mine : ctx.opts.src === 'mix' ? shuffle(photos.concat(mine)) : photos;
      if (!list.length) list = shuffle(Object.keys(DIFF_PHOTOS)).map(k => ({ photo: k }));
      list = list.slice(0, ctx.practice ? 1 : (ctx.opts.n || 3));
      list.forEach(p => { if (p.photo) ZOOM_SEEN[p.photo] = (ZOOM_SEEN[p.photo] || 0) + 1; });
      return { list, i: -1, fixedBy: {}, total: 0, found: 0, a: document.createElement('canvas'), b: document.createElement('canvas') };
    },
    begin(ctx, g) { this.round(ctx, g); },
    async round(ctx, g) {
      g.i++; if (g.i >= g.list.length) return ctx.done();
      const it = g.list[g.i]; [g.a, g.b].forEach(cv => { cv.width = 1600; cv.height = 900; });
      const A = g.a.getContext('2d'), B = g.b.getContext('2d');
      const lv = LVOF(ctx); g.lv = lv; g.credit = '';
      if (it.photo) { const P = DIFF_PHOTOS[it.photo], ld = u => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; }); const [ia, ib] = await Promise.all([ld(P.a), ld(P.b)]); if (ia) A.drawImage(ia, 0, 0, 1600, 900); if (ib) B.drawImage(ib, 0, 0, 1600, 900); g.spots = P.spots.map(s => ({ x: s.x, y: s.y, r: s.r })); g.title = P.title; g.credit = P.credit || ''; }
      else if (it.scene && window.ART && ART.makeDiffs) { const d = ART.makeDiffs(it.scene, ctx.practice ? 3 : (ctx.opts.spots || [0, 3, 5, 7][lv]), (Math.random() * 1e9) | 0, lv); ART.renderScene(A, it.scene, d.objs, false); ART.renderScene(B, it.scene, d.objs, true); g.spots = d.spots; g.title = ART.SCENES[it.scene].name; }
      else { const img = await ctx.loadImg(it.id); if (img) ART.cover(A, img); B.drawImage(g.a, 0, 0); ART.mutatePhoto(B, it.spots || []); g.spots = (it.spots || []).map(s => ({ x: s.x, y: s.y, r: s.r })); g.title = it.title || '사진'; }
      g.fixed = g.spots.map(() => null); g.miss = {}; g.lock = {}; g.cand = {}; g.total += g.spots.length;
      const big = document.createElement('canvas'); big.width = 2000; big.height = 1125; big.getContext('2d').drawImage(g.b, 0, 0, 2000, 1125);
      const k = key(); await ctx.setImg({ k, url: big.toDataURL('image/jpeg', 0.78) });
      g.until = ctx.now() + (ctx.opts.dur || 120) * 1000; g.open = true;
      ctx.ask({ type: 'diff', img: k, label: '틀린 곳을 찾아 터치!' });
      ctx.setPub({ ph: 'play', df: { k, title: g.title, i: g.i + 1, n: g.list.length, total: g.spots.length, fixed: [], until: g.until, last: null, rev: null }, can: 'close', canLabel: '이 그림 마치기' });
      clearTimeout(g.tm); g.tm = ctx.after((ctx.opts.dur || 120) * 1000, () => this.close(ctx, g));
    },
    patch(g, s) { const pad = s.r + 6, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(pad * 2); cv.getContext('2d').drawImage(g.a, s.x - pad, s.y - pad, pad * 2, pad * 2, 0, 0, pad * 2, pad * 2); return cv.toDataURL('image/jpeg', 0.85); },
    award(ctx, g, i) {
      const c = g.cand[i]; delete g.cand[i]; if (!c || !c.length || g.fixed[i]) return;
      c.sort((a, b) => a.at - b.at || a.n - b.n); const w = c[0].id, s = g.spots[i];
      g.fixed[i] = w; g.fixedBy[w] = (g.fixedBy[w] || 0) + 1; g.found++; ctx.score(w, 10); ctx.stat(w, 'fix');
      ctx.tell(w, { k: 'diff', r: 'hit', x: c[0].x, y: c[0].y, b: '찾았어요!', s: ctx.practice ? '연습판' : '+10점', c: 'green' });
      c.slice(1).forEach(o => { if (o.id !== w) ctx.tell(o.id, { k: 'diff', r: 'already', x: o.x, y: o.y, b: '이미 찾은 곳이에요!', s: ctx.name(w) + '이(가) 먼저', c: 'warn' }); });
      const df = ctx.P().df; df.fixed = df.fixed.concat([{ i, x: s.x, y: s.y, r: s.r, by: ctx.name(w) }]);   // 그림은 그대로 두고 동그라미만 표시 df.last = ctx.name(w);
      ctx.setPub({ df }); ctx.beep(990, 0.1); FX.stars(810 + s.x * 750 / 1600, 230 + s.y * 422 / 900, 8); FX.pop(810 + s.x * 750 / 1600, 250 + s.y * 422 / 900, ctx.name(w), '#e63946', 30);
      if (g.fixed.every(Boolean)) ctx.after(1200, () => this.close(ctx, g));
    },
    close(ctx, g) {
      if (!g.open) return; g.open = false; clearTimeout(g.tm); ctx.askClose();
      const df = ctx.P().df; df.rev = g.spots.map((s, i) => (g.fixed[i] ? null : { x: s.x, y: s.y, r: s.r })).filter(Boolean);
      df.cls = `우리 반이 ${g.spots.length}곳 중 ${g.fixed.filter(Boolean).length}곳 찾음`;
      ctx.setPub({ ph: 'reveal', df, can: 'next', canLabel: g.i + 1 < g.list.length ? '다음 그림' : '결과 보기' });
    },
    cmd(ctx, g, m) { if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } if (m.t === 'next' && ctx.P().ph === 'reveal') { this.round(ctx, g); return true; } },
    onEv(ctx, g, id, e) {
      if (e.k !== 'tap' || !g.open || e.q !== ctx.P().ask.key) return;
      const now = ctx.now(), x = +e.x * 1600, y = +e.y * 900;
      if (g.lock[id] > now) return ctx.tell(id, { k: 'diff', r: 'lock', until: g.lock[id] });
      const i = Sim2.diffHit(g.spots, x, y, 12);
      if (i < 0) {
        const L = Sim2.spamLock((g.miss[id] || []).concat([now]), now, g.lv === 1 ? 4 : 3, 5000), lk = g.lv === 1 ? 10 : 20; g.miss[id] = L.recent;
        if (L.lock) { g.lock[id] = now + lk * 1000; g.miss[id] = []; return ctx.tell(id, { k: 'diff', r: 'lock', until: g.lock[id], x, y, b: lk + '초 잠금!', s: '아무 데나 막 누르면 잠겨요', c: 'red' }); }
        return ctx.tell(id, { k: 'diff', r: 'miss', x, y, b: '여기는 아니에요', s: '', c: 'red' });
      }
      if (g.fixed[i]) return ctx.tell(id, { k: 'diff', r: 'already', x, y, b: '이미 찾은 곳이에요!', s: '', c: 'warn' });
      if (!g.cand[i]) { g.cand[i] = []; ctx.after(250, () => this.award(ctx, g, i)); }
      g.cand[i].push({ id, at: e.at, n: e.n, x, y });
    },
    bot(ctx, g, id) { if (g.open && Math.random() < 0.04) { const s = g.spots[(Math.random() * g.spots.length) | 0], good = Math.random() < 0.3; ctx.botEv(id, { k: 'tap', x: good ? s.x / 1600 : Math.random(), y: good ? s.y / 900 : Math.random() }); } },
    end(ctx, g) { return { type: 'solo', title: '찾은 곳', unit: '곳', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.fixedBy[id] || 0 })), o => o.v, true), cls: `우리 반이 모두 ${g.total}곳 중 ${g.found}곳 찾음` }; },
    draw(c, S, g) {
      const P = S.pub, df = P.df, t = S.t;
      c.fillStyle = '#f3e9dc'; c.fillRect(0, 0, 1600, 900); c.fillStyle = '#c9a77c'; c.fillRect(0, 800, 1600, 100);
      if (!df || !g) { head(c, '미술관 · 틀린 그림 찾기'); return; }
      rr(c, 40, 20, 1520, 150, 28, '#fff', '#2b2118', 6);
      txt(c, `${df.title} · 남은 틀린 곳 ${df.total - df.fixed.length}개`, 80, 70, 46, '#222', 'left');
      txt(c, df.last ? `방금 ${df.last}이(가) 찾았어요!` : '폰에서 확대해서 틀린 곳을 터치!', 80, 130, 34, df.last ? '#e63946' : '#888', 'left');
      if (P.ph === 'play') timer(c, 1440, 96, Math.max(0, (df.until - Net.now()) / 1000), 120);
      const fw = 750, fh = 422, y = 230;
      [[g.a, 40, '원본'], [g.b, 810, '틀린 그림']].forEach(([cv, x, label], k) => {
        rr(c, x - 14, y - 14, fw + 28, fh + 28, 10, '#b8860b', '#5a3e00', 6); c.drawImage(cv, x, y, fw, fh);
        txt(c, label, x + fw / 2, y + fh + 50, 34, '#2b2118');
        if (k === 1 && g.credit) txt(c, g.credit, x + fw, y + fh + 50, 20, '#6b5a45', 'right');
        {   // 찾은 곳: 원본과 틀린 그림 양쪽에 빨간 동그라미만 (그림은 바꾸지 않아 친구들이 비교할 수 있다)
          const s = fw / 1600;
          df.fixed.forEach(f => { c.strokeStyle = '#fff'; c.lineWidth = 10; c.beginPath(); c.arc(x + f.x * s, y + f.y * s, f.r * s + 4, 0, 7); c.stroke(); c.strokeStyle = '#e63946'; c.lineWidth = 6; c.stroke(); });
          (df.rev || []).forEach(f => { c.strokeStyle = '#ffd400'; c.lineWidth = 6 + Math.sin(t * 8) * 3; c.beginPath(); c.arc(x + f.x * s, y + f.y * s, f.r * s + 6, 0, 7); c.stroke(); });
        }
      });
      if (df.cls) { rr(c, 400, 760, 800, 80, 24, '#ffd400', '#2b2118', 5); txt(c, df.cls, 800, 800, 40, '#2b2118'); }
    }
  },

  /* ═════ 19 청기 백기 (운동회 마당) ═════
     폰의 청기(파랑)·백기(하양)를 누를 때마다 올렸다 ↔ 내렸다. 명령 시간이 끝날 때의 깃발이 명령과 같으면 +10점.
     '~하지 마'는 그 깃발을 그대로 두라는 뜻(바꾸면 틀림). 명령마다 모두의 깃발은 공식 상태로 다시 맞춰진다.
     하: 깃발 하나씩·3초 · 중: 두 깃발·'하지 마'가 가끔·2.3초 · 상: '~하지 말고 ~해'·1.8초, 명령은 큰 화면에만 */
  flag: {
    setup(ctx) {
      const lv = LVOF(ctx), n = ctx.practice ? 3 : (ctx.opts.n || [0, 10, 12, 15][lv]);
      this.prep();
      ctx.setPub({ fg: { n: 0, total: n, lv, cur: { b: 0, w: 0 } } });
      return { lv, n, i: 0, cur: { b: 0, w: 0 }, T: [0, 3000, 2300, 1800][lv], pts: {}, cor: {}, rt: {}, evs: {}, st: {}, res: {}, r: Math.random };
    },
    begin(ctx, g) { ctx.setPub({ ph: 'play' }); ctx.after(600, () => this.next(ctx, g)); },
    /* v4.3 명령 목소리(교실 화면 컴퓨터에서만):
       ① sounds/flag/ 의 녹음 파일(b·w = 청기·백기, up·dn = 올려·내려, n = 하지 마, 2 = 이어 말하기)이 있으면 조각을 이어서 튼다
       ② 없으면 브라우저 한국어 음성(목록이 늦게 와도 기다렸다가, 한국어 목소리를 못 찾아도 ko-KR로 읽게)
       ③ 그것도 막히면 화면 글자 + 삑 소리만 */
    VKEYS: ['b', 'w', 'up', 'up2', 'upn', 'upn2', 'dn', 'dn2', 'dnn', 'dnn2'],
    vfile: k => 'sounds/flag/' + k + '.mp3',
    prep() {
      try { speechSynthesis.getVoices(); if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices()); } catch (e) { }
      if (this.vTry || typeof SND === 'undefined' || !SND.load) return; this.vTry = 1;
      SND.load(this.vfile('b')).then(b => { if (b) this.VKEYS.slice(1).forEach(k => SND.load(this.vfile(k))); });   // 첫 파일이 없으면 나머지는 부르지 않는다
    },
    say(text, voice) {
      try {
        if (voice && typeof SND !== 'undefined' && !SND.locked() && voice.every(k => SND.has(this.vfile(k)))) {
          SND.hush(); let at = 0; voice.forEach((k, i) => { SND.clip(this.vfile(k), at, 1.1); at += SND.dur(this.vfile(k)) / 1.1 - (i % 2 ? 0.05 : 0.12); }); return;
        }
      } catch (e) { }
      try {
        const S = window.speechSynthesis; if (!S || typeof SpeechSynthesisUtterance === 'undefined') return;
        const vs = S.getVoices() || [], v = vs.find(q => /^ko/i.test(q.lang) && /google|online|natural/i.test(q.name)) || vs.find(q => /^ko/i.test(q.lang));
        S.cancel(); if (S.paused) S.resume();
        const u = new SpeechSynthesisUtterance(text.replace(/!/g, '')); u.lang = 'ko-KR'; if (v) u.voice = v; u.rate = 1.3; u.pitch = 1.1; u.volume = 1;
        setTimeout(() => { try { S.speak(u); } catch (e) { } }, 40);   // 크롬: cancel 바로 뒤 speak는 가끔 씹혀서 살짝 띄운다
      } catch (e) { }
    },
    next(ctx, g) {
      if (g.i >= g.n) return ctx.done();
      g.i++; const c = Sim3.flagCmd(g.r, g.lv, g.cur); g.cmd = c; g.evs = {}; g.res = {}; g.t0 = ctx.now(); g.t1 = g.t0 + g.T + (c.parts.length - 1) * 500; g.open = true;   // 두 깃발 명령은 말이 길어 0.5초 더
      ctx.active().forEach(id => (g.st[id] = { b: g.cur.b, w: g.cur.w }));
      ctx.ask({ type: 'flags', st: g.cur, label: g.lv === 3 ? '큰 화면의 명령을 보고!' : c.text, big: g.lv !== 3 });
      ctx.setPub({ fg: { n: g.i, total: g.n, lv: g.lv, cur: g.cur, text: c.text, t0: g.t0, t1: g.t1, res: null } });
      ctx.beep(880, 0.06); this.say(c.text, c.voice);
      ctx.after(g.t1 - g.t0 + 350, () => this.judge(ctx, g));   // 0.35초: 마감 직전에 누른 입력이 도착할 여유
    },
    judge(ctx, g) {
      g.open = false; ctx.askClose(); let ok = 0;
      const ids = ctx.active();
      ids.forEach(id => {
        const r = Sim3.flagJudge(g.evs[id], g.cur, g.cmd.target, g.t0, g.t1); g.res[id] = r.ok ? 1 : 2; g.st[id] = r.st;
        if (r.ok) { ok++; g.cor[id] = (g.cor[id] || 0) + 1; g.pts[id] = (g.pts[id] || 0) + 10; ctx.score(id, 10); }
        g.rt[id] = (g.rt[id] || 0) + r.rt;
        ctx.tell(id, r.ok ? { k: 'msg', b: '⭕ 정답!', s: ctx.practice ? '연습판' : `+10점 · ${g.cor[id]}개 맞힘`, c: 'green' } : { k: 'msg', b: '❌ 아쉬워요', s: g.cmd.trap ? "'~하지 마'는 그대로 두기!" : '정답: 청기 ' + (g.cmd.target.b ? '올림' : '내림') + ' · 백기 ' + (g.cmd.target.w ? '올림' : '내림'), c: 'red' });
      });
      g.cur = { b: g.cmd.target.b, w: g.cmd.target.w };
      ctx.setPub({ fg: Object.assign({}, ctx.P().fg, { cur: g.cur, res: { ok, n: ids.length, res: g.res } }) });
      ctx.beep(ok * 2 >= ids.length ? 990 : 440, 0.12);
      ctx.after(1500, () => this.next(ctx, g));
    },
    onEv(ctx, g, id, e) {
      if (e.k !== 'flag' || !g.open) return;
      const at = Math.min(e.at || ctx.now(), ctx.now()); (g.evs[id] = g.evs[id] || []).push({ at, b: e.b ? 1 : 0, w: e.w ? 1 : 0 }); g.st[id] = { b: e.b ? 1 : 0, w: e.w ? 1 : 0 };
    },
    bot(ctx, g, id) {   // 가상 참가자: 0.5~1.6초 뒤에 75%는 정답, 나머지는 엉뚱하게
      if (!g.open || g.evs[id] || ctx.now() - g.t0 < 400 || Math.random() > 0.35) return;
      const tg = Math.random() < (g.lv === 3 ? 0.65 : 0.8) ? g.cmd.target : { b: Math.random() < 0.5 ? 1 : 0, w: Math.random() < 0.5 ? 1 : 0 };
      if (tg.b !== g.cur.b || tg.w !== g.cur.w) ctx.botEv(id, { k: 'flag', b: tg.b, w: tg.w });
    },
    end(ctx, g) { return { type: 'solo', title: '청기 백기 맞힌 개수 (같으면 빠른 순)', unit: '', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: (g.cor[id] || 0) + '개', c: g.cor[id] || 0, rt: g.rt[id] || 0 })), o => o.c * 1e7 - o.rt, true) }; },
    flagMan(c, x, y, s, seed, st, o) {   // 깃발을 든 캐릭터: 왼손 청기, 오른손 백기
      for (const [f, d, col] of [['b', -1, '#3d8bff'], ['w', 1, '#ffffff']]) {
        const up = st && st[f], hx = x + d * s * 1.05, hy = y + (up ? -s * 0.5 : s * 0.4), py = up ? hy - s * 1.9 : hy + s * 0.9;
        c.strokeStyle = '#8a5a2b'; c.lineWidth = Math.max(2, s * 0.12); c.beginPath(); c.moveTo(hx, hy + (up ? s * 0.3 : -s * 0.3)); c.lineTo(hx, py); c.stroke();
        c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.07); c.beginPath(); const fy = up ? py : py - s * 0.8; c.moveTo(hx, fy); c.lineTo(hx + d * s * 1.0, fy + s * 0.12); c.lineTo(hx + d * s * 0.95, fy + s * 0.68); c.lineTo(hx, fy + s * 0.6); c.closePath(); c.fill(); c.stroke();
      }
      drawChar(c, x, y, s, seed, Object.assign({ item: null, cheer: false }, o));
    },
    draw(c, S, g) {
      const P = S.pub, fg = P.fg || {}, t = S.t, now = Net.now();
      sky(c, '#9fdcff', '#e8c98f'); c.fillStyle = '#e8c98f'; c.fillRect(0, 560, 1600, 340); c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(800, 760, 700, 120, 0, 0, 7); c.stroke();
      for (let k = 0; k < 26; k++) { c.fillStyle = TEAM[k % 4].c; c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64 + 64, 0); c.lineTo(k * 64 + 32, 34 + Math.sin(t * 2 + k) * 3); c.fill(); }
      // 심판(깃발 선생님): 명령이 끝나면 정답대로 깃발을 든다
      const showSt = fg.res ? fg.cur : (fg.cur || { b: 0, w: 0 });
      this.flagMan(c, 230, 420, 80, 7, showSt, { hat: 'gym', face: fg.res ? 'laugh' : 'smile' });
      // 명령 말풍선
      card(c, 400, 90, 1150, 200, 40, fg.res ? '#fff7c2' : '#fff');
      c.fillStyle = fg.res ? '#fff7c2' : '#fff'; c.beginPath(); c.moveTo(410, 220); c.lineTo(340, 300); c.lineTo(470, 260); c.fill();
      if (fg.text && P.ph === 'play') { c.font = '96px ' + FONT; const fs = Math.min(96, 96 * 1060 / Math.max(1, c.measureText(fg.text).width)); txt(c, fg.text, 975, 190, fs, fg.res ? '#888' : '#1d3fa0'); }
      else txt(c, P.ph === 'intro' ? '명령을 듣고 폰의 깃발을 올렸다 내렸다!' : '준비!', 975, 190, 56, '#222');
      if (fg.t1 && !fg.res && P.ph === 'play') { const q = Math.max(0, Math.min(1, (fg.t1 - now) / (fg.t1 - fg.t0))); rr(c, 440, 310, 1070, 26, 13, '#ddd'); rr(c, 440, 310, 1070 * q, 26, 13, q < 0.35 ? '#e63946' : '#27b56a'); }
      if (fg.res) txt(c, `⭕ ${fg.res.ok}명 / ${fg.res.n}명`, 975, 330, 44, '#27b56a', 'center', '#fff');
      pill(c, `${fg.n || 0} / ${fg.total || 0}`, 40, 70, 34, '#fff', INK, 'left');
      // 우리 반 깃발: 각자 지금 든 깃발 모양(교실 화면만 앎). 판정 뒤에는 ⭕/❌
      const ids = Object.keys(S.players).filter(id => S.players[id].c).slice(0, 40), n = ids.length, cols = Math.min(10, Math.max(1, Math.ceil(n / 3))), rows = Math.ceil(n / cols) || 1;
      const sz = Math.min(26, 520 / cols / 2.6), cw = 1500 / cols, rh = Math.min(120, 440 / rows);
      ids.forEach((id, k) => {
        const x = 50 + cw * ((k % cols) + 0.5), y = 520 + rh * ((k / cols) | 0) + 40, st = (g && g.st[id]) || fg.cur || { b: 0, w: 0 }, r = fg.res && fg.res.res && fg.res.res[id];
        this.flagMan(c, x, y, sz, S.players[id].c, st, { face: r === 1 ? 'laugh' : r === 2 ? 'dizzy' : 'smile' });
        txt(c, nameOf(S.players[id]), x, y + sz * 1.7, 16, '#222', 'center', '#fff');
        if (r) txt(c, r === 1 ? '⭕' : '❌', x + sz * 1.4, y - sz * 1.3, 26);
      });
      if (g) { const top = Object.keys(g.cor).sort((a, b) => g.cor[b] - g.cor[a] || (g.rt[a] || 0) - (g.rt[b] || 0)).slice(0, 3); if (top.length) txt(c, '🏅 ' + top.map(id => `${nameOf(S.players[id])} ${g.cor[id]}개`).join('  ·  '), 975, 400, 30, '#222', 'center', '#fff'); }
    }
  },

  /* ═════ 20 폭탄 단추 고르기 (장난감 공장) ═════
     단추 6개 중 하나를 몰래 골라요(마감 전에는 바꿀 수 있음). 마감되면 단추를 하나씩 눌러 보고, 폭탄 단추를 고른 친구는 펑!
     보통 단추 +10점, 황금 단추 +20점, 폭탄 0점(탈락 없음). 하: 폭탄 1 · 중: 폭탄 1 + 황금 1 · 상: 폭탄 2 + 황금 1 */
  btn: {
    setup(ctx) {
      const lv = LVOF(ctx), n = ctx.practice ? 2 : (ctx.opts.n || 5);
      ctx.setPub({ bb: { n: 0, total: n, lv } });
      return { lv, n, i: 0, pts: {}, boom: {}, safeN: {}, T: [0, 10000, 8000, 6000][lv] };
    },
    begin(ctx, g) { ctx.setPub({ ph: 'play' }); this.round(ctx, g); },
    round(ctx, g) {
      if (g.i >= g.n) return ctx.done();
      g.i++; g.picks = {}; g.cntT = null; g.R = Sim3.btnRound(Math.random, g.lv); g.open = true; g.until = ctx.now() + g.T;
      ctx.ask({ type: 'grid', cols: 3, rows: 2, label: '💣 폭탄이 아닐 것 같은 단추는?', change: true });
      ctx.setPub({ bb: { n: g.i, total: g.n, lv: g.lv, until: g.until, T: g.T / 1000, cnt: 0, rev: null } });
      ctx.beep(660, 0.08);
      ctx.after(g.T, () => this.close(ctx, g));
    },
    close(ctx, g) {
      g.open = false; ctx.askClose();
      const cnt = [0, 0, 0, 0, 0, 0]; Object.values(g.picks).forEach(k => cnt[k]++);
      g.cnt = cnt; g.rev = [];
      ctx.setPub({ bb: Object.assign({}, ctx.P().bb, { cnt: Object.keys(g.picks).length, rev: [], counts: cnt }) });
      ctx.active().forEach(id => { if (g.picks[id] == null) ctx.tell(id, { k: 'msg', b: '단추를 안 골랐어요', s: '이번 판은 0점 · 다음 판에 꼭!', c: '' }); });
      g.R.order.forEach((k, j) => ctx.after(900 + j * 750, () => this.press(ctx, g, k, j === g.R.order.length - 1)));
    },
    press(ctx, g, k, last) {
      const ty = g.R.type[k], who = Object.keys(g.picks).filter(id => g.picks[id] === k);
      g.rev.push([k, ty]);
      who.forEach(id => {
        if (ty === 'bomb') { g.boom[id] = (g.boom[id] || 0) + 1; ctx.stat(id, 'bbomb'); ctx.tell(id, { k: 'msg', b: '💥 펑! 폭탄 단추', s: '이번 판은 0점 · 괜찮아요, 다음 판!', c: 'red' }); }
        else { const p = ty === 'gold' ? 20 : 10; g.pts[id] = (g.pts[id] || 0) + p; g.safeN[id] = (g.safeN[id] || 0) + 1; ctx.score(id, p); ctx.tell(id, { k: 'msg', b: ty === 'gold' ? '✨ 황금 단추!' : '휴~ 살았다!', s: ctx.practice ? '연습판' : `+${p}점`, c: 'green' }); }
      });
      const [x, y] = this.pos(k);
      if (ty === 'bomb') { FX.burst(x, y, 40, ['#333', '#ff9f1c', '#ff3b3b', '#fff']); FX.pop(x, y - 120, '펑!', '#e63946', 70); FX.shake(12); ctx.beep(110, 0.4, 'sawtooth'); }
      else if (ty === 'gold') { FX.stars(x, y - 40, 16, '#ffd400'); FX.pop(x, y - 120, '황금!', '#d48a00', 56); ctx.beep(1320, 0.12); }
      else { FX.pop(x, y - 110, '딸깍', '#27b56a', 40); ctx.beep(520, 0.05, 'square'); }
      ctx.setPub({ bb: Object.assign({}, ctx.P().bb, { rev: g.rev.slice() }) });
      if (last) ctx.after(2200, () => this.round(ctx, g));
    },
    pos(k) { return [460 + (k % 3) * 340, 370 + ((k / 3) | 0) * 215]; },
    onEv(ctx, g, id, e) {   // 고른 인원 숫자는 0.5초에 한 번만 알린다(30명이 한꺼번에 눌러도 교실 화면이 버벅이지 않게)
      if (e.k !== 'ans' || !g.open || !(e.v >= 0 && e.v < 6)) return; g.picks[id] = e.v | 0;
      if (!g.cntT) g.cntT = ctx.after(500, () => { g.cntT = null; if (g.open) ctx.setPub({ bb: Object.assign({}, ctx.P().bb, { cnt: Object.keys(g.picks).length }) }); });
    },
    bot(ctx, g, id) { if (g.open && g.picks[id] == null && Math.random() < 0.25) ctx.botEv(id, { k: 'ans', v: (Math.random() * 6) | 0 }); },
    end(ctx, g) { return { type: 'solo', title: '폭탄 단추 점수', unit: '점', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.pts[id] || 0, b: g.boom[id] || 0 })), o => o.v * 100 - o.b, true) }; },
    draw(c, S, g) {
      const P = S.pub, bb = P.bb || {}, t = S.t, rev = bb.rev || [], cnt = bb.counts || [];
      sky(c, '#ffd9e8'); c.fillStyle = '#c99be8'; c.fillRect(0, 690, 1600, 210);
      for (let k = 0; k < 8; k++) { c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(100 + k * 200, 650 + Math.sin(t + k) * 4, 26, 0, 7); c.fill(); }   // 컨베이어 톱니
      card(c, 60, 24, 1220, 120, 28);
      const open = P.ph === 'play' && bb.until && !bb.counts;
      txt(c, open ? '💣 폭탄이 아닐 것 같은 단추를 폰에서 골라요!' : bb.counts ? (rev.length < 6 ? '하나씩 눌러 볼게요… 두근두근' : '이번 판 끝!') : P.ph === 'intro' ? '장난감 공장 · 폭탄 단추 고르기' : '준비!', 670, 84, 48, '#222');
      pill(c, `${bb.n || 0} / ${bb.total || 0}판`, 1440, 64, 34, '#fff');
      if (open) { timer(c, 1440, 240, Math.max(0, (bb.until - Net.now()) / 1000), bb.T || 8); txt(c, `고른 친구 ${bb.cnt || 0}명`, 1440, 360, 32, '#222', 'center', '#fff'); }
      // 기계 판
      rr(c, 250, 230, 1100, 470, 40, '#7a5ce0', INK, 8); rr(c, 270, 250, 1060, 430, 30, '#9b85ff');   // 단추 자리: pos()
      for (let k = 0; k < 6; k++) {
        const [x, y] = this.pos(k), r = rev.find(o => o[0] === k), ty = r && r[1], down = !!r;
        c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y + 46, 110, 34, 0, 0, 7); c.fill();
        rr(c, x - 120, y - 20, 240, 86, 30, '#4b3a8a', INK, 5);
        const col = ty === 'bomb' ? '#333' : ty === 'gold' ? '#ffd400' : ty === 'safe' ? '#8fe0a0' : ['#ff5a5f', '#3d8bff', '#27b56a', '#f5b301', '#ff8fc7', '#4dd4c6'][k];
        const lift = down ? 6 : -10 + (open ? Math.sin(t * 6 + k) * 4 : 0);
        c.fillStyle = col; c.beginPath(); c.ellipse(x, y + lift + 10, 92, 34, 0, 0, Math.PI); c.lineTo(x - 92, y + lift - 20); c.ellipse(x, y + lift - 20, 92, 34, 0, Math.PI, 0, true); c.closePath(); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
        c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x - 30, y + lift - 30, 30, 10, -0.2, 0, 7); c.fill();
        txt(c, ty === 'bomb' ? '💥' : ty === 'gold' ? '✨' : ty === 'safe' ? '✅' : String(k + 1), x, y + lift - 18, 48, ty ? '#222' : '#fff', 'center', ty ? null : INK);
        if (cnt.length) pill(c, (cnt[k] || 0) + '명', x, y + 82, 26, ty === 'bomb' ? '#e63946' : '#fff', ty === 'bomb' ? '#fff' : '#222');
      }
      if (g) { const top = Object.keys(g.pts).sort((a, b) => g.pts[b] - g.pts[a]).slice(0, 3); if (top.length) txt(c, '🏅 ' + top.map(id => `${nameOf(S.players[id])} ${g.pts[id]}점`).join('  ·  '), 800, 745, 32, '#fff', 'center', INK); }
      dressedCrowd(c, S, 840, 'party', rev.some(o => o[1] === 'bomb') ? 'shock' : 'smile');
    }
  },

  /* ═════ 11 마음 별자리 (하늘도시) — 무인도 자리 ═════
     질문 7개(v4.3: 내년의 나·내년에 바라는 친구 추가)에 폰으로 답을 적어요. 누가 썼는지는 어디에도 나오지 않고(선생님 조종판에도) 답만 별 카드로 떠요.
     답을 마감하면 선생님이 조종판에서 먼저 살펴보고(같은 답 묶기·가리기) '답 보여 주기'를 눌러야 큰 화면에 나와요.
     점수는 없어요. 답할 때마다 하늘에 별이 하나씩 생기고, 마지막에 우리 반 별자리와 한마디가 나와요.
     하·중·상 = 답할 시간 120·90·60초 (선생님이 '답 마감'으로 언제든 닫을 수 있음) */
  sky: {
    Q: [
      { q: '우리 반에서 가장 마음씨가 착한 친구는 누구인가요?', sub: '친한 친구는 빼고 생각해요', ph: '친구 이름', max: 12 },
      { q: '그 친구를 그렇게 생각한 이유는 무엇인가요?', sub: '', ph: '예) 모르는 친구에게도 먼저 도와줘요', max: 60 },
      { q: '내가 스스로 잘하는 점은 무엇인가요?', sub: '성격과 관련된 점을 적어요', ph: '예) 끝까지 포기하지 않아요', max: 60 },
      { q: '우리 반에서 벌어지고 있는 속상한 일은 무엇이 있나요?', sub: '욕설, 비난처럼 바뀌었으면 하는 일 · 친구 이름은 쓰지 않아요', ph: '예) 장난으로 하는 욕', max: 60 },
      { q: '우리 반이 어떻게 변화되었으면 좋겠나요?', sub: '', ph: '예) 서로 고맙다는 말을 더 했으면', max: 60 },
      { q: '내년에 나는 어떤 사람이 되어 있을까요?', sub: '1년 뒤의 나를 떠올려 봐요', ph: '예) 친구 말을 끝까지 들어 주는 사람', max: 60 },
      { q: '내년에는 어떤 친구들이 많았으면 하나요?', sub: '친구 이름은 쓰지 않아요', ph: '예) 먼저 인사해 주는 친구', max: 60 }
    ],
    END: ['우리 모두는 한 명 한 명 우주의 중심이랍니다.', '누구든 소중하고 짧은 인생,', '서로 도와주며 행복하게 살아봅시다.'],
    PAGE: 12,
    setup(ctx) {
      const lv = LVOF(ctx), qs = ctx.practice ? this.Q.slice(0, 1) : this.Q.slice(0, Math.min(this.Q.length, ctx.opts.n || this.Q.length));
      ctx.setPub({ sk: { n: 0, total: qs.length, stars: 0 } });
      return { qs, i: -1, T: [0, 120000, 90000, 60000][lv], ans: {}, stars: [], total: 0, r: Math.random };
    },
    begin(ctx, g) { this.q(ctx, g); },
    q(ctx, g) {
      g.i++; if (g.i >= g.qs.length) return this.finale(ctx, g);
      const Q = g.qs[g.i]; g.ans = {}; g.open = true; g.until = ctx.now() + g.T; g.groups = null; g.page = 0;
      ctx.ask({ type: 'text', label: Q.q, ph: Q.ph, max: Q.max, change: true, sub: Q.sub });
      ctx.setPub({ ph: 'play', sk: { n: g.i + 1, total: g.qs.length, q: Q.q, sub: Q.sub, until: g.until, T: g.T / 1000, cnt: 0, stars: g.stars.length, show: null }, can: 'close', canLabel: '⏹ 답 마감' });
      clearTimeout(g.tm); g.tm = ctx.after(g.T, () => this.close(ctx, g));
    },
    close(ctx, g) {
      if (!g.open) return; g.open = false; clearTimeout(g.tm); ctx.askClose();
      // 같은 답(띄어쓰기·문장부호만 다른 답)은 묶는다. 누가 썼는지는 남기지 않는다
      const by = {}; Object.values(g.ans).forEach(v => { const k = Sim2.norm(v) || v; (by[k] = by[k] || { k, label: v, n: 0, out: false, hide: false }).n++; });
      g.groups = Object.values(by).sort((a, b) => b.n - a.n);
      this.pushReview(ctx, g);
      ctx.setPub({ ph: 'review', sk: Object.assign({}, ctx.P().sk, { cnt: Object.keys(g.ans).length }), can: 'show', canLabel: '✨ 답 보여 주기' });
      ctx.active().forEach(id => ctx.tell(id, g.ans[id] != null ? { k: 'msg', b: '마음이 별이 되었어요 ⭐', s: '선생님이 살펴본 뒤 큰 화면에 떠요 (이름은 안 나와요)', c: 'green' } : { k: 'msg', b: '이번 질문은 건너뛰었어요', s: '다음 질문에 마음을 들려줘요', c: '' }));
    },
    pushReview(ctx, g) { ctx.priv({ review: g.groups.map(x => ({ k: x.k, label: x.label, n: x.n, out: x.out, hide: x.hide })) }); },
    shown(g) { return (g.groups || []).filter(x => !x.out && !x.hide); },
    show(ctx, g) {
      const L = this.shown(g), pages = Math.max(1, Math.ceil(L.length / this.PAGE)), last = g.i + 1 >= g.qs.length;
      const items = L.slice(g.page * this.PAGE, (g.page + 1) * this.PAGE).map(x => [x.label, x.n]);
      ctx.priv({});
      ctx.setPub({ ph: 'reveal', sk: Object.assign({}, ctx.P().sk, { show: items, page: g.page + 1, pages, shownN: L.length }), can: 'next', canLabel: g.page + 1 < pages ? `다음 답 보기 (${g.page + 1}/${pages})` : last ? '🌌 우리 반 별자리 보기' : '다음 질문' });
      ctx.beep(990, 0.1);
    },
    finale(ctx, g) { ctx.setPub({ ph: 'finale', sk: Object.assign({}, ctx.P().sk, { show: null, fin: true, stars: g.stars.length }), can: 'next', canLabel: '마치기' }); g.fin = true; ctx.beep(660, 0.1); setTimeout(() => ctx.beep(990, 0.2), 150); },
    cmd(ctx, g, m) {
      const P = ctx.P();
      if (m.t === 'close' && g.open) { this.close(ctx, g); return true; }
      if (m.t === 'show' && P.ph === 'review') { g.page = 0; this.show(ctx, g); return true; }
      if (m.t === 'next' && P.ph === 'reveal') { const pages = Math.ceil(this.shown(g).length / this.PAGE); if (g.page + 1 < pages) { g.page++; this.show(ctx, g); } else this.q(ctx, g); return true; }
      if (m.t === 'next' && P.ph === 'finale') { ctx.done(); return true; }
      if (P.ph === 'review' && g.groups) {   // 조종판의 답 살펴보기: 가리기·주제와 안 맞음(= 안 보이기)·같은 답 묶기
        const f = k => g.groups.find(x => x.k === k);
        if (m.t === 'shide' && f(m.k)) { f(m.k).hide = !f(m.k).hide; this.pushReview(ctx, g); return true; }
        if (m.t === 'sout' && f(m.k)) { f(m.k).out = !f(m.k).out; this.pushReview(ctx, g); return true; }
        if (m.t === 'smerge' && f(m.from) && f(m.into) && m.from !== m.into) { f(m.into).n += f(m.from).n; g.groups = g.groups.filter(x => x.k !== m.from); this.pushReview(ctx, g); return true; }
      }
    },
    onEv(ctx, g, id, e) {
      if (e.k !== 'ans' || !g.open) return;
      const v = String(e.v || '').replace(/\s+/g, ' ').trim().slice(0, 60); if (!v) return;
      if (g.ans[id] == null) { g.stars.push({ x: 80 + g.r() * 1440, y: 170 + g.r() * 470, s: 0.6 + g.r() * 0.8, t: ctx.now(), q: g.i }); g.total++; ctx.stat(id, 'skystar'); }
      g.ans[id] = v;
      if (!g.cntT) g.cntT = ctx.after(500, () => { g.cntT = null; if (g.open) ctx.setPub({ sk: Object.assign({}, ctx.P().sk, { cnt: Object.keys(g.ans).length, stars: g.stars.length }) }); });
    },
    bot(ctx, g, id) {
      if (!g.open || g.ans[id] != null || Math.random() > 0.2) return;
      const S = [['딸기', '토마토', '키위', '수박'], ['모르는 친구도 먼저 도와줘요', '항상 웃으면서 인사해요', '물건을 빌려줘요'], ['끝까지 포기하지 않아요', '친구 말을 잘 들어줘요', '약속을 잘 지켜요'], ['장난으로 하는 욕', '뒤에서 흉보기', '놀리는 별명'], ['서로 고맙다는 말을 더 했으면', '다 같이 사이좋게', '욕 없는 반']][g.i % 5];
      ctx.botEv(id, { k: 'ans', v: S[(Math.random() * S.length) | 0] });
    },
    end(ctx, g) { return { type: 'class', title: '마음 별자리 · 하늘도시', big: '🌌 모두가 우주의 중심', lines: [`우리 반이 띄운 마음 별 ${g.stars.length}개`].concat(this.END.slice(1)) }; },
    draw(c, S, g) {
      const P = S.pub, sk = P.sk || {}, t = S.t, now = Net.now();
      const sg = c.createLinearGradient(0, 0, 0, 900); sg.addColorStop(0, '#0b1240'); sg.addColorStop(0.6, '#2a2f7a'); sg.addColorStop(1, '#6a5aa8'); c.fillStyle = sg; c.fillRect(0, 0, 1600, 900);
      for (let k = 0; k < 70; k++) { const x = (k * 263) % 1600, y = (k * 157) % 640; c.fillStyle = `rgba(255,255,255,${0.25 + 0.25 * Math.sin(t * 2 + k)})`; c.fillRect(x, y, 3, 3); }
      // 하늘도시: 구름 위의 작은 마을
      cloud(c, 200, 840, 90, 'rgba(255,255,255,.85)'); cloud(c, 800, 860, 120, 'rgba(255,255,255,.85)'); cloud(c, 1400, 840, 95, 'rgba(255,255,255,.85)');
      [[120, 70], [230, 110], [330, 80], [700, 120], [820, 150], [930, 100], [1300, 90], [1420, 130], [1520, 70]].forEach(([x, h], k) => { rr(c, x - 34, 800 - h, 68, h, 8, '#3a3f86', INK, 3); for (let w = 0; w < h / 30 - 1; w++) { c.fillStyle = (k + w) % 3 ? '#ffe680' : '#7c84d6'; c.fillRect(x - 18, 812 - h + w * 30, 12, 14); c.fillRect(x + 6, 812 - h + w * 30, 12, 14); } });
      // 마음 별: 답이 올 때마다 하나씩 (교실 화면만 위치를 앎)
      const stars = (g && g.stars) || [];
      if (sk.fin && stars.length > 1) {   // 별자리: 가까운 별끼리 잇기
        c.strokeStyle = 'rgba(255,240,180,.35)'; c.lineWidth = 2;
        stars.forEach((a, i) => { let b = null, bd = 1e9; stars.forEach((q, j) => { if (j !== i) { const d = Math.hypot(a.x - q.x, a.y - q.y); if (d < bd) { bd = d; b = q; } } }); if (b) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } });
      }
      stars.forEach((s, k) => { const age = Math.min(1, (now - s.t) / 1200), y = s.y + (1 - easeOut(age)) * 400, tw = 1 + 0.15 * Math.sin(t * 3 + k); c.globalAlpha = age; txt(c, '★', s.x, y, 26 * s.s * tw, ['#ffe680', '#fff', '#ffc2e0', '#b5f0ff'][s.q % 4]); c.globalAlpha = 1; });
      if (P.ph === 'intro' || !sk.n) { card(c, 300, 230, 1000, 300, 40, 'rgba(255,255,255,.95)'); txt(c, '🌌 마음 별자리', 800, 320, 80, '#2a2f7a'); txt(c, '질문에 답하면 내 마음이 하늘에 별로 떠요', 800, 410, 40, '#444'); txt(c, '누가 썼는지는 나오지 않아요 · 솔직하게, 따뜻하게', 800, 470, 32, '#8a3ffc'); return; }
      if (sk.fin) {
        card(c, 220, 220, 1160, 340, 44, 'rgba(255,255,255,.93)');
        this.END.forEach((l, k) => txt(c, l, 800, 300 + k * 92, k ? 50 : 54, k ? '#2a2f7a' : '#8a3ffc'));
        txt(c, `우리 반이 띄운 마음 별 ${stars.length}개`, 800, 610, 36, '#fff7c2', 'center', INK);
        return;
      }
      rr(c, 60, 24, 1480, 150, 30, 'rgba(255,255,255,.95)', INK, 6);
      txt(c, `질문 ${sk.n} / ${sk.total}`, 100, 56, 28, '#8a3ffc', 'left');
      wrapText(c, sk.q || '', 760, 112, 1180, 48, '#222');
      if (sk.sub) txt(c, sk.sub, 800, 200, 30, '#fff7c2', 'center', INK);
      if (P.ph === 'play') {
        timer(c, 1440, 320, Math.max(0, (sk.until - now) / 1000), sk.T || 90);
        txt(c, `마음을 보낸 친구 ${sk.cnt || 0}명`, 800, 470, 52, '#fff', 'center', INK);
        txt(c, '폰에 적어서 보내요 · 마감 전에는 고쳐 쓸 수 있어요', 800, 540, 32, '#dfe3ff');
      } else if (P.ph === 'review') {
        txt(c, `별 ${sk.cnt || 0}개가 모였어요`, 800, 430, 56, '#fff', 'center', INK);
        txt(c, '선생님이 마음을 살펴보고 있어요… ✨', 800, 510, 38, '#dfe3ff');
      } else if (P.ph === 'reveal' && sk.show) {
        const L = sk.show; if (!L.length) { txt(c, '보여 줄 답이 없어요', 800, 450, 48, '#fff'); return; }
        const cols = L.length <= 4 ? 2 : 3, rows = Math.ceil(L.length / cols), cw = 1460 / cols, ch = Math.min(150, 590 / rows), fs = Math.min(40, ch * 0.3);
        L.forEach(([label, n], k) => {
          const x = 70 + (k % cols) * cw, y = 240 + ((k / cols) | 0) * ch;
          rr(c, x + 8, y + 8, cw - 16, ch - 16, 22, 'rgba(255,255,255,.95)', '#ffd400', 4);
          txt(c, '★', x + 38, y + 38, 30, '#f5b301');
          wrapText(c, label, x + cw / 2, y + ch / 2, cw - 100, fs, '#222');
          if (n > 1) pill(c, '×' + n, x + cw - 40, y + 34, 24, '#ff5a5f', '#fff', 'right');
        });
        if (sk.pages > 1) txt(c, `${sk.page} / ${sk.pages}쪽`, 1500, 880, 26, '#fff', 'right');
      }
    }
  },

  /* ═════ 23 겹치면 사라지는 다리 (용암 협곡) ═════
     판마다 다리 블록 6~8가지 중 하나를 폰에서 몰래 고른다(마감 전엔 바꿀 수 있음).
     같은 블록을 고른 사람이 적을수록 멀리 간다: 혼자 3칸 · 2명 2칸 · 3명 1칸 · 4명 이상은 와르르 0칸.
     상에는 ⭐황금 블록: 혼자 고르면 5칸, 둘 이상이면 0칸. 6판 뒤 멀리 간 순(같으면 공동).
     하: 블록 8가지·15초 · 중: 6가지·10초 · 상: 6가지(황금 포함)·7초 */
  bridge: {
    KINDS: [['빨강', '#ff5a5f', '▬'], ['파랑', '#3d8bff', '■'], ['초록', '#27b56a', '▲'], ['노랑', '#e0b000', '◆'], ['보라', '#8a3ffc', '●'], ['주황', '#ff8a1c', '✚'], ['분홍', '#ff6fae', '♥'], ['하늘', '#22b8d6', '★']],
    SHAPE: [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]],
    GOAL: 15,
    setup(ctx) {
      const lv = LVOF(ctx), n = ctx.practice ? 2 : (ctx.opts.n || 6), K = lv === 1 ? 8 : 6;
      ctx.setPub({ br: { n: 0, total: n, lv, K } });
      return { lv, n, K, i: 0, dist: {}, gain: {}, T: [0, 15000, 10000, 7000][lv], gold: lv === 3 ? K - 1 : -1 };
    },
    begin(ctx, g) { ctx.setPub({ ph: 'play' }); this.round(ctx, g); },
    opts(g) { return Array.from({ length: g.K }, (_, k) => k === g.gold ? ['황금', '#c99a00', '⭐'] : this.KINDS[k]); },
    round(ctx, g) {
      if (g.i >= g.n) return ctx.done();
      g.i++; g.picks = {}; g.open = true; g.until = ctx.now() + g.T; g.cntT = null;
      const O = this.opts(g);
      ctx.ask({ type: 'choice', opts: O.map(o => o[0]), colors: O.map(o => o[1]), syms: O.map(o => o[2]), label: '🧱 다리 블록을 하나 골라요 · 남들과 겹치면 와르르!', change: true });
      ctx.setPub({ br: Object.assign({}, ctx.P().br, { n: g.i, until: g.until, T: g.T / 1000, cnt: 0, rev: null, dist: g.dist }) });
      ctx.beep(660, 0.08);
      ctx.after(g.T, () => this.close(ctx, g));
    },
    stepsFor(g, k, c) { if (k === g.gold) return c === 1 ? 5 : 0; return c === 1 ? 3 : c === 2 ? 2 : c === 3 ? 1 : 0; },
    close(ctx, g) {
      g.open = false; ctx.askClose();
      const cnt = Array(g.K).fill(0); Object.values(g.picks).forEach(k => cnt[k]++);
      const rev = cnt.map((c, k) => [c, this.stepsFor(g, k, c)]);
      ctx.active().forEach(id => {
        const k = g.picks[id];
        if (k == null) { ctx.tell(id, { k: 'msg', b: '블록을 안 골랐어요', s: '이번 판은 제자리 · 다음 판에 꼭!', c: '' }); return; }
        const [c, st] = rev[k]; g.dist[id] = (g.dist[id] || 0) + st; g.gain[id] = st; if (st) ctx.score(id, st * 5);
        ctx.tell(id, st ? { k: 'msg', b: c === 1 ? (k === g.gold ? '⭐ 황금 독차지! 5칸 전진' : '혼자 골랐어요! 3칸 전진') : `${c}명이 같이 골라 ${st}칸 전진`, s: `지금까지 ${g.dist[id]}칸`, c: 'green' } : { k: 'msg', b: '와르르! 0칸', s: `${c}명이나 같은 블록을 골랐어요`, c: 'red' });
        if (st === 0) ctx.stat(id, 'brfall'); else if (c === 1) ctx.stat(id, 'bralone');
      });
      ctx.setPub({ br: Object.assign({}, ctx.P().br, { cnt: Object.keys(g.picks).length, rev, dist: g.dist, revT: ctx.now() }) });
      rev.forEach(([c, st], k) => ctx.after(300 + k * 260, () => { if (c) { if (st) ctx.beep(500 + st * 120, 0.06); else { ctx.beep(140, 0.18, 'sawtooth'); FX.shake(4); } } }));
      ctx.after(300 + g.K * 260 + 2600, () => this.round(ctx, g));
    },
    onEv(ctx, g, id, e) {
      if (e.k !== 'ans' || !g.open || !(e.v >= 0 && e.v < g.K)) return; g.picks[id] = e.v | 0;
      if (!g.cntT) g.cntT = ctx.after(500, () => { g.cntT = null; if (g.open) ctx.setPub({ br: Object.assign({}, ctx.P().br, { cnt: Object.keys(g.picks).length }) }); });
    },
    bot(ctx, g, id) { if (g.open && g.picks[id] == null && Math.random() < 0.2) ctx.botEv(id, { k: 'ans', v: Math.random() < 0.3 ? 0 : (Math.random() * g.K) | 0 }); },
    end(ctx, g) { return { type: 'solo', title: '다리를 건넌 칸 수', unit: '칸', rows: Sim.rankBy(ctx.active().map(id => ({ id, v: g.dist[id] || 0 })), o => o.v, true) }; },
    block(c, x, y, s, k, O, broken, t) {
      const col = O[k] ? O[k][1] : '#999', sh = this.SHAPE[k % this.SHAPE.length];
      sh.forEach(([bx, by], m) => { const dx = broken ? Math.sin(m * 2 + k) * (t * 120) : 0, dy = broken ? t * t * 600 : 0; c.globalAlpha = broken ? Math.max(0, 1 - t * 0.8) : 1; rr(c, x + bx * s + dx, y + by * s + dy, s - 4, s - 4, 6, col, INK, 3); });
      c.globalAlpha = 1;
    },
    draw(c, S, g) {
      const P = S.pub, br = P.br || {}, t = S.t, now = Net.now(), K = br.K || 6, O = g ? this.opts(g) : this.KINDS.slice(0, K);
      const lg = c.createLinearGradient(0, 0, 0, 900); lg.addColorStop(0, '#3b1a12'); lg.addColorStop(0.35, '#7a2a12'); lg.addColorStop(1, '#ff6a1a'); c.fillStyle = lg; c.fillRect(0, 0, 1600, 900);
      for (let k = 0; k < 40; k++) { const x = (k * 197 + t * 20) % 1700 - 50, y = 640 + (k * 53) % 240; c.fillStyle = `rgba(255,${180 + (k % 3) * 25},60,${0.35 + 0.25 * Math.sin(t * 3 + k)})`; c.beginPath(); c.arc(x, y, 6 + (k % 4) * 3, 0, 7); c.fill(); }
      // 블록 고르기 판(위)
      const cw = Math.min(180, 1400 / K);
      for (let k = 0; k < K; k++) {
        const x = 800 - (K * cw) / 2 + k * cw, y = 40, rv = br.rev && br.rev[k], q = br.revT ? Math.max(0, (now - br.revT - 300 - k * 260) / 1000) : 0, shown = rv && q > 0;
        card(c, x + 6, y, cw - 12, 200, 20, shown ? (rv[1] ? '#e9ffe9' : '#ffe1e1') : '#fff');
        this.block(c, x + cw / 2 - 40, y + 26, 22, k, O, shown && !rv[1], Math.min(1.2, q));
        txt(c, O[k] ? (k === (g && g.gold) ? '⭐ ' : '') + O[k][0] : '', x + cw / 2, y + 128, 26, O[k] ? O[k][1] : '#222');
        if (shown) txt(c, rv[0] ? `${rv[0]}명 → ${rv[1] ? '+' + rv[1] + '칸' : '와르르'}` : '0명', x + cw / 2, y + 170, 24, rv[1] ? '#1e7a3a' : '#b3261e');
        else if (P.ph === 'play' && !br.rev) txt(c, '?', x + cw / 2, y + 170, 30, '#999');
      }
      if (P.ph === 'play' && br.until && !br.rev) { txt(c, `고른 친구 ${br.cnt || 0}명 · ${Math.max(0, Math.ceil((br.until - now) / 1000))}초`, 800, 290, 38, '#fff', 'center', INK); }
      pill(c, `${br.n || 0} / ${br.total || 0}판`, 40, 690, 30, '#fff', '#222', 'left');
      // 용암 위 다리: 출발 → 결승(${GOAL}칸). 각자 간 칸 위에 서 있음
      const dist = br.dist || {}, ids = Object.keys(S.players).filter(id => S.players[id].c), mx = Math.max(this.GOAL, ...ids.map(id => dist[id] || 0)), tw = 1440 / (mx + 1), by = 560;
      for (let k = 0; k <= mx; k++) { const x = 80 + k * tw; rr(c, x + 2, by, tw - 4, 40, 8, k === 0 ? '#9a8070' : k >= this.GOAL ? '#ffd400' : '#c8a27a', INK, 3); if (k % 5 === 0) txt(c, String(k), x + tw / 2, by + 62, 22, '#fff'); }
      txt(c, '🏁', 80 + this.GOAL * tw + tw / 2, by - 30, 40);
      const at = {}; ids.forEach(id => { const d = dist[id] || 0; (at[d] = at[d] || []).push(id); });
      Object.keys(at).forEach(d => { const L = at[d], x = 80 + d * tw + tw / 2, gap = Math.min(42, 220 / L.length); L.forEach((id, m) => drawChar(c, x + (m % 2 ? 8 : -8), by - 26 - m * gap, Math.min(24, tw * 0.45), S.players[id].c, { cache: true, face: g && g.gain[id] === 0 && br.rev ? 'dizzy' : 'smile' })); });
      if (g) { const top = ids.slice().sort((a, b) => (dist[b] || 0) - (dist[a] || 0)).slice(0, 3).filter(id => dist[id]); if (top.length) txt(c, '🏅 ' + top.map(id => `${nameOf(S.players[id])} ${dist[id]}칸`).join('  ·  '), 800, 850, 30, '#fff', 'center', INK); }
    }
  }
};

/* 여행지 목록에 연결하고, 첫 안내 화면의 규칙을 붙인다 */
Object.keys(GAMEDEF).forEach(k => { GAMES[k].ready = true; if (GAMEDEF[k].team) GAMES[k].team = true; });
Object.assign(RULES, {
  mole: ['두더지는 큰 화면에만 나와요', '잘 보고 폰을 탭해서 뿅망치!', '서버에 먼저 도착한 한 명만 잡아요', '아무 때나 막 누르면 잠깐 쉬어야 해요'],
  beat: ['바늘이 노란 구간을 지나가요', '구간 안이라고 생각할 때 폰을 한 번만 탭', '빠른 사람이 아니라 구간 안에 누른 사람이 성공', '성공한 인원이 우리 반 기록이 돼요'],
  taste: ['두 가게 중 하나를 골라요', '마감 전에는 몇 명이 골랐는지 몰라요', '더 많이 고른 쪽 모두 +10점', '동점이면 투표한 사람 모두 +10점'],
  tquiz: ['선생님이 먼저 몰래 답을 골라요', '선생님의 답을 예상해 폰에서 골라요', '맞히면 +10점', '마감 뒤 모두의 선택과 선생님 답 공개'],
  memory: ['진열대 물건을 잠깐 보여 줘요', '셔터가 내려가면 폰에서 답해요', '빨리가 아니라 정확하게!', '정답이면 +10점'],
  zoom: ['사진의 아주 작은 부분부터 보여 줘요', '폰에 답을 적어요 (단서마다 한 번)', '첫 단서 30점, 두 번째 20점, 세 번째 10점', '틀려도 다음 단서에서 다시 도전'],
  ten: ['"준비!!!" 다음에 "시작!!!"이 나오면 세기 시작', '마음속으로 정해진 초를 세고 폰을 한 번 탭', '1판 10초 → 2판 13초 → 3판 15초', '정해진 초에 가장 가까운 사람이 1등'],
  marble: ['모두의 구슬이 동시에 떨어져요 · 폰으로는 응원만!', '엘리베이터 ▲에 타면 위로 끌려 올라가요', '깔때기에 몰리면 병목 발사대가 슝! 되돌이 파이프에 빠지면 다시 위로', '먼저 결승선을 통과한 순서대로 · 최대 2분'],
  sky: ['질문 7개에 폰으로 내 마음을 적어요', '누가 썼는지는 나오지 않고 답만 별 카드로 떠요', '선생님이 먼저 살펴본 뒤 큰 화면에 보여 줘요', '점수는 없어요 · 솔직하고 따뜻하게!'],
  bridge: ['다리 블록 중 하나를 폰에서 몰래 골라요 (마감 전엔 바꿀 수 있어요)', '같은 블록을 고른 사람이 적을수록 멀리 가요: 혼자 3칸 · 2명 2칸 · 3명 1칸', '4명 이상 같은 걸 고르면 와르르! 0칸', '남들이 안 고를 블록을 맞히는 눈치 싸움 · 멀리 간 사람이 1등'],
  flag: ['큰 화면의 명령을 보고 폰의 깃발을 눌러요 (누를 때마다 올렸다↔내렸다)', '왼쪽 파랑 = 청기, 오른쪽 하양 = 백기', "'~하지 마'는 그 깃발을 그대로 두기! 바꾸면 틀려요", '시간이 끝날 때 깃발이 명령과 같으면 +10점'],
  btn: ['단추 6개 중 하나를 폰에서 몰래 골라요 (마감 전엔 바꿀 수 있어요)', '마감되면 단추를 하나씩 눌러 봐요… 두근두근', '보통 단추 +10점 · ✨ 황금 단추 +20점', '💥 폭탄 단추를 고른 친구는 펑! 그 판만 0점 (탈락 없음)'],
  diff: ['왼쪽이 원본, 오른쪽이 틀린 그림', '폰에서 확대해 틀린 곳을 터치', '먼저 고친 한 명만 +10점', '아무 데나 막 누르면 잠겨요']
});

/* 틀린 그림 찾기 기본 사진: a는 원본, b는 5곳을 고친 그림 (1600x900). lv 난이도에서 나온다 */
var DIFF_PHOTOS = {
  cabin: { a: 'img/diff_cabin.jpg', b: 'img/diff_cabin_b.jpg', title: '숲속 오두막 거실', lv: 3, spots: [
    { x: 195, y: 330, r: 45 },   // 액자 속 빨간 꽃 → 노란 꽃
    { x: 1183, y: 295, r: 48 },  // 벽난로 위 조명이 없어짐
    { x: 700, y: 770, r: 72 },   // 초록 둥근 의자 → 남색
    { x: 278, y: 512, r: 36 },   // 선반 위 황금색 화병 → 청록색
    { x: 188, y: 455, r: 32 }    // 둘째 칸 하얀 작은 병 두 개가 없어짐
  ] },
  // v4: Unsplash 무료 사진(Unsplash License) 위에 손으로 5곳을 바꿈. 원본 사진 주소는 img/CREDITS.txt
  market: { a: 'img/diff_market.jpg', b: 'img/diff_market_b.jpg', title: '과일·채소 시장', lv: 3, credit: '사진: Unsplash', spots: [
    { x: 1092, y: 556, r: 52 },  // 파란 가격표 → 빨간 가격표
    { x: 300, y: 445, r: 60 },   // 빨간 파프리카 하나 → 노란 파프리카
    { x: 1283, y: 428, r: 44 },  // 레몬 하나 → 라임(초록)
    { x: 614, y: 281, r: 46 },   // 빨간 토마토 하나 → 초록 토마토
    { x: 1338, y: 852, r: 40 }   // 당근 묶은 하늘색 테이프 → 노란 테이프
  ] },
  playground: { a: 'img/diff_playground.jpg', b: 'img/diff_playground_b.jpg', title: '알록달록 놀이터', lv: 3, credit: '사진: Unsplash', spots: [
    { x: 225, y: 585, r: 66 },   // 왼쪽 초록 미끄럼틀 마디 → 보라
    { x: 1368, y: 588, r: 56 },  // 오른쪽 보라 미끄럼틀 마디 → 주황
    { x: 667, y: 472, r: 46 },   // 노란 판의 토성 그림이 없어짐
    { x: 745, y: 198, r: 32 },   // 지붕 뿔 하나 → 파란 뿔
    { x: 812, y: 645, r: 64 }    // 노란 사다리 → 빨간 사다리
  ] },
  // 중: 진짜 사진 2장, 눈에 잘 띄는 4곳
  playroom: { a: 'img/diff_playroom.jpg', b: 'img/diff_playroom_b.jpg', title: '장난감 놀이방', lv: 2, credit: '사진: Unsplash', spots: [
    { x: 915, y: 505, r: 52 },   // 청록 기차 → 노란 기차
    { x: 730, y: 738, r: 46 },   // 빨간 기차 → 파란 기차
    { x: 140, y: 805, r: 76 },   // 연두 곰 카드 → 분홍 카드
    { x: 410, y: 390, r: 150 }   // 노란 상자 → 하늘색 상자
  ] },
  shelf: { a: 'img/diff_shelf.jpg', b: 'img/diff_shelf_b.jpg', title: '선물·인형 진열장', lv: 2, credit: '사진: Unsplash', spots: [
    { x: 680, y: 712, r: 34 },   // 주황 인형의 주황 코 → 초록 코
    { x: 1180, y: 790, r: 95 },  // 토끼 빨간 체크 원피스 → 파란 체크
    { x: 1440, y: 650, r: 72 },  // 고양이 파란 모자 → 빨간 모자
    { x: 570, y: 110, r: 100 }   // 선물 봉투 초록 리본 → 분홍 리본
  ] },
  // 하: 진짜 사진 3장, 크게 바뀐 3곳
  slide: { a: 'img/diff_slide.jpg', b: 'img/diff_slide_b.jpg', title: '파란 하늘 놀이터', lv: 1, credit: '사진: Unsplash', spots: [
    { x: 1058, y: 734, r: 183 },  // 노란 미끄럼틀 → 파란 미끄럼틀
    { x: 393, y: 727, r: 92 },  // 초록 미끄럼틀 → 빨간 미끄럼틀
    { x: 609, y: 303, r: 60 }   // 보라 지붕 → 노란 지붕
  ] },
  cars: { a: 'img/diff_cars.jpg', b: 'img/diff_cars_b.jpg', title: '장난감 자동차 선반', lv: 1, credit: '사진: Unsplash', spots: [
    { x: 1099, y: 519, r: 204 },  // 노란 스포츠카 → 파란 차
    { x: 617, y: 447, r: 131 },  // 빨간 옛날 자동차 → 초록 차
    { x: 230, y: 409, r: 109 }   // 왼쪽 노란 차 → 빨간 차
  ] },
  balls: { a: 'img/diff_balls.jpg', b: 'img/diff_balls_b.jpg', title: '알록달록 공 바구니', lv: 1, credit: '사진: Unsplash', spots: [
    { x: 1250, y: 467, r: 202 },  // 오른쪽 농구공 노란 조각 → 보라
    { x: 735, y: 567, r: 175 },  // 왼쪽 농구공 초록 조각 → 주황
    { x: 266, y: 226, r: 144 }   // 테니스공 → 분홍 공
  ] },
  // 중: 3번째 사진
  classroom: { a: 'img/diff_classroom.jpg', b: 'img/diff_classroom_b.jpg', title: '노란 벽 교실', lv: 2, credit: '사진: Unsplash', spots: [
    { x: 635, y: 125, r: 35 },  // 분홍 컵케이크 그림 → 초록
    { x: 1388, y: 488, r: 65 },  // 파란 바구니 → 주황 바구니
    { x: 1450, y: 235, r: 35 },  // 분홍 동그라미 표지 → 파랑
    { x: 933, y: 824, r: 89 }   // 파란 의자 → 빨간 의자
  ] }
};

/* 사진 확대 탐정 기본 사진 (Unsplash 무료 사진, 1600x900). cx, cy = 첫 단서 가운데, w = 단서마다 보이는 폭(전체 대비) */
var ZOOM_SEEN = {};   // v4.1: 한 행사에서 사진이 나온 횟수(같은 사진이 되풀이되지 않게)
var ZOOM_PHOTOS = [
  // 하: 모양이 조금 보여요
  { photo: 'img/zoom/soccer.jpg', ans: '축구공', alts: ['축구', '사커볼', '축구 공'], cx: 790, cy: 380, w: [0.1, 0.35, 1], lv: 1 },
  { photo: 'img/zoom/tennis.jpg', ans: '테니스공', alts: ['테니스', '테니스 공'], cx: 700, cy: 330, w: [0.1, 0.35, 1], lv: 1 },
  { photo: 'img/zoom/watermelon.jpg', ans: '수박', alts: ['수박 조각'], cx: 700, cy: 333, w: [0.1, 0.35, 1], lv: 1 },
  // 중: 무늬와 색만 보여요
  { photo: 'img/zoom/basketball.jpg', ans: '농구공', alts: ['농구', '농구 공'], cx: 1000, cy: 480, w: [0.08, 0.3, 1], lv: 2 },
  { photo: 'img/zoom/strawberry.jpg', ans: '딸기', alts: ['스트로베리'], cx: 800, cy: 400, w: [0.08, 0.3, 1], lv: 2 },
  { photo: 'img/zoom/pineapple.jpg', ans: '파인애플', alts: ['파인 애플'], cx: 800, cy: 433, w: [0.08, 0.3, 1], lv: 2 },
  // 상: 질감만 보여요
  { photo: 'img/zoom/zebra.jpg', ans: '얼룩말', alts: ['얼룩 말'], cx: 500, cy: 433, w: [0.07, 0.28, 1], lv: 3 },
  { photo: 'img/zoom/golf.jpg', ans: '골프공', alts: ['골프', '골프 공'], cx: 720, cy: 215, w: [0.07, 0.28, 1], lv: 3 },
  { photo: 'img/zoom/cat.jpg', ans: '고양이', alts: ['검은 고양이', '검은고양이', '냥이', '고양이 눈'], cx: 1100, cy: 250, w: [0.07, 0.28, 1], lv: 3 }
];
