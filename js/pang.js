/* 26 💣 팡팡 워프컵(v4.6) — 원본 pang/index.html(혼자 연습용, 그대로 둠)의 규칙·맵·그림·캐릭터·아이템·소리·퀴즈를 페스티벌 방식으로.
   판정은 js/sim4.js(Sim4.Pang)가 교실 화면 한 곳에서 한다. 이 파일:
   ① 원본 그림(타일·맵 7개·폭탄·불꽃·아이템·캐릭터 10명) — 함수 이름도 원본 그대로(box·oval·poly·tile·scenery·decor·orb·sprite)
   ② 교실 화면: 예선 방을 3×2로 작게(방마다 남은 인원·이름), 1등이 정해지는 순간·결승은 크게, 결과 표
   ③ 학생 폰: 내 방 지도(원본 화면) + 조이스틱·💣·던지기·시한·폭파·이모지, 탈락하면 관전·방 바꾸기·부활 퀴즈(원본 12문제)
      내 캐릭터는 폰이 먼저 움직여 그리고(원본 move와 같은 계산) 교실 화면 값으로 맞춘다. 폭탄·폭발·탈락은 교실 화면이 정한다
   ④ 통신: 폰은 자기가 보는 방만 받는다(rooms/방번호/meta/pg/방). 모두가 받는 것은 작은 /st(c 공통, v/학생 한 사람씩)뿐
   ⑤ JOYDEF.pang 으로 등록(host.js·player.js가 부름) */
