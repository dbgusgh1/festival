/* v4.8 ── 29 🏰 모둠 벽돌 깨기(벽돌 성). 실시간 모둠 대항: 모둠마다 판 하나, 판 아래를 모둠 인원수만큼 구역으로 나눠 구역마다 한 명이 막대를 맡는다.
   규칙·판정은 js/sim6.js `Sim6.Board`(교실 화면이 판정). 모둠은 조종판의 기존 모둠 설정(2~6모둠, players/tm)을 그대로 쓴다.
   통신: 폰 → 교실 `ev` k:'pd', x: 0~255(내 구역 안 막대 자리, 0.08초에 한 번) · 교실 → 폰 `meta/bk/<판 번호>`(자기 모둠 판만, 0.1초에 한 번, Sim6 pack)
   폰 화면은 `ASKX.brick`(위에서 본 2D 판 + 아래 밀기 칸), 교실 화면은 기울인 입체 판(2D 캔버스에 원근 계산). */
var ASKX = window.ASKX = window.ASKX || {};
const BRICK_ROWC = [['#ff6b6b', '#a52a2a'], ['#ff9f43', '#a85a12'], ['#ffd93d', '#a08400'], ['#6bdc7a', '#1f7d34'], ['#4dc9ff', '#116e9c'], ['#b79bff', '#5b3fb8']];
const brickBase = code => 'rooms/' + code + '/meta/bk';
GAMEDEF.brick = {
  setup(ctx) {
    const lv = LVOF(ctx), dur = ctx.practice ? 60 : (+ctx.opts.solodur || 180), ids = ctx.active(), by = {};
    ids.forEach(id => { const tm = ctx.teamOf(id); (by[tm] = by[tm] || []).push(id); });
    const tms = Object.keys(by).map(Number).sort((a, b) => a - b), of = {}, B = Sim6.BRICK;
    const teams = tms.map((tm, ti) => { const m = by[tm], n = Math.min(B.maxLanes, m.length); m.forEach((id, k) => (of[id] = [ti, k % n])); return { tm, ids: m, n, board: new Sim6.Board(n, lv, 1 + ((Math.random() * 1e6) | 0)), fx: [] }; });
    const base = brickBase(QS.get('host') || ''); Net.set(base, null);
    ctx.ask({ type: 'brick', lv, dur, label: '🏰 모둠 벽돌 깨기', of, tn: teams.map(t => t.n), tm: tms });
    ctx.setPub({ sg: { k: 'brick', lv, dur, until: null } });
    return { lv, dur, left: dur, until: 0, open: false, teams, of, base, acc: 0, lastIn: {}, ai: {}, beepAt: 0 };
  },
  begin(ctx, g) { g.open = true; g.until = ctx.now() + g.left * 1000; ctx.setPub({ ph: 'play', sg: Object.assign({}, ctx.P().sg, { until: g.until }), can: 'close', canLabel: '⏹ 시간 끝내기' }); },
  tick(ctx, g, dt) {
    if (!g.open) return;
    g.left -= dt; const now = ctx.now(), P = ctx.S.players;
    if (Math.abs(g.until - (now + g.left * 1000)) > 500) { g.until = now + g.left * 1000; ctx.setPub({ sg: Object.assign({}, ctx.P().sg, { until: g.until }) }); }
    g.teams.forEach(t => {
      // 가상 참가자·자리를 비운 학생(6초 넘게 조작 없음)의 막대는 교실 화면이 대신 움직인다
      t.ids.forEach(id => { const k = g.of[id][1], p = P[id]; if (!(p && p.bot) && !(p && p.on === false) && now - (g.lastIn[id] || 0) < 6000) return; const a = g.ai[id] || (g.ai[id] = { sk: 0.25 + Math.random() * 0.6, daze: 0 }); if (a.daze > 0) { a.daze -= dt; return; } if (Math.random() < dt * 0.25 * (1 - a.sk)) { a.daze = 1.3; return; } t.board.auto(k, dt, a.sk); });
      t.board.step(dt);
      t.board.takeEvents().forEach(e => {
        if (e.t === 'hit') { const c = e.i % Sim6.BRICK.cols, r = (e.i / Sim6.BRICK.cols) | 0; t.fx.push({ u: Sim6.bx(c) + Sim6.BRICK.bw / 2, v: Sim6.by(r) + Sim6.BRICK.bh / 2, c: BRICK_ROWC[r][0], t: performance.now() }); if (now - g.beepAt > 70) { g.beepAt = now; ctx.beep(520 + r * 60, 0.05); } }
        else if (e.t === 'miss') { t.missAt = performance.now(); t.missLane = e.lane; ctx.beep(160, 0.18); }
        else if (e.t === 'wave') { t.waveAt = performance.now(); ctx.beep(880, 0.12); ctx.after(120, () => ctx.beep(1175, 0.16)); }
      });
      if (t.fx.length > 40) t.fx.splice(0, t.fx.length - 40);
    });
    g.acc += dt; if (g.acc >= 0.1) { g.acc = 0; g.teams.forEach((t, ti) => Net.set(g.base + '/' + ti, t.board.pack())); }
    if (g.left <= 0) this.close(ctx, g);
  },
  close(ctx, g) { if (!g.open) return; g.open = false; ctx.askClose(); ctx.setPub({ can: null }); ctx.beep(520, 0.25); g.teams.forEach((t, ti) => Net.set(g.base + '/' + ti, t.board.pack())); ctx.after(1800, () => ctx.done()); },
  cmd(ctx, g, m) { if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } },
  onEv(ctx, g, id, e) { if (e.k !== 'pd' || !g.open || !g.of[id]) return; const o = g.of[id]; g.lastIn[id] = ctx.now(); g.teams[o[0]].board.setPad(o[1], (+e.x || 0) / 255); },
  end(ctx, g) {
    const rows = Sim.rankBy(g.teams.map(t => ({ tm: t.tm, v: t.board.score, t })), o => o.v, true).map(o => ({ tm: o.tm, rank: o.rank, v: o.v, label: `${o.v}점 · 벽돌 ${o.t.board.broken}개` }));
    g.teams.forEach(t => { const r = rows.find(o => o.tm === t.tm); t.ids.forEach(id => ctx.score(id, Sim6.teamPts(r.rank))); });
    Net.set(g.base, null);
    return { type: 'team', title: '모둠 벽돌 깨기', rows };
  },
  draw(c, S, g) {
    const P = S.pub, sg = P.sg || {}, t = S.t, B = Sim6.BRICK, now = performance.now();
    const bg = c.createRadialGradient(800, 980, 60, 800, 980, 1100); bg.addColorStop(0, '#2a3a8c'); bg.addColorStop(0.5, '#141b4a'); bg.addColorStop(1, '#0a0e2a'); c.fillStyle = bg; c.fillRect(0, 0, 1600, 900);
    c.strokeStyle = 'rgba(120,150,255,.13)'; c.lineWidth = 2; for (let k = 0; k <= 12; k++) { const y = 560 + k * k * 2.6; c.beginPath(); c.moveTo(0, y); c.lineTo(1600, y); c.stroke(); } for (let k = -12; k <= 12; k++) { c.beginPath(); c.moveTo(800 + k * 70, 560); c.lineTo(800 + k * 230, 900); c.stroke(); }
    txt(c, '벽돌 성 · 모둠 대항전', 48, 46, 24, '#a9b7f5', 'left'); txt(c, '모둠 벽돌 깨기', 48, 96, 56, '#f3f5ff', 'left', '#05071a');
    if (P.ph === 'play' && sg.until) { const left = Math.max(0, (sg.until - Net.now()) / 1000); rr(c, 1380, 40, 180, 78, 20, left < 10 ? '#ff5a5f' : '#ffd400', '#9a7a00', 0); txt(c, mmss(left), 1470, 81, 48, '#1c1503'); }
    lvBadge(c, sg.lv || P.lv, 1360, 79, 24);
    if (!g || !g.teams) { txt(c, '곧 시작해요', 800, 480, 60, '#fff'); return; }
    const T = g.teams.length, slot = Math.min(330, 1520 / T), s = Math.min(1.22, (slot - 34) / B.W), x0 = 800 - slot * T / 2, baseY = 806, th = 0.4, D = 950, cs = Math.cos(th), sn = Math.sin(th);
    const lead = Math.max(...g.teams.map(q => q.board.score));
    g.teams.forEach((tmv, ti) => {
      const b = tmv.board, TM = TEAM[tmv.tm] || TEAM[0], cx = x0 + slot * (ti + 0.5);
      const pj = (u, v, z) => { const d = (B.H - v) * s, f = D / (D + d * sn); return [cx + (u - B.W / 2) * s * f, baseY - (d * cs + (z || 0) * s * sn) * f, f]; };
      const quad = (pts, fill, stroke, lw) => { c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.lineJoin = 'round'; c.stroke(); } };
      // 모둠 이름표
      const top = pj(B.W / 2, 0, 0), hx = cx - slot / 2 + 8, hw = slot - 16, hy = top[1] - 92;
      rr(c, hx, hy, hw, 62, 16, 'rgba(8,11,36,.82)', TM.c, 4); rr(c, hx + 10, hy + 11, 40, 40, 12, TM.c); txt(c, TM.s, hx + 30, hy + 32, 24, '#0a0e2a');
      txt(c, TM.n + '팀', hx + 60, hy + 23, 24, '#f3f5ff', 'left'); txt(c, `${tmv.n}명 · ${b.wave}번째 벽`, hx + 60, hy + 46, 16, '#b9c4f7', 'left');
      txt(c, String(b.score), hx + hw - 14, hy + 33, 36, TM.c, 'right'); if (b.score === lead && lead > 0 && P.ph === 'play') txt(c, '👑', hx + hw - 16, hy - 6, 26);
      // 판
      const A = pj(0, 0), Bq = pj(B.W, 0), C = pj(B.W, B.H), Dq = pj(0, B.H);
      quad([A, Bq, C, Dq], null, TM.c + '33', 22); quad([A, Bq, C, Dq], null, TM.c + '55', 13); quad([A, Bq, C, Dq], '#141b52', TM.c, 6);   // 빛 번짐은 흐림 효과(shadowBlur) 없이 겹친 선으로 — 싼 컴퓨터에서도 60fps
      quad([Dq, C, [C[0], C[1] + 14], [Dq[0], Dq[1] + 14]], TM.d);
      c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let k = 1; k < 6; k++) { const p = pj(k * 40, 0), q = pj(k * 40, B.H); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } for (let k = 1; k < 9; k++) { const p = pj(0, k * 60), q = pj(B.W, k * 60); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); }
      // 막대 구역: 바닥 색 띠 + 경계 기둥
      const zg = c.createLinearGradient(0, pj(0, B.padY - 80)[1], 0, C[1]); zg.addColorStop(0, 'rgba(255,255,255,0)'); zg.addColorStop(1, TM.c + '55'); quad([pj(0, B.padY - 80), pj(B.W, B.padY - 80), C, Dq], zg);
      if (tmv.missAt && now - tmv.missAt < 500) { const k = tmv.missLane, a = 1 - (now - tmv.missAt) / 500; quad([pj(k * b.lane, B.padY - 80), pj((k + 1) * b.lane, B.padY - 80), pj((k + 1) * b.lane, B.H), pj(k * b.lane, B.H)], `rgba(255,70,70,${0.55 * a})`); }
      for (let k = 1; k < b.n; k++) { const p = pj(k * b.lane, B.padY - 80), q = pj(k * b.lane, B.H), q2 = pj(k * b.lane, B.H, 26); const lg = c.createLinearGradient(0, p[1], 0, q[1]); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,255,255,.95)'); c.strokeStyle = lg; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q2[0], q2[1]); c.stroke(); }
      // 벽돌(먼 줄부터): 윗면 + 앞면
      const zh = 12, flash = tmv.waveAt && now - tmv.waveAt < 500 ? 1 - (now - tmv.waveAt) / 500 : 0;
      for (let i = 0; i < b.bricks.length; i++) {
        if (!b.bricks[i]) continue; const r = (i / B.cols) | 0, u0 = Sim6.bx(i % B.cols), v0 = Sim6.by(r), u1 = u0 + B.bw, v1 = v0 + B.bh, col = BRICK_ROWC[r];
        quad([pj(u0, v1, 0), pj(u1, v1, 0), pj(u1, v1, zh), pj(u0, v1, zh)], col[1]);
        quad([pj(u0, v0, zh), pj(u1, v0, zh), pj(u1, v1, zh), pj(u0, v1, zh)], col[0], 'rgba(255,255,255,.35)', 1);
        if (flash) quad([pj(u0, v0, zh), pj(u1, v0, zh), pj(u1, v1, zh), pj(u0, v1, zh)], `rgba(255,255,255,${flash * 0.7})`);
      }
      // 깨진 조각
      tmv.fx = tmv.fx.filter(f => now - f.t < 450); tmv.fx.forEach(f => { const k = (now - f.t) / 450; for (let j = 0; j < 5; j++) { const a = j * 1.26 + f.u, p = pj(f.u + Math.cos(a) * k * 26, f.v + Math.sin(a) * k * 26, zh + k * 30 * (1 - k) * 4); c.globalAlpha = 1 - k; c.fillStyle = f.c; c.fillRect(p[0] - 3, p[1] - 3, 6, 6); } c.globalAlpha = 1; txt(c, '+10', pj(f.u, f.v, 30 + k * 30)[0], pj(f.u, f.v, 30 + k * 30)[1], 16, `rgba(255,255,255,${1 - k})`); });
      // 막대
      b.pads.forEach((px, k) => { const u0 = px - b.pw / 2, u1 = px + b.pw / 2, v0 = B.padY, v1 = B.padY + B.padH, z = 9; quad([pj(u0, v1, 0), pj(u1, v1, 0), pj(u1, v1, z), pj(u0, v1, z)], TM.d); quad([pj(u0 - 2, v0 - 2, z), pj(u1 + 2, v0 - 2, z), pj(u1 + 2, v1 + 2, z), pj(u0 - 2, v1 + 2, z)], TM.c + '66'); quad([pj(u0, v0, z), pj(u1, v0, z), pj(u1, v1, z), pj(u0, v1, z)], '#ffffff', TM.c, 3); });
      // 공: 그림자 + 구슬
      b.balls.forEach(o => { if (!o.on) return; const sh = pj(o.x, o.y, 0), p = pj(o.x, o.y, 9), r = B.r * s * p[2] * 1.5; c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(sh[0], sh[1], r, r * 0.45, 0, 0, 7); c.fill(); const gr = c.createRadialGradient(p[0] - r * 0.3, p[1] - r * 0.35, r * 0.1, p[0], p[1], r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#ffe58a'); gr.addColorStop(0.75, '#ffab1f'); gr.addColorStop(1, '#b96a00'); c.fillStyle = 'rgba(255,200,80,.28)'; c.beginPath(); c.arc(p[0], p[1], r * 1.7, 0, 7); c.fill(); c.fillStyle = gr; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); });
      // 이름표(구역마다)
      const nw = B.W * s + 16, nx = cx - nw / 2, ny = baseY + 20; rr(c, nx, ny, nw, 30, 10, TM.d);
      for (let k = 0; k < b.n; k++) { const who = tmv.ids.filter(id => g.of[id][1] === k), lw = (nw - 8) / b.n, lx = nx + 4 + k * lw; rr(c, lx + 2, ny + 4, lw - 4, 22, 7, 'rgba(8,11,36,.7)'); const nm = who.length ? ctx2name(S, who[0]) + (who.length > 1 ? '+' : '') : ''; txt(c, nm.slice(0, Math.max(1, Math.floor(lw / 15))), lx + lw / 2, ny + 16, 15, '#f3f5ff'); }
      if (tmv.waveAt && now - tmv.waveAt < 1200) pill(c, '새 벽돌! +100', cx, pj(B.W / 2, 150, 40)[1], 24, '#ffd400', '#1c1503');
    });
    if (P.ph !== 'play') pill(c, '자기 구역의 막대로 공을 받아 벽돌을 깨요', 800, 150, 30, 'rgba(8,11,36,.85)', '#fff');
  }
};
function ctx2name(S, id) { const p = S.players[id]; return p ? (p.n || p.name || '친구') : '친구'; }
GAMES.brick.ready = true;

