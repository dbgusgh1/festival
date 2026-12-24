/* v5.1 ── 내 캐릭터는 내 폰이 바로 움직인다(폰 먼저). 3D 얼음땡과 같은 방식.
   예전: 조이스틱 → 서버 → 교실 화면이 계산 → 서버 → 폰에 그림(0.3초 뒤에야 움직임).
   지금: 폰이 조이스틱대로 바로 움직여 그리고, 그 자리(q)를 1초에 10번까지 보낸다. 교실 화면(Sim.follow)은 그 자리를 따라가며 판정만 한다(잡힘·점수·골인).
   보내는 값: in/<uid> = { x, y, a, q: [X×10, Y×10, tp, 지렁이는 방향×100] }
   tp(순간이동 번호): 교실 화면이 자리를 옮긴 때(부활·포털·게에 닿음)만 올라간다. 폰은 tp가 바뀔 때만 교실이 준 자리로 맞춘다 → 늦게 온 옛 자리에 끌려가지 않는다.
   ⚠ 게임을 더할 때: ① sim의 step에서 Sim.follow ② 자리를 옮기는 곳마다 Sim.tele ③ snap에 tp ④ 아래 MOVE에 움직이는 규칙(교실 화면과 똑같이) */
const OWN = (function () {
  let L = null, key = '', sentAt = 0, sent = '', last = 0;
  const box = (l, x0, y0, x1, y1) => { l.x = l.x < x0 ? x0 : l.x > x1 ? x1 : l.x; l.y = l.y < y0 ? y0 : l.y > y1 ? y1 : l.y; };
  const tq = (a, st, uid) => { const k = st.ixA ? st.ixA.indexOf(uid) : -1; return st.tq && k >= 0 && k < st.tq.length ? parseInt(st.tq[k], 36) : null; };
  const MOVE = {
    maze: {
      tp: a => a[6], live: a => a[2] === 'run',
      step(l, v, dt, P) {
        const M = mazeLayer(P.seed, P.mz).m, T = 1600 / M.tw, r = T * 0.28, sp = T * 4.2, B = (x, y) => Sim.mazeBlocked(M, T, r, x, y);
        const dx = v.x * sp * dt, dy = v.y * sp * dt, okx = !B(l.x + dx, l.y), x0 = l.x, y0 = l.y; if (okx) l.x += dx; if (!B(l.x, l.y + dy)) l.y += dy;
        // 모퉁이에 살짝 걸리면 길 가운데로 밀어 준다(좁은 길에서 멈칫하지 않게)
        const ax = Math.abs(v.x) >= Math.abs(v.y), stuck = ax ? Math.abs(l.x - x0) < Math.abs(dx) * 0.5 : Math.abs(l.y - y0) < Math.abs(dy) * 0.5;
        if (stuck && (v.x || v.y)) { const cx = (Math.floor(l.x / T) + 0.5) * T, cy = (Math.floor(l.y / T) + 0.5) * T, s = sp * dt * 0.8; if (ax && !B(cx + Math.sign(v.x) * T, cy)) { const e = Math.max(-s, Math.min(s, cy - l.y)); if (!B(l.x, l.y + e)) l.y += e; } else if (!ax && !B(cx, cy + Math.sign(v.y) * T)) { const e = Math.max(-s, Math.min(s, cx - l.x)); if (!B(l.x + e, l.y)) l.x += e; } }
      }
    },
    terr: {
      tp: a => a[6], live: () => true,
      step(l, v, dt, P, a) {
        const C = Sim.Terr.CELL, GW = Sim.Terr.GW, tile = terrMapOf(P).tile, here = tile[((l.y / C) | 0) * GW + ((l.x / C) | 0)], sp = 260 * (a[3] > 0 ? 1.45 : 1) * (a[5] > 0 ? 0.5 : 1) * (here === 2 ? 0.55 : here === 3 ? 1.5 : 1);
        const c = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x), nx = c(l.x + v.x * sp * dt, 4, Sim.Terr.TW - 4), ny = c(l.y + v.y * sp * dt, 4, Sim.Terr.TH - 4), S1 = (x, y) => tile[((y / C) | 0) * GW + ((x / C) | 0)] === 1;
        if (!S1(nx, l.y)) l.x = nx; if (!S1(l.x, ny)) l.y = ny;
        const cell = ((l.y / C) | 0) * GW + ((l.x / C) | 0), now = performance.now(); if (!l.tr.length || l.tr[l.tr.length - 1][0] !== cell) l.tr.push([cell, now]); while (l.tr.length && now - l.tr[0][1] > 900) l.tr.shift();   // 방금 지나온 칸: 교실에서 선이 오기 전까지 폰이 먼저 그린다
      }
    },
    // 폭탄 돌리기: 바위와 경기장 벽(친구끼리 밀리는 것은 교실 화면만)
    bomb: {
      tp: tq, live: a => !(a[2] & 2),
      step(l, v, dt, P, a, S) {
        const B = Sim3.Bomb.A, R = 20, sp = 200 * (a[2] & 1 ? 1.12 : 1); l.x += v.x * sp * dt; l.y += v.y * sp * dt;
        for (const [x, y, r] of S.st.rk || []) { const dx = l.x - x, dy = l.y - y, d = Math.hypot(dx, dy) || 1, m = r + R; if (d < m) { l.x = x + dx / d * m; l.y = y + dy / d * m; } } box(l, B.x0 + R, B.y0 + R, B.x1 - R, B.y1 - R);
      }
    },
    boss: { tp: tq, live: a => !(a[2] & 6), step(l, v, dt) { const B = Sim3.Boss.F; l.x += v.x * 230 * dt; l.y += v.y * 230 * dt; box(l, B.x0 + 20, B.y0, B.x1 - 20, B.y1); } },
    rock: { tp: tq, live: a => !(a[2] & 2), step(l, v, dt, P, a, S) { const sp = 235 * (a[2] & 1 ? 1.1 : 1), b = S.st.bx; l.x += v.x * sp * dt; l.y += v.y * sp * dt; if (b) box(l, b[0] + 20, b[1] + 20, b[2] - 20, b[3] - 20); } },
    worm: {
      worm: 1, tp: a => a[4], live: a => !a[1] && a[2] && a[2].length >= 4,
      init(l, a) { const p = a[2]; l.x = p[0]; l.y = p[1]; l.a = l.ta = Math.atan2(p[1] - p[3], p[0] - p[2]); l.pts = p.slice(); },
      step(l, v, dt, P, a, S) {
        const W = Sim.Worm, sp = W.SPEED[P.lv || 2] || 175; if (v.x || v.y) l.ta = Math.atan2(v.y, v.x);
        let d = l.ta - l.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; l.a += Math.max(-W.TURN * dt, Math.min(W.TURN * dt, d));
        l.x += Math.cos(l.a) * sp * dt; l.y += Math.sin(l.a) * sp * dt;
        if (l.x < 12 || l.x > W.MW - 12) { l.x = Math.max(12, Math.min(W.MW - 12, l.x)); l.a = l.ta = Math.PI - l.a; } if (l.y < 12 || l.y > W.MH - 12) { l.y = Math.max(12, Math.min(W.MH - 12, l.y)); l.a = l.ta = -l.a; }
        const p = l.pts; if (Math.hypot(l.x - p[0], l.y - p[1]) >= 6) p.unshift(l.x, l.y);
        // 몸 길이만큼만 남긴다
        const want = (Math.min(W.SEG, a[0]) - 1) * W.GAP; let len = Math.hypot(l.x - p[0], l.y - p[1]), k = 2; for (; k < p.length; k += 2) { len += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (len >= want) { p.length = k + 2; break; } }
        S.wOwn = { hx: l.x, hy: l.y, dir: l.a, path: [l.x, l.y].concat(p) };
        // 사탕은 닿는 순간 폰에서 먼저 사라진다(점수는 교실 화면이 센다)
        const ob = (S.st && S.st.ob) || [], F = W.fat(a[0]), now = performance.now(), E = (S.ate = S.ate || {}); for (let n = 0; n < ob.length; n += 3) { const R = (ob[n + 2] ? 32 : 24) * F; if (ob[n] >= 0 && Math.abs(ob[n] - l.x) < R && Math.abs(ob[n + 1] - l.y) < R && Math.hypot(ob[n] - l.x, ob[n + 1] - l.y) < R) { const e = E[n]; if (!e || e.x !== ob[n] || e.y !== ob[n + 1]) E[n] = { x: ob[n], y: ob[n + 1], t: now }; } }
      }
    }
  };
  /* 매 장면(player.js): v = 조이스틱 {x, y}(-1~1), act = 행동 단추 번호, send(q) = in/<uid>에 쓰기 */
  function frame(S, uid, v, act, send) {
    const P = S.pub, G = P.scene === 'game' && P.ph === 'play' && !P.paused ? MOVE[P.gid] : null, st = S.st, a = G && st && (G.worm ? st.w : st.p) && (G.worm ? st.w : st.p)[uid];
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    const tp = a ? G.tp(a, st, uid) : null;
    if (!G || !a || tp == null || !G.live(a)) { L = null; key = ''; LERP.own = null; S.wOwn = null; S.ownTr = null; return; }
    const k = P.gid + ':' + P.seed;
    if (!L || key !== k || L.tp !== tp) { key = k; L = { x: a[0], y: a[1], tp, tr: [] }; if (G.init) G.init(L, a); S.ate = {}; sent = ''; }
    const m = Math.hypot(v.x, v.y), u = m < 0.15 ? { x: 0, y: 0 } : m > 1 ? { x: v.x / m, y: v.y / m } : v; G.step(L, u, dt, P, a, S);
    LERP.own = G.worm ? null : L; S.ownTr = G.worm ? null : L.tr;
    const q = [Math.round(L.x * 10), Math.round(L.y * 10), tp]; if (G.worm) q.push(Math.round(L.a * 100)); const s = q.join() + ',' + act;
    if (s !== sent && now - sentAt >= 95) { sent = s; sentAt = now; const o = { x: +u.x.toFixed(2), y: +u.y.toFixed(2), q }; if (act) o.a = act; send(o); }
  }
  return { frame, get on() { return !!L; }, get L() { return L; } };
})();