const PANG = (function () {
  const S4 = Sim4, LANDS = S4.LANDS, ICONS = S4.ICONS, QUIZ = S4.QUIZ, D = S4.D, X = S4.X, Y = S4.Y, pos = S4.pos, depth = S4.depth;
  const ink = '#242041', abs = Math.abs, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rand = n => Math.floor(Math.random() * n);
  const COLORS = ['#358dfa', '#ff537c', '#6c58ef', '#435784', '#ff903d', '#67da55', '#ffe386', '#fff1d8', '#e69347', '#ffecf4'];
  const MELODY = [294, 440, 587, 440, 349, 523, 659, 523, 262, 392, 523, 392, 330, 494, 587, 494];
  const px = k => X(k) * 80 + 40, py = k => Y(k) * 80 + 40;
  let c = null, DS = 1;   // c: 지금 그리는 붓(원본처럼 그림 함수들이 같이 씀) · DS: 세계 1px이 화면 몇 px인지

  /* ═════════ ① 원본 그림 ═════════ */
  let toys = null;
  function loadToys() { if (toys || typeof Image === 'undefined') return; toys = [0, 1, 2, 3, 4, 5, 6].map(i => { const im = new Image(); im.src = 'img/pang/toy' + i + '.webp'; return im; }); }
  const SPR = {}; let sprN = 0;
  function sprCanvas(i, frame, n) {   // 캐릭터 한 칸을 화면 크기에 맞게 한 번 줄여 둔다(매번 큰 그림을 줄이면 느림)
    const key = i + '|' + frame + '|' + n; let cv = SPR[key]; if (cv) return cv;
    const img = toys && toys[frame]; if (!img || !img.complete || !img.naturalWidth) return null;
    if (sprN > 700) { for (const k in SPR) delete SPR[k]; sprN = 0; }
    cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const w = img.naturalWidth / 5; g.drawImage(img, (i % 5) * w, Math.floor(i / 5) * w, w, w, 0, 0, n, n);
    SPR[key] = cv; sprN++; return cv;
  }
  function sprite(i, x, y, z, step, d) {
    step = step || 0; if (d == null) d = 3; i = ((i | 0) % 10 + 10) % 10;
    const walk = Math.abs(step) > 1.6, side = d === 0 || d === 1;
    const frame = side ? (walk ? (step < 0 ? 4 : 5) : 1) : d === 2 ? (walk ? 6 : 2) : (walk ? 3 : 0);
    const size = 88 * z, cv = sprCanvas(i, frame, Math.max(8, Math.min(320, Math.round(size * DS))));
    c.save(); c.translate(x, y - 2 * z);
    if (!cv) { oval(0, 6 * z, 26 * z, 30 * z, COLORS[i], ink, 3); oval(0, -22 * z, 22 * z, 20 * z, '#ffe3c8', ink, 3); c.restore(); return; }   // 그림을 아직 못 불러오면 동그라미
    if (side ? d === 1 : walk && step < 0) c.scale(-1, 1);
    c.drawImage(cv, -size / 2, -size / 2, size, size);
    c.restore();
  }
  function paint(f, s, l) { c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = l || 2; c.stroke(); } }
  function box(x, y, w, h, r, f, s, l) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); paint(f, s, l); }
  function oval(x, y, a, b, f, s, l) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); paint(f, s, l); }
  function poly(p, f, s, l) { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); paint(f, s, l); }
  function tx(t, x, y, size, f, s, l) {
    c.font = '900 ' + size + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (s) { c.strokeStyle = s; c.lineWidth = l == null ? 4 : l; c.strokeText(t, x, y); }
    c.fillStyle = f || 'white'; c.fillText(t, x, y);
  }
  function grad(y, h, a, b) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function orb(x, y, z, remote) {
    c.save(); c.translate(x, y); c.scale(z, z); box(-3, -32, 6, 17, 3, '#814731', ink); tx('✦', 0, -33, 26, '#fff55c', '#ff6a13', 5); box(-8, -24, 16, 9, 3, '#ffbc36', ink);
    oval(0, 0, 24, 23, grad(-23, 44, remote ? '#ff5977' : '#605ea7', '#151630'), ink, 3); oval(-9, -11, 7, 4, '#ffffffad'); tx(remote ? '⏱' : '★', 2, 3, 19, '#ffda52'); c.restore();
  }
  function scenery(V, k, a) {
    const id = V.id, L = LANDS[id], u = X(k), v = Y(k), pal = L[2].split(' ').map(h => '#' + h), base = pal[0], alt = pal[1], mid = pal[2], light = pal[3], dark = pal[4];
    box(-40, -40, 80, 80, 0, (id === 6 ? u % 2 : k % 2) ? base : alt);
    if (id === 1) { for (const j of [-28, 0, 28]) { box(-40, j, 80, 2, 0, '#a7613270'); oval(-30, j + 5, 2, 2, '#984c2e'); } }
    if (id === 2) { poly([-39, 38, -21, 38, 39, -22, 39, -40], '#ffffff4d'); if (k % 4 === 1) tx('❄', -16, 15, 31, '#ffffff98'); }
    if (id === 3) { for (const j of [-1, 1]) oval(j * 22, 18, 5, 11, '#367346'); }
    if (id === 4) { poly([-40, -40, -39, -17, -27, -13, -32, 1, -23, -16, -35, -21, -35, -40], '#ff854b'); oval(22, 13, 6, 4, '#35284955'); }
    if (id === 5) { box(-38, -38, 76, 76, 7, '#11224b33', '#58eafa77', 2); box(-31, 28, 14, 3, 1, '#5decff'); }
    if (id === 6) {
      c.strokeStyle = '#ffffffbd'; c.lineWidth = 5;
      if (u === 6) box(-2, -40, 4, 80, 0, '#ffffffbd');
      if (u === 1 || u === 11) box(u === 1 ? -35 : 31, -40, 4, 80, 0, '#ffffffbd');
      if (v === 1 || v === 13) box(-40, v === 1 ? -35 : 31, 80, 4, 0, '#ffffffbd');
      c.save(); c.beginPath(); c.rect(-40, -40, 80, 80); c.clip(); c.beginPath(); c.arc((6 - u) * 80, (7 - v) * 80, 135, 0, 7); c.stroke(); c.restore();
    }
    if (a !== '#') return;
    const r = id === 3 ? 25 : 12;
    box(-39, -37, 78, 78, r, dark, dark, 2);
    box(-37, -39, 74, 66, r, grad(-38, 65, light, mid), dark, 3);
    box(-25, -33, 50, 6, 3, '#ffffff99');
    if (id === 1) { if (depth(k)) tx('⚓', 0, -4, 42); else { box(-28, -11, 56, 12, 6, '#ffecd2'); oval(0, -5, 9, 9, '#945620'); } }
    else if (id === 3) { box(-24, -25, 48, 43, 7, '#788352', '#43502e', 3); for (const j of [-1, 1]) box(j * 12 - 7, -14, 14, 9, 3, '#e3ff54'); box(-12, 4, 24, 6, 2, '#32472b'); oval(-22, -29, 12, 7, '#48ba40'); }
    else if (id === 4) { poly([-31, -23, -5, -12, -9, -3, 12, 1, 18, 24, 8, 6, -16, 0, -11, -10], '#ff7135'); poly([-8, -8, 8, -14, 23, -30, 12, -10, -8, -3], '#ffc840'); }
    else if (id === 5) { box(-29, -24, 58, 43, 8, dark, k % 3 ? '#00ffff' : '#ff8df3', 3); tx('»', 0, -7, 38, k % 3 ? '#73ffff' : '#ff7cf1'); }
    else if (id === 6 && !depth(k)) { for (let j = -1; j <= 1; j++) box(j * 21 - 8, -19, 16, 32, 5, j ? '#fff' : '#fa4355'); }
    else tx(L[3], 0, -4, depth(k) ? 44 : 28, 'white', mid, 2);
  }
  function tile(V, k, a) {
    c.save(); c.translate(px(k), py(k));
    if (V.id) scenery(V, k, a);
    else {
      box(-40, -40, 80, 80, 0, k % 2 ? '#61ce96' : '#74daa2');
      if (k % 3 === 1) for (const i of [-1, 0, 1]) oval(19 + i * 5, 24 - 3 * (i % 2), 2, 4, '#4db884');
      if (a === '#') {
        box(-39, -38, 78, 79, 12, '#344269', ink, 2);
        box(-37, -40, 74, 67, 12, grad(-40, 62, '#b7cbea', '#7485af'), '#46557b', 3);
        box(-29, -33, 58, 6, 3, '#e6efff');
        if (!depth(k)) box(-27, -18, 54, 33, 8, '#526692'); else poly([-13, -3, 0, -16, 13, -3, 0, 10], '#637398');
      }
    }
    if (a === 'z') { box(-40, -40, 80, 80, 0, '#391b60'); tx('✧', 0, 0, 42, '#8542ba'); }
    if (a === 'w') {
      box(-35, -32, 70, 70, 8, '#934124', '#6e3520', 4);
      box(-34, -37, 68, 64, 7, grad(-36, 63, '#ffd076', '#e48538'), '#8d4522', 3);
      box(-26, -28, 52, 47, 3, '#bc5b2c', '#91411f');
      for (const j of [-1, 1]) { c.save(); c.translate(0, -4); c.rotate(j * 0.78); box(-34, -6, 68, 12, 3, '#ffb85a', '#9d4922'); c.restore(); }
      for (const i of [-27, 27]) for (const j of [-29, 20]) oval(i, j, 3, 3, '#934c29');
    }
    if (a === 'g') for (let i = 0; i < 9; i++) { const x = i % 3 * 23 - 24, y = Math.floor(i / 3) * 20 - 20; oval(x, y + 4, 16, 15, '#229651'); for (let j = 0; j < 5; j++) oval(x + Math.sin(j * 1.257) * 8, y + Math.cos(j * 1.257) * 8, 6, 6, '#fff05d'); oval(x, y, 5, 5, '#ff912b'); }
    if (a === 't' || a === 'h') {
      box(-36, -35, 72, 70, 10, '#b14b19', '#783526', 4); box(-34, -36, 68, 57, 8, grad(-36, 57, '#fff896', '#ff9d10'), '#ffcb29', 4); box(-33, -10, 66, 9, 2, '#943924'); tx('◆', 0, -5, 36, '#4afaff', '#6a3e43');
      if (a === 'h') poly([-17, -36, 1, -21, -6, 0, 9, 30, -14, 3, -8, -17], '#82391a');
    }
    c.restore();
  }
  function decor(V, k, a) {
    if (a !== '' || !S4.terrain(V.id, k)) return;
    c.save(); c.translate(px(k), py(k)); c.globalAlpha = 0.58;
    if (V.id === 2) poly([-36, 25, 11, -28, 30, -28, -19, 25], '#fff');
    else tx(['☘', '➤', '', '', '♨', '»', '»'][V.id], 0, 0, 32, V.id === 4 ? '#ffd874' : 'white');
    c.restore();
  }
  function ground(V) {   // 바닥·벽·상자를 한 장으로 그려 두고, 칸이 바뀔 때만 다시(원본 drawFloor)
    const w = Math.max(1, Math.round(1040 * DS)), h = Math.max(1, Math.round(1200 * DS)), stamp = V.id + '|' + V.a.join(',');
    const all = V._gcs || (V._gcs = {}); let G = all[w];   // 크기마다 한 장(교실 화면은 작은 방 + 크게 보기를 같은 장면에 그림)
    if (!G || G.h !== h) { G = all[w] = { cv: document.createElement('canvas'), w, h, key: '' }; G.cv.width = w; G.cv.height = h; }
    if (G.key !== stamp) { const keep = c; c = G.cv.getContext('2d'); c.setTransform(DS, 0, 0, DS, 0, 0); c.clearRect(0, 0, 1040, 1200); for (let k = 0; k < 195; k++) { tile(V, k, V.a[k]); decor(V, k, V.a[k]); } c = keep; G.key = stamp; }
    return G.cv;
  }
  function gateArt(V, o) {
    if (!o.qual || V.closed) return;
    const x = 520, y = 600, t = performance.now() / 500;
    c.save(); c.translate(x, y);
    if (V.waiting) {
      box(-385, -405, 770, 150, 30, '#152047ef', '#ffda59', 6);
      tx('결승 대기실', 0, -361, 42, '#ffe278');
      tx('예선 종료 시 상위 ' + (o.F || 5) + '명 선발', 0, -300, 31);
      for (const p of V.P) {
        const xx = px(pos(p)) - x, yy = py(pos(p)) - y, top = p.seed <= (o.F || 5);
        oval(xx, yy + 28, 61, 23, top ? '#ffe377' : '#a9b8cd', '#946228', 4);
        box(xx - 110, yy + 63, 220, 50, 18, '#102550ef');
        tx(p.seed + '위 · ' + p.kills + '킬 · ' + p.loot + '개', xx, yy + 88, 24, top ? '#fff' : '#ffaab8');
      }
      tx('현재 순위  /  처치 · 아이템 수집', 0, 405, 32, 'white', ink, 6);
    }
    c.rotate(t); const r = V.gate ? 78 : 34;
    oval(0, 0, r, r, '#201646bf', '#60f6ff', 5);
    for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); oval(0, r - 4, 6, 6, '#fff8a3'); }
    c.restore(); tx('✦', 520, 600, V.gate ? 65 : 32, 'white', '#664aff');
  }
  /* 방 하나 그리기(원본 draw의 지도 부분). o: { t 시각, focus 따라가는 친구 번호(-1 없음), me 내 번호, names 이름표, gz 워프 진행(0~1), qual 예선, F, xy(p) 부드러운 위치 } */
  function drawRoom(V, o) {
    const t = o.t; V.fx = V.fx || [];
    if (V.boom !== V._lb) { if (V._lb != null) { V.shk = o.shake == null ? 7 : o.shake; for (const k in V.F) if (t - V.F[k].start < 0.15) for (let i = 0; i < 8; i++) V.fx.push([px(+k), py(+k), rand(18) - 9, rand(18) - 11, 15 + rand(10)]); } V._lb = V.boom; }
    c.save();
    if (V.shk > 0) { c.translate(rand(2 * V.shk + 1) - V.shk, rand(2 * V.shk + 1) - V.shk); V.shk--; }
    c.drawImage(ground(V), 0, 0, 1040, 1200);
    if (V.warn) for (let k = 0; k < 195; k++) if (depth(k) === V.ring + 1) box(px(k) - 39, py(k) - 39, 78, 78, 6, 'rgba(167,38,232,' + (0.38 + 0.2 * Math.sin(t * 9)) + ')', '#ee92ff', 4);
    gateArt(V, o);
    for (const k in V.ash) { if (V.ash[k] < t) { delete V.ash[k]; continue; } c.save(); c.globalAlpha = clamp((V.ash[k] - t) * 0.42, 0, 0.65); oval(px(+k), py(+k), 36, 30, '#50282a'); for (let j = 0; j < 6; j++) oval(px(+k) + Math.sin(j * 6.9) * 30, py(+k) + Math.cos(j * 2) * 22, 3, 3, '#ff7823'); c.restore(); }
    for (const k in V.I) { const x = px(+k), y = py(+k) + 4 * Math.sin(t * 5); box(x - 28, y - 27, 56, 56, 16, '#fffbe0', '#ffb32c', 5); tx(V.I[k].crate ? '🎁' : ICONS[V.I[k].i], x, y, 35); }
    for (const b of V.B) {
      let x = px(b.k), y = py(b.k); const v = (b.flight - t) / 0.32;
      if (v > 0) { x += (px(b.from) - x) * v; y += (py(b.from) - y) * v - 120 * Math.sin(v * Math.PI); }
      orb(x, y + 6, 1.09 + Math.sin(t * (b.at - t < 0.7 ? 30 : 9)) * 0.11, b.r); if (b.x) tx('✖', x, y, 30, '#ff59dc', ink);
    }
    const FL = [[80, '#912208'], [75, '#ff3612'], [61, '#ff8b00'], [45, '#ffde00'], [25, '#fffed0']];
    for (let n = 0; n < FL.length; n++) {
      const w = FL[n][0], f = FL[n][1];
      for (const k in V.F) {
        const kk = +k, x = px(kk), y = py(kk), r = w / 2 * (0.92 + 0.08 * Math.sin(t * 40 + kk));
        oval(x, y, r, r, f);
        for (const d of D) if (V.F[kk + d]) box(x + (d === -1 ? -42 : abs(d) === 1 ? 0 : -r), y + (d === -13 ? -42 : abs(d) === 13 ? 0 : -r), abs(d) === 1 ? 43 : r * 2, abs(d) === 1 ? r * 2 : 43, 1, f);
      }
    }
    for (const a of V.fx) { a[0] += a[2]; a[1] += a[3]; a[3] += 0.48; a[4]--; oval(a[0], a[1], 4, 4, a[4] > 10 ? '#fff98b' : '#ff7521'); }
    V.fx = V.fx.filter(a => a[4] > 0);
    for (const b of V.sky) tx('⚠️', px(b.k), py(b.k), 55 + Math.sin(t * 15) * 9);
    const live = V.gate ? [] : V.P.filter(q => !q.dead && !q.ph);
    live.sort((a, b) => (a.i === o.focus ? 1 : 0) - (b.i === o.focus ? 1 : 0)).forEach(q => {
      const xy = o.xy ? o.xy(q) : q, x = xy.x * 80 + 40, y = xy.y * 80 + 39, m = q.i === o.focus, hidden = V.a[pos(q)] === 'g' && !m;
      c.save(); if (hidden) c.globalAlpha = 0.22;
      oval(x, y + 26, 33, 12, '#18213965', m ? '#fff342' : '', 4);
      if (q.rev > t) { oval(x, y, 36 + 4 * Math.sin(15 * t), 38, '#49ffff55', '#fff', 4); tx('✦ ' + Math.ceil(q.rev - t), x + 27, y + 27, 21, '#9fffff', ink); }
      if (q.u > t) c.globalAlpha *= 0.74;
      sprite(q.s, x, y + (q.walk ? Math.sin(t * 25) * 2 : 0), 0.94, q.walk ? Math.sin(t * 22) * 4 : 0, q.d);
      if (q.hp) tx(ICONS[q.m] + (q.hp === 2 ? '²' : ''), x + 20, y + 17, 32);
      if (!hidden && o.names) {
        const name = m && q.i === o.me ? '▼ 나' : String(q.n).slice(0, 5), w = Math.max(60, name.length * 19 + 12);
        box(x - w / 2, y - 65, w, 25, 10, m ? '#ffdf3c' : ink, ink, 2); tx(name, x, y - 53, 18, m ? ink : 'white');
      }
      if (q.until > t && q.emoji) { box(x - 26, y - 96, 52, 53, 15, 'white', ink); tx(q.emoji, x, y - 70, 34); }
      c.restore();
    });
    if (V.gate && o.gz != null) { const v = V.P.find(q => !q.dead && !q.ph); if (v) { const z = clamp(o.gz, 0, 1); sprite(v.s, px(pos(v)) * (1 - z) + 520 * z, py(pos(v)) * (1 - z) + 600 * z, 1 - z * 0.6); } }
    if (V.closed && !V.P.some(q => !q.dead && !q.ph)) { box(99, 518, 842, 163, 28, '#151c45ea', '#76dffa', 4); tx('워프 완료', 520, 569, 48, '#ffdf52'); tx(o.closedNote || '잠시 뒤 저절로 다음 화면으로 넘어가요', 520, 632, 34); }
    if (t < 0) tx(String(Math.ceil(-t)), 520, 600, 164, '#ffdf43', ink, 16);
    c.restore();
  }
  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const nm = pl => (typeof nameOf === 'function' ? nameOf(pl) : pl ? pl.n : '친구');

  /* ═════════ ④ 통신 + ⑤ 등록에서 쓰는 교실 화면 상태 ═════════ */
  const PG = { sim: null, ob: null, base: null, H: null, seatVer: -1, dirty: false, moments: [], beat: 0, nextNote: 0, fx: { boom: 0, pick: 0 }, last: 0 };
  function infoOf(id) { const pl = PG.H && PG.H.S.players[id]; return { n: pl ? nm(pl) : '친구', s: pl && pl.pk != null ? +pl.pk : null, bot: !!(pl && pl.bot), away: !!(pl && pl.on === false) }; }
  function send(list) {
    if (!PG.base) return;
    for (let i = 0; i < list.length; i++) { const w = list[i], p = w[0]; Net.set(PG.base + (p === 'st' || p.indexOf('st/') === 0 ? '/' + p : '/meta/' + p), w[1]); }
    PG.dirty = true;
  }
  function seatInfo(g) { return { pg: { R: g.seats.length, F: g.F || (g.seats.length >= 6 ? 5 : g.seats.length < 2 ? 0 : g.seats.length), rooms: g.seats.map(s => s.slice()), big: Math.max.apply(null, [0].concat(g.seats.map(s => s.length))), fast: g.fast ? 1 : 0, ver: g.ver, pr: g.practice ? 1 : 0 } }; }
  function net(sim, base, force, dt) {
    if (sim !== PG.sim) return;
    PG.base = base;
    if (force && PG.H && PG.H.priv && !sim.round) { PG.seatVer = sim.ver; PG.H.priv(seatInfo(sim)); }
    send(PG.ob.tick(dt || 0, force));
  }
  function tvOff() {   // 다른 장면이 되면(매 장면 불림 → 가볍게): 폰들이 보던 방 자료를 한 번 지운다
    if (PG.dirty && PG.base) { PG.dirty = false; Net.set(PG.base + '/meta/pg', null); }
    PG.moments.length = 0;
  }

  /* ═════════ ② 교실 화면 ═════════ */
  const TVC = { last: 0 };
  function tvXY(now) {   // 판정은 1초 20번 → 교실 화면은 그 사이를 부드럽게 이어 그린다
    const k = 1 - Math.exp(-Math.max(0, now - TVC.last) / 1000 * 22);
    return q => { if (q._dx == null || abs(q._dx - q.x) + abs(q._dy - q.y) > 1.5) { q._dx = q.x; q._dy = q.y; } else if (q._dn !== now) { q._dx += (q.x - q._dx) * k; q._dy += (q.y - q._dy) * k; } q._dn = now; return { x: q._dx, y: q._dy }; };
  }
  function cellRect(Rn, r) { const cols = Rn <= 3 ? Math.max(1, Rn) : 3, rows = Math.ceil(Rn / cols), cw = 1580 / cols, ch = 818 / rows; return { x: 10 + (r % cols) * cw, y: 76 + Math.floor(r / cols) * ch, w: cw, h: ch }; }
  function mapRect(Rn, b) { const s = Math.min((b.h - 16) / 1200, (b.w * (Rn <= 2 ? 0.72 : 0.64)) / 1040), w = 1040 * s; return { s, x: Rn === 1 ? b.x + (b.w - w - 470) / 2 : b.x + 8, y: b.y + (b.h - 1200 * s) / 2, w, h: 1200 * s }; }   // 방이 하나면 지도 + 명단을 가운데로
  function tvBack() { const g = c.createRadialGradient(800, -80, 80, 800, 200, 1100); g.addColorStop(0, '#29578e'); g.addColorStop(1, '#0d1635'); c.fillStyle = g; c.fillRect(0, 0, 1600, 900); }
  function drawMap(V, m, o) { c.save(); c.beginPath(); c.rect(m.x, m.y, m.w, m.h); c.clip(); c.translate(m.x, m.y); c.scale(m.s, m.s); const keep = DS; DS = m.s; try { drawRoom(V, o); } finally { DS = keep; } c.restore(); }
  function header(g, title, left, right) {
    rr(c, 10, 8, 1580, 60, 20, 'rgba(16,28,62,.9)', '#506da0', 3);
    txt(c, title, 34, 39, 34, '#fff', 'left'); txt(c, left, 800, 40, 46, '#ffdb61', 'center', ink);
    if (right) txt(c, right, 1566, 39, 28, '#b5d6ff', 'right');
  }
  function miniSprite(s, x, y, z) { const keep = DS; DS = 1; sprite(s, x, y, z, 0, 3); DS = keep; }
  function drawSeats(g, S) {   // 시작 전(안내 화면 뒤): 방 배정
    tvBack(); header(g, '💣 팡팡팡 · 방 배정', '곧 시작!', (g.practice ? '연습판 · ' : '') + g.flat().length + '명');
    g.seats.forEach((ids, r) => {
      const b = cellRect(g.seats.length, r); rr(c, b.x + 3, b.y + 3, b.w - 6, b.h - 6, 18, 'rgba(25,41,82,.92)', '#506da0', 3);
      txt(c, (g.seats.length > 1 ? (r + 1) + '방 · ' : '') + LANDS[S4.ROOM_LAND[r % 6]][0], b.x + 24, b.y + 34, 28, '#ffe278', 'left');
      ids.forEach((id, i) => { const pl = S.players[id], col = i % 2, row = Math.floor(i / 2), x = b.x + 40 + col * (b.w / 2 - 20), y = b.y + 92 + row * 62; miniSprite(S4.skinOf(id, pl && pl.pk != null ? +pl.pk : null), x, y, 0.62); txt(c, pl ? nm(pl) : '?', x + 34, y, 26, '#fff', 'left'); });
    });
  }
  function roomPanel(g, room, b, m) {
    const one = g.R === 1, K = one ? 1.45 : 1, x0 = m.x + m.w + 12 * K, w = Math.min(one ? 440 : 1e9, b.x + b.w - x0 - 10), live = room.P.filter(q => !q.dead && !q.ph).length, real = room.P.filter(q => !q.ph);
    txt(c, one ? '팡팡 아일랜드' : (room.r + 1) + '방', x0, b.y + 30, 30, '#ffe278', 'left');
    txt(c, LANDS[room.id][0].split(' ').slice(1).join(' '), x0, b.y + 62, 19, '#8eefff', 'left');
    rr(c, x0, b.y + 80, w, 40, 14, room.closed ? '#5b4c9a' : room.gate ? '#ffad27' : '#1d3b72', null);
    txt(c, room.closed ? '워프 완료' : room.gate ? '1위 결정!' : '생존 ' + live + ' / ' + real.length, x0 + w / 2, b.y + 101, 24, room.gate ? '#582909' : '#fff');
    const list = real.slice().sort((a, b2) => (a.dead ? 1 : 0) - (b2.dead ? 1 : 0) || b2.kills - a.kills), rowH = Math.min(40 * K, (b.y + b.h - (b.y + 134) - 8) / Math.max(1, list.length));
    list.forEach((q, i) => {
      const y = b.y + 134 + rowH * (i + 0.5); c.save(); if (q.dead) c.globalAlpha = 0.38;
      miniSprite(q.s, x0 + 14 * K, y + 4, Math.min(0.42 * K, rowH / 92));
      txt(c, String(q.n).slice(0, 6), x0 + 34 * K, y, Math.min(22 * K, rowH * 0.62), q.first ? '#ffdb61' : '#fff', 'left');
      txt(c, (q.first ? '🏆' : q.dead ? '✖' : q.rev > room.t ? '✨' : '') + (q.kills ? ' 💥' + q.kills : ''), x0 + w, y, Math.min(19 * K, rowH * 0.55), '#ffb3b3', 'right');
      c.restore();
    });
  }
  function drawQual(g, now, xy) {
    tvBack();
    const hall = g.hall.P;
    header(g, g.R === 1 ? '💣 팡팡 아일랜드' : '💣 팡팡팡 · 예선', clock(g.dur - g.elapsed), g.F ? '결승 진출 ' + Math.min(hall.length, g.F) + ' / ' + g.F + (g.fast ? ' · 자기장 ×1.5' : '') : g.practice ? '연습판' : '마지막 1명이 우승');
    hall.slice(0, 6).forEach((q, i) => miniSprite(q.s, 1060 + i * 34, 40, 0.42));
    g.rooms.forEach((room, r) => {
      const b = cellRect(g.R, r), m = mapRect(g.R, b);
      rr(c, b.x + 3, b.y + 3, b.w - 6, b.h - 6, 18, room.gate ? 'rgba(120,80,10,.95)' : 'rgba(25,41,82,.92)', room.gate ? '#ffdb61' : '#506da0', room.gate ? 5 : 3);
      drawMap(room, m, { t: room.t, focus: -1, me: -1, names: g.R <= 2, qual: true, F: g.F, xy, shake: 4, gz: room.gate ? 1 - (room.gate - g.elapsed) / 1.45 : null, closedNote: '결승 대기실로 이동했어요' });
      if (room.msgEnd > room.t && room.msg && !room.closed) { rr(c, m.x + 6, m.y + m.h - 40, m.w - 12, 32, 12, 'rgba(10,18,44,.82)'); txt(c, room.msg, m.x + m.w / 2, m.y + m.h - 24, 18, '#ffdf81'); }
      roomPanel(g, room, b, m);
    });
  }
  function drawFinal(g, now, xy) {
    tvBack(); const F = g.fin, m = { s: 0.7, x: 40, y: 34, w: 728, h: 840 };
    rr(c, m.x - 8, m.y - 8, m.w + 16, m.h + 16, 22, 'rgba(25,41,82,.92)', '#ffdb61', 5);
    drawMap(F, m, { t: F.t, focus: -1, me: -1, names: true, xy, shake: 6 });
    rr(c, 810, 34, 760, 120, 26, 'rgba(16,28,62,.92)', '#ffdb61', 4);
    txt(c, '🏆 결승', 840, 94, 56, '#ffe278', 'left'); txt(c, F.t < 0 ? '곧 시작' : clock(120 - F.t), 1540, 94, 56, '#fff', 'right', ink);
    if (F.msgEnd > F.t && F.msg) txt(c, F.msg, 1190, 180, 26, '#ffdf81');
    const list = F.P.slice().sort(S4.byPlace);
    list.forEach((q, i) => {
      const y = 214 + i * 128; c.save(); if (q.dead) c.globalAlpha = 0.4;
      rr(c, 810, y, 760, 112, 24, q.dead ? 'rgba(40,40,60,.8)' : 'rgba(48,71,117,.95)', '#7598cb', 3);
      miniSprite(q.s, 880, y + 62, 1.05);
      txt(c, String(q.n).slice(0, 8), 940, y + 40, 40, '#fff', 'left'); txt(c, '💥 ' + q.kills + '킬 · 🎁 ' + q.loot + (q.hp ? ' · ' + ICONS[q.m] : ''), 940, y + 84, 26, '#b5d6ff', 'left');
      txt(c, q.dead ? '탈락' : '생존', 1540, y + 56, 36, q.dead ? '#ff9aa8' : '#7dff9b', 'right');
      c.restore();
    });
  }
  function drawMoment(g, mo, k) {   // 1등이 정해진 순간: 그 방을 크게 + 결승 진출 띠
    const room = g.rooms[mo.r]; if (!room) return;
    const a = clamp(Math.min(k * 5, (1 - k) * 5), 0, 1); c.save(); c.globalAlpha = a;
    c.fillStyle = 'rgba(8,15,42,.88)'; c.fillRect(0, 0, 1600, 900);
    const m = { s: 0.62, x: 110, y: 74, w: 645, h: 744 };
    rr(c, m.x - 10, m.y - 10, m.w + 20, m.h + 20, 26, '#192952', '#ffdb61', 6);
    drawMap(room, m, { t: room.t, focus: -1, me: -1, names: true, qual: true, F: g.F, gz: room.gate ? 1 - (room.gate - g.elapsed) / 1.45 : 1, closedNote: '결승 대기실로 이동했어요' });
    const cx = 1170, bob = Math.sin(performance.now() / 180) * 10;
    txt(c, (mo.r + 1) + '방 1위!', cx, 170, 64, '#ffe278', 'center', ink);
    miniSprite(mo.s, cx, 410 + bob, 3.2);
    txt(c, mo.n, cx, 640, 72, '#fff', 'center', ink);
    txt(c, g.F ? '🌀 결승 대기실로 워프!' : '🏆 우승!', cx, 740, 44, '#8eefff', 'center', ink);
    c.restore();
  }
  function tvDraw(c0, S) {
    c = c0; loadToys(); const g = PG.sim, now = performance.now();
    if (!g) { tvBack(); return; }
    if (g.round === 0) {   // 안내 화면 동안: 나간 친구 빼기 · 자리가 바뀌면 조종판·폰에 알림
      g.flat().forEach(id => { if (!S.players[id]) g.leave(id); });
      if (g.ver !== PG.seatVer && PG.base && PG.H) { PG.seatVer = g.ver; PG.H.priv(seatInfo(g)); send(PG.ob.tick(0, true)); }
      drawSeats(g, S); TVC.last = now; return;
    }
    const xy = tvXY(now);
    if (g.round === 1 || !g.fin) drawQual(g, now, xy); else drawFinal(g, now, xy);   // 방이 하나·연습판이면 결승 없이 끝
    const mo = PG.moments[0];
    if (mo) { const dur = PG.moments.length > 1 ? 1800 : 2600, k = (now - mo.t0) / dur; if (k >= 1) { PG.moments.shift(); if (PG.moments[0]) PG.moments[0].t0 = now; } else if (g.round === 1 || mo.single) drawMoment(g, mo, k); }
    TVC.last = now;
  }
  function resultDraw(c0, S, Rr) {
    if (!Rr || Rr.type !== 'pang') return false;
    c = c0; loadToys(); const t = S.t;
    c.fillStyle = 'rgba(8,15,42,.72)'; c.fillRect(0, 0, 1600, 900);
    c.save(); c.translate(800, 470); c.rotate(t * 0.2); for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.fillStyle = 'rgba(255,230,120,.07)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-120, -900); c.lineTo(120, -900); c.fill(); } c.restore();
    rr(c, 120, 40, 1360, 820, 36, '#192952', '#ffdb61', 6);
    txt(c, Rr.practice ? 'PRACTICE' : 'WARP CUP  /  FINAL', 800, 84, 24, '#b5d6ff');
    txt(c, Rr.win ? '🏆 ' + Rr.win + ' 우승' : '경기 끝', 800, 140, 64, '#ffe278', 'center', ink);
    const L = Rr.fin || Rr.top || [];
    txt(c, Rr.fin ? '결승 순위' : '순위', 470, 214, 32, '#8eefff');
    L.slice(0, 6).forEach((o, i) => {
      const y = 262 + i * 92; rr(c, 170, y, 600, 80, 20, i ? 'rgba(48,71,117,.95)' : '#ffad27', '#7598cb', 3);
      txt(c, (i + 1) + '위', 214, y + 40, 32, i ? '#fff' : '#582909'); miniSprite(o.s, 290, y + 44, 0.78);
      txt(c, String(o.n).slice(0, 8), 340, y + 30, 32, i ? '#fff' : '#582909', 'left'); txt(c, '💥 ' + o.k + '킬 · 🎁 ' + o.l + (o.alive != null ? (o.alive ? ' · 생존' : '') : ''), 340, y + 60, 22, i ? '#b5d6ff' : '#7a3b0a', 'left');
    });
    if (Rr.qual && Rr.qual.length) {
      txt(c, '예선 선발 순위 (★ = 방 1위)', 1130, 214, 30, '#8eefff');
      Rr.qual.slice(0, 10).forEach((o, i) => { const y = 256 + i * 44; txt(c, (i + 1) + '. ' + (o.first ? '★ ' : '') + o.n, 860, y, 26, i < (Rr.F || 5) ? '#fff' : '#9fb4d8', 'left'); txt(c, o.k + '킬 · ' + o.l + '개', 1420, y, 22, '#b5d6ff', 'right'); });
    }
    const A = Rr.awards || {};
    txt(c, [A.boom ? '💥 폭파왕 ' + A.boom : '', A.loot ? '🎁 파밍왕 ' + A.loot : '', A.dodge ? '💨 회피왕 ' + A.dodge : '', A.quiz ? '💡 퀴즈 부활 ' + A.quiz + '명' : ''].filter(Boolean).join('   ·   '), 800, 822, 28, '#ffdf81');
    return true;
  }

  /* 소리(교실 화면만): 원본 효과음(폭발 123Hz 톱니·줍기 990Hz)과 16음 배경 멜로디. 페스티벌 배경음악 대신 원본 멜로디를 쓴다 */
  function melody(H) {
    try {
      const ac = SND.ctx(); if (!ac || ac.state !== 'running' || !SND.on) { PG.nextNote = 0; return; }
      if (PG.nextNote < ac.currentTime) PG.nextNote = ac.currentTime + 0.05;
      while (PG.nextNote < ac.currentTime + 0.3) {
        const t0 = PG.nextNote, h = MELODY[PG.beat++ % 16], o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = h; g.gain.setValueAtTime(0.045 * SND.vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.23);
        o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + 0.24); PG.nextNote += 0.225;
      }
    } catch (e) { }
  }

  /* ═════════ ③ 학생 폰 ═════════ */
  const PH = { on: false, key: '' };
  const $p = (u, s) => u.root.querySelector(s);
  function phoneReset(key) {
    if (PH.unsub) PH.unsub();
    Object.assign(PH, { key, V: null, raw: null, rawUsed: null, rawAt: 0, view: null, unsub: null, cnt: { b: 0, e: 0, r: 0, f: 0, m: 0 }, mi: 0, sd: -1, kd: [], sent: '', sentAt: 0, sends: [], wn: 0, w: null, ans: null, loc: null, pass: {}, hist: [], focus: -1, quiz: false, qAuto: false, rooms: false, lastRight: 0, okAt: 0, wasDead: null, toastT: 0, qkSeen: -1, introKey: '', roomsKey: '' });
  }
  function toast(t) { const u = PH.u; if (!u) return; u.toast.textContent = t; u.toast.classList.add('on'); PH.toastT = performance.now(); }
  function act(k) { if (!PH.canAct) return; PH.cnt[k] = (PH.cnt[k] + 1) % 1000; PH.urgent = true; if (navigator.vibrate) navigator.vibrate(12); }
  function emo(i) { if (!PH.canAct) return; PH.cnt.m = (PH.cnt.m + 1) % 1000; PH.mi = i; PH.urgent = true; }
  const KEYS = { ArrowRight: 0, KeyD: 0, ArrowLeft: 1, KeyA: 1, ArrowUp: 2, KeyW: 2, ArrowDown: 3, KeyS: 3 };
  function phoneUI() {
    if (PH.u) return PH.u;
    const B = (cls, text, fn) => { const b = el('button', { class: cls, text }); b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }); return b; };
    const cv = el('canvas', { class: 'pg-map' }), nub = el('div', { class: 'pg-nub' }), stick = el('div', { class: 'pg-stick' }, [nub]);
    const remote = B('pg-remote', '시한', () => act('e')), fire = B('pg-fire', '폭파', () => act('r')), thr = B('pg-throw', '던지기', () => act('f'));
    const wtxt = el('div', { class: 'pg-wtxt' }), next = el('button', { class: 'pg-next', text: '다음 선수', onclick: () => cycle() }), look = el('button', { class: 'pg-look', text: '방 바꾸기 ▾', onclick: () => { PH.rooms = true; PH.roomsKey = ''; } }), qbtn = el('button', { class: 'pg-qbtn gold', text: '부활 퀴즈', onclick: () => { PH.quiz = true; } });
    const qh = el('small'), qq = el('h3'), qa = el('div', { class: 'pg-qa' }), qs = el('p', { class: 'pg-qs' }), qdots = el('div', { class: 'pg-qdots' });
    const quiz = el('div', { class: 'pg-ov hidden' }, [el('div', { class: 'pg-card' }, [qh, qdots, qq, qa, qs, el('button', { text: '관전하기', onclick: () => { PH.quiz = false; } })])]);
    const roomsBox = el('div', { class: 'pg-list' }), rooms = el('div', { class: 'pg-ov hidden' }, [el('div', { class: 'pg-card' }, [el('h3', { text: '관전할 방 선택' }), roomsBox, el('button', { text: '닫기', onclick: () => { PH.rooms = false; } })])]);
    const ititle = el('h2', { text: '💣 팡팡팡' }), iroom = el('p', { class: 'pg-iroom' }), ifaces = el('div', { class: 'pg-faces' }), inote = el('p', { class: 'pg-inote' }), icount = el('div', { class: 'pg-count' });
    const intro = el('div', { class: 'pg-ov pg-introov hidden' }, [el('div', { class: 'pg-card' }, [ititle, iroom, icount, el('small', { text: '내 캐릭터를 골라요 (안 고르면 무작위)' }), ifaces, inote])]);
    const u = {
      root: el('div', { class: 'pg' }, [
        el('div', { class: 'pg-hud' }, [el('b', { class: 'pg-clock' }), el('span', { class: 'pg-phase' }), el('span', { class: 'pg-stats' })]),
        el('div', { class: 'pg-mapbox' }, [cv]),
        el('div', { class: 'pg-feed' }),
        el('div', { class: 'pg-ctrl' }, [stick, el('div', { class: 'pg-moods' }, [0, 1, 2].map(i => B('', S4.EMO[i], () => emo(i)))), el('div', { class: 'pg-acts' }, [thr, B('pg-bomb', '💣', () => act('b')), remote, fire])]),
        el('div', { class: 'pg-watch hidden' }, [wtxt, el('div', { class: 'pg-wrow' }, [next, look, qbtn])]),
        el('div', { class: 'pg-toast' }), quiz, rooms, intro]),
      cv, stick, nub, remote, fire, thr, wtxt, next, look, qbtn, quiz, qh, qq, qa, qs, qdots, rooms, roomsBox, intro, iroom, ifaces, inote, icount, faces: []
    };
    u.toast = $p(u, '.pg-toast'); u.hud = [$p(u, '.pg-clock'), $p(u, '.pg-phase'), $p(u, '.pg-stats')]; u.feed = $p(u, '.pg-feed'); u.ctrl = $p(u, '.pg-ctrl'); u.watch = $p(u, '.pg-watch'); u.mapbox = $p(u, '.pg-mapbox');
    // 조이스틱(원본): 가운데에서 9px 넘게 밀면 상하좌우 네 방향 중 하나
    let pad = null;
    const drag = e => {
      if (pad !== e.pointerId) return; e.preventDefault();
      const b = stick.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, h = Math.hypot(x, y), v = Math.min(1, 35 / (h || 1));
      nub.style.transform = 'translate(' + x * v + 'px,' + y * v + 'px)';
      PH.sd = h < 9 ? -1 : abs(x) > abs(y) ? (x > 0 ? 0 : 1) : (y > 0 ? 3 : 2);
    };
    const reset = () => { pad = null; PH.sd = -1; nub.style.transform = ''; };
    stick.addEventListener('pointerdown', e => { pad = e.pointerId; try { stick.setPointerCapture(pad); } catch (err) { } drag(e); });
    stick.addEventListener('pointermove', drag);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => stick.addEventListener(n, e => { if (pad === e.pointerId) reset(); }));
    ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { if (pad === e.pointerId) reset(); }, true)); stick.addEventListener('contextmenu', e => e.preventDefault()); u.padReset = reset;
    addEventListener('blur', reset); document.addEventListener('visibilitychange', reset);
    addEventListener('keydown', e => {
      if (!PH.on) return; const k = e.code; if (k in KEYS || k === 'Space') e.preventDefault(); if (e.repeat) return;
      if (k in KEYS) { PH.kd = PH.kd.filter(q => q !== k); PH.kd.push(k); }
      const a = { Space: 'b', KeyE: 'e', KeyF: 'f', KeyR: 'r' }[k]; if (a) act(a);
      const m = { Digit1: 0, Digit2: 1, Digit3: 2 }[k]; if (m != null) emo(m);
    });
    addEventListener('keyup', e => { PH.kd = PH.kd.filter(q => q !== e.code); });
    for (let i = 0; i < 10; i++) {
      const fc = el('canvas', { width: 120, height: 120 }), b = el('button', { class: 'pg-face' }, [fc, el('span', { text: S4.SKINS[i] })]);
      b.addEventListener('click', () => { const code = (QS.get('r') || '').trim(); if (code && PH.uid) Net.set('rooms/' + code + '/players/' + PH.uid + '/pk', i); PH.pk = i; PH.introKey = ''; });
      ifaces.append(b); u.faces.push({ b, fc, drawn: false });
    }
    PH.u = u; return u;
  }
  const show = (n, v) => { if (n.classList.contains('hidden') === !!v) n.classList.toggle('hidden', !v); };
  const setT = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  function cycle() { const V = PH.V; if (!V) return; const L = V.P.filter(q => !q.dead && !q.ph); if (!L.length) return; const j = L.findIndex(q => q.i === PH.focus); PH.focus = L[(j + 1) % L.length].i; }
  function ensureSub(view) {
    if (PH.view === view && PH.unsub) return;
    if (PH.unsub) PH.unsub();
    PH.view = view; PH.raw = null; PH.rawUsed = null; PH.V = null; PH.loc = null; PH.focus = -1;
    const code = (QS.get('r') || '').trim();
    PH.unsub = Net.watch('rooms/' + code + '/meta/pg/' + view, v => { PH.raw = v; PH.rawAt = performance.now(); });
  }
  function useRaw(now) {   // 새로 받은 방 상태 풀기 + 새 불꽃 → 재·불똥 · 흔들림
    if (!PH.raw || PH.raw === PH.rawUsed) return;
    PH.rawUsed = PH.raw; const V = PH.V = S4.unpackRoom(PH.raw, PH.V); if (!V) return;
    V.rt = PH.rawAt; let nb = 0;
    for (const k in V.F) { if (!V.seenF[k] || V.seenF[k] < V.F[k].start - 0.01) { V.ash[k] = V.F[k].start + 2; if (V.t - V.F[k].start < 0.3) nb = 1; } V.seenF[k] = V.F[k].start; }
    for (const k in V.seenF) if (!V.F[k] && V.t - V.seenF[k] > 1) delete V.seenF[k];
    if (nb) V.boom = (V.boom || 0) + 1;
  }
  function predict(V, sp, dt, playing) {   // 내 캐릭터: 폰이 원본 move로 먼저 움직이고, 교실 화면 위치와 어긋나면 그쪽으로 맞춘다
    let L = PH.loc;
    if (!L || !playing) { L = PH.loc = { x: sp.x, y: sp.y, d: sp.d, walk: false, tp: sp.tp || 0 }; PH.pass = {}; return L; }
    if ((sp.tp || 0) !== L.tp) { L.x = sp.x; L.y = sp.y; L.tp = sp.tp || 0; PH.pass = {}; }   // v5.0.3 교실이 자리를 옮겼을 때(부활·붕괴)만 맞춘다. 예전에는 늦게 온 옛 위치와 비교해 끌려갔다
    L.v = sp.v; L.m = sp.m; L.bot = false; L.i = sp.i;
    const here = pos(L);
    for (const b of V.B) if (b.k === here && PH.pass[b.k] == null) PH.pass[b.k] = 1;   // 내가 서 있는 칸의 폭탄은 빠져나갈 때까지 지나갈 수 있음
    for (const k in PH.pass) if (+k !== here || !V.B.some(b => b.k === +k)) delete PH.pass[k];
    const can = k => { const a = V.a[k]; if (!(a === '' || a === 'g')) return false; if (L.m === 7) return true; const b = V.B.find(q => q.k === k); return !b || !!PH.pass[k]; };
    S4.moveWith(L, PH.d, dt, can, S4.stride(V.id, V.a, L));
    if (sp.d != null && PH.d < 0) L.d = L.d == null ? sp.d : L.d;
    return L;
  }
  function sendInput(o, playing, now) {
    const q = { h: Math.floor(now / 1500), d: playing ? PH.d : -1, b: PH.cnt.b, e: PH.cnt.e, r: PH.cnt.r, f: PH.cnt.f, m: PH.cnt.m, mi: PH.mi };
    if (PH.ans) q.z = [PH.ans.k, PH.ans.a, PH.ans.n]; if (PH.w) q.w = PH.w;
    if (playing && PH.loc) q.p = [Math.round(PH.loc.x * 100), Math.round(PH.loc.y * 100), PH.loc.tp | 0];   // v4.6.1 내가 본 내 위치
    const rec = JSON.stringify(q), urgent = PH.urgent || !!PH.ans;
    while (PH.sends.length && now - PH.sends[0] > 1000) PH.sends.shift();
    const due = rec !== PH.sent || now - PH.sentAt > 1500;   // 바뀔 때만 + 1.5초마다 한 번(연결이 다시 붙었을 때 맞추려고)
    if (due && PH.sends.length < 10 && now - PH.sentAt >= (urgent ? 30 : 100)) { PH.sent = rec; PH.sentAt = now; PH.sends.push(now); PH.urgent = false; o.send(q); }
  }
  function drawFaces(u, pk) {
    u.faces.forEach((f, i) => {
      f.b.classList.toggle('on', pk === i);
      if (!f.drawn && toys && toys[0].complete && toys[0].naturalWidth) { const keep = c, kd = DS; c = f.fc.getContext('2d'); DS = 1; c.clearRect(0, 0, 120, 120); sprite(i, 60, 64, 1.36); c = keep; DS = kd; f.drawn = true; }
    });
  }
  function quizView(u, v) {   // v = /st/v/내id: [보는 방, 상태, 맞힌 수, 문제 차례, 문제 번호, 틀린 뒤 남은 0.1초, 보기 순서, 내 방, 틀린 답]
    const right = v[2] | 0, qk = v[3], qi = v[4], qw = v[5] | 0, qf = v[6], qx = v[8], Q = QUIZ[qi];
    setT(u.qh, '부활 퀴즈　' + right + ' / ' + S4.C.QUIZ_N);
    if (u.qdots.dataset.n !== String(right)) { u.qdots.dataset.n = right; u.qdots.replaceChildren(...Array.from({ length: S4.C.QUIZ_N }, (_, i) => el('i', { class: i < right ? 'on' : '' }))); }
    if (right > PH.lastRight) { PH.okAt = performance.now(); if (navigator.vibrate) navigator.vibrate(30); } PH.lastRight = right;
    if (!Q) { setT(u.qq, '문제를 가져오는 중…'); return; }
    if (PH.qkSeen !== qk) {   // 새 문제(원본: 보기 두 개, 순서는 무작위)
      PH.qkSeen = qk; PH.ans = null; setT(u.qq, Q[0]);
      u.qa.replaceChildren(...(qf ? [1, 2] : [2, 1]).map(j => { const b = el('button', { class: 'blue', text: String(Q[j]) }); b.dataset.j = j; b.addEventListener('click', () => { if (PH.ans || qw > 0) return; PH.zn = ((PH.zn || 0) + 1) % 1000; PH.ans = { k: qk, a: j, n: PH.zn, at: performance.now() }; b.classList.add('pick'); PH.urgent = true; }); return b; }));
    }
    const bad = qw > 0;
    for (const b of u.qa.children) { const j = +b.dataset.j; const A = PH.ans; b.classList.toggle('yes', j === 1 && (bad || !!A)); b.classList.toggle('no', j !== 1 && (A ? A.a === j : bad && j === qx)); b.disabled = bad || !!PH.ans; }
    const okNow = PH.okAt && performance.now() - PH.okAt < 1100;
    const hit = PH.ans ? (PH.ans.a === 1 ? 1 : 2) : 0;   // v5.0.3 폰이 먼저 맞았는지 보여 준다(점수는 교실 화면이 매긴다)
    u.qs.className = 'pg-qs ' + (bad || hit === 2 ? 'bad' : okNow || hit === 1 ? 'ok' : '');
    setT(u.qs, bad ? '아쉬워요! 정답은 ' + Q[1] + ' · ' + Math.ceil(qw / 10) + '초 뒤 다음 문제' : hit === 1 ? '정답이에요!' : hit === 2 ? '아쉬워요! 정답은 ' + Q[1] : okNow ? '정답이에요!' : '5문제를 맞히면 예선에 한 번 부활해요 (3초 무적)');
  }
  function roomsView(u, C, uid) {
    const key = JSON.stringify(C.n) + C.R; if (PH.roomsKey === key) return; PH.roomsKey = key;
    const list = []; for (let r = 0; r <= C.R; r++) list.push(r);
    u.roomsBox.replaceChildren(...list.map(r => el('button', { class: 'row', text: (r === C.R ? '🌀 결승 대기실' : (r + 1) + '방　' + LANDS[S4.ROOM_LAND[r % 6]][0]) + '　·　' + ((C.n || [])[r] || 0) + '명', onclick: () => { PH.wn = (PH.wn + 1) % 1000; PH.w = [PH.wn, r]; PH.rooms = false; PH.urgent = true; } })));
  }
  function phoneOff() {
    if (!PH.on) return; PH.on = false;
    if (PH.unsub) { PH.unsub(); PH.unsub = null; } PH.view = null; PH.key = '';
    if (PH.u && PH.u.root.isConnected) PH.u.root.remove();
  }
  /* o = { root(#pmid), P(pub), st, S, uid, me, send(q) } — player.js가 매 장면 부른다 */
  function phoneFrame(o) {
    const u = phoneUI(), P = o.P, st = o.st || {}, uid = o.uid, now = performance.now();
    if (!PH.on) { PH.on = true; PH.last = now; }
    if (!u.root.isConnected) o.root.append(u.root);
    loadToys(); PH.uid = uid;
    const key = P.gid + ':' + P.seed; if (key !== PH.key) phoneReset(key);
    const dt = Math.min(0.1, (now - PH.last) / 1000); PH.last = now;
    if (PH.toastT && now - PH.toastT > 2200) { u.toast.classList.remove('on'); PH.toastT = 0; }
    const C = st.c || {}, v = (st.v && st.v[uid]) || null, pk = o.me && o.me.pk != null ? +o.me.pk : PH.pk;
    // ── 시작 전: 내 방 · 캐릭터 고르기 · 3 2 1
    const pre = P.ph === 'intro' || P.ph === 'count' || !C.ph;
    show(u.intro, pre);
    if (pre) {
      PH.canAct = false; drawFaces(u, pk);
      const ik = [v && v[0], C.R, P.ph, pk].join('|');
      if (ik !== PH.introKey) { PH.introKey = ik; const r = v ? v[0] : null; setT(u.iroom, C.R > 1 && r != null ? '내 자리: 예선 ' + (r + 1) + '방 · ' + LANDS[S4.ROOM_LAND[r % 6]][0] : C.R === 1 ? (C.pr || !C.F ? '한 방에서 마지막까지 살아남기!' : '') : '방을 나누는 중…'); setT(u.inote, C.R > 1 ? '예선 ' + C.R + '개 방 · 2분 → 결승 ' + C.F + '명 · 개인전' : '시간이 끝나면 살아남은 친구 → 처치 → 수집 순'); }
      setT(u.icount, P.ph === 'count' ? String(Math.max(1, Math.ceil((P.t - Net.now()) / 1000))) : '');
      show(u.quiz, false); show(u.rooms, false);
      setT(u.hud[0], ''); setT(u.hud[1], '곧 시작'); setT(u.hud[2], ''); sendInput(o, false, now);
      return;
    }
    const view = v ? v[0] : 0, fl = v ? v[1] : 0, final = C.ph === 2;
    ensureSub(view); useRaw(now);
    const V = PH.V;
    const meI = V ? V.P.findIndex(q => q.id === uid && !q.ph) : -1, sp = meI >= 0 ? V.P[meI] : null;
    const playing = P.ph === 'play' && !P.paused && (C.ph === 1 || C.ph === 2) && !!sp && !sp.dead && !V.gate && !V.waiting && V.t >= 0 && view !== C.R;
    PH.canAct = playing; if (!playing && (PH.sd >= 0 || PH.kd.length) && u.padReset) { u.padReset(); PH.kd = []; }   // v5.0.3 누른 채 탈락·멈춤 → 방향을 지운다(부활하자마자 저절로 걷지 않게)
    const kd = PH.kd.length ? KEYS[PH.kd[PH.kd.length - 1]] : -1; PH.d = PH.sd >= 0 ? PH.sd : kd;
    // ── 탈락·부활 알림
    const dead = !!(fl & 1); if (PH.wasDead !== null && dead !== PH.wasDead) { if (dead) { toast(fl & 2 ? '💥 탈락! 부활 퀴즈 5문제에 도전해요' : '💥 탈락! 친구들을 응원해요'); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); if (fl & 2) PH.quiz = true; } else { toast('✨ 부활! 3초 무적'); PH.quiz = false; } } PH.wasDead = dead;
    if (!(fl & 2)) PH.quiz = false;
    if (PH.ans && v && (v[3] !== PH.ans.k || (!(v[5] > 0) && now - PH.ans.at > 3000))) { PH.ans = null; PH.qkSeen = -1; }   // 다음 문제가 오거나, 3초 넘게 답이 없으면 다시 누를 수 있게
    if (PH.w && C.ph !== 1) PH.w = null;
    // ── 내 캐릭터 미리 움직이기 → 보내기
    let L = null; if (sp) L = predict(V, sp, dt, playing);
    sendInput(o, playing, now);
    // ── 화면 글자(원본 cupHud)
    const watch = !playing, rt = V ? V.t + (V.t >= 0 && !V.closed ? Math.min(0.3, (now - V.rt) / 1000) : 0) : 0;
    show(u.ctrl, !watch); show(u.watch, watch);
    const dur = C.pr ? 60 : 120, left = final ? (V && V.final ? (V.t < 0 ? 120 : 120 - rt) : 120) : dur - (V ? V.e + Math.min(0.3, (now - (V.rt || now)) / 1000) : 0);
    setT(u.hud[0], final && V && V.t < 0 ? '곧 결승' : clock(left));
    setT(u.hud[1], (final ? '🏆 결승' : view === C.R ? '🌀 대기실' : C.R > 1 ? '예선 ' + (view + 1) + '방' : '팡팡 아일랜드') + ' · ' + (C.n ? C.n[final ? C.R + 1 : view] || 0 : 0) + '명');
    if (sp && !watch) { const mine = V.B.filter(b => b.i === sp.i).length; setT(u.hud[2], '💣' + (sp.b - mine) + '/' + sp.b + ' 🔥' + (sp.f + (rt >= 80 ? 2 : 0)) + ' 👟' + (sp.v + (sp.m === 8 ? 1 : 0)) + (sp.cross ? ' ✖' + sp.cross : '')); u.thr.style.opacity = sp.glove ? 1 : 0.48; setT(u.remote, '시한 ' + sp.r); setT(u.fire, '폭파 ' + V.B.filter(b => b.r && b.i === sp.i).length); }
    else setT(u.hud[2], (final ? '남은 시간' : '결승까지') + ' ⏳');
    const land = V ? LANDS[V.id] : LANDS[0];
    setT(u.feed, V && V.msg ? V.msg : land[0] + ' · ' + (final ? '자기장 없음' : V && V.waiting ? '2분에 최종 ' + (C.F || 5) + '명 선발' : V && V.closed ? '워프 종료 · 부활 가능' : V && V.gate ? '워프 개방' : land[1]));
    if (watch) {
      if (PH.focus < 0 || !V || !V.P[PH.focus] || V.P[PH.focus].dead || V.P[PH.focus].ph) { const f = V && V.P.find(q => !q.dead && !q.ph); PH.focus = f ? f.i : -1; }
      const fq = V && PH.focus >= 0 ? V.P[PH.focus] : null;
      setT(u.wtxt, (fl & 4 && !final ? '🌀 결승 후보 · 선발 대기' : final && !(fl & 16) ? '결승 관전' : fl & 2 ? '탈락 · 5문제 정답으로 부활' : P.paused ? '잠깐 멈춤' : dead ? '관전 중' : '곧 시작') + (fq ? ' · 👁 ' + fq.n : ''));
      show(u.qbtn, !!(fl & 2)); setT(u.qbtn, '부활 퀴즈 ' + (v ? v[2] : 0) + '/5'); show(u.look, C.ph === 1); show(u.next, !!fq);
    }
    // ── 퀴즈 · 방 고르기 창
    show(u.quiz, PH.quiz && !!(fl & 2)); if (PH.quiz && fl & 2) quizView(u, v);
    show(u.rooms, PH.rooms && C.ph === 1); if (PH.rooms && C.ph === 1) roomsView(u, C, uid);
    if (PH.quiz && fl & 2) return;   // 퀴즈를 푸는 동안은 지도를 그리지 않는다(싼 폰도 가볍게)
    // ── 지도(원본 1040×1200)
    const bw = u.mapbox.clientWidth, bh = u.mapbox.clientHeight; if (bw < 20 || bh < 20) return;
    const cw = Math.min(bw - 4, (bh - 4) * 1040 / 1200), chh = cw * 1200 / 1040, dpr = Math.min(1.5, devicePixelRatio || 1), pw = Math.round(Math.min(cw * dpr, 780)), ph = Math.round(pw * 1200 / 1040);
    if (u.cv.width !== pw || u.cv.height !== ph) { u.cv.width = pw; u.cv.height = ph; }
    if (u.cv.style.width !== Math.round(cw) + 'px') { u.cv.style.width = Math.round(cw) + 'px'; u.cv.style.height = Math.round(chh) + 'px'; }
    c = u.cv.getContext('2d'); DS = pw / 1040; c.setTransform(DS, 0, 0, DS, 0, 0);
    if (!V) { c.fillStyle = '#152047'; c.fillRect(0, 0, 1040, 1200); tx('불러오는 중…', 520, 600, 60, '#b5d6ff'); return; }
    if (L && sp) { sp.x = L.x; sp.y = L.y; sp.walk = L.walk; sp.d = L.d; }
    const focus = playing ? meI : PH.focus;
    const smk = 1 - Math.exp(-Math.min(0.1, dt) * 12), SM = PH.sm || (PH.sm = {});   // v4.6.1 친구들은 받은 위치 사이를 부드럽게
    const xy = q => { if (q.i === meI && playing) return q; const s = SM[q.i]; if (!s || abs(s.x - q.x) + abs(s.y - q.y) > 1.5) { SM[q.i] = { x: q.x, y: q.y }; return q; } s.x += (q.x - s.x) * smk; s.y += (q.y - s.y) * smk; return s; };
    drawRoom(V, { xy, t: rt, focus, me: meI, names: true, qual: C.ph === 1, F: C.F, gz: V.gate ? clamp((now - (PH.gateAt || (PH.gateAt = now))) / 1450, 0, 1) : null });
    if (!V.gate) PH.gateAt = 0;
  }

  /* ═════════ ⑤ 페스티벌에 등록 ═════════ */
  JOYDEF.pang = {
    own: { frame: phoneFrame, off: phoneOff },   // 폰 화면을 이 파일이 직접 그린다
    off: tvOff, resultDraw, net, bgm: null,     // bgm: null → 페스티벌 배경음악 대신 원본 멜로디
    view: 0, bg: '#0d1635',
    make(ids, o) {
      PG.H = o.H || null; PG.seatVer = -1; PG.moments.length = 0; PG.beat = 0;
      const sim = new S4.Pang(ids, { seed: o.seed, practice: o.practice, info: infoOf });
      PG.sim = sim; PG.ob = new S4.Outbox(sim, () => Net.now()); loadToys();
      return sim;
    },
    unpack(v) { return v || {}; },
    bot() { return { x: 0, y: 0 }; },   // 가상 참가자는 판정 안의 원본 AI가 움직인다
    tick(sim, H, dt) {
      PG.H = H;
      for (const id in sim.people) {
        const p = sim.people[id]; if (p.id !== id) p.id = id;   // 다른 폰으로 다시 들어와 이름표를 옮긴 친구
        if (p.ai0) continue; const pl = H.S.players[id];
        const off = !pl || pl.on === false, AW = PG.awayAt || (PG.awayAt = {});   // v4.6.1 잠깐 끊긴 것(화면 꺼짐·와이파이)은 8초 기다린다
        if (!off) delete AW[id]; else if (!AW[id]) AW[id] = performance.now();
        sim.setAI(id, off && performance.now() - AW[id] > 8000);   // 8초 넘게 꺼지면 제자리에 멈춤, 돌아오면 다시 직접
      }
      melody(H);
    },
    cmd(sim, m, H) {
      if (sim !== PG.sim) return false;
      if (m.t === 'pgswap') { if (sim.swap(m.a, m.b)) { PG.seatVer = -1; } return true; }
      if (m.t === 'pgfast') { sim.fast = !sim.fast; if (H && H.priv) H.priv(seatInfo(sim)); return true; }
      if (m.t === 'pggift') {   // 원본 교사 모드 「전원 선물」: 살아 있는 모두에게 같은 아이템
        const i = rand(9), list = sim.round === 1 ? sim.rooms : sim.round === 2 ? [sim.fin] : [];
        list.forEach(g => { S4.living(g).forEach(p => { if (!p.ph) g.get(p, i); }); g.say('전체 지급 ' + ICONS[i]); }); return true;
      }
      return false;
    },
    fx(e, H) {
      const now = performance.now(), g = PG.sim;
      if (e.t === 'boom') { if (now - PG.fx.boom > 90) { PG.fx.boom = now; H.sweep(123, 52, 0.34, 'sawtooth'); } }
      else if (e.t === 'pick') { if (now - PG.fx.pick > 70) { PG.fx.pick = now; H.sweep(990, 416, 0.09, 'sine'); } }
      else if (e.t === 'die') { H.stat(e.id, 'pangout'); if (e.by) H.stat(e.by, 'pangkill'); }
      else if (e.t === 'gate') { const p = g && g.people[e.id]; if (p) PG.moments.push({ r: e.r, id: e.id, n: p.n, s: p.s, t0: now, single: g.single }); [523, 659, 784, 1046].forEach((f, k) => setTimeout(() => H.beep(f, 0.14, 'triangle'), k * 110)); }
      else if (e.t === 'warp') H.sweep(300, 1200, 0.5, 'triangle');
      else if (e.t === 'revive') { H.stat(e.id, 'pangrv'); H.beep(660, 0.12, 'triangle'); }
      else if (e.t === 'final') { (e.ids || []).forEach(id => H.stat(id, 'pangfin')); [392, 523, 659, 784].forEach((f, k) => setTimeout(() => H.beep(f, 0.18, 'square'), k * 140)); }
    },
    result(sim, ctx) {
      const rk = sim.ranking(), fin = sim.fin ? sim.fin.P.slice().sort(S4.byPlace) : null;
      const all = Object.keys(sim.qual || sim.people).map(id => (sim.qual || sim.people)[id]).filter(p => !p.ai0);
      const best = k => { const a = all.slice().sort((p, q) => q[k] - p[k])[0]; return a && a[k] > 0 ? a.n : ''; };
      if (ctx) rk.forEach(o => ctx.tell(o.id, { k: 'res', rank: o.rank, v: (o.fin ? '결승 · ' : '') + '💥' + o.kills + '킬 · 수집 ' + o.loot + (o.rv ? ' · 퀴즈 부활' : ''), unit: '' }));
      const top = (fin || []).map(p => ({ n: p.n, s: p.s, k: p.kills, l: p.loot, alive: !p.dead }));
      return {
        type: 'pang', title: '팡팡팡', practice: !!sim.practice, F: sim.F, win: rk[0] ? rk[0].n : '',
        fin: fin ? top : null, top: fin ? null : rk.slice(0, 6).map(o => ({ n: o.n, s: o.s, k: o.kills, l: o.loot, alive: o.alive })),
        qual: (sim.ranked || []).slice(0, 10).map(o => ({ n: o.n, k: o.k, l: o.l, first: o.first })),
        awards: { boom: best('kills'), loot: best('loot'), dodge: best('dodge'), quiz: all.filter(p => p.used).length },
        rows: rk.slice(0, 10).map(o => ({ id: o.id, rank: o.rank, v: (o.fin ? '결승 · ' : '') + '💥' + o.kills + '킬 · 수집 ' + o.loot }))
      };
    },
    draw: tvDraw,
    status() { return ['', '', '']; },
    letter(st) { const L = []; if (st.pangkill) L.push('팡팡 아일랜드에서 ' + st.pangkill + '번 💥 폭파에 성공한 너,'); if (st.pangfin) L.push('워프컵 결승까지 오른 너,'); if (st.pangrv) L.push('부활 퀴즈를 풀고 다시 일어난 너,'); return L; }
  };
  return { PG, PH, drawRoom, sprite, loadToys, get toys() { return toys; } };
})();