/* ── 폰: 우리 모둠 판(위에서 본 모양) + 아래 밀기 칸. 화면 어디든 좌우로 밀면 내 막대가 내 구역 안에서 움직인다 ── */
ASKX.brick = function (root, a, env) {
  let L = SOLO_LIVE[a.key];
  if (L && L.root === root && L.cv.isConnected) return;
  const B = Sim6.BRICK, me = a.of && a.of[env.me], ti = me ? me[0] : 0, lane = me ? me[1] : -1, n = (a.tn && a.tn[ti]) || 1, TM = TEAM[(a.tm && a.tm[ti]) || 0] || TEAM[0];
  const laneW = B.W / n, pw = Math.min(B.padMax, laneW * B.padFrac);
  SOLO_LIVE = {}; L = SOLO_LIVE[a.key] = { root, u: 0.5, sent: -1, sentAt: 0, V: null, at: 0, prevOn: [] };
  document.body.classList.add('askfull'); root.className = 'ask full brick';
  const cv = el('canvas', { class: 'bkcv' }), c = cv.getContext('2d'); L.cv = cv;
  const eS = el('b'), eL = el('b'), eW = el('b');
  const bar = el('div', { class: 'bkbar', style: `border-color:${TM.c}` }, [el('span', { class: 'tm', style: `background:${TM.c}`, text: TM.s + ' ' + TM.n + '팀' }), el('span', {}, ['점수 ', eS]), el('span', {}, ['벽 ', eW]), el('span', {}, ['⏳ ', eL])]);
  const knob = el('i'), slide = el('div', { class: 'bkslide' }, [el('span', { text: me ? '◀ 좌우로 밀어서 내 막대 움직이기 ▶' : '다음 판부터 함께해요 (구경 중)' }), knob]);
  const over = el('div', { class: 'sover hidden' }, [el('div', { class: 'big', text: '⏰ 시간 끝!' }), el('div', { class: 'sub', text: '큰 화면에서 모둠 순위 발표' })]);
  root.replaceChildren(bar, el('div', { class: 'bkwrap' }, [cv, over]), slide);
  const code = (QS.get('r') || '').trim(), unsub = Net.watch(brickBase(code) + '/' + ti, v => { const V = Sim6.unpack(v); if (!V) return; if (L.V) V.balls.forEach((o, k) => { const p = L.V.balls[k]; if (p && p.on && !o.on && lane >= 0 && Math.floor(p.x / laneW) === lane) { L.missAt = performance.now(); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); } }); L.V = V; L.at = performance.now(); });
  let lock = false, shownLeft = a.dur, drag = null;
  const setU = clientX => { const r = slide.getBoundingClientRect(); L.u = Math.max(0, Math.min(1, (clientX - r.left - 30) / Math.max(1, r.width - 60))); };
  const down = e => { if (lock || !me) return; e.preventDefault(); drag = e.pointerId; setU(e.clientX); };
  const move = e => { if (drag === e.pointerId && !lock) { e.preventDefault(); setU(e.clientX); } };
  const up = e => { if (drag === e.pointerId) drag = null; };
  root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  let last = performance.now();
  (function loop(now) {
    if (!cv.isConnected) { unsub(); root.removeEventListener('pointerdown', down); root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (SOLO_LIVE[a.key] === L) delete SOLO_LIVE[a.key]; return; }
    last = now; const T = soloLeft(env, a), ended = T.closed || T.left <= 0; if (!T.paused) shownLeft = T.left; lock = T.paused || ended;
    if (me && !lock) { const q = Math.round(L.u * 255); if (q !== L.sent && now - L.sentAt > 80) { L.sent = q; L.sentAt = now; env.send({ k: 'pd', x: q }); } }
    const set = (e, v) => { v = String(v); if (e.textContent !== v) e.textContent = v; }, V = L.V;
    set(eS, V ? V.score : 0); set(eW, V ? V.wave : 1); set(eL, T.paused ? '멈춤' : mmss(shownLeft)); knob.style.left = `calc(30px + (100% - 60px) * ${L.u})`;
    over.classList.toggle('hidden', !ended);
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (W && H) {
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const s = Math.min((W - 12) / B.W, (H - 12) / B.H), ox = (W - B.W * s) / 2, oy = (H - B.H * s) / 2, X = u => ox + u * s, Y = v => oy + v * s;
      rr(c, X(0) - 4, Y(0) - 4, B.W * s + 8, B.H * s + 8, 10, '#141b52', TM.c, 4);
      if (lane >= 0) { const g2 = c.createLinearGradient(0, Y(B.padY - 120), 0, Y(B.H)); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, L.missAt && now - L.missAt < 500 ? 'rgba(255,70,70,.6)' : TM.c + '88'); c.fillStyle = g2; c.fillRect(X(lane * laneW), Y(B.padY - 120), laneW * s, (B.H - B.padY + 120) * s); txt(c, '내 구역', X((lane + 0.5) * laneW), Y(B.H) - 9, Math.max(10, Math.min(14, laneW * s * 0.26)), '#fff'); }
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.setLineDash([5, 4]); for (let k = 1; k < n; k++) { c.beginPath(); c.moveTo(X(k * laneW), Y(B.padY - 60)); c.lineTo(X(k * laneW), Y(B.H)); c.stroke(); } c.setLineDash([]);
      if (V) {
        for (let i = 0; i < V.bricks.length; i++) { if (!V.bricks[i]) continue; const r = (i / B.cols) | 0, col = BRICK_ROWC[r]; rr(c, X(Sim6.bx(i % B.cols)), Y(Sim6.by(r)) + 3, B.bw * s, B.bh * s, 3, col[1]); rr(c, X(Sim6.bx(i % B.cols)), Y(Sim6.by(r)), B.bw * s, B.bh * s, 3, col[0]); }
        const lo = k => k * laneW + pw / 2, hi = k => (k + 1) * laneW - pw / 2;
        for (let k = 0; k < n; k++) { const u = k === lane ? L.u : (V.pads[k] || 0) / 255, px = lo(k) + (hi(k) - lo(k)) * u; rr(c, X(px - pw / 2), Y(B.padY) + 3, pw * s, B.padH * s, 4, TM.d); rr(c, X(px - pw / 2), Y(B.padY), pw * s, B.padH * s, 4, k === lane ? '#fff' : TM.c, k === lane ? TM.c : null, 2); }
        const age = Math.min(0.25, (now - L.at) / 1000) * (T.paused || ended ? 0 : 1);
        V.balls.forEach(o => { if (!o.on) return; let x = o.x + o.vx * age, y = o.y + o.vy * age; if (x < B.r) x = 2 * B.r - x; if (x > B.W - B.r) x = 2 * (B.W - B.r) - x; if (y < B.r) y = 2 * B.r - y; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(X(x) + 2, Y(y) + 3, B.r * s * 1.2, 0, 7); c.fill(); c.fillStyle = '#ffc93c'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(X(x), Y(y), B.r * s * 1.2, 0, 7); c.fill(); c.stroke(); });
      } else txt(c, '준비 중…', W / 2, H / 2, 22, '#fff');
      if (L.missAt && now - L.missAt < 900) pill(c, '놓쳤다! -10', W / 2, Y(B.padY - 40), 18, '#ff5a5f', '#fff');
      if (T.paused) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H); txt(c, '잠깐 멈춤', W / 2, H / 2, 28, '#fff'); }
    }
    requestAnimationFrame(loop);
  })(performance.now());
};
