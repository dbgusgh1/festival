/* v4.8 ── 30 🪢 모둠 줄다리기(줄다리기 마당). 모든 모둠이 매듭 하나를 동시에 자기 쪽으로 당긴다(2모둠이면 좌우, 3모둠부터 별 모양).
   규칙·판정은 js/sim6.js `Sim6.Tug`. 모둠은 조종판의 기존 모둠 설정을 그대로 쓴다. 모둠이 하나뿐이면(연습) 컴퓨터 모둠과 겨룬다.
   통신: 폰 → 교실 `ev` k:'tp', n: 지금까지 누른 횟수(「영차!」 박자에 맞추면 2번으로 침, 0.15초에 한 번) · 교실 → 폰 `meta/tg`(매듭 자리·이긴 판 수만 작게, 0.2초에 한 번 — 공개 상태 pub 전체를 다시 보내지 않으려고 따로 둠)
   「영차!」 박자는 서버 시계로 맞춰서 교실 화면과 모든 폰이 같은 순간에 빛난다. */
var ASKX = window.ASKX = window.ASKX || {};
const tugBase = code => 'rooms/' + code + '/meta/tg';
const tugPack = s => [Math.round(s.x), Math.round(s.y), s.round, s.rest > 0 ? 1 : 0, s.last].concat(s.wins);
const tugBeat = () => { const T = Sim6.TUG, ph = Net.now() % T.beat; return { on: ph < T.win, k: ph / T.beat }; };
GAMEDEF.tug = {
  setup(ctx) {
    const dur = ctx.practice ? 45 : (+ctx.opts.solodur || 120), ids = ctx.active(), by = {};
    ids.forEach(id => { const tm = ctx.teamOf(id); (by[tm] = by[tm] || []).push(id); });
    let tms = Object.keys(by).map(Number).sort((a, b) => a - b), cpu = -1;
    if (tms.length < 2) { cpu = ((tms[0] || 0) + 1) % TEAM.length; by[cpu] = []; tms = tms.concat([cpu]).sort((a, b) => a - b); }
    const of = {}; tms.forEach((tm, ti) => by[tm].forEach(id => (of[id] = ti)));
    const sim = new Sim6.Tug(tms.map(tm => by[tm].length || 1));
    ctx.ask({ type: 'tug', dur, label: '🪢 모둠 줄다리기', of, tm: tms, cpu: tms.indexOf(cpu) });
    const base = tugBase(QS.get('host') || ''); Net.set(base, tugPack(sim));
    ctx.setPub({ sg: { k: 'tug', dur, until: null } });
    return { base, dur, left: dur, until: 0, open: false, sim, tms, by, of, cpu: tms.indexOf(cpu), seen: {}, seenAt: {}, bot: {}, acc: 0, pulse: tms.map(() => 0) };
  },
  begin(ctx, g) { g.open = true; g.until = ctx.now() + g.left * 1000; ctx.setPub({ ph: 'play', sg: Object.assign({}, ctx.P().sg, { until: g.until }), can: 'close', canLabel: '⏹ 시간 끝내기' }); },
  tick(ctx, g, dt) {
    if (!g.open) return;
    g.left -= dt; const now = ctx.now(), P = ctx.S.players, s = g.sim;
    if (Math.abs(g.until - (now + g.left * 1000)) > 500) { g.until = now + g.left * 1000; ctx.setPub({ sg: Object.assign({}, ctx.P().sg, { until: g.until }) }); }
    for (const id in g.of) { const p = P[id]; if (!(p && p.bot)) continue; const b = g.bot[id] || (g.bot[id] = { r: 4 + Math.random() * 4, a: 0 }); b.a += b.r * (0.8 + Math.random() * 0.4) * dt; const n = b.a | 0; if (n) { b.a -= n; s.add(g.of[id], n); g.pulse[g.of[id]] += n; } }
    if (g.cpu >= 0) s.add(g.cpu, (4.5 + Math.sin(now / 1700) * 1.5) * dt);
    s.step(dt);
    s.takeEvents().forEach(e => { if (e.t === 'win') { ctx.beep(660, 0.12); ctx.after(130, () => ctx.beep(880, 0.12)); ctx.after(260, () => ctx.beep(1320, 0.25)); g.winAt = performance.now(); } else if (e.t === 'go') ctx.beep(440, 0.15); });
    g.acc += dt; if (g.acc >= 0.2) { g.acc = 0; const pk = tugPack(s), sig = pk.join(); if (sig !== g.sig) { g.sig = sig; Net.set(g.base, pk); } }
    if (g.left <= 0) this.close(ctx, g);
  },
  close(ctx, g) { if (!g.open) return; g.open = false; ctx.askClose(); ctx.setPub({ can: null }); ctx.beep(520, 0.25); ctx.after(1800, () => ctx.done()); },
  cmd(ctx, g, m) { if (m.t === 'close' && g.open) { this.close(ctx, g); return true; } },
  onEv(ctx, g, id, e) {
    if (e.k !== 'tp' || !g.open || g.of[id] == null) return;
    const now = ctx.now(), n = Math.max(0, e.n | 0), prev = g.seen[id] || 0, el = Math.min(2, (now - (g.seenAt[id] || now - 200)) / 1000);
    const d = Math.max(0, Math.min(n - prev, Math.ceil(Sim6.TUG.cap * el) + 3)); g.seen[id] = n; g.seenAt[id] = now;
    if (d) { g.sim.add(g.of[id], d); g.pulse[g.of[id]] += d; }
  },
  end(ctx, g) {
    const s = g.sim, rows = Sim.rankBy(g.tms.map((tm, i) => ({ tm, i, v: s.value(i) })), o => o.v, true).map(o => ({ tm: o.tm, rank: o.rank, v: Math.max(1, o.v), label: `${s.wins[o.i]}판 승리` + (o.i === g.cpu ? ' (컴퓨터)' : '') }));
    g.tms.forEach(tm => { const r = rows.find(o => o.tm === tm); (g.by[tm] || []).forEach(id => ctx.score(id, Sim6.teamPts(r.rank))); });
    Net.set(g.base, null);
    return { type: 'team', title: '모둠 줄다리기 · 이긴 판', rows };
  },
  draw(c, S, g) {
    const P = S.pub, sg = P.sg || {}, t = S.t, now = performance.now(), T = Sim6.TUG;
    const sk = c.createLinearGradient(0, 0, 0, 900); sk.addColorStop(0, '#8fd3ff'); sk.addColorStop(0.42, '#d9f1ff'); sk.addColorStop(0.42, '#8fce6a'); sk.addColorStop(1, '#5fae48'); c.fillStyle = sk; c.fillRect(0, 0, 1600, 900);
    for (let k = 0; k < 14; k++) { c.fillStyle = ['#ff5a5f', '#ffd400', '#3d8bff', '#27b56a'][k % 4]; c.beginPath(); c.moveTo(60 + k * 114, 150); c.lineTo(110 + k * 114, 150); c.lineTo(85 + k * 114, 196 + Math.sin(t * 2 + k) * 4); c.fill(); } c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 150); c.lineTo(1600, 150); c.stroke();
    head(c, P.ph === 'play' ? '폰을 톡톡 눌러 매듭을 우리 쪽으로!' : '줄다리기 마당 · 모둠 줄다리기', P.ph === 'play' ? '「영차!」에 맞춰 누르면 두 배 힘 · 매듭을 우리 깃발까지 끌어오면 한 판 승리' : null, '#c2410c');
    if (P.ph === 'play' && sg.until) timer(c, 1440, 100, Math.max(0, (sg.until - Net.now()) / 1000), sg.dur || 120);
    if (!g || !g.sim) return;
    const s = g.sim, N = s.n, cx = 800, cy = N === 2 ? 560 : 596, sx = N === 2 ? 4.6 : 3.4, sy = 1.9, AF = N === 2 ? 1.62 : 1.5, kx = cx + s.x * sx, ky = cy + s.y * sy;
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(cx, cy, 60, 40, 0, 0, 7); c.fill(); c.setLineDash([10, 8]); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.ellipse(cx, cy, T.goal * sx, T.goal * sy, 0, 0, 7); if (N > 2) c.stroke(); c.setLineDash([]);
    const bt = tugBeat(), lead = s.lead();
    g.tms.forEach((tm, i) => {
      const TM = TEAM[tm] || TEAM[0], d = s.dir[i], gx = cx + d[0] * T.goal * sx, gy = cy + d[1] * T.goal * sy, ax = cx + d[0] * T.goal * sx * AF + s.x * sx * 0.55, ay = cy + d[1] * T.goal * sy * AF + s.y * sy * 0.55;
      // 깃발(여기까지 끌어오면 승리)
      c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(gx, gy + 14); c.lineTo(gx, gy - 46); c.stroke(); c.fillStyle = TM.c; c.beginPath(); c.moveTo(gx, gy - 46); c.lineTo(gx + 40 * (d[0] < -0.1 ? -1 : 1), gy - 34); c.lineTo(gx, gy - 20); c.fill(); c.stroke();
      // 줄
      c.strokeStyle = '#7a4a1c'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(kx, ky); c.lineTo(ax, ay); c.stroke(); c.strokeStyle = '#e8c28a'; c.lineWidth = 5; c.setLineDash([14, 12]); c.lineDashOffset = -t * 30; c.beginPath(); c.moveTo(kx, ky); c.lineTo(ax, ay); c.stroke(); c.setLineDash([]);
      // 모둠원(줄을 따라 서서 당김)
      const ids = (g.by[tm] || []).slice(0, 8), L = Math.hypot(ax - kx, ay - ky) || 1, ux = (ax - kx) / L, uy = (ay - ky) / L, pull = Math.min(1, g.pulse[i] / 6); g.pulse[i] *= 0.9;
      const n = Math.max(1, ids.length);
      for (let k = 0; k < n; k++) { const dd = L * (0.5 + 0.5 * (k + 1) / n), px = kx + ux * dd + Math.sin(t * 14 + k) * 2 * pull, py = ky + uy * dd, seed = ids[k] != null && S.players[ids[k]] ? S.players[ids[k]].c : 4000 + tm * 13;
        c.save(); c.translate(px + ux * 8 * pull, py - 8); c.rotate(ux * (0.22 + 0.18 * pull)); drawChar(c, 0, 0, 20, seed, { face: i === lead ? 'laugh' : 'smile' }); c.restore(); }
      // 이름표
      const topT = d[1] < -0.9, lx = Math.max(130, Math.min(1470, cx + d[0] * T.goal * sx * (AF + 0.16) + (topT ? 215 : 0))), ly = Math.max(250, Math.min(852, cy + d[1] * T.goal * sy * (AF + 0.16) + (topT ? 36 : d[1] > 0.3 ? 22 : -86)));
      rr(c, lx - 110, ly - 28, 220, 56, 16, '#fff', INK, 4); rr(c, lx - 102, ly - 20, 40, 40, 12, TM.c, TM.d, 3); txt(c, TM.s, lx - 82, ly + 1, 22, '#fff');
      txt(c, i === g.cpu ? '컴퓨터' : TM.n + '팀', lx - 54, ly + 1, 26, '#222', 'left'); txt(c, '★'.repeat(Math.min(5, s.wins[i])) || '·', lx + 100, ly + 1, s.wins[i] > 5 ? 20 : 24, '#f5a301', 'right'); if (s.wins[i] > 5) txt(c, '×' + s.wins[i], lx + 100, ly - 20, 16, '#c2410c', 'right');
    });
    // 매듭
    c.fillStyle = '#e63946'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(kx, ky, 22, 0, 7); c.fill(); c.stroke(); txt(c, '🎀', kx, ky + 1, 26);
    if (P.ph === 'play' && s.rest <= 0) { const k = bt.on ? 1 : 0; c.globalAlpha = bt.on ? 1 : 0.35; pill(c, '영차!', 1390, 262, 44 + k * 14, bt.on ? '#ffd400' : '#fff', '#2b2118'); c.globalAlpha = 1; rr(c, 1260, 306, 260, 12, 6, 'rgba(0,0,0,.25)'); rr(c, 1260, 306, Math.max(8, 260 * bt.k), 12, 6, '#ff5a5f'); }
    if (s.rest > 0 && s.last >= 0) { const TM = TEAM[g.tms[s.last]] || TEAM[0]; pill(c, `${s.last === g.cpu ? '컴퓨터' : TM.n + '팀'} 한 판 승리! 🎉`, 800, cy - 10, 56, TM.c, '#fff'); txt(c, '곧 다음 판…', 800, cy + 62, 30, '#2b2118', 'center', '#fff'); }
    pill(c, `${s.round}번째 판`, 200, 250, 30, '#fff', '#2b2118');
  }
};
GAMES.tug.ready = true;

