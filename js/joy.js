/* 새 조이스틱 게임(v4.0~)의 교실 화면·폰 화면·가상 참가자·효과를 한곳에 모은 목록.
   host.js·player.js는 JOYDEF[gid]가 있으면 아래 함수를 부른다(게임마다 host.js를 고치지 않아도 되게).
   판정(계산)은 js/sim3.js(Sim3)에 있다.
   JOYDEF[gid] = {
     make(ids, o)            판정 객체 만들기 (o: seed, lv, practice, opts, teamOf)
     bot(sim, id, dt, b)     가상 참가자의 조이스틱 {x, y}
     fx(e, H)                판정에서 나온 일(e) → 효과음·글자·폰 알림 (H: tell, toast, stat, beep, sweep, FX, name)
     tick(sim, H, dt)        (선택) 매 판정마다: 째깍 소리 등
     result(sim)             결과 표 { type:'solo', title, unit, rows }
     draw(c, S)              교실 화면 1600×900
     view, bg                폰에서 보이는 세계 폭(px)과 바탕색
     phone(c, S)             폰 화면(세계 좌표, VIEWBOX 밖은 안 그려도 됨)
     mini(c, S, box, dpr, t) (선택) 폰 오른쪽 위 작은 지도
     status(P, st, uid)      폰 아래 안내 [큰 글씨, 작은 글씨, 색]
     unpack(v, prev)         폰이 받은 줄인 상태 풀기
     letter(st)              (선택) 행운의 편지 문장
   } */
const JOYDEF = {};

