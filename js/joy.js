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
  const C = Sim3.Bumper.C;
  let back = null, floor = null;
  function bumpBack() {
    if (back) return back;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d'), r = Sim.rng(11);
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
  function floorCv() {
    if (floor) return floor;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d');
    for (let y = 0; y < 900; y += 56) for (let x = 0; x < 1600; x += 56) { c.fillStyle = ((x + y) / 56) % 2 ? '#ffe7a3' : '#ffd36b'; c.fillRect(x, y, 56, 56); }
    c.globalAlpha = 0.18; txt(c, '★', C.x, C.y, 300, '#ff5a5f'); c.globalAlpha = 1;
    return (floor = cv);
  }
  function stage(c, k) {
    const rx = C.rx * k, ry = C.ry * k;
    if (k < 0.995) { c.setLineDash([14, 14]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4; c.beginPath(); c.ellipse(C.x, C.y, C.rx, C.ry, 0, 0, 7); c.stroke(); c.setLineDash([]); }
    c.fillStyle = 'rgba(0,40,80,.25)'; c.beginPath(); c.ellipse(C.x, C.y + 16, rx + 6, ry + 6, 0, 0, 7); c.fill();
    c.save(); c.beginPath(); c.ellipse(C.x, C.y, rx, ry, 0, 0, 7); c.clip();
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(900, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(floorCv(), x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(floorCv(), 0, 0);
    c.restore();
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
    const Wb = bumpBack();
    if (VIEWBOX) { const x0 = Math.max(0, VIEWBOX.x0 | 0), y0 = Math.max(0, VIEWBOX.y0 | 0), x1 = Math.min(1600, Math.ceil(VIEWBOX.x1)), y1 = Math.min(900, Math.ceil(VIEWBOX.y1)); if (x1 > x0 && y1 > y0) c.drawImage(Wb, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
    else c.drawImage(Wb, 0, 0);
    stage(c, k);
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
      if (e.t === 'ko') { H.toast(e.id, `⭐ 밀어내기 성공! ${H.name(e.v)} 풍덩!`); H.toast(e.v, `💦 풍덩! ${H.name(e.id)}에게 밀렸어요 · 2초 뒤 다시`); H.stat(e.id, 'ko'); H.stat(e.v, 'splash'); H.FX.pop(e.x, e.y - 40, '풍덩!', '#1f6fa3', 40); H.FX.burst(e.x, e.y, 16, ['#e6f7ff', '#8fd3ff', '#fff']); H.beep(520, 0.08); setTimeout(() => H.beep(880, 0.12), 90); }
      else if (e.t === 'fall') { H.toast(e.id, '💦 풍덩! 판 밖으로 나갔어요 · 2초 뒤 다시'); H.stat(e.id, 'splash'); H.FX.pop(e.x, e.y - 40, '풍덩!', '#1f6fa3', 34); H.FX.burst(e.x, e.y, 12, ['#e6f7ff', '#8fd3ff']); H.beep(300, 0.1); }
      else if (e.t === 'bump') { const now = performance.now(); if (now - (this.bt || 0) > 120) { this.bt = now; H.beep(180 + e.s * 60, 0.05, 'square'); } if (e.s >= 2) H.FX.ring(e.x, e.y, '#fff', 36); }
      else if (e.t === 'dash') { const now = performance.now(); if (now - (this.dt || 0) > 150) { this.dt = now; H.sweep(500, 1100, 0.12, 'triangle'); } }
    },
    result(sim) { return { type: 'solo', title: '밀어낸 별 ⭐ (같으면 덜 빠진 순)', unit: '', rows: sim.ranking().map(o => ({ id: o.id, rank: o.rank, v: `⭐${o.star} · 풍덩 ${o.falls}번` })) }; },
    draw(c, S) { world(c, S, true); hud(c, S); },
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
      const stun = a[2] & 2, orb = a[2] & 1, m = motion(d, 1.4);
      if (me && !tv) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(d.x, d.y + 21, 30, 10, 0, 0, 7); c.stroke(); }
      drawChar(c, d.x, d.y, 22, pl.c, stun ? { face: 'dizzy', cache: true, name: nameOf(pl), nameSize: 17 } : Object.assign(m, { face: orb ? 'laugh' : 'smile', cheer: !!orb, cache: true, name: nameOf(pl), nameSize: 17 }));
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
    else pill(c, `반 전체 협동 · ☀ 명중 ${mx - hp}번`, 40, 120, 28, '#fff7c2', '#222', 'left');
    timer(c, 1490, 76, st.ph === 'play' ? st.left : null, st.dur || 120);
  }
  JOYDEF.boss = {
    view: 760, bg: '#5fb84a',
    make: (ids, o) => new Sim3.Boss(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 40 : (o.opts.dur || 120), la0: o.la0 }),
    unpack: (v, prev) => Sim3.unpackBoss(v, prev),
    bot(sim, id, dt, b) {
      const p = sim.p[id]; if (!p || p.stun > 0) return { x: 0, y: 0 };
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
      else if (e.t === 'zap') { H.stat(e.id, 'zap'); H.toast(e.id, e.why === 'rain' ? '☔ 비를 맞아 찌릿! 잠깐 못 움직여요' : '⚡ 번개에 찌릿! 잠깐 못 움직여요'); }
      else if (e.t === 'warn') H.beep(330, 0.12, 'square');
      else if (e.t === 'bolt') { const S = H.S; (S.bolts = S.bolts || []).push({ x: e.x, y: e.y, bx: (S.st && S.st.bx) || 800, t: S.t }); H.FX.shake(4); H.sweep(1800, 120, 0.3, 'sawtooth'); }
      else if (e.t === 'rain') { H.beep(500, 0.1, 'triangle'); setTimeout(() => H.beep(400, 0.1, 'triangle'), 120); }
      else if (e.t === 'win') { H.FX.confetti(220); H.FX.pop(800, 450, '반 전체 승리!', '#ff5a5f', 90); }
    },
    result(sim, ctx) {
      const top = sim.ranking().filter(o => o.hits > 0).slice(0, 3), nm = id => (ctx ? ctx.name(id) : id);
      const pct = Math.max(1, Math.round(sim.hp / sim.hpMax * 100));
      return { type: 'class', title: '반 전체 vs 먹구름 대왕', big: sim.win ? '🎉 반 전체 승리!' : `대왕 체력 ${pct}% 남음`,
        lines: [(sim.win ? '' : '아쉬워요! ') + `우리 반이 햇살을 ${sim.hitsTotal}번 맞혔어요` + (sim.win ? ` · ${Math.round(sim.dur - sim.left)}초 만에!` : ''), top.length ? '많이 맞힌 친구: ' + top.map(o => `${nm(o.id)} ${o.hits}번`).join(' · ') : '다음엔 대왕 바로 아래에서 던져 봐요!'] };
    },
    draw(c, S) { world(c, S, true); hud(c, S); },
    phone(c, S) { world(c, S, false); },
    act(P, st, uid) { const m = st.p && st.p[uid]; if (!m) return null; return m[2] & 1 ? { label: '☀\n던지기', ready: true } : { label: '☀ 줍기\n먼저', ready: false }; },
    status(P, st, uid) {
      const m = st.p && st.p[uid];
      if (!m) return [st.wait ? '불러오는 중…' : '곧 들어가요', '', ''];
      if (P.ph !== 'play') return ['', '흰 동그라미가 나예요 · 반 전체가 한 팀!', ''];
      if (m[2] & 2) return ['⚡ 찌릿!', '잠깐 못 움직여요 · 빨간 동그라미를 피해요', 'warn'];
      if (m[2] & 1) return ['☀ 구슬을 들었어요!', '대왕 바로 아래로 가서 오른쪽 아래 ☀ 던지기', 'green'];
      return ['', `☀ 구슬에 닿으면 주워요 · 대왕 ${st.hp}/${st.hpMax} · 내가 맞힌 ${m[3]} · ${Math.ceil(st.left || 0)}초`, ''];
    },
    letter(st) { const L = []; if (st.bhit) L.push(`먹구름 대왕에게 햇살을 ${st.bhit}번 맞힌 용감한 너,`); if (st.zap) L.push(`번개를 ${st.zap}번 맞아도 다시 일어난 너,`); return L; }
  };
})();