/* ── 폰: 큰 「당겨!」 단추. 「영차!」 박자(금색일 때)에 누르면 2번으로 친다 ── */
ASKX.tug = function (root, a, env) {
  let L = SOLO_LIVE[a.key];
  if (L && L.root === root && L.btn.isConnected) return;
  const ti = a.of ? a.of[env.me] : null, me = ti != null, TM = TEAM[(a.tm && a.tm[me ? ti : 0]) || 0] || TEAM[0], T = Sim6.TUG;
  SOLO_LIVE = {}; L = SOLO_LIVE[a.key] = { root, n: 0, sent: 0, sentAt: 0, raw: 0, dbl: 0 };
  document.body.classList.add('askfull'); root.className = 'ask full tug';
  const eW = el('b'), eL = el('b'), eN = el('b'), fill = el('i'), mark = el('u'), msg = el('div', { class: 'tgmsg' });
  const bar = el('div', { class: 'bkbar', style: `border-color:${TM.c}` }, [el('span', { class: 'tm', style: `background:${TM.c}`, text: TM.s + ' ' + TM.n + '팀' }), el('span', {}, ['승리 ', eW]), el('span', {}, ['⏳ ', eL])]);
  const btn = el('button', { class: 'tgbtn', style: `--c:${TM.c};--d:${TM.d}` }, [el('span', { text: '당겨!' }), el('small', {}, [eN, '번'])]); L.btn = btn;
  const over = el('div', { class: 'sover hidden' }, [el('div', { class: 'big', text: '⏰ 시간 끝!' }), el('div', { class: 'sub', text: '큰 화면에서 모둠 순위 발표' })]);
  root.replaceChildren(bar, el('div', { class: 'tgpos' }, [el('span', { text: '상대 쪽' }), el('div', { class: 'tgbarw' }, [fill, mark]), el('span', { text: '우리 깃발' })]), msg, el('div', { class: 'tgmid' }, [btn, over]), el('div', { class: 'tghint', text: me ? '금색 「영차!」일 때 누르면 두 배!' : '다음 판부터 함께해요 (구경 중)' }));
  let lock = false, shownLeft = a.dur, tg = { p: [0, 0], w: [], r: 1, rest: 0, last: -1 };
  const unsub = Net.watch(tugBase((QS.get('r') || '').trim()), v => { if (v) tg = { p: [v[0] || 0, v[1] || 0], r: v[2] || 1, rest: v[3] || 0, last: v[4], w: v.slice(5) }; });
  btn.addEventListener('pointerdown', e => { e.preventDefault(); if (lock || !me) return; const b = tugBeat(); L.raw++; L.n += b.on ? 2 : 1; if (b.on) L.dbl++; btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); if (navigator.vibrate) navigator.vibrate(b.on ? 18 : 8); });
  (function loop(now) {
    if (!btn.isConnected) { unsub(); if (SOLO_LIVE[a.key] === L) delete SOLO_LIVE[a.key]; return; }
    const Tm = soloLeft(env, a), ended = Tm.closed || Tm.left <= 0, _ = 0; if (!Tm.paused) shownLeft = Tm.left;
    lock = Tm.paused || ended || !!tg.rest;
    if (me && L.n !== L.sent && now - L.sentAt > 150) { L.sent = L.n; L.sentAt = now; env.send({ k: 'tp', n: L.n }); }
    const set = (e, v) => { v = String(v); if (e.textContent !== v) e.textContent = v; }, b = tugBeat(), N = (a.tm || []).length;
    const dir = N === 2 ? [(me ? ti : 0) ? 1 : -1, 0] : (() => { const q = -Math.PI / 2 + (me ? ti : 0) * 2 * Math.PI / N; return [Math.cos(q), Math.sin(q)]; })(), pr = Math.max(-T.goal, Math.min(T.goal, tg.p[0] * dir[0] + tg.p[1] * dir[1]));
    fill.style.width = (50 + pr / T.goal * 50) + '%'; mark.style.left = (50 + pr / T.goal * 50) + '%';
    set(eW, ((tg.w || [])[me ? ti : 0] || 0) + '판'); set(eL, Tm.paused ? '멈춤' : mmss(shownLeft)); set(eN, L.raw);
    btn.classList.toggle('gold', b.on && !lock); btn.classList.toggle('off', lock); btn.firstChild.textContent = lock ? (tg.rest ? '쉬는 중' : Tm.paused ? '멈춤' : '끝!') : b.on ? '영차!' : '당겨!';
    set(msg, tg.rest ? (tg.last === ti && me ? '🎉 우리 모둠이 이겼어요!' : '다음 판 준비… 손 풀기!') : pr > 60 ? '거의 다 왔어요! 조금만 더!' : pr < -60 ? '끌려가고 있어요! 힘내요!' : `${tg.r || 1}번째 판`);
    over.classList.toggle('hidden', !ended);
    requestAnimationFrame(loop);
  })(performance.now());
};