/* ═════ 16 폭탄 돌리기 (화산섬) ═════ */
(function () {
  const A = Sim3.Bomb.A;
  let back = null, backKey = '';
  function bombBack(rk) {
    const key = JSON.stringify(rk || []); if (back && backKey === key) return back;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d');
    // 용암 바다
    const lg = c.createLinearGradient(0, 0, 0, 900); lg.addColorStop(0, '#7a1d0c'); lg.addColorStop(1, '#3a0d06'); c.fillStyle = lg; c.fillRect(0, 0, 1600, 900);
    const r = Sim.rng(7);
    for (let k = 0; k < 70; k++) { const x = r() * 1600, y = 140 + r() * 760; c.strokeStyle = `rgba(255,${120 + r() * 80 | 0},30,${0.25 + r() * 0.35})`; c.lineWidth = 2 + r() * 4; c.beginPath(); c.moveTo(x, y); for (let n = 0; n < 4; n++) c.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 60); c.stroke(); }
    // 하늘 띠와 화산
    const sg = c.createLinearGradient(0, 0, 0, 150); sg.addColorStop(0, '#ff9a5a'); sg.addColorStop(1, '#ffcf7a'); c.fillStyle = sg; c.fillRect(0, 0, 1600, 150);
    c.fillStyle = '#6a3b2a'; c.beginPath(); c.moveTo(1180, 150); c.lineTo(1320, 40); c.lineTo(1380, 40); c.lineTo(1540, 150); c.closePath(); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#ff6a1a'; c.beginPath(); c.moveTo(1322, 42); c.lineTo(1378, 42); c.lineTo(1368, 70); c.lineTo(1350, 58); c.lineTo(1334, 76); c.closePath(); c.fill();
    c.fillStyle = '#8a5a3a'; c.beginPath(); c.moveTo(40, 150); c.lineTo(120, 92); c.lineTo(210, 150); c.closePath(); c.fill(); c.stroke();
    // 섬(경기장): 검은 돌 테두리 + 모래
    rr(c, A.x0 - 22, A.y0 - 22, A.x1 - A.x0 + 44, A.y1 - A.y0 + 44, 60, '#4a3a30', INK, 6);
    const gg = c.createRadialGradient(800, 510, 100, 800, 510, 900); gg.addColorStop(0, '#f7dca0'); gg.addColorStop(1, '#e3b56e');
    rr(c, A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0, 44, gg, '#8a6a46', 4);
    for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(120,80,40,${0.08 + r() * 0.12})`; c.beginPath(); c.arc(A.x0 + 30 + r() * (A.x1 - A.x0 - 60), A.y0 + 30 + r() * (A.y1 - A.y0 - 60), 2 + r() * 5, 0, 7); c.fill(); }
    for (let k = 0; k < 9; k++) { const x = A.x0 + 80 + r() * (A.x1 - A.x0 - 160), y = A.y0 + 60 + r() * (A.y1 - A.y0 - 120); c.fillStyle = 'rgba(90,60,40,.12)'; c.beginPath(); c.ellipse(x, y, 60 + r() * 50, 22 + r() * 14, r() * 3, 0, 7); c.fill(); }
    // 바위
    (rk || []).forEach(([x, y, R]) => {
      c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x + 6, y + R * 0.75, R * 1.05, R * 0.35, 0, 0, 7); c.fill();
      c.fillStyle = '#6d5c50'; c.beginPath(); for (let n = 0; n < 9; n++) { const a = n / 9 * 6.283, q = R * (0.88 + ((n * 37 + x) % 7) / 40); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.92); } c.closePath(); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(x - R * 0.3, y - R * 0.35, R * 0.35, R * 0.18, -0.5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(30,20,15,.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + R * 0.1, y - R * 0.2); c.lineTo(x + R * 0.3, y + R * 0.15); c.lineTo(x + R * 0.15, y + R * 0.45); c.stroke();
    });
    backKey = key; return (back = cv);
  }
  // 폭탄 그림: fz(0~1)가 클수록 더 떨고 불꽃이 커진다. num이 있으면 남은 초를 적는다(하)
  function drawBomb(c, x, y, s, fz, t, num) {
    const sh = (0.6 + fz * 3.2) * s / 15, jx = Math.sin(t * (30 + fz * 40)) * sh, jy = Math.cos(t * (27 + fz * 35)) * sh * 0.6;
    c.save(); c.translate(x + jx, y + jy);
    c.strokeStyle = '#7a5a2a'; c.lineWidth = s * 0.22; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * 0.35, -s * 0.85); c.quadraticCurveTo(s * 0.8, -s * 1.5, s * 0.55, -s * 1.75); c.stroke();
    const fl = 0.7 + Math.abs(Math.sin(t * 22)) * 0.5 + fz * 0.9;
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + t * 9; c.strokeStyle = k % 2 ? '#ffd400' : '#ff6a1a'; c.lineWidth = s * 0.12; c.beginPath(); c.moveTo(s * 0.55, -s * 1.75); c.lineTo(s * 0.55 + Math.cos(a) * s * 0.45 * fl, -s * 1.75 + Math.sin(a) * s * 0.45 * fl); c.stroke(); }
    c.fillStyle = '#fff6a8'; c.beginPath(); c.arc(s * 0.55, -s * 1.75, s * 0.18 * fl, 0, 7); c.fill();
    c.fillStyle = '#555'; c.fillRect(-s * 0.05, -s * 1.12, s * 0.62, s * 0.36); c.lineWidth = s * 0.1; c.strokeStyle = INK; c.strokeRect(-s * 0.05, -s * 1.12, s * 0.62, s * 0.36);
    const red = fz > 0.75 && Math.sin(t * (10 + fz * 20)) > 0;
    c.fillStyle = red ? '#b3261e' : '#222'; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.lineWidth = s * 0.14; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-s * 0.38, -s * 0.38, s * 0.3, s * 0.18, -0.7, 0, 7); c.fill();
    if (num != null) txt(c, String(num), 0, s * 0.08, s * 1.05, '#fff');
    c.restore();
  }
  function world(c, S, tv) {
    const st = S.st || {}, t = S.t, ps = st.p || {}, fz = st.fz || 0, lv = S.pub.lv || 2;
    const Wb = bombBack(st.rk);
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(900, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Wb, 0, 0);
    // 화산 연기
    for (let k = 0; k < 4; k++) { const ph = (t * 0.25 + k / 4) % 1; c.fillStyle = `rgba(90,80,80,${0.45 * (1 - ph)})`; c.beginPath(); c.arc(1350 + Math.sin(ph * 6 + k) * 20, 40 - ph * 80, 18 + ph * 30, 0, 7); c.fill(); }
    const ids = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[a][1] - ps[b][1]);
    const num = lv === 1 && st.sub === 'run' ? Math.ceil(st.left || 0) : null;
    for (const id of ids) {
      const a = ps[id], pl = S.players[id], d = lerpTo(S.disp, id, a[0], a[1]);
      if (!inView(d.x, d.y)) continue;
      const hold = a[2] & 1, stun = a[2] & 2, m = motion(d, 1.4), me = id === S.me;
      if (hold) { const pr = 30 + Math.abs(Math.sin(t * (6 + fz * 10))) * 8; c.strokeStyle = 'rgba(230,57,70,.75)'; c.lineWidth = 5; c.beginPath(); c.ellipse(d.x, d.y + 21, pr, pr * 0.32, 0, 0, 7); c.stroke(); }
      if (me && !tv) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 21, 30, 10, 0, 0, 7); c.stroke(); }
      if (stun) {
        drawChar(c, d.x, d.y, 22, pl.c, { ghost: true, face: 'dizzy', item: null, cache: true, name: nameOf(pl), nameSize: 17 });
        c.fillStyle = 'rgba(35,28,28,.5)'; c.beginPath(); c.ellipse(d.x - 7, d.y + 4, 9, 6, 0.4, 0, 7); c.ellipse(d.x + 9, d.y - 6, 7, 5, -0.3, 0, 7); c.fill();   // 그을음
        for (let k = 0; k < 3; k++) { const ph = (t * 0.9 + k / 3) % 1; c.fillStyle = `rgba(60,55,55,${0.55 * (1 - ph)})`; c.beginPath(); c.arc(d.x - 12 + k * 12, d.y - 30 - ph * 40, 7 + ph * 9, 0, 7); c.fill(); }
      } else {
        drawChar(c, d.x, d.y, 22, pl.c, Object.assign(m, { face: hold ? 'shock' : 'smile', cache: true, name: nameOf(pl), nameSize: 17, nameCol: hold ? '#c1121f' : '#222' }));
        dustFor(c, d, 22);
      }
      if (hold) drawBomb(c, d.x, d.y - 50, 17, fz, t + id.length, num);
      if (me) txt(c, '▼', d.x, d.y - (hold ? 104 : 54), 26, '#e63946', 'center', '#fff');
    }
  }
  function hud(c, S) {
    const st = S.st || {}, P = S.pub, lv = P.lv || 2, t = S.t;
    if (st.round) pill(c, `${st.round} / ${st.rounds}판`, 40, 74, 34, '#fff', INK, 'left');
    card(c, 420, 18, 760, 110, 28, st.sub === 'gap' ? '#ffd400' : '#fff');
    if (st.sub === 'gap') {
      const L = (st.last || []).map(id => S.players[id] ? nameOf(S.players[id]) : '').filter(Boolean);
      txt(c, '💥 펑!', 560, 74, 64, '#c1121f');
      c.font = '34px ' + FONT; let line = L.slice(0, 6).join(', ') + (L.length > 6 ? ` 외 ${L.length - 6}명` : ''); const fs = Math.min(34, 34 * 520 / Math.max(1, c.measureText(line).width));
      txt(c, line || '아무도 없어요!', 900, 62, fs, '#222'); txt(c, st.round >= st.rounds ? '마지막 판 끝!' : '얼굴이 까매졌어요 · 곧 다음 판', 900, 104, 24, '#7a5a2a');
    } else if (st.ph === 'play') {
      drawBomb(c, 500, 86, 26, st.fz || 0, t, null);
      txt(c, `폭탄 ${st.nb || 0}개`, 640, 72, 54, '#222', 'left');
      txt(c, lv === 1 ? '닿으면 넘어가요!' : '심지가 언제 다 탈까?', 1150, 74, 34, lv === 1 ? '#3d6fd6' : '#c1121f', 'right');
    } else txt(c, P.ph === 'intro' ? '폭탄을 든 친구가 닿으면 폭탄이 넘어가요' : '준비!', 800, 74, 40, '#222');
    if (lv === 1 && st.sub === 'run') timer(c, 1490, 76, st.left, 20);
    else { c.fillStyle = '#fff'; c.beginPath(); c.arc(1490, 76, 58, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); txt(c, st.sub === 'run' ? '🔥' : '💣', 1490, 80, 54); }
  }
  JOYDEF.bomb = {
    view: 520, bg: '#5a170a',
    make: (ids, o) => new Sim3.Bomb(ids, { seed: o.seed, lv: o.lv, rounds: o.practice ? 1 : (o.opts.n || 3) }),
    unpack: (v, prev) => Sim3.unpackBomb(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || sim.sub !== 'run') { b.x = b.y = 0; return b; }
      b.th = (b.th || 0) - dt; if (b.th > 0 && b.dir) return b.dir;
      b.th = 0.15 + Math.random() * 0.25;
      let tx = 0, ty = 0;
      if (p.b) {   // 폭탄을 들었으면 가장 가까운 친구에게
        let best = null, bd = 1e9; for (const q of sim.pids) { const o = sim.p[q]; if (q === id || o.b || o.stun > 0 || (q === p.nb && p.nbT > 0)) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
        if (best) { tx = best.x - p.x + (Math.random() - 0.5) * 60; ty = best.y - p.y + (Math.random() - 0.5) * 60; }
      } else {     // 가까운 폭탄에서 도망(벽 쪽이면 옆으로)
        let best = null, bd = 330; for (const q of sim.pids) { const o = sim.p[q]; if (!o.b) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
        if (best) { tx = p.x - best.x; ty = p.y - best.y; const cx = 800 - p.x, cy = 510 - p.y, cm = Math.hypot(cx, cy) || 1; tx += cx / cm * 140; ty += cy / cm * 140; if (Math.random() < 0.25) { tx += -ty * 0.8; ty += tx * 0.8; } }
        else { if (!b.wd || Math.random() < 0.2) { const a = Math.random() * 6.28; b.wd = [Math.cos(a), Math.sin(a)]; } tx = b.wd[0]; ty = b.wd[1]; if (Math.random() < 0.3) { tx = ty = 0; } }
      }
      const m = Math.hypot(tx, ty); b.dir = m ? { x: tx / m * (p.b ? 1 : 0.9), y: ty / m * (p.b ? 1 : 0.9) } : { x: 0, y: 0 };
      return b.dir;
    },
    fx(e, H) {
      if (e.t === 'pass') { H.toast(e.to, '💣 폭탄을 받았어요! 친구에게 닿아서 넘겨요'); H.toast(e.id, '휴~ 폭탄을 넘겼어요!'); H.stat(e.id, 'pass'); H.FX.ring(e.x, e.y, '#ffd400', 44); H.beep(780, 0.05, 'square'); }
      else if (e.t === 'boom') { H.toast(e.id, '💥 펑! 얼굴이 까매졌어요 · 잠깐 쉬어요'); H.stat(e.id, 'boom'); H.FX.burst(e.x, e.y - 30, 30, ['#ff5a1f', '#ffd400', '#333', '#fff']); H.FX.pop(e.x, e.y - 70, '펑!', '#c1121f', 46); }
      else if (e.t === 'end') { H.FX.shake(10); H.sweep(320, 60, 0.6, 'sawtooth'); setTimeout(() => H.sweep(200, 40, 0.5, 'square'), 90); }
      else if (e.t === 'round') { H.FX.pop(800, 470, `${e.n}판 시작! 폭탄 ${e.nb}개`, '#ff5a1f', 56); H.beep(660, 0.08); setTimeout(() => H.beep(990, 0.14), 110); e.ids.forEach(id => H.toast(id, '💣 내가 폭탄을 들고 시작해요! 친구에게 닿아요')); }
    },
    tick(sim, H, dt) {   // 째깍 소리: 심지가 탈수록 빨라진다(중·상은 숫자 대신 소리가 힌트)
      if (sim.sub !== 'run') return; this.acc = (this.acc || 0) + dt; const k = sim.left / sim.max, iv = 0.14 + 0.66 * k;
      if (this.acc >= iv) { this.acc = 0; this.flip = !this.flip; H.beep(this.flip ? 1250 : 950, 0.025, 'square'); }
    },
    result(sim) { return { type: 'solo', title: '폭탄이 적게 터진 순서', unit: '', rows: sim.ranking().map(o => ({ id: o.id, rank: o.rank, v: o.boom ? `💥${o.boom}번 · ${o.hold}초` : o.hold ? `무사! · ${o.hold}초` : '무사 통과' })) }; },
    draw(c, S) { world(c, S, true); hud(c, S); },
    phone(c, S) { world(c, S, false); },
    mini(c, S, b, dpr, t) {   // 오른쪽 위 작은 지도: 폭탄(빨강)과 나(깜빡임)
      const st = S.st || {}, ps = st.p || {}, k = b.w / (A.x1 - A.x0);
      c.fillStyle = 'rgba(247,220,160,.9)'; c.fillRect(b.x, b.y, b.w, b.h); c.lineWidth = 2 * dpr; c.strokeStyle = '#4a3a30'; c.strokeRect(b.x, b.y, b.w, b.h);
      for (const id in ps) { const a = ps[id]; if (id === S.me) continue; c.fillStyle = a[2] & 1 ? '#e63946' : 'rgba(80,60,40,.45)'; c.beginPath(); c.arc(b.x + (a[0] - A.x0) * k, b.y + (a[1] - A.y0) * k, (a[2] & 1 ? 3.6 : 2) * dpr, 0, 7); c.fill(); }
      const m = ps[S.me]; if (m) { c.fillStyle = Math.floor(t * 4) % 2 ? '#3d8bff' : '#fff'; c.strokeStyle = '#fff'; c.beginPath(); c.arc(b.x + (m[0] - A.x0) * k, b.y + (m[1] - A.y0) * k, 4.5 * dpr, 0, 7); c.fill(); c.stroke(); }
      return (A.y1 - A.y0) / (A.x1 - A.x0);
    },
    miniRatio: (A.y1 - A.y0) / (A.x1 - A.x0),
    status(P, st, uid) {
      const m = st.p && st.p[uid], lv = P.lv || 2, tl = lv === 1 && st.sub === 'run' ? ` · 남은 ${Math.ceil(st.left || 0)}초` : '';
      if (!m) return [st.wait ? '불러오는 중…' : '다음 판부터 함께해요', '', ''];
      if (P.ph === 'intro' || P.ph === 'count') return ['', '흰 동그라미가 나예요 · 오른쪽 위 지도의 빨간 점이 폭탄', ''];
      if (st.sub === 'gap') return [m[2] & 2 ? '💥 펑! 얼굴이 까매졌어요' : '휴~ 살았다!', st.round >= st.rounds ? '마지막 판 끝 · 결과를 기다려요' : `펑 ${m[3]}번 · 곧 ${st.round + 1}판`, m[2] & 2 ? 'warn' : 'green'];
      if (m[2] & 2) return ['💥 펑!', '잠깐 쉬어요', 'warn'];
      if (m[2] & 1) return ['💣 폭탄을 들었어요!', '친구에게 닿으면 넘어가요' + tl, 'red'];
      return ['', `💥 펑 ${m[3]}번 · 💣 폭탄 ${st.nb || 0}개 · ${st.round || 1}/${st.rounds || 1}판` + tl, ''];
    },
    letter(st) { const L = []; if (st.pass) L.push(`폭탄을 ${st.pass}번이나 넘긴 날쌘 너,`); if (st.boom) L.push(`폭탄이 ${st.boom}번 터져도 끝까지 달린 너,`); return L; }
  };
})();

/* ═════ 17 범퍼카 밀어내기 (놀이공원) ═════ */
(function () {
  const C = Sim3.Bumper.C, BW = Sim3.Bumper.W, WW = Math.round(1600 * BW), WH = Math.round(900 * BW);
  let back = null, comp = null, compK = -1;
  function bumpBack() {   // 1600×900로 그린 배경을 1.3배 세계 크기로
    if (back) return back;
    const cv = document.createElement('canvas'); cv.width = WW; cv.height = WH; const c = cv.getContext('2d'), r = Sim.rng(11); c.scale(BW, BW);
    const wg = c.createLinearGradient(0, 140, 0, 900); wg.addColorStop(0, '#5cc8f2'); wg.addColorStop(1, '#1f8fd1'); c.fillStyle = wg; c.fillRect(0, 0, 1600, 900);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; for (let k = 0; k < 60; k++) { const x = r() * 1600, y = 160 + r() * 740; c.beginPath(); c.arc(x, y, 18 + r() * 16, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    const sg = c.createLinearGradient(0, 0, 0, 150); sg.addColorStop(0, '#8fd3ff'); sg.addColorStop(1, '#d7f1ff'); c.fillStyle = sg; c.fillRect(0, 0, 1600, 150);
    // 관람차
    c.strokeStyle = '#ff5a5f'; c.lineWidth = 6; c.beginPath(); c.arc(150, 150, 120, Math.PI, 0); c.stroke();
    for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI; c.lineWidth = 3; c.beginPath(); c.moveTo(150, 150); c.lineTo(150 + Math.cos(a) * 120, 150 + Math.sin(a) * 120); c.stroke(); rr(c, 150 + Math.cos(a) * 120 - 14, 150 + Math.sin(a) * 120 - 8, 28, 22, 6, TEAM[k % 4].c, INK, 3); }
    // 천막
    for (const [x, w] of [[1250, 150], [1420, 120]]) { for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#fff' : '#ff5a5f'; c.beginPath(); c.moveTo(x + w / 2, 40); c.lineTo(x + k * w / 6, 140); c.lineTo(x + (k + 1) * w / 6, 140); c.closePath(); c.fill(); } c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 140); c.lineTo(x + w / 2, 40); c.lineTo(x + w, 140); c.stroke(); }
    for (let k = 0; k < 18; k++) { c.fillStyle = TEAM[k % 4].c; c.beginPath(); c.moveTo(300 + k * 52, 130); c.lineTo(352 + k * 52, 130); c.lineTo(326 + k * 52, 152); c.fill(); }
    c.fillStyle = INK; c.fillRect(0, 140, 1600, 6);
    return (back = cv);
  }
  // v4.3 랙 줄이기: 배경 + 판(바닥 무늬·테두리)을 한 장으로 미리 그려 두고, 판 크기(k)가 0.005 넘게 바뀔 때만 다시 그린다
  function compCv(k) {
    const kk = Math.round(k * 200) / 200; if (comp && kk === compK) return comp;
    if (!comp) { comp = document.createElement('canvas'); comp.width = WW; comp.height = WH; }
    const c = comp.getContext('2d'); c.drawImage(bumpBack(), 0, 0); stage(c, kk); compK = kk; return comp;
  }
  let tile = null;
  function floorPat(c) {
    if (!tile) { tile = document.createElement('canvas'); tile.width = tile.height = 112; const t = tile.getContext('2d'); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { t.fillStyle = (x + y) % 2 ? '#ffe7a3' : '#ffd36b'; t.fillRect(x * 56, y * 56, 56, 56); } }
    return c.createPattern(tile, 'repeat');
  }
  function stage(c, k) {
    const rx = C.rx * k, ry = C.ry * k;
    if (k < 0.995) { c.setLineDash([14, 14]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4; c.beginPath(); c.ellipse(C.x, C.y, C.rx, C.ry, 0, 0, 7); c.stroke(); c.setLineDash([]); }
    c.fillStyle = 'rgba(0,40,80,.25)'; c.beginPath(); c.ellipse(C.x, C.y + 16, rx + 6, ry + 6, 0, 0, 7); c.fill();
    c.fillStyle = floorPat(c); c.beginPath(); c.ellipse(C.x, C.y, rx, ry, 0, 0, 7); c.fill();
    c.globalAlpha = 0.18; txt(c, '★', C.x, C.y, 300 * k, '#ff5a5f'); c.globalAlpha = 1;
    c.lineWidth = 16; c.strokeStyle = '#fff'; c.beginPath(); c.ellipse(C.x, C.y, rx, ry, 0, 0, 7); c.stroke();
    c.setLineDash([36, 36]); c.strokeStyle = '#ff5a5f'; c.stroke(); c.setLineDash([]);
    c.lineWidth = 4; c.strokeStyle = INK; c.beginPath(); c.ellipse(C.x, C.y, rx + 9, ry + 9, 0, 0, 7); c.stroke();
  }
  // 범퍼카: 내 캐릭터 색의 차체 + 검은 고무 범퍼, 앞쪽에 전조등. 캐릭터는 그 위에 앉아 있다
  function car(c, x, y, s, seed, dir, o) {
    const [body, line, dark] = charCol(seed, o.ghost), fx = Math.cos(dir), fy = Math.sin(dir);
    c.save(); if (o.alpha != null) c.globalAlpha = o.alpha;
    if (o.dash) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.lineCap = 'round'; for (let k = -1; k <= 1; k++) { const px = -fy * k * s * 0.6, py = fx * k * s * 0.6; c.beginPath(); c.moveTo(x - fx * s * 1.4 + px, y - fy * s * 1.4 + py); c.lineTo(x - fx * s * 2.6 + px, y - fy * s * 2.6 + py); c.stroke(); } c.lineCap = 'butt'; }
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + s * 0.55, s * 1.25, s * 0.55, 0, 0, 7); c.fill();
    c.fillStyle = '#2b2b2b'; c.beginPath(); c.ellipse(x, y + s * 0.2, s * 1.28, s * 0.95, 0, 0, 7); c.fill();
    c.fillStyle = body; c.beginPath(); c.ellipse(x, y + s * 0.05, s * 1.05, s * 0.75, 0, 0, 7); c.fill(); c.lineWidth = s * 0.1; c.strokeStyle = line; c.stroke();
    c.fillStyle = dark; c.beginPath(); c.ellipse(x, y - s * 0.05, s * 0.62, s * 0.42, 0, 0, 7); c.fill();
    c.fillStyle = '#fff6a8'; c.beginPath(); c.arc(x + fx * s * 0.95, y + s * 0.1 + fy * s * 0.6, s * 0.17, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.restore();
    drawChar(c, x, y - s * 0.45, s * 0.7, seed, { nofeet: true, dir: o.dir, face: o.face, ghost: o.ghost, alpha: o.alpha, item: null, cache: true });   // 그려 둔 그림을 붙인다(싼 폰에서도 부드럽게)
  }
  function world(c, S, tv) {
    const st = S.st || {}, t = S.t, ps = st.p || {}, k = st.k || 1;
    const Wb = compCv(k);
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(WW, Math.ceil(VIEWBOX.x1)), y1 = Math.min(WH, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Wb, 0, 0);
    const ids = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[a][1] - ps[b][1]);
    for (const id of ids) {
      const a = ps[id], pl = S.players[id], d = lerpTo(S.disp, id, a[0], a[1]), me = id === S.me, f = a[2], dir = a[5] != null ? a[5] / 36 * 6.2832 : 0;
      if (!inView(d.x, d.y)) continue;
      if (f & 1) {   // 풍덩: 0.7초 동안 가라앉고, 물결만 남는다
        const t0 = S.fallT[id] = S.fallT[id] || t, q = Math.min(1, (t - t0) / 0.7);
        for (let n = 0; n < 3; n++) { const rq = ((t - t0) * 0.9 + n / 3) % 1; c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - rq)})`; c.lineWidth = 4; c.beginPath(); c.ellipse(d.x, d.y + 10, 20 + rq * 50, 8 + rq * 18, 0, 0, 7); c.stroke(); }
        if (q < 1) { c.save(); c.beginPath(); c.rect(d.x - 60, d.y - 90, 120, 100 - q * 20); c.clip(); drawChar(c, d.x, d.y - 10 + q * 50, 18, pl.c, { face: 'shock', nofeet: true, item: null, cheer: true }); c.restore(); }
        if (t - t0 < 0.5) for (let n = 0; n < 8; n++) { const ang = n / 8 * 6.28, rr2 = (t - t0) * 120; c.fillStyle = '#e6f7ff'; c.beginPath(); c.arc(d.x + Math.cos(ang) * rr2, d.y - Math.abs(Math.sin(ang)) * rr2 * 0.8, 5, 0, 7); c.fill(); }
        txt(c, nameOf(pl), d.x, d.y + 40, 16, '#fff', 'center', '#1f6fa3');
        continue;
      }
      delete S.fallT[id];
      const sh = f & 2, blink = sh && Math.floor(t * 8) % 2;
      if (me && !tv) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 18, 40, 16, 0, 0, 7); c.stroke(); }
      car(c, d.x, d.y, 24, pl.c, dir, { dash: f & 4, alpha: blink ? 0.45 : null, dir: d.mv > 0.3 ? d.dir : dir, face: f & 4 ? 'angry' : 'smile' });
      txt(c, (a[3] ? '⭐' + a[3] + ' ' : '') + nameOf(pl), d.x, d.y + 44, 17, '#222', 'center', '#fff');
      if (me) txt(c, '▼', d.x, d.y - 52, 26, '#e63946', 'center', '#fff');
    }
  }
  function hud(c, S) {
    const st = S.st || {}, P = S.pub, ps = st.p || {};
    card(c, 360, 16, 880, 112, 28, '#fff');
    if (st.ph === 'play') {
      const top = Object.keys(ps).filter(id => S.players[id] && ps[id][3] > 0).sort((a, b) => ps[b][3] - ps[a][3] || ps[a][4] - ps[b][4]).slice(0, 3);
      txt(c, '밀어 떨어뜨리면 ⭐+1', 800, 50, 34, '#222');
      txt(c, top.length ? top.map((id, k) => ['🥇', '🥈', '🥉'][k] + ' ' + nameOf(S.players[id]) + ' ⭐' + ps[id][3]).join('    ') : '아직 별을 딴 친구가 없어요', 800, 98, 28, '#3d6fd6');
    } else txt(c, P.ph === 'intro' ? '부딪혀서 친구를 물에 빠뜨려요! 💨 돌진 단추로 세게' : '준비!', 800, 72, 36, '#222');
    timer(c, 1490, 76, st.ph === 'play' ? st.left : null, st.dur || 90);
  }
  JOYDEF.bumper = {
    view: 560, bg: '#1f8fd1',
    make: (ids, o) => new Sim3.Bumper(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 40 : (o.opts.dur || 90), la0: o.la0 }),
    unpack: (v, prev) => Sim3.unpackBumper(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || p.st === 1) return { x: 0, y: 0 };
      b.th = (b.th || 0) - dt; if (b.th > 0 && b.dir) return b.dir;
      b.th = 0.12 + Math.random() * 0.2;
      const ex = (p.x - C.x) / (C.rx * sim.k), ey = (p.y - C.y) / (C.ry * sim.k), edge = Math.hypot(ex, ey);
      let tx, ty, a = 0;
      if (edge > 0.74) { tx = -ex; ty = -ey; }   // 가장자리면 가운데로
      else {
        let best = null, bd = 1e9; for (const q of sim.pids) { const o = sim.p[q]; if (q === id || o.st !== 0) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
        if (best && Math.random() < 0.8) { tx = best.x - p.x; ty = best.y - p.y; if (bd < 150 && p.cd <= 0 && Math.random() < 0.35) a = 1; }
        else { const g = Math.random() * 6.28; tx = Math.cos(g); ty = Math.sin(g); }
      }
      const m = Math.hypot(tx, ty) || 1; b.dir = { x: tx / m * 0.9, y: ty / m * 0.9, a };
      return b.dir;
    },
    fx(e, H) {
      if (e.x != null) e = Object.assign({}, e, { x: e.x / BW, y: e.y / BW });   // 세계 → 교실 화면 좌표
      if (e.t === 'ko') { H.toast(e.id, `⭐ 밀어내기 성공! ${H.name(e.v)} 풍덩!`); H.toast(e.v, `💦 풍덩! ${H.name(e.id)}에게 밀렸어요 · 2초 뒤 다시`); H.stat(e.id, 'ko'); H.stat(e.v, 'splash'); H.FX.pop(e.x, e.y - 40, '풍덩!', '#1f6fa3', 40); H.FX.burst(e.x, e.y, 16, ['#e6f7ff', '#8fd3ff', '#fff']); H.beep(520, 0.08); setTimeout(() => H.beep(880, 0.12), 90); }
      else if (e.t === 'fall') { H.toast(e.id, '💦 풍덩! 판 밖으로 나갔어요 · 2초 뒤 다시'); H.stat(e.id, 'splash'); H.FX.pop(e.x, e.y - 40, '풍덩!', '#1f6fa3', 34); H.FX.burst(e.x, e.y, 12, ['#e6f7ff', '#8fd3ff']); H.beep(300, 0.1); }
      else if (e.t === 'bump') { const now = performance.now(); if (now - (this.bt || 0) > 120) { this.bt = now; H.beep(180 + e.s * 60, 0.05, 'square'); } if (e.s >= 2) H.FX.ring(e.x, e.y, '#fff', 36); }
      else if (e.t === 'dash') { const now = performance.now(); if (now - (this.dt || 0) > 150) { this.dt = now; H.sweep(500, 1100, 0.12, 'triangle'); } }
    },
    result(sim) { return { type: 'solo', title: '밀어낸 별 ⭐ (같으면 덜 빠진 순)', unit: '', rows: sim.ranking().map(o => ({ id: o.id, rank: o.rank, v: `⭐${o.star} · 풍덩 ${o.falls}번` })) }; },
    draw(c, S) { c.save(); c.scale(1 / BW, 1 / BW); world(c, S, true); c.restore(); hud(c, S); },   // 세계가 1.3배라 교실 화면에는 줄여서
    phone(c, S) { world(c, S, false); },
    miniRatio: C.ry / C.rx,
    mini(c, S, b, dpr, t) {
      const st = S.st || {}, ps = st.p || {}, k = st.k || 1, sx = b.w / (C.rx * 2), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      c.fillStyle = 'rgba(31,143,209,.85)'; c.fillRect(b.x, b.y, b.w, b.h);
      c.fillStyle = '#ffe7a3'; c.beginPath(); c.ellipse(cx, cy, C.rx * k * sx, C.ry * k * sx, 0, 0, 7); c.fill(); c.lineWidth = 2 * dpr; c.strokeStyle = '#ff5a5f'; c.stroke();
      for (const id in ps) { const a = ps[id]; if (id === S.me || a[2] & 1) continue; c.fillStyle = 'rgba(60,40,30,.55)'; c.beginPath(); c.arc(cx + (a[0] - C.x) * sx, cy + (a[1] - C.y) * sx, 2 * dpr, 0, 7); c.fill(); }
      const m = ps[S.me]; if (m) { c.fillStyle = Math.floor(t * 4) % 2 ? '#e63946' : '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 2 * dpr; c.beginPath(); c.arc(cx + (m[0] - C.x) * sx, cy + (m[1] - C.y) * sx, 4.5 * dpr, 0, 7); c.fill(); c.stroke(); }
    },
    act(P, st, uid) { const m = st.p && st.p[uid]; if (!m || m[2] & 1) return { label: '💦', ready: false }; return m[2] & 8 ? { label: '⏳\n돌진', ready: false } : { label: '💨\n돌진', ready: true }; },
    status(P, st, uid) {
      const m = st.p && st.p[uid];
      if (!m) return [st.wait ? '불러오는 중…' : '곧 들어가요', '', ''];
      if (P.ph !== 'play') return ['', '흰 동그라미가 내 범퍼카 · 오른쪽 아래 💨 단추로 돌진', ''];
      if (m[2] & 1) return ['💦 풍덩!', '2초 뒤 판 가운데에서 다시 나와요', 'blue'];
      return ['', `⭐ ${m[3]}개 · 왼손으로 밀고 💨 돌진 · 남은 ${Math.ceil(st.left || 0)}초`, ''];
    },
    letter(st) { const L = []; if (st.ko) L.push(`범퍼카로 친구 ${st.ko}명을 물에 빠뜨린 힘센 너,`); if (st.splash) L.push(`${st.splash}번 풍덩 빠져도 다시 판으로 돌아온 너,`); return L; }
  };
})();

/* ═════ 18 반 전체 보스전: 먹구름 대왕 (구름 왕국) ═════ */
(function () {
  const F = Sim3.Boss.F;
  let back = null;
  function bossBack() {
    if (back) return back;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d'), r = Sim.rng(21);
    const sg = c.createLinearGradient(0, 0, 0, 380); sg.addColorStop(0, '#59608f'); sg.addColorStop(1, '#a9b8e8'); c.fillStyle = sg; c.fillRect(0, 0, 1600, 400);
    for (let k = 0; k < 9; k++) cloud(c, r() * 1600, 60 + r() * 220, 30 + r() * 40, 'rgba(255,255,255,.18)');
    // 멀리 구름 성
    c.fillStyle = 'rgba(255,255,255,.35)'; for (const [x, h] of [[150, 120], [210, 170], [270, 120], [1330, 130], [1400, 190], [1470, 130]]) { c.fillRect(x - 24, 330 - h, 48, h); c.beginPath(); c.moveTo(x - 30, 330 - h); c.lineTo(x, 330 - h - 40); c.lineTo(x + 30, 330 - h); c.fill(); }
    // 들판
    const gg = c.createLinearGradient(0, 330, 0, 900); gg.addColorStop(0, '#9fe07a'); gg.addColorStop(1, '#5fb84a'); c.fillStyle = gg;
    c.beginPath(); c.moveTo(0, 360); for (let x = 0; x <= 1600; x += 80) c.quadraticCurveTo(x + 40, 330, x + 80, 352); c.lineTo(1600, 900); c.lineTo(0, 900); c.closePath(); c.fill(); c.lineWidth = 5; c.strokeStyle = '#3f8a35'; c.stroke();
    for (let k = 0; k < 120; k++) { const x = r() * 1600, y = 380 + r() * 500; c.fillStyle = ['#fff', '#ffe066', '#ff9ad5'][k % 3]; c.beginPath(); c.arc(x, y, 3 + r() * 2, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(40,90,30,.25)'; c.lineWidth = 3; for (let k = 0; k < 90; k++) { const x = r() * 1600, y = 380 + r() * 500; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y - 10); c.moveTo(x, y); c.lineTo(x + 4, y - 9); c.stroke(); }
    return (back = cv);
  }
  function sun(c, x, y, s, t) {   // 햇살 구슬: 한 번 그려 둔 그림을 붙이고 크기만 살짝 숨 쉬게(싼 폰에서도 가볍게)
    const k = 1 + Math.sin(t * 5) * 0.08, R = Math.ceil(s * 1.45);
    const sp = sprite('sun' + s, R * 2, R * 2, cc => sunRaw(cc, R, R, s));
    c.drawImage(sp, x - R * k, y - R * k, R * 2 * k, R * 2 * k);
  }
  function sunRaw(c, x, y, s) {
    const t = 0; c.save(); c.translate(x, y); c.rotate(t);
    c.fillStyle = '#ffd400'; for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(s * 0.7, -s * 0.22); c.lineTo(s * 1.35, 0); c.lineTo(s * 0.7, s * 0.22); c.fill(); }
    c.restore(); c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(x, y, s * 0.75, 0, 7); c.fill(); c.lineWidth = Math.max(2, s * 0.14); c.strokeStyle = '#e8a300'; c.stroke();
  }
  // 먹구름 대왕: 커다란 구름 몸 + 왕관. 맞으면 하얗게 번쩍, 화날수록 어두워지고 번개가 튄다. 지면 하얀 구름이 되어 웃는다
  function king(c, x, y, st, t) {
    const win = st.win === true, fl = st.fl, rage = st.rage || 0, wob = Math.sin(t * 3) * 6;
    c.save(); c.translate(x, y + wob); c.scale(0.85, 0.85);
    if (win) { const cols = ['#ff5a5f', '#ffa94d', '#ffd400', '#27b56a', '#3d8bff', '#8a3ffc']; cols.forEach((cl, k) => { c.strokeStyle = cl; c.lineWidth = 16; c.beginPath(); c.arc(0, 160, 330 - k * 16, Math.PI, 0); c.stroke(); }); }
    const body = win ? '#ffffff' : fl ? '#ffffff' : `rgb(${(95 - rage * 40) | 0},${(100 - rage * 45) | 0},${(130 - rage * 40) | 0})`;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 120, 150, 22, 0, 0, 7); c.fill();
    const puffs = [[-120, 20, 70], [-60, -30, 85], [20, -45, 95], [100, -15, 80], [140, 35, 62], [-20, 40, 90], [70, 45, 80], [-110, 60, 55]];
    c.lineWidth = 8; c.strokeStyle = INK; puffs.forEach(([px, py, pr]) => { c.beginPath(); c.arc(px, py, pr, 0, 7); c.stroke(); });
    c.fillStyle = body; puffs.forEach(([px, py, pr]) => { c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill(); });
    c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-40, -80, 50, 20, -0.3, 0, 7); c.fill();
    // 왕관
    c.fillStyle = '#ffd400'; c.beginPath(); c.moveTo(-50, -120); c.lineTo(-50, -165); c.lineTo(-25, -140); c.lineTo(0, -175); c.lineTo(25, -140); c.lineTo(50, -165); c.lineTo(50, -120); c.closePath(); c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#ff5a5f'; c.beginPath(); c.arc(0, -138, 8, 0, 7); c.fill();
    // 얼굴
    c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 8; c.lineCap = 'round';
    if (win) { for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 45, 0, 18, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } c.beginPath(); c.arc(0, 30, 40, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); c.fillStyle = 'rgba(255,120,150,.6)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 85, 30, 24, 14, 0, 0, 7); c.fill(); } }
    else if (fl) { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 45 - 16, -14); c.lineTo(d * 45 + 16, 14); c.moveTo(d * 45 + 16, -14); c.lineTo(d * 45 - 16, 14); c.stroke(); } c.beginPath(); c.ellipse(0, 50, 22, 28, 0, 0, 7); c.fill(); }
    else {
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 75, -42); c.lineTo(d * 22, -22); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(d * 45, 0, 20, 0, 7); c.fill(); c.lineWidth = 6; c.stroke(); c.fillStyle = rage > 0.6 ? '#e63946' : INK; c.beginPath(); c.arc(d * 45 + Math.sin(t) * 5, 3, 9, 0, 7); c.fill(); c.lineWidth = 8; }
      c.beginPath(); c.moveTo(-45, 55); c.quadraticCurveTo(0, 25 - rage * 10, 45, 55); c.stroke();
    }
    c.lineCap = 'butt'; c.restore();
    if (!win && rage > 0.3) for (let k = 0; k < 2; k++) { const a = t * 7 + k * 3; if (Math.sin(a * 3) < 0.4) continue; const sx = x + Math.cos(a) * 145, sy = y + 34 + Math.sin(a) * 60; c.strokeStyle = '#ffe14d'; c.lineWidth = 5; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 10, sy + 20); c.lineTo(sx - 4, sy + 24); c.lineTo(sx + 8, sy + 46); c.stroke(); }
  }
  function world(c, S, tv) {
    const st = S.st || {}, t = S.t, ps = st.p || {};
    const Wb = bossBack();
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(900, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Wb, 0, 0);
    // 비 (예고: 옅은 기둥 → 쏟아짐)
    if (st.rn) { const [rx, rw, q] = st.rn; if (q < 1) { c.fillStyle = `rgba(60,90,200,${0.12 + Math.abs(Math.sin(t * 10)) * 0.1})`; c.fillRect(rx - rw / 2, F.bossY + 60, rw, 900); c.setLineDash([16, 12]); c.strokeStyle = 'rgba(40,60,160,.7)'; c.lineWidth = 4; c.strokeRect(rx - rw / 2, F.bossY + 60, rw, 840); c.setLineDash([]); txt(c, '☔ 비가 와요!', rx, 400, 34, '#fff', 'center', '#2a3f8f'); } else { c.fillStyle = 'rgba(60,90,200,.25)'; c.fillRect(rx - rw / 2, F.bossY + 60, rw, 900); c.strokeStyle = 'rgba(220,235,255,.9)'; c.lineWidth = 3; for (let k = 0; k < 40; k++) { const x = rx - rw / 2 + ((k * 37 + t * 50) % rw), y = F.bossY + 80 + ((k * 71 + t * 900) % 700); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y + 24); c.stroke(); } } }
    // 번개 예고 동그라미
    (st.wn || []).forEach(([x, y, r, q]) => { c.fillStyle = `rgba(230,57,70,${0.12 + q * 0.3})`; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0, 0, 7); c.fill(); c.strokeStyle = '#e63946'; c.lineWidth = 5; c.setLineDash([12, 10]); c.stroke(); c.setLineDash([]); c.beginPath(); c.ellipse(x, y, r * q, r * q * 0.8, 0, 0, 7); c.stroke(); txt(c, '⚡', x, y, 34 + q * 14); });
    // 바닥의 햇살 구슬
    const ob = st.ob || []; for (let k = 0; k + 1 < ob.length; k += 2) if (inView(ob[k], ob[k + 1])) sun(c, ob[k], ob[k + 1] + Math.sin(t * 4 + k) * 3, 13, t + k);
    king(c, st.bx || 800, F.bossY, st, t);
    // 번쩍(교실 화면에서만: 번개가 내려친 자리)
    (S.bolts || []).forEach(b => { const q = (t - b.t) / 0.35; if (q > 1) return; c.save(); c.globalAlpha = 1 - q; c.strokeStyle = '#fff36b'; c.lineWidth = 12; c.lineJoin = 'round'; c.beginPath(); c.moveTo(b.bx, F.bossY + 90); for (let n = 1; n <= 6; n++) c.lineTo(b.bx + (b.x - b.bx) * n / 6 + (n < 6 ? Math.sin(n * 2.3 + b.t * 9) * 30 : 0), F.bossY + 90 + (b.y - F.bossY - 90) * n / 6); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.restore(); });
    if (S.bolts) S.bolts = S.bolts.filter(b => t - b.t < 0.4);
    const ids = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[a][1] - ps[b][1]);
    for (const id of ids) {
      const a = ps[id], pl = S.players[id], d = lerpTo(S.disp, id, a[0], a[1]), me = id === S.me;
      if (!inView(d.x, d.y)) continue;
      const stun = a[2] & 2, orb = a[2] & 1, out = a[2] & 4, m = motion(d, 1.4);
      if (out) { drawChar(c, d.x, d.y - 6, 20, pl.c, { ghost: true, alpha: 0.35, face: 'dizzy', cache: true, name: nameOf(pl), nameSize: 15 }); txt(c, '☁', d.x, d.y - 36, 24); if (me) txt(c, '▼', d.x, d.y - 58, 24, '#e63946', 'center', '#fff'); continue; }   // 탈락: 흐릿한 유령으로 쉬는 중
      if (me && !tv) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 21, 30, 10, 0, 0, 7); c.stroke(); }
      if (a[4] != null && a[4] < 3) txt(c, '❤'.repeat(a[4]), d.x, d.y + 44, 15, '#e63946');
      drawChar(c, d.x, d.y, 22, pl.c, stun ? { face: 'dizzy', cache: true, name: nameOf(pl), nameSize: 17 } : Object.assign(m, { face: orb ? 'laugh' : 'smile', cheer: !!orb, cache: true, name: nameOf(pl), nameSize: 17, alpha: a[2] & 8 && Math.sin(t * 20) > 0 ? 0.45 : undefined }));
      if (stun) txt(c, '⚡', d.x + 20, d.y - 30, 26);
      if (orb) sun(c, d.x, d.y - 50, 12, t);
      if (me) txt(c, '▼', d.x, d.y - (orb ? 80 : 54), 26, '#e63946', 'center', '#fff');
    }
    // 날아가는 햇살
    (st.sh || []).forEach(([x, y]) => { c.fillStyle = 'rgba(255,230,90,.45)'; c.fillRect(x - 6, y, 12, 60); sun(c, x, y, 14, t * 3); });
  }
  function hud(c, S) {
    const st = S.st || {}, P = S.pub, hp = st.hp != null ? st.hp : 1, mx = st.hpMax || 1;
    rr(c, 420, 18, 760, 64, 32, '#fff', INK, 6);
    rr(c, 432, 30, Math.max(0, 736 * hp / mx), 40, 20, hp / mx < 0.3 ? '#e63946' : '#8a3ffc');
    txt(c, st.win ? '🎉 먹구름 대왕을 물리쳤다!' : `먹구름 대왕  ${hp} / ${mx}`, 800, 51, 32, hp / mx > 0.45 ? '#fff' : '#222', 'center', hp / mx > 0.45 ? 'rgba(0,0,0,.35)' : '#fff');
    if (P.ph === 'intro') pill(c, '반 전체 협동! ☀ 구슬을 주워 대왕 바로 아래에서 던져요', 800, 120, 30, '#fff', '#222');
    else pill(c, `반 전체 협동 · ☀ 명중 ${mx - hp}번` + (st.no ? ` · ☁ 쉬는 친구 ${st.no}명` : ''), 40, 120, 28, '#fff7c2', '#222', 'left');
    timer(c, 1490, 76, st.ph === 'play' ? st.left : null, st.dur || 120);
  }
  JOYDEF.boss = {
    view: 760, bg: '#5fb84a',
    make: (ids, o) => new Sim3.Boss(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 40 : (o.opts.dur || 120), la0: o.la0 }),
    unpack: (v, prev) => Sim3.unpackBoss(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || p.stun > 0 || p.out) return { x: 0, y: 0 };
      b.th = (b.th || 0) - dt; if (b.th > 0 && b.dir) return Object.assign({}, b.dir, { a: 0 });
      b.th = 0.15 + Math.random() * 0.25;
      let tx = 0, ty = 0, a = 0;
      const w = sim.warns.find(q => Math.hypot(p.x - q.x, (p.y - q.y) * 1.25) < q.r + 25), R = sim.rain;
      if (w) { tx = p.x - w.x; ty = p.y - w.y; }
      else if (R && Math.abs(p.x - R.x) < R.w / 2 + 30) { tx = p.x < R.x ? -1 : 1; ty = 0; }
      else if (!p.orb) { let best = null, bd = 1e9; for (const o of sim.orbs) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } } if (best) { tx = best.x - p.x; ty = best.y - p.y; } }
      else { tx = sim.bx + sim.bvx * 0.4 - p.x + (Math.random() - 0.5) * 120; ty = 430 + Math.random() * 80 - p.y; if (Math.abs(sim.bx - p.x) < 120 && Math.random() < 0.6) a = 1; }
      const m = Math.hypot(tx, ty); b.dir = m > 8 ? { x: tx / m * 0.95, y: ty / m * 0.95 } : { x: 0, y: 0 };
      return Object.assign({}, b.dir, { a });
    },
    fx(e, H) {
      if (e.t === 'pick') H.toast(e.id, '☀ 주웠어요! 대왕 바로 아래로 가서 ☀ 던지기');
      else if (e.t === 'throw') H.sweep(600, 1400, 0.15, 'triangle');
      else if (e.t === 'hit') { H.stat(e.id, 'bhit'); H.toast(e.id, '🎯 명중! 대왕이 아파해요'); H.FX.pop(e.x, F.bossY - 20, ['아야!', '으악!', '앗 뜨거!', '+1'][(Math.random() * 4) | 0], '#e63946', 40); H.FX.burst(e.x, F.bossY + 60, 14, ['#ffd400', '#fff3a0', '#fff']); H.beep(880, 0.06); }
      else if (e.t === 'miss') H.toast(e.id, '아깝다! 대왕 바로 아래에서 던져요');
      else if (e.t === 'zap') { H.stat(e.id, 'zap'); const w = e.why === 'rain' ? '☔ 비를 맞아 찌릿!' : '⚡ 번개에 찌릿!'; H.toast(e.id, e.out ? w + ' 목숨을 다 썼어요 · 구름 위에서 친구들을 응원해요' : `${w} 남은 목숨 ❤×${e.lives}`); if (e.out) { H.stat(e.id, 'bout'); H.FX.pop(e.x, e.y - 40, '☁ 쉬러 가요', '#59608f', 30); } }
      else if (e.t === 'allout') H.FX.pop(800, 450, '모두 쉬러 갔어요…', '#59608f', 70);
      else if (e.t === 'warn') H.beep(330, 0.12, 'square');
      else if (e.t === 'bolt') { const S = H.S; (S.bolts = S.bolts || []).push({ x: e.x, y: e.y, bx: (S.st && S.st.bx) || 800, t: S.t }); H.FX.shake(4); H.sweep(1800, 120, 0.3, 'sawtooth'); }
      else if (e.t === 'rain') { H.beep(500, 0.1, 'triangle'); setTimeout(() => H.beep(400, 0.1, 'triangle'), 120); }
      else if (e.t === 'win') { H.FX.confetti(220); H.FX.pop(800, 450, '반 전체 승리!', '#ff5a5f', 90); }
    },
    result(sim, ctx) {
      const top = sim.ranking().filter(o => o.hits > 0).slice(0, 3), nm = id => (ctx ? ctx.name(id) : id);
      const pct = Math.max(1, Math.round(sim.hp / sim.hpMax * 100));
      return { type: 'class', title: '반 전체 vs 먹구름 대왕', big: sim.win ? '🎉 반 전체 승리!' : `대왕 체력 ${pct}% 남음`,
        lines: [(sim.win ? '' : sim.pids.length && sim.pids.every(id => sim.p[id].out) ? '모두 목숨을 다 썼어요! ' : '아쉬워요! ') + `우리 반이 햇살을 ${sim.hitsTotal}번 맞혔어요` + (sim.win ? ` · ${Math.round(sim.dur - sim.left)}초 만에!` : ''), top.length ? '많이 맞힌 친구: ' + top.map(o => `${nm(o.id)} ${o.hits}번`).join(' · ') : '다음엔 대왕 바로 아래에서 던져 봐요!'] };
    },
    draw(c, S) { world(c, S, true); hud(c, S); },
    phone(c, S) { world(c, S, false); },
    act(P, st, uid) { const m = st.p && st.p[uid]; if (!m) return null; if (m[2] & 4) return { label: '☁\n응원', ready: false }; return m[2] & 1 ? { label: '☀\n던지기', ready: true } : { label: '☀ 줍기\n먼저', ready: false }; },
    status(P, st, uid) {
      const m = st.p && st.p[uid];
      if (!m) return [st.wait ? '불러오는 중…' : '곧 들어가요', '', ''];
      if (P.ph !== 'play') return ['', '흰 동그라미가 나예요 · 반 전체가 한 팀! · 목숨 ❤❤❤', ''];
      if (m[2] & 4) return ['☁ 목숨을 다 썼어요', '구름 위에서 친구들을 응원해요 · 반 전체가 이기면 나도 승리!', 'blue'];
      if (m[2] & 2) return ['⚡ 찌릿!', `잠깐 못 움직여요 · 남은 목숨 ${'❤'.repeat(m[4] || 0)}`, 'warn'];
      if (m[2] & 1) return ['☀ 구슬을 들었어요!', '대왕 바로 아래로 가서 오른쪽 아래 ☀ 던지기', 'green'];
      return ['', `${'❤'.repeat(m[4] || 0)} · ☀ 구슬에 닿으면 주워요 · 대왕 ${st.hp}/${st.hpMax} · 내가 맞힌 ${m[3]} · ${Math.ceil(st.left || 0)}초`, ''];
    },
    letter(st) { const L = []; if (st.bhit) L.push(`먹구름 대왕에게 햇살을 ${st.bhit}번 맞힌 용감한 너,`); if (st.zap) L.push(`번개를 ${st.zap}번 맞아도 다시 일어난 너,`); return L; }
  };
})();

/* ═════ 21 바위 대왕 감옥 탈출 (바위 계곡) ═════ */
(function () {
  const C = Sim3.Rock.C;
  let back = null;
  function rockBack() {
    if (back) return back;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d'), r = Sim.rng(31);
    const sg = c.createLinearGradient(0, 0, 0, 900); sg.addColorStop(0, '#f4b26b'); sg.addColorStop(0.3, '#d98a4e'); sg.addColorStop(1, '#8a5534'); c.fillStyle = sg; c.fillRect(0, 0, 1600, 900);
    for (let k = 0; k < 14; k++) { const x = (k % 7) * 260 - 40 + r() * 60, y = k < 7 ? 40 + r() * 80 : 600 + r() * 200; c.fillStyle = `rgba(110,60,30,${0.25 + r() * 0.2})`; c.beginPath(); c.moveTo(x, y + 140); c.lineTo(x + 60 + r() * 40, y); c.lineTo(x + 160 + r() * 60, y + 20); c.lineTo(x + 230, y + 140); c.fill(); }
    // 감옥 바닥: 돌 타일
    c.fillStyle = '#b9ada0'; c.fillRect(C.x0, C.y0, C.x1 - C.x0, C.y1 - C.y0);
    for (let y = C.y0; y < C.y1; y += 56) for (let x = C.x0 + ((y - C.y0) / 56 % 2) * 40; x < C.x1; x += 80) { c.fillStyle = `rgba(${150 + r() * 30 | 0},${140 + r() * 25 | 0},${128 + r() * 20 | 0},1)`; c.fillRect(x + 2, y + 2, 76, 52); }
    c.strokeStyle = 'rgba(70,55,45,.35)'; c.lineWidth = 2; for (let k = 0; k < 30; k++) { const x = C.x0 + r() * (C.x1 - C.x0), y = C.y0 + r() * (C.y1 - C.y0); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14, y + 8); c.lineTo(x + 6, y + 20); c.stroke(); }
    // 성벽(위)과 쇠창살(옆·아래)
    c.fillStyle = '#7d6b5d'; c.fillRect(C.x0 - 40, C.y0 - 120, C.x1 - C.x0 + 80, 120); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(C.x0 - 40, C.y0 - 120, C.x1 - C.x0 + 80, 120);
    for (let x = C.x0 - 40; x < C.x1 + 40; x += 80) { c.fillStyle = '#8f7c6c'; c.fillRect(x, C.y0 - 150, 50, 32); c.strokeRect(x, C.y0 - 150, 50, 32); }
    for (let y = C.y0 - 120; y < C.y0; y += 30) for (let x = C.x0 - 40 + (y / 30 % 2) * 30; x < C.x1 + 40; x += 60) { c.strokeStyle = 'rgba(40,30,25,.35)'; c.lineWidth = 2; c.strokeRect(x, y, 60, 30); }
    c.strokeStyle = '#4a4a52'; c.lineWidth = 9; for (let y = C.y0; y <= C.y1; y += 46) { for (const x of [C.x0 - 14, C.x1 + 14]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, Math.min(C.y1 + 14, y + 46)); c.stroke(); } }
    c.lineWidth = 6; c.strokeStyle = INK; c.strokeRect(C.x0 - 18, C.y0, C.x1 - C.x0 + 36, C.y1 - C.y0 + 20);
    for (let x = C.x0; x <= C.x1; x += 46) { c.strokeStyle = '#4a4a52'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, C.y1 + 6); c.lineTo(x, C.y1 + 36); c.stroke(); }
    return (back = cv);
  }
  function stone(c, x, y, s, rot) {   // 던지는 돌
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.fillStyle = '#8a7a6c'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, q = s * (0.82 + ((k * 7) % 5) / 18); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.lineWidth = Math.max(2, s * 0.12); c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-s * 0.3, -s * 0.3, s * 0.35, s * 0.18, -0.5, 0, 7); c.fill(); c.restore();
  }
  // 바위 대왕 꽝꽝이: 이끼 낀 바위 몸 + 굵은 눈썹. 던질 때 두 팔을 번쩍
  function king(c, x, y, t, throwQ) {
    const arm = throwQ > 0 ? Math.min(1, throwQ) : 0, bob = Math.sin(t * 2) * 4;
    c.save(); c.translate(x, y + bob);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 90, 120, 18, 0, 0, 7); c.fill();
    for (const d of [-1, 1]) { c.save(); c.rotate(d * (0.4 + arm * 1.4)); c.fillStyle = '#7d6e62'; rr(c, d > 0 ? 70 : -110, -20, 40, 100, 18, '#7d6e62', INK, 6); c.restore(); }
    c.fillStyle = '#8c7d70'; c.beginPath(); c.moveTo(-100, 85); c.lineTo(-115, 10); c.lineTo(-80, -70); c.lineTo(-20, -100); c.lineTo(50, -95); c.lineTo(105, -50); c.lineTo(118, 30); c.lineTo(95, 85); c.closePath(); c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#6fa84a'; c.beginPath(); c.ellipse(-30, -88, 45, 14, -0.1, 0, 7); c.fill(); c.beginPath(); c.ellipse(60, -78, 30, 10, 0.3, 0, 7); c.fill();
    c.fillStyle = '#ffd400'; c.beginPath(); c.moveTo(-40, -96); c.lineTo(-40, -130); c.lineTo(-15, -110); c.lineTo(5, -138); c.lineTo(25, -110); c.lineTo(45, -130); c.lineTo(45, -94); c.closePath(); c.fill(); c.lineWidth = 5; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 10; c.lineCap = 'round';
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 62, -38); c.lineTo(d * 16, -22); c.stroke(); }
    c.fillStyle = '#fff'; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 38, -6, 15, 0, 7); c.fill(); c.lineWidth = 5; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(d * 38 + Math.sin(t * 1.3) * 5, -4, 7, 0, 7); c.fill(); c.fillStyle = '#fff'; }
    c.lineWidth = 8; c.beginPath(); if (arm > 0.2) c.ellipse(0, 40, 26, 18, 0, 0, 7); else { c.moveTo(-34, 46); c.lineTo(34, 46); } c.stroke(); c.lineCap = 'butt';
    if (arm > 0) stone(c, 0, -170 + (1 - arm) * 60, 34, t);
    c.restore();
  }
  function world(c, S, tv) {
    const st = S.st || {}, t = S.t, ps = st.p || {}, bx = st.bx || [C.x0, C.y0, C.x1, C.y1];
    const Wb = rockBack();
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(900, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Wb, 0, 0);
    // 좁혀진 벽(상): 바깥쪽을 어둡게 + 새 창살 선
    if (bx[0] > C.x0 + 2 || bx[1] > C.y0 + 2) {
      c.fillStyle = 'rgba(40,30,25,.55)'; c.fillRect(C.x0, C.y0, bx[0] - C.x0, C.y1 - C.y0); c.fillRect(bx[2], C.y0, C.x1 - bx[2], C.y1 - C.y0); c.fillRect(bx[0], C.y0, bx[2] - bx[0], bx[1] - C.y0);
      c.strokeStyle = '#e63946'; c.lineWidth = 6; c.setLineDash([18, 12]); c.strokeRect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]); c.setLineDash([]);
    }
    const at = st.at || [], blink = 0.55 + 0.45 * Math.abs(Math.sin(t * 9));
    let throwQ = 0;
    at.forEach(a => {
      if (a[0] === 'o') { const [, x, y, r, q, mv] = a; c.fillStyle = `rgba(230,57,70,${(0.15 + q * 0.3) * blink})`; c.beginPath(); c.ellipse(x, y, r, r / 1.2, 0, 0, 7); c.fill(); c.strokeStyle = '#e63946'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.ellipse(x, y, r * q, r * q / 1.2, 0, 0, 7); c.stroke(); txt(c, mv ? '!?' : '✕', x, y, r * 0.55, '#b3261e'); if (q > 0.72) throwQ = Math.max(throwQ, 1 - (q - 0.72) / 0.28); }
      else if (a[0] === 'r') { const [, y, h, dir, q, rx] = a; if (q < 1) { c.fillStyle = `rgba(230,57,70,${(0.15 + q * 0.25) * blink})`; c.fillRect(bx[0], y - h / 2, bx[2] - bx[0], h); c.strokeStyle = '#e63946'; c.lineWidth = 4; c.setLineDash([16, 10]); c.strokeRect(bx[0], y - h / 2, bx[2] - bx[0], h); c.setLineDash([]); txt(c, dir > 0 ? '▶▶ 굴러와요!' : '◀◀ 굴러와요!', (bx[0] + bx[2]) / 2, y, 36, '#fff', 'center', '#b3261e'); } else stone(c, rx, y, 52, rx / 40 * dir); }
      else if (a[0] === 's') { const [, zs, r, q] = a; c.fillStyle = `rgba(230,57,70,${(0.1 + q * 0.25) * blink})`; c.fillRect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]); zs.forEach(([x, y]) => { c.fillStyle = 'rgba(80,220,120,.55)'; c.beginPath(); c.ellipse(x, y, r, r / 1.2, 0, 0, 7); c.fill(); c.strokeStyle = '#1e9e4a'; c.lineWidth = 6; c.stroke(); txt(c, '안전!', x, y, 34, '#fff', 'center', '#1e7a3a'); }); txt(c, '⚠ 땅이 흔들려요! 초록으로!', 800, (bx[1] + bx[3]) / 2 - 140, 46, '#fff', 'center', '#b3261e'); }
    });
    // 날아가는 돌: 예고 마지막 0.28 동안 대왕 손에서 표시로 포물선
    at.forEach(a => { if (a[0] !== 'o' || a[4] < 0.72) return; const s = (a[4] - 0.72) / 0.28, sx = st.vx || 800, sy = C.y0 - 170, x = sx + (a[1] - sx) * s, y = sy + (a[2] - sy) * s - Math.sin(s * Math.PI) * 220; stone(c, x, y, a[3] > 60 ? 30 : 20, s * 8); });
    // 별
    const sts = st.st || []; for (let k = 0; k + 2 < sts.length; k += 3) { const x = sts[k], y = sts[k + 1], v = sts[k + 2]; if (!inView(x, y)) continue; txt(c, '★', x, y + Math.sin(t * 4 + k) * 3, v > 1 ? 46 : 32, v > 1 ? '#ff9f1c' : '#ffd400', 'center', INK); if (v > 1) txt(c, '3', x, y + 2, 18, '#fff'); }
    king(c, st.vx || 800, C.y0 - 95, t, throwQ);
    const ids = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[a][1] - ps[b][1]);
    for (const id of ids) {
      const a = ps[id], pl = S.players[id], d = lerpTo(S.disp, id, a[0], a[1]), me = id === S.me, f = a[2];
      if (!inView(d.x, d.y)) continue;
      if (me && !tv) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 21, 30, 10, 0, 0, 7); c.stroke(); }
      const ghost = f & 1, inv = f & 4, m = motion(d, 1.4);
      c.save(); if (ghost) c.globalAlpha = 0.5; else if (inv && Math.floor(t * 10) % 2) c.globalAlpha = 0.45;
      drawChar(c, d.x, d.y + (ghost ? Math.sin(t * 3 + id.length) * 5 - 8 : 0), 22, pl.c, ghost ? { ghost: true, face: 'smile', cache: true, nofeet: true } : Object.assign(m, { face: f & 2 ? 'dizzy' : 'smile', cache: true }));
      c.restore();
      if (f & 2) txt(c, '💫', d.x + 18, d.y - 34, 24);
      txt(c, (ghost ? '👻 ' : '❤'.repeat(a[3])) + ' ' + nameOf(pl), d.x, d.y + 38, 16, '#222', 'center', '#fff');
      if (me) txt(c, '▼', d.x, d.y - 54, 26, '#e63946', 'center', '#fff');
    }
  }
  function hud(c, S) {
    const st = S.st || {}, P = S.pub, ps = st.p || {};
    if (st.ph === 'play') {
      const top = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[b][4] - ps[a][4]).slice(0, 3);
      card(c, 30, 14, 330, 140, 24, '#fff'); txt(c, '🏆 점수', 195, 42, 26, '#8a5534');
      top.forEach((id, k) => txt(c, `${k + 1}. ${nameOf(S.players[id])} ${ps[id][4]}점`, 195, 76 + k * 26, 22, '#222'));
      const gh = Object.keys(ps).filter(id => ps[id][2] & 1).length; if (gh) pill(c, `👻 유령 ${gh}명 · 별을 주우면 부활!`, 1560, 150, 24, '#fff', '#222', 'right');
    } else card(c, 420, 760, 760, 90, 28, '#fff'), txt(c, P.ph === 'intro' ? '빨간 표시가 보이면 피해요! ⭐을 주우면 점수' : '준비!', 800, 805, 36, '#222');
    timer(c, 1490, 76, st.ph === 'play' ? st.left : null, st.dur || 90);
  }
  JOYDEF.rock = {
    view: 760, bg: '#8a5534',
    make: (ids, o) => new Sim3.Rock(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 40 : (o.opts.dur || 90) }),
    unpack: (v, prev) => Sim3.unpackRock(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || p.stun > 0) return { x: 0, y: 0 };
      b.th = (b.th || 0) - dt; if (b.th > 0 && b.dir) return b.dir;
      b.th = 0.15 + Math.random() * 0.3;
      let tx = 0, ty = 0;
      const danger = sim.atk.find(a => a.k === 'one' && Math.hypot(p.x - a.x, (p.y - a.y) * 1.2) < a.r + 25) || sim.atk.find(a => a.k === 'roll' && Math.abs(p.y - a.y) < a.h / 2 + 30);
      const safe = sim.atk.find(a => a.k === 'safe');
      if (safe && Math.random() < 0.8) { let best = null, bd = 1e9; safe.zs.forEach(z => { const d = Math.hypot(z[0] - p.x, z[1] - p.y); if (d < bd) { bd = d; best = z; } }); tx = best[0] - p.x; ty = best[1] - p.y; if (bd < 40) tx = ty = 0; }
      else if (danger && Math.random() < 0.75) { if (danger.k === 'roll') { ty = p.y < danger.y ? -1 : 1; } else { tx = p.x - danger.x; ty = p.y - danger.y; } }
      else { let best = null, bd = 1e9; for (let k = 0; k + 1 < sim.stars.length; k++) { const s = sim.stars[k], d = Math.hypot(s.x - p.x, s.y - p.y) / s.v; if (d < bd) { bd = d; best = s; } } if (best) { tx = best.x - p.x; ty = best.y - p.y; } }
      const m = Math.hypot(tx, ty); b.dir = m > 5 ? { x: tx / m * 0.95, y: ty / m * 0.95 } : { x: 0, y: 0 }; return b.dir;
    },
    fx(e, H) {
      if (e.t === 'hit') { H.stat(e.id, 'rockhit'); H.toast(e.id, e.ghost ? '👻 하트를 다 잃었어요! 유령이 되어도 ⭐을 주우면 부활!' : e.why === 'roll' ? '🪨 굴러온 돌에 꽥! 하트 -1' : e.why === 'quake' ? '💥 땅이 흔들려 꽥! 하트 -1' : '🪨 돌에 꽥! 하트 -1'); H.FX.pop(e.x, e.y - 40, '꽥!', '#b3261e', 30); }
      else if (e.t === 'star') { H.stat(e.id, 'rockstar'); if (e.rev) H.toast(e.id, '✨ 부활! 하트 1개로 다시 시작'); else if (e.v > 1) H.toast(e.id, '🌟 위험한 별! +3점'); if (e.v > 1 || e.rev) H.FX.stars(e.x, e.y, 6, '#ffd400'); else H.FX.pop(e.x, e.y - 20, '+1', '#d48a00', 26); H.beep(e.v > 1 ? 1320 : 990, 0.05); }
      else if (e.t === 'land') { const now = performance.now(); H.FX.burst(e.x, e.y, e.small ? 8 : 18, ['#8a7a6c', '#c9b8a6', '#fff']); if (!e.small) H.FX.shake(5); if (now - (this.lt || 0) > 90) { this.lt = now; H.beep(e.small ? 160 : 110, 0.12, 'sawtooth'); } }
      else if (e.t === 'quake') { H.FX.shake(14); H.sweep(200, 50, 0.5, 'sawtooth'); }
      else if (e.t === 'throw') { if (e.k === 'safe') H.beep(440, 0.25, 'square'); else H.sweep(300, 700, 0.15, 'triangle'); }
    },
    result(sim) { return { type: 'solo', title: '감옥 탈출 점수 (별 점수 − 맞은 횟수)', unit: '점', rows: sim.ranking().map(o => ({ id: o.id, rank: o.rank, v: o.sc })) }; },
    draw(c, S) { world(c, S, true); hud(c, S); },
    phone(c, S) { world(c, S, false); },
    status(P, st, uid) {
      const m = st.p && st.p[uid];
      if (!m) return [st.wait ? '불러오는 중…' : '곧 들어가요', '', ''];
      if (P.ph !== 'play') return ['', '흰 동그라미가 나예요 · 빨간 표시를 피해요!', ''];
      const hearts = m[2] & 1 ? '👻 유령' : '❤'.repeat(m[3]) + '🤍'.repeat(Math.max(0, 3 - m[3]));
      if (m[2] & 1) return ['👻 유령이 되었어요', '⭐ 하나만 주우면 하트 1개로 부활! · 점수 ' + m[4], 'blue'];
      if (m[2] & 2) return ['💫 꽥!', hearts + ' · 잠깐 비틀', 'warn'];
      return ['', `${hearts} · 점수 ${m[4]} · 빨간 표시 피하고 ⭐ 줍기 · ${Math.ceil(st.left || 0)}초`, ''];
    },
    letter(st) { const L = []; if (st.rockstar) L.push(`바위 대왕 앞에서 별을 ${st.rockstar}개나 주운 용감한 너,`); return L; }
  };
})();

/* ═════ 22 바람 부는 얼음판 (얼음 호수) ═════ */
(function () {
  const C = Sim3.Wind.C, ARW = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'], DIRK = ['오른쪽', '오른쪽 아래', '아래', '왼쪽 아래', '왼쪽', '왼쪽 위', '위', '오른쪽 위'];
  let back = null, ice = null;
  function windBack() {
    if (back) return back;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d'), r = Sim.rng(41);
    const g = c.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#173b6b'); g.addColorStop(1, '#0d2445'); c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
    for (let k = 0; k < 26; k++) { const x = r() * 1600, y = r() * 900, w = 40 + r() * 90; c.fillStyle = 'rgba(220,240,255,.85)'; c.beginPath(); c.ellipse(x, y, w, w * 0.4, r() * 3, 0, 7); c.fill(); c.strokeStyle = '#9cc7e8'; c.lineWidth = 3; c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; for (let k = 0; k < 40; k++) { const x = r() * 1600, y = r() * 900; c.beginPath(); c.arc(x, y, 20 + r() * 20, 3.6, 5.8); c.stroke(); }
    return (back = cv);
  }
  function iceCv() {
    if (ice) return ice;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d'), r = Sim.rng(43);
    const g = c.createRadialGradient(760, 480, 40, 800, 540, 650); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bfe6ff'); c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
    c.strokeStyle = 'rgba(120,180,220,.55)'; c.lineWidth = 2; for (let k = 0; k < 24; k++) { let x = 300 + r() * 1000, y = 280 + r() * 520; c.beginPath(); c.moveTo(x, y); for (let n = 0; n < 4; n++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 50; c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 8; k++) { c.beginPath(); c.ellipse(350 + r() * 900, 300 + r() * 450, 80 + r() * 60, 10, -0.4, 0, 7); c.fill(); }
    return (ice = cv);
  }
  function bigArrow(c, x, y, L, a) {   // 바람 방향 큰 화살표(글꼴에 화살표가 없는 경우가 있어 직접 그림)
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath();
    c.moveTo(-L / 2, -26); c.lineTo(L / 2 - 80, -26); c.lineTo(L / 2 - 80, -70); c.lineTo(L / 2, 0); c.lineTo(L / 2 - 80, 70); c.lineTo(L / 2 - 80, 26); c.lineTo(-L / 2, 26); c.closePath();
    c.fillStyle = '#2a7fd4'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke(); c.restore();
  }
  let comp = null, compK = -1;
  function compCv(k) {
    const kk = Math.round(k * 200) / 200; if (comp && kk === compK) return comp;
    if (!comp) { comp = document.createElement('canvas'); comp.width = 1600; comp.height = 900; }
    const c = comp.getContext('2d'), rx = C.rx * kk, ry = C.ry * kk; c.drawImage(windBack(), 0, 0);
    c.fillStyle = 'rgba(0,20,40,.35)'; c.beginPath(); c.ellipse(C.x, C.y + 18, rx + 8, ry + 8, 0, 0, 7); c.fill();
    c.save(); c.beginPath(); c.ellipse(C.x, C.y, rx, ry, 0, 0, 7); c.clip(); c.drawImage(iceCv(), 0, 0); c.restore();
    c.lineWidth = 8; c.strokeStyle = '#7fb8e0'; c.beginPath(); c.ellipse(C.x, C.y, rx, ry, 0, 0, 7); c.stroke(); c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.ellipse(C.x, C.y, rx + 5, ry + 5, 0, 0, 7); c.stroke();
    compK = kk; return comp;
  }
  // 바람 요정: 바람이 오는 쪽에 떠 있는 구름. 예고 때 볼이 빵빵, 바람 때 후~
  function fairy(c, x, y, s, mode, t, ang) {
    c.save(); c.translate(x, y + Math.sin(t * 2) * 5);
    const puff = mode === 1 ? 1 + Math.abs(Math.sin(t * 8)) * 0.12 : 1;
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 5;
    [[-0.6, 0.1, 0.6], [0, -0.2, 0.75], [0.6, 0.1, 0.6], [0, 0.3, 0.6]].forEach(([dx, dy, rr2]) => { c.beginPath(); c.arc(dx * s, dy * s, rr2 * s * puff, 0, 7); c.stroke(); });
    [[-0.6, 0.1, 0.6], [0, -0.2, 0.75], [0.6, 0.1, 0.6], [0, 0.3, 0.6]].forEach(([dx, dy, rr2]) => { c.beginPath(); c.arc(dx * s, dy * s, rr2 * s * puff, 0, 7); c.fill(); });
    c.fillStyle = INK; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 0.28 * s, -0.08 * s, 0.09 * s, 0, 7); c.fill(); }
    if (mode >= 1) { c.fillStyle = 'rgba(255,140,170,.7)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 0.5 * s, 0.2 * s, 0.2 * s * puff, 0.13 * s, 0, 0, 7); c.fill(); } }
    c.fillStyle = INK; c.beginPath(); if (mode === 2) c.ellipse(Math.cos(ang) * 0.25 * s, 0.28 * s + Math.sin(ang) * 0.1 * s, 0.13 * s, 0.1 * s, 0, 0, 7); else c.ellipse(0, 0.3 * s, 0.1 * s, 0.05 * s, 0, 0, 7); c.fill();
    c.restore();
  }
  function world(c, S, tv) {
    const st = S.st || {}, t = S.t, ps = st.p || {}, k = st.k || 1, w = st.w || [0, 0, 0];
    const Wb = compCv(k);   // v4.3 랙 줄이기: 호수 + 얼음판을 한 장으로(판 크기가 바뀔 때만 다시)
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(900, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Wb, 0, 0);
    const rx = C.rx * k, ry = C.ry * k;
    // 바람: 방향(눈송이 흐름)과 요정
    const swirl = w[1] >= 36, ang = swirl ? 0 : w[1] / 36 * 6.2832, blowing = w[0] === 2;
    const n = blowing ? 70 : 24;   // 눈송이·바람 줄은 한 번에 모아서 그린다(선 하나씩 그리던 것을 한 번으로 → 랙 줄임)
    c.beginPath();
    for (let q = 0; q < n; q++) {
      let x, y;
      if (swirl && blowing) { const a = t * (w[1] === 36 ? 2 : -2) + q * 0.7, rr2 = 120 + (q * 37) % 480; x = C.x + Math.cos(a) * rr2; y = C.y + Math.sin(a) * rr2 * 0.5; }
      else { const sp = blowing ? 900 : 60, d = (q * 173 + t * sp) % 2200 - 300, o = (q * 97) % 1100 - 100; x = 800 + Math.cos(ang) * (d - 800) - Math.sin(ang) * (o - 450); y = 450 + Math.sin(ang) * (d - 800) + Math.cos(ang) * (o - 450); }
      if (!inView(x, y)) continue;
      if (blowing) { c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * 40, y - Math.sin(ang) * 40); }
      else { c.moveTo(x + 3, y); c.arc(x, y, 3, 0, 7); }
    }
    if (blowing) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.stroke(); } else { c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); }
    if (w[0] >= 1) {
      if (swirl) { fairy(c, C.x, C.y - ry - 40, 60, w[0], t, 0);  }
      else {
        const fx = C.x - Math.cos(ang) * (C.rx + 60), fy = C.y - Math.sin(ang) * (C.ry + 60);
        fairy(c, Math.max(80, Math.min(1520, fx)), Math.max(90, Math.min(860, fy)), 60, w[0], t, ang);
        if (w[0] === 1 && !tv) { c.globalAlpha = 0.5; bigArrow(c, C.x, C.y - 30, 360, ang); c.globalAlpha = 1; }
      }
    }
    const ids = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[a][1] - ps[b][1]);
    for (const id of ids) {
      const a = ps[id], pl = S.players[id], d = lerpTo(S.disp, id, a[0], a[1]), me = id === S.me;
      if (!inView(d.x, d.y)) continue;
      if (a[2] === 1) {
        const t0 = S.fallT[id] = S.fallT[id] || t, q = Math.min(1, (t - t0) / 0.7);
        for (let m = 0; m < 3; m++) { const rq = ((t - t0) * 0.8 + m / 3) % 1; c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - rq)})`; c.lineWidth = 4; c.beginPath(); c.ellipse(d.x, d.y + 10, 20 + rq * 50, 8 + rq * 18, 0, 0, 7); c.stroke(); }
        if (q < 1) { c.save(); c.beginPath(); c.rect(d.x - 60, d.y - 90, 120, 100 - q * 20); c.clip(); drawChar(c, d.x, d.y - 10 + q * 50, 20, pl.c, { face: 'shock', item: null, cheer: true, cache: true }); c.restore(); }
        txt(c, nameOf(pl), d.x, d.y + 36, 16, '#fff', 'center', '#173b6b'); continue;
      }
      delete S.fallT[id];
      if (me && !tv) { c.strokeStyle = '#e63946'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 21, 32, 11, 0, 0, 7); c.stroke(); }
      c.save(); if (a[2] === 2 && Math.floor(t * 8) % 2) c.globalAlpha = 0.45;
      const m = motion(d, 1.4); drawChar(c, d.x, d.y, 22, pl.c, Object.assign(m, { face: blowing ? 'shock' : 'smile', cache: true }));
      c.restore();
      txt(c, nameOf(pl), d.x, d.y + 38, 16, '#173b6b', 'center', '#fff');
      if (me) txt(c, '▼', d.x, d.y - 54, 26, '#e63946', 'center', '#fff');
    }
  }
  function hud(c, S) {
    const st = S.st || {}, P = S.pub, ps = st.p || {};
    if (st.ph === 'play') { const on = Object.keys(ps).filter(id => ps[id][2] !== 1).length; pill(c, `얼음판 위 ${on}명 / ${Object.keys(ps).length}명`, 40, 60, 32, '#fff', '#173b6b', 'left'); }
    const w = st.w || [0, 0, 0];   // 바람 예고: 친구들에게 가리지 않게 얼음판 위쪽 빈 하늘에
    if (st.ph === 'play' && w[0] === 1) {
      card(c, 470, 20, 760, 170, 30, '#fff'); c.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(S.t * 6));
      if (w[1] >= 36) txt(c, '🌀', 620, 105, 110); else bigArrow(c, 620, 105, 220, w[1] / 36 * 6.2832);
      c.globalAlpha = 1; txt(c, w[1] >= 36 ? (w[1] === 36 ? '회오리! (시계 방향)' : '회오리! (반대 방향)') : '바람이 와요!', 970, 80, 50, '#2a5fa0');
      txt(c, w[1] >= 36 ? '가운데 쪽으로 버텨요' : '화살표 반대쪽으로 버텨요', 970, 145, 34, '#444');
    }
    else card(c, 420, 760, 760, 90, 28, '#fff'), txt(c, P.ph === 'intro' ? '바람이 오면 반대쪽으로 버텨요! 미끄러워요' : '준비!', 800, 805, 36, '#222');
    timer(c, 1490, 76, st.ph === 'play' ? st.left : null, st.dur || 90);
  }
  JOYDEF.wind = {
    view: 620, bg: '#173b6b',
    make: (ids, o) => new Sim3.Wind(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 40 : (o.opts.dur || 90) }),
    unpack: (v, prev) => Sim3.unpackWind(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || p.st === 1) return { x: 0, y: 0 };
      b.th = (b.th || 0) - dt; if (b.th > 0 && b.dir) return b.dir;
      b.th = 0.15 + Math.random() * 0.25;
      let x = (C.x - p.x) / (C.rx * sim.k) * 1.6, y = (C.y - p.y) / (C.ry * sim.k) * 1.6;
      const w = sim.w; if (w.ph >= 1 && !w.swirl && Math.random() < 0.8) { x -= Math.cos(w.dir) * 0.8; y -= Math.sin(w.dir) * 0.8; }
      x += -p.vx / 300; y += -p.vy / 300; x += (Math.random() - 0.5) * 0.4; y += (Math.random() - 0.5) * 0.4;
      const m = Math.hypot(x, y); b.dir = m > 0.15 ? { x: x / Math.max(1, m), y: y / Math.max(1, m) } : { x: 0, y: 0 }; return b.dir;
    },
    fx(e, H) {
      if (e.t === 'fall') { H.stat(e.id, 'icefall'); H.toast(e.id, '💦 풍덩! 3초 뒤 가운데에서 다시 나와요'); H.FX.pop(e.x, e.y - 40, '풍덩!', '#2a7fd4', 32); H.FX.burst(e.x, e.y, 10, ['#e6f7ff', '#8fd3ff']); H.beep(300, 0.08); }
      else if (e.t === 'warn') { H.beep(520, 0.1, 'triangle'); setTimeout(() => H.beep(520, 0.1, 'triangle'), 180); }
      else if (e.t === 'blow') H.sweep(900, 250, 0.9, 'sawtooth');
    },
    result(sim) { return { type: 'solo', title: '덜 빠진 순서 (같으면 얼음판 위에 오래 있던 순)', unit: '', rows: sim.ranking().map(o => ({ id: o.id, rank: o.rank, v: o.falls ? `풍덩 ${o.falls}번` : '한 번도 안 빠짐!' })) }; },
    draw(c, S) { world(c, S, true); hud(c, S); },
    phone(c, S) { world(c, S, false); },
    status(P, st, uid) {
      const m = st.p && st.p[uid], w = st.w || [0, 0, 0];
      if (!m) return [st.wait ? '불러오는 중…' : '곧 들어가요', '', ''];
      if (P.ph !== 'play') return ['', '빨간 동그라미가 나예요 · 바람 반대로 버티기', ''];
      if (m[2] === 1) return ['💦 풍덩!', '3초 뒤 가운데에서 다시 나와요', 'blue'];
      if (w[0] >= 1) { if (w[1] >= 36) return ['🌀 회오리!', '가운데 쪽으로 조이스틱을 밀어요', 'warn']; const a8 = Math.round(w[1] / 4.5) % 8, op = (a8 + 4) % 8; return [`${ARW[a8]} 바람이 ${DIRK[a8]}으로 밀어요!`, `${ARW[op]} 쪽으로 버텨요 · 풍덩 ${m[3]}번`, 'warn']; }
      return ['', `풍덩 ${m[3]}번 · 가운데 쪽에 있으면 안전해요 · ${Math.ceil(st.left || 0)}초`, ''];
    },
    letter(st) { return st.icefall ? [`얼음물에 ${st.icefall}번 빠져도 다시 일어선 너,`] : []; }
  };
})();

/* ═════ 24 굴러오는 바위 탈출 (산길) ═════ */
(function () {
  const N = Sim3.Run.N, MID = (N.y0 + N.y1) / 2;
  let course = null, ckey = '';
  const getC = st => { const k = (st.cs || []).join(','); if (k !== ckey && st.cs) { course = Sim3.runCourse(st.cs[0], st.cs[1]); ckey = k; } return course; };
  function boulder(c, x, t) {
    const R = 270, y = MID;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, N.y1 + 20, R, 40, 0, 0, 7); c.fill();
    c.save(); c.translate(x, y); c.rotate(t * 1.6);
    c.fillStyle = '#8a7b6e'; c.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, q = R * (0.9 + ((k * 5) % 7) / 50); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.lineWidth = 10; c.strokeStyle = INK; c.stroke();
    c.strokeStyle = 'rgba(40,30,25,.4)'; c.lineWidth = 6; for (let k = 0; k < 5; k++) { const a = k * 1.3; c.beginPath(); c.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); c.lineTo(Math.cos(a + 0.3) * 180, Math.sin(a + 0.3) * 180); c.stroke(); }
    c.fillStyle = '#6fa84a'; c.beginPath(); c.ellipse(-60, -150, 70, 26, 0.3, 0, 7); c.fill();
    c.restore();
    // 성난 얼굴(돌아가지 않게 따로)
    c.strokeStyle = INK; c.lineWidth = 12; c.lineCap = 'round'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + 40 + d * 60, y - 80); c.lineTo(x + 40 + d * 20, y - 55); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 40 + d * 40, y - 30, 22, 0, 7); c.fill(); c.lineWidth = 6; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x + 48 + d * 40, y - 28, 10, 0, 7); c.fill(); c.lineWidth = 12; }
    c.beginPath(); c.ellipse(x + 40, y + 50, 40, 22, 0, 0, 7); c.fillStyle = '#5a1a1a'; c.fill(); c.lineWidth = 8; c.stroke(); c.lineCap = 'butt';
    for (let k = 0; k < 6; k++) { const q = (t * 2 + k / 6) % 1; c.fillStyle = `rgba(200,170,130,${0.6 * (1 - q)})`; c.beginPath(); c.arc(x - R * 0.6 - q * 160, N.y1 - 10 - q * 60 + (k % 3) * 20, 20 + q * 40, 0, 7); c.fill(); }
  }
  function world(c, S, x0, x1, tv) {
    const st = S.st || {}, t = S.t, ps = st.p || {}, C = getC(st); if (!C) return;
    // 하늘·먼 산(조금씩 따라옴)
    const sg = c.createLinearGradient(0, 0, 0, N.y0); sg.addColorStop(0, '#8fd3ff'); sg.addColorStop(1, '#e8f7ff'); c.fillStyle = sg; c.fillRect(x0 - 10, 0, x1 - x0 + 20, N.y0);
    c.fillStyle = '#a7b8d8'; for (let k = Math.floor((x0 * 0.6) / 400) - 1; k < (x1 * 0.6) / 400 + 2; k++) { const bx = k * 400 / 0.6 + x0 * 0.4; c.beginPath(); c.moveTo(bx, N.y0); c.lineTo(bx + 200, N.y0 - 170 - (k % 3) * 40); c.lineTo(bx + 420, N.y0); c.fill(); }
    c.fillStyle = '#7fbf5a'; c.fillRect(x0 - 10, N.y0 - 40, x1 - x0 + 20, 40); c.fillRect(x0 - 10, N.y1, x1 - x0 + 20, 900 - N.y1);
    c.fillStyle = '#d9b27a'; c.fillRect(x0 - 10, N.y0, x1 - x0 + 20, N.y1 - N.y0);
    c.strokeStyle = 'rgba(150,110,60,.35)'; c.lineWidth = 4; for (let x = Math.floor(x0 / 120) * 120; x < x1 + 120; x += 120) { c.beginPath(); c.moveTo(x, N.y0 + 30 + (x / 120 % 3) * 140); c.lineTo(x + 50, N.y0 + 30 + (x / 120 % 3) * 140); c.stroke(); }
    c.fillStyle = '#5a9a3a'; for (let x = Math.floor(x0 / 70) * 70; x < x1 + 70; x += 70) { c.beginPath(); c.arc(x, N.y0 - 4, 14, Math.PI, 0); c.fill(); c.beginPath(); c.arc(x + 35, N.y1 + 6, 14, 0, Math.PI); c.fill(); }
    // 결승선
    if (C.L > x0 - 100 && C.L < x1 + 100) { for (let y = N.y0; y < N.y1; y += 30) for (let k = 0; k < 2; k++) { c.fillStyle = ((y / 30 + k) % 2) ? '#222' : '#fff'; c.fillRect(C.L + k * 30, y, 30, 30); } txt(c, '🏁 도착!', C.L + 30, N.y0 - 70, 54, '#e63946', 'center', '#fff'); }
    // 장애물
    for (const o of C.ob) {
      if (o.x < x0 - 150 || o.x > x1 + 150) continue;
      if (o.k === 'log') { rr(c, o.x - 22, o.a, 44, o.b - o.a, 20, '#9a5f2e', INK, 5); c.strokeStyle = 'rgba(60,30,10,.45)'; c.lineWidth = 3; for (let y = o.a + 30; y < o.b - 20; y += 40) { c.beginPath(); c.moveTo(o.x - 14, y); c.lineTo(o.x + 14, y + 10); c.stroke(); } c.fillStyle = '#d9a46a'; c.beginPath(); c.ellipse(o.x, o.a + 10, 20, 9, 0, 0, 7); c.fill(); c.stroke(); }
      else if (o.k === 'pit') { c.fillStyle = '#3a2416'; c.beginPath(); c.ellipse(o.x, o.y, o.rx, o.ry, 0, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#8a6a46'; c.stroke(); c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(o.x, o.y + 6, o.rx * 0.7, o.ry * 0.55, 0, 0, 7); c.fill(); }
      else if (o.k === 'bush') { c.fillStyle = '#3f8a35'; for (const [dx, dy, r] of [[-22, 8, 30], [20, 8, 30], [0, -14, 34]]) { c.beginPath(); c.arc(o.x + dx, o.y + dy, r, 0, 7); c.fill(); } c.lineWidth = 4; c.strokeStyle = INK; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.stroke(); c.fillStyle = '#ff5a5f'; c.beginPath(); c.arc(o.x - 12, o.y - 6, 6, 0, 7); c.arc(o.x + 14, o.y + 10, 6, 0, 7); c.fill(); }
      else if (o.k === 'fence') { for (const [a, b] of [[N.y0, o.g0], [o.g1, N.y1]]) { if (b - a < 4) continue; rr(c, o.x - 12, a, 24, b - a, 6, '#c98b4a', INK, 4); for (let y = a + 10; y < b; y += 40) { c.fillStyle = '#e0a868'; c.fillRect(o.x - 30, y, 60, 10); } } txt(c, '⇢', o.x, (o.g0 + o.g1) / 2, 40, '#1e7a3a', 'center', '#fff'); }
      else if (o.k === 'roller') { const y = N.y0 + 30 + (N.y1 - N.y0 - 60) * (0.5 + 0.5 * Math.sin((st.tt || 0) * o.sp + o.ph)); c.fillStyle = '#8a7b6e'; c.beginPath(); c.arc(o.x, y, 30, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.setLineDash([8, 10]); c.strokeStyle = 'rgba(80,60,40,.35)'; c.beginPath(); c.moveTo(o.x, N.y0 + 30); c.lineTo(o.x, N.y1 - 30); c.stroke(); c.setLineDash([]); }
    }
    (st.dr || []).forEach(([x, y, r, q]) => { c.fillStyle = `rgba(230,57,70,${0.15 + q * 0.35})`; c.beginPath(); c.ellipse(x, y, r, r / 1.2, 0, 0, 7); c.fill(); c.strokeStyle = '#e63946'; c.lineWidth = 5; c.stroke(); if (q > 0.65) { const s = (q - 0.65) / 0.35; c.fillStyle = '#8a7b6e'; c.beginPath(); c.arc(x, y - (1 - s) * 500, 26, 0, 7); c.fill(); c.strokeStyle = INK; c.stroke(); } });
    const ids = Object.keys(ps).filter(id => S.players[id]).sort((a, b) => ps[a][1] - ps[b][1]);
    for (const id of ids) {
      const a = ps[id], pl = S.players[id], d = lerpTo(S.disp, id, a[0], a[1]), me = id === S.me, f = a[2], jz = (a[3] || 0) / 9 * 70;
      if (d.x < x0 - 60 || d.x > x1 + 60) continue;
      if (f & 8) continue;   // 탈락한 친구는 길 위에 그리지 않는다
      c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(d.x, d.y + 20, 22 - jz * 0.1, 7, 0, 0, 7); c.fill();
      if (me && !tv) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 21, 30, 10, 0, 0, 7); c.stroke(); }
      const m = motion(d, 1.6); drawChar(c, d.x, d.y - jz, 22, pl.c, f & 2 ? { face: 'dizzy', cache: true } : Object.assign(m, { face: f & 4 ? 'laugh' : jz > 5 ? 'shock' : 'smile', cheer: !!(f & 4), cache: true }));
      if (f & 2) txt(c, '💫', d.x + 18, d.y - 34 - jz, 24);
      if (f & 16) txt(c, '❤', d.x - 26, d.y - 30 - jz, 18, '#e63946');   // 목숨 하나 남음
      txt(c, nameOf(pl), d.x, d.y + 36, 15, '#3a2416', 'center', '#fff');
      if (me) txt(c, '▼', d.x, d.y - 54 - jz, 26, '#e63946', 'center', '#fff');
    }
    if (st.bx != null && st.bx + 300 > x0) boulder(c, st.bx, t);
  }
  function hud(c, S) {
    const st = S.st || {}, P = S.pub, ps = st.p || {}, C = getC(st);
    if (C) {
      rr(c, 300, 30, 1000, 36, 18, '#fff', INK, 5); const k = 960 / C.L;
      rr(c, 320, 40, Math.max(0, st.bx * k), 16, 8, '#c9b8a6'); txt(c, '🪨', 320 + st.bx * k, 48, 34);
      for (const id in ps) { if (!S.players[id] || ps[id][2] & 8) continue; c.fillStyle = TEAM[S.players[id].c % 4] ? TEAM[S.players[id].c % 4].c : '#3d8bff'; c.beginPath(); c.arc(320 + Math.min(C.L, ps[id][0]) * k, 48, 6, 0, 7); c.fill(); }
      txt(c, '🏁', 1310, 48, 34);
    }
    if (st.ph === 'play') pill(c, `도착 ${st.nf || 0}명` + (st.no ? ` · 탈락 ${st.no}명` : ''), 40, 48, 30, '#fff', '#222', 'left');
    if (P.ph !== 'play') { card(c, 400, 110, 800, 90, 28, '#fff'); txt(c, P.ph === 'intro' ? '바위를 피해 오른쪽으로 달려요! ⤴ 점프로 통나무·구덩이' : '준비!', 800, 155, 34, '#222'); }
    timer(c, 1490, 76, st.ph === 'play' ? st.left : null, st.dur || 100);
  }
  JOYDEF.run = {
    view: 900, bg: '#d9b27a',
    make: (ids, o) => new Sim3.Run(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 45 : (o.opts.dur || 100), la0: o.la0 }),
    unpack: (v, prev) => Sim3.unpackRun(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || p.fin || p.out || p.stun > 0) return { x: 0, y: 0 };
      let x = 0.92 + Math.random() * 0.08, y = 0, a = 0;
      const ahead = sim.C.ob.filter(o => o.x > p.x - 10 && o.x < p.x + 140);
      for (const o of ahead) {
        if (o.k === 'log' && p.y > o.a - 25 && p.y < o.b + 25 && o.x - p.x < 60) a = 1;
        else if (o.k === 'pit' && Math.abs(p.y - o.y) < o.ry + 20 && o.x - o.rx - p.x < 50) a = 1;
        else if (o.k === 'bush' && Math.abs(p.y - o.y) < o.r + 25) y = p.y < o.y ? -1 : 1;
        else if (o.k === 'fence') y = ((o.g0 + o.g1) / 2 - p.y) / 50;
        else if (o.k === 'roller' && o.x - p.x < 70) { const ry = sim.rollerY(o); if (Math.abs(ry - p.y) < 80) a = 1; }
      }
      for (const d of sim.drops) if (Math.hypot(p.x - d.x, p.y - d.y) < d.r + 40) y = p.y < d.y ? -1 : 1;
      if (Math.random() < 0.08) x *= 0.5;   // 가끔 머뭇
      return { x, y: Math.max(-1, Math.min(1, y)), a: a && Math.random() < 0.85 ? 1 : 0 };
    },
    fx(e, H) {
      const cx = (H.S.st && H.S.st.cx) || 0;
      if (e.t === 'squash') { H.stat(e.id, 'squash'); H.toast(e.id, '🪨 납작! 딱 한 번 더 기회 · 1.5초 뒤 바위 앞에서 다시 달려요'); H.FX.shake(6); H.beep(90, 0.2, 'sawtooth'); }
      else if (e.t === 'out') { H.stat(e.id, 'runout'); H.toast(e.id, '🪨 또 납작! 이번엔 탈락이에요 · 친구들을 응원해요'); H.FX.shake(8); H.beep(70, 0.3, 'sawtooth'); }
      else if (e.t === 'pit') { H.toast(e.id, '🕳 구덩이에 쏙! 다음엔 ⤴ 점프'); H.FX.pop(e.x - cx, e.y - 40, '쏙!', '#3a2416', 30); }
      else if (e.t === 'bonk') { H.toast(e.id, '💫 돌에 콩! 잠깐 멈춰요'); }
      else if (e.t === 'drop') { H.FX.burst(e.x - cx, e.y, 14, ['#8a7b6e', '#c9b8a6', '#fff']); H.beep(120, 0.1, 'sawtooth'); }
      else if (e.t === 'finish') { H.stat(e.id, 'runfin'); H.toast(e.id, `🏁 도착! ${e.rank}등`); if (e.rank <= 3) H.FX.confetti(40); H.beep(880 + (e.rank <= 3 ? 220 : 0), 0.12); }
      else if (e.t === 'jump') { const now = performance.now(); if (now - (this.jt || 0) > 120) { this.jt = now; H.sweep(400, 800, 0.08, 'triangle'); } }
    },
    result(sim) { return { type: 'solo', title: '바위 탈출 순위 (도착 순 → 멀리 간 순)', unit: '', rows: sim.ranking().map(o => ({ id: o.id, rank: o.rank, v: o.fin ? `🏁 ${o.ft.toFixed(1)}초` : `${Math.round(o.x / 100)}m` + (o.out ? ' · 탈락' : '') })) }; },
    draw(c, S) {
      const st = S.st || {}; S.runCam = S.runCam == null ? (st.cx || 0) : S.runCam + ((st.cx || 0) - S.runCam) * 0.2;
      const cx = S.runCam; c.save(); c.translate(-cx, 0); world(c, S, cx, cx + 1600, true); c.restore(); hud(c, S);
    },
    phone(c, S) { const V = VIEWBOX || { x0: 0, x1: 1600 }; world(c, S, V.x0, V.x1, false); },
    act(P, st, uid) { const m = st.p && st.p[uid]; if (!m) return null; if (m[2] & 8) return { label: '📣\n응원', ready: false }; if (m[2] & 4) return { label: '🏁\n도착', ready: false }; return m[2] & 3 ? { label: '⤴\n점프', ready: false } : { label: '⤴\n점프', ready: true }; },
    status(P, st, uid) {
      const m = st.p && st.p[uid], C = getC(st);
      if (!m) return [st.wait ? '불러오는 중…' : '곧 들어가요', '', ''];
      if (P.ph !== 'play') return ['', '흰 동그라미가 나예요 · 오른쪽으로 달려요! · 목숨 ❤❤', ''];
      if (m[2] & 8) return ['🪨 탈락', '두 번 납작해서 이번 판은 끝 · 친구들을 응원해요', 'blue'];
      if (m[2] & 4) return ['🏁 도착!', '친구들을 응원해요', 'green'];
      if (m[2] & 2) return ['💫 앗!', '잠깐 멈췄어요 · 곧 다시 달려요', 'warn'];
      const left = C ? Math.max(0, Math.round((C.L - m[0]) / 100)) : 0, gap = Math.round((m[0] - (st.bx || 0) - 170) / 100);
      return ['', `${m[2] & 16 ? '❤ 마지막 목숨!' : '❤❤'} · 🏁까지 ${left}m · 바위와 ${gap}m · ⤴ 점프`, gap < 3 || m[2] & 16 ? 'red' : ''];
    },
    letter(st) { return st.runfin ? ['굴러오는 바위를 피해 끝까지 달린 너,'] : []; }
  };
})();
