/* v4.7 ── 28 🐟 붕어빵 타이쿤(붕어빵 골목). 실시간 대결이 아니다: 각자 폰에서 한 판(3분) 장사하고, 끝나면 교실 화면이 번 돈 순위를 발표한다.
   규칙은 js/sim5.js `Sim5.Bung`(숫자는 BUNG · BUNG_LV), 교실 화면 쪽 흐름은 js/mine.js `soloDef`, 폰 화면은 여기 `ASKX.bung`, 모양은 css/style.css 「v4.7 붕어빵」.
   하트가 다 떨어져 가게 문을 닫아도 시간이 남으면 다시 열 수 있고, 가장 많이 번 판만 점수가 된다. */
const BUNG_COOK = [[251, 246, 234], [243, 208, 138], [226, 160, 63], [182, 111, 40], [42, 32, 25]];
function bungCol(k) { k = Math.max(0, Math.min(1, k)) * (BUNG_COOK.length - 1); const i = Math.min(BUNG_COOK.length - 2, k | 0), f = k - i, a = BUNG_COOK[i], b = BUNG_COOK[i + 1]; return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)})`; }
/* 붕어빵 하나(머리가 왼쪽, 꼬리가 오른쪽). w = 전체 길이. plain이면 무늬 없이 모양만(빈 틀) */
function bungFish(c, cx, cy, w, fill, line, plain) {
  c.beginPath(); c.ellipse(cx - w * 0.1, cy, w * 0.38, w * 0.235, 0, 0.42, Math.PI * 2 - 0.42);
  c.lineTo(cx + w * 0.5, cy - w * 0.24); c.quadraticCurveTo(cx + w * 0.4, cy, cx + w * 0.5, cy + w * 0.24); c.closePath();
  c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = Math.max(1.5, w * 0.03); c.strokeStyle = line; c.lineJoin = 'round'; c.stroke(); }
  if (plain) return;
  c.strokeStyle = line || 'rgba(0,0,0,.25)'; c.lineWidth = Math.max(1, w * 0.02); c.globalAlpha = 0.55;
  c.beginPath(); c.arc(cx - w * 0.36, cy, w * 0.16, -1.05, 1.05); c.stroke();
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2 + (r % 2); k++) { c.beginPath(); c.arc(cx - w * 0.1 + r * w * 0.11, cy - w * 0.08 + k * w * 0.11 - (r % 2) * w * 0.05, w * 0.06, -1.2, 1.2); c.stroke(); }
  c.beginPath(); c.moveTo(cx + w * 0.33, cy - w * 0.08); c.lineTo(cx + w * 0.45, cy - w * 0.15); c.moveTo(cx + w * 0.33, cy + w * 0.08); c.lineTo(cx + w * 0.45, cy + w * 0.15); c.stroke();
  c.globalAlpha = 1; c.fillStyle = line || '#333'; c.beginPath(); c.arc(cx - w * 0.33, cy - w * 0.07, w * 0.028, 0, 7); c.fill();
}
GAMEDEF.bung = soloDef({
  k: 'bung', dur: 180, title: '🐟 붕어빵 타이쿤', resTitle: '붕어빵 가게 번 돈', unit: '원',
  max: g => Sim5.bungMax(g.dur),
  bot(g, b) {
    if (!b.sim || (b.sim.over === 'closed' && (b.wait -= 0.25) <= 0 && g.left > 20)) { b.sim = new Sim5.Bung(g.lv, 1 + ((Math.random() * 1e6) | 0), g.left); b.p++; b.wait = 4; b.sold0 = b.x; }
    const s = b.sim; if (s.over) return;
    Sim5.bungAI(s, b.sk); s.step(0.25); s.left = g.left; s.takeEvents();
    if (s.earned > b.best) b.best = s.earned; b.x = (b.sold0 || 0) + s.sold;
  },
  draw(c, S, g) {
    const P = S.pub, sg = P.sg || {}, t = S.t;
    const sk = c.createLinearGradient(0, 0, 0, 900); sk.addColorStop(0, '#14213d'); sk.addColorStop(0.6, '#2b3a67'); sk.addColorStop(1, '#3f4a78'); c.fillStyle = sk; c.fillRect(0, 0, 1600, 900);
    c.fillStyle = '#fff7d6'; c.beginPath(); c.arc(1330, 250, 46, 0, 7); c.fill();
    c.fillStyle = '#22305a'; for (let k = 0; k < 9; k++) { const x = k * 190 - 40, h = 170 + ((k * 73) % 120); c.fillRect(x, 720 - h, 170, h); c.fillStyle = '#ffd97a'; for (let w = 0; w < 6; w++) if ((k * 7 + w * 3) % 4) c.fillRect(x + 22 + (w % 3) * 46, 720 - h + 26 + ((w / 3) | 0) * 56, 26, 30); c.fillStyle = '#22305a'; }
    c.fillStyle = '#eef3fb'; c.fillRect(0, 720, 1600, 180); c.fillStyle = '#d9e2f1'; c.beginPath(); c.ellipse(400, 730, 500, 26, 0, 0, 7); c.ellipse(1250, 735, 460, 22, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 70; k++) { const x = (k * 137.5 + Math.sin(t * 0.7 + k) * 30) % 1600, y = (k * 71 + t * (38 + (k % 5) * 9)) % 900; c.beginPath(); c.arc(x, y, 2 + (k % 3), 0, 7); c.fill(); }
    head(c, P.ph === 'play' ? '각자 폰에서 붕어빵 가게를 열었어요!' : '붕어빵 골목 · 붕어빵 타이쿤', P.ph === 'play' ? '반죽 → 팥 → 뒤집기 → 꺼내기 → 손님에게! · 순위는 끝나고 발표' : null, '#c2410c');
    if (P.ph === 'play' && sg.until) timer(c, 1440, 100, Math.max(0, (sg.until - Net.now()) / 1000), sg.dur || 180);
    lvBadge(c, sg.lv || P.lv, 1580, 205, 24);
    // 포장마차
    const x0 = 110, y0 = 250;
    rr(c, x0 + 30, y0 + 150, 760, 330, 16, '#7a4a2a', INK, 6); rr(c, x0 + 60, y0 + 190, 700, 230, 14, '#39424e', INK, 5);
    for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#ffd400' : '#ff5a5f'; c.beginPath(); c.moveTo(x0 + k * 102.5, y0 + 60); c.lineTo(x0 + (k + 1) * 102.5, y0 + 60); c.lineTo(x0 + (k + 1) * 102.5, y0 + 150); c.arc(x0 + (k + 0.5) * 102.5, y0 + 150, 51.25, 0, Math.PI); c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); }
    rr(c, x0 - 10, y0 + 30, 840, 44, 12, '#b3261e', INK, 5); txt(c, '따끈따끈 우리 반 붕어빵', x0 + 410, y0 + 54, 30, '#fff');
    for (let k = 0; k < 8; k++) { const fx = x0 + 150 + (k % 4) * 172, fy = y0 + 250 + ((k / 4) | 0) * 110, ph = (t * 0.25 + k * 0.13) % 1; bungFish(c, fx, fy, 130, '#262b33', null, true); bungFish(c, fx, fy, 118, bungCol(ph < 0.5 ? ph * 1.3 : 0.65), '#7a4a1c'); if (ph > 0.5) { c.globalAlpha = 0.5 * (1 - (ph - 0.5) * 2); txt(c, '♨', fx + 10, fy - 50 - (ph - 0.5) * 60, 34, '#fff'); c.globalAlpha = 1; } }
    c.fillStyle = INK; c.fillRect(x0 + 60, y0 + 480, 16, 100); c.fillRect(x0 + 744, y0 + 480, 16, 100);
    card(c, 1050, 232, 490, 496, 26, '#fff', 5, 8);
    txt(c, '우리 반 골목 지금', 1295, 282, 38, '#c2410c');
    [['📱', '가게를 연 친구', (sg.a || 0) + '명'], ['🐟', '판 붕어빵', (sg.b || 0) + '개'], ['🏮', '연 가게', (sg.c || 0) + '번']].forEach(([ic, lab, v], k) => { const y = 372 + k * 108; rr(c, 1080, y - 44, 430, 88, 20, '#fff6dc', INK, 3); txt(c, ic, 1124, y, 44); txt(c, lab, 1160, y, 30, '#555', 'left'); txt(c, v, 1490, y, 42, '#222', 'right'); });
    txt(c, `보통 30원 · ✨황금 50원 · 목표 ${Sim5.BUNG_LV[sg.lv || 2].goal}원`, 1295, 690, 24, '#777');
    dressedCrowd(c, S, 835, 'night');
  }
});
GAMES.bung.ready = true;

const BUNG_FACE = ['🧒', '👧', '👦', '👩', '🧑', '👵', '👴', '🧔'];
ASKX.bung = function (root, a, env) {
  let L = SOLO_LIVE[a.key];
  if (L && L.root === root && L.cv.isConnected) return;
  const B = Sim5.BUNG, cf = Sim5.BUNG_LV[a.lv] || Sim5.BUNG_LV[2], base = (a.seed || 1) + uidSeed(env.me);
  SOLO_LIVE = {}; L = SOLO_LIVE[a.key] = { root, best: soloKeep(a.key, env.me), plays: 0, sold0: 0, sim: null, sentSig: '', sentAt: 0, fin: false };
  document.body.classList.add('askfull'); root.className = 'ask full bung';
  const cv = el('canvas', { class: 'bgcv' }), c = cv.getContext('2d'); L.cv = cv;
  const eMoney = el('b'), eBar = el('i'), eEarn = el('span'), eTime = el('b'), eRing = el('div', { class: 'bgring' }, [eTime]), eHeart = el('div', { class: 'bghearts' });
  const top = el('div', { class: 'bgtop' }, [el('div', { class: 'bgico', text: '🐟' }),
    el('div', { class: 'bginfo' }, [el('div', { class: 'l1', text: `한 판 도전 · 난이도 ${LVNAME[a.lv] || '중'}` }), el('div', { class: 'l2' }, [el('em', { text: '●' }), eMoney]), el('div', { class: 'bgbar' }, [eBar]), el('div', { class: 'l3' }, [eEarn])]),
    el('div', { class: 'bgclock' }, [eRing, eHeart])]);
  const custBox = el('div', { class: 'bgcust' }), fill = el('i'), fireLab = el('div', { class: 'bgfl' });
  const fire = el('div', { class: 'bgfire' }, [el('div', { class: 'flame', text: '🔥' }), el('div', { class: 'tube' }, [fill, el('u', { style: `bottom:${B.lo}%` }), el('u', { style: `bottom:${B.hi}%` })]), fireLab]);
  const hint = el('div', { class: 'bghint' });
  const sN = el('b'), sG = el('span'), badge = el('em', { class: 'hidden' });
  const bFire = el('button', { class: 'bf' }, [el('span', { text: '🔥' }), el('b', { text: '불 지피기' })]), bStock = el('div', { class: 'bs' }, [sN, sG]), bServe = el('button', { class: 'bv' }, [el('b', { text: '손님에게' }), el('span', { text: '▶' }), badge]);
  const oBig = el('div', { class: 'big' }), oSub = el('div', { class: 'sub' }), oBtn = el('button', { class: 'b pri', text: '가게 다시 열기' }), over = el('div', { class: 'sover hidden' }, [oBig, oSub, oBtn]);
  /* v5.0.5 손님 화면: 「손님에게 ▶」를 누르면 열린다. 손님을 누를 때마다 붕어빵을 하나씩 건넨다. 불판은 뒤에서 계속 구워진다(할 일이 생기면 위 단추에 표시) */
  const sBack = el('button', { class: 'sbk' }), sTray = el('div', { class: 'stray' }), sHint = el('div', { class: 'shint' }), sGrid = el('div', { class: 'sgrid' }), s3 = el('div', { class: 's3d hidden' }), s3b = el('div', { class: 's3b' }), bub = {}, slots = [null, null, null, null, null, null];
  const sell = el('div', { class: 'bgsell' }, [sBack, sHint, sGrid, s3, sTray]);
  BUNG3D.load().then(W => { if (W && !W.warmed) { W.warmed = true; try { W.warm(); } catch (e) { console.warn(e); } } });   // 게임이 시작될 때 미리 받아 둔다(약 0.8MB)
  const cards = slots.map((_, k) => { const f = el('span', { class: 'sf' }), o = el('div', { class: 'so' }), p = el('i'), b = el('button', { class: 'scard' }, [o, f, el('div', { class: 'spt' }, [p])]); b.addEventListener('pointerdown', e => { e.preventDefault(); hand(k); }); sGrid.append(b); return { b, f, o, p, sig: '' }; });
  let sayS = null, closeAt = 0; const openSell = v => { closeAt = 0; root.classList.toggle('selling', v); L.sell = v; sayS = null; };
  // 3D 손님: 손님을 누르거나, 쟁반의 붕어빵을 끌어다 손님에게 놓는다
  let use3 = false, dragP = null; const pt = e => { const r = s3.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const give3 = id => { const q = L.sim.cust.find(o => o.id === id), r = L.sim.give(id); if (!r) { BUNG3D.W.release(); return; } if (r === 'none') { BUNG3D.W.release(); noFish(); return; } BUNG3D.W.give(id, r, (q.got || 1) - 1); after(r, bub[id] && bub[id].b); };
  s3.addEventListener('pointerdown', e => { e.preventDefault(); if (lock || !use3) return; const W = BUNG3D.W, [x, y] = pt(e); if (W.onTray(x, y)) { if (!(L.sim.stock + L.sim.gold)) return noFish(); dragP = e.pointerId; try { s3.setPointerCapture(dragP); } catch (err) { } W.grab(x, y, L.sim.gold > 0); return; } const id = W.hit(x, y); if (id != null) give3(id); });
  s3.addEventListener('pointermove', e => { if (dragP === e.pointerId && use3) BUNG3D.W.move(...pt(e)); });
  const dropP = e => { if (dragP !== e.pointerId) return; dragP = null; if (!use3) return; const id = e.type === 'pointerup' && !lock ? BUNG3D.W.hit(...pt(e)) : null; if (id != null) give3(id); else BUNG3D.W.release(); };
  s3.addEventListener('pointerup', dropP); s3.addEventListener('pointercancel', dropP);
  const noFish = () => { sayS = { t: '건넬 붕어빵이 없어요! 불판에서 더 구워요', until: performance.now() + 1600 }; if (navigator.vibrate) navigator.vibrate(30); };
  const after = (r, at) => {
    if (at) { const f = el('em', { class: 'sfly', text: `+${r.v}원` + (r.g ? ' ✨' : '') + (r.tip ? ' 팁!' : '') }), o = el('div', { class: 's3f', style: `left:${at.style.left};top:${at.style.top}` }, [f]); s3b.append(o); setTimeout(() => o.remove(), 800); }
    if (navigator.vibrate) navigator.vibrate(r.done ? [20, 30, 30] : 14);
    if (!L.sim.cust.length || !(L.sim.stock + L.sim.gold)) closeAt = performance.now() + 1300;   // 다 팔았거나 붕어빵이 떨어지면 저절로 불판으로
  };
  const hand = k => {   // 3D를 못 쓰는 폰: 그림 카드
    if (lock || slots[k] == null) return; const r = L.sim.give(slots[k]); if (!r) return;
    if (r === 'none') return noFish();
    const C = cards[k], fly = el('em', { class: 'sfly', text: `+${r.v}원` + (r.g ? ' ✨' : '') + (r.tip ? ' 팁!' : '') }); C.b.append(fly); setTimeout(() => fly.remove(), 800);
    C.b.classList.remove('hit'); void C.b.offsetWidth; C.b.classList.add('hit');
    if (r.done) { C.bye = performance.now() + 550; C.o.textContent = r.tip ? '최고! 💛' : '고마워요!'; C.f.textContent = '😋'; }
    after(r, null);
  };
  sBack.addEventListener('pointerdown', e => { e.preventDefault(); openSell(false); });
  root.classList.remove('selling');
  root.replaceChildren(top, sell, custBox, el('div', { class: 'bgmain' }, [fire, el('div', { class: 'bggrill' }, [cv])]), hint, el('div', { class: 'bgbtns' }, [bFire, bStock, bServe]), over);
  let flash = null, pops = [], geo = null, lock = false, shownLeft = a.dur, last = performance.now();
  const say = (t, ms) => { flash = { t, until: performance.now() + (ms || 1600) }; };
  const pop = (i, text, col) => { if (geo) pops.push({ x: geo.x0 + (i % 3 + 0.5) * geo.cw, y: geo.y0 + (((i / 3) | 0) + 0.45) * geo.ch, text, col: col || '#fff', t: performance.now() }); };
  const fresh = () => { const T = soloLeft(env, a); if (L.sim) L.sold0 += L.sim.sold; L.sim = new Sim5.Bung(a.lv, base + L.plays * 101 + 1, T.left); L.plays++; over.classList.add('hidden'); slots.fill(null); if (BUNG3D.W) BUNG3D.W.clear(); openSell(false); };
  oBtn.onclick = () => { if (!L.fin) fresh(); };
  fresh();
  const report = force => {
    const s = L.sim; if (s.earned > L.best) { L.best = s.earned; soloKeep(a.key, env.me, L.best); }
    const sold = L.sold0 + s.sold, sig = L.best + '|' + sold + '|' + L.plays, now = performance.now();
    if (sig === L.sentSig || (!force && now - L.sentAt < 3000)) return;
    L.sentSig = sig; L.sentAt = now; env.send({ k: 'sc', s: L.best, c: s.earned, x: sold, p: L.plays });
  };
  bFire.onpointerdown = e => { e.preventDefault(); if (lock) return; L.sim.stoke(); bFire.classList.remove('hit'); void bFire.offsetWidth; bFire.classList.add('hit'); if (navigator.vibrate) navigator.vibrate(10); };
  bServe.onpointerdown = e => { e.preventDefault(); if (lock) return; if (!L.sim.cust.length) return say('아직 손님이 없어요. 곧 와요!'); if (!(L.sim.stock + L.sim.gold)) { say('건넬 붕어빵이 없어요! 더 구워요'); if (navigator.vibrate) navigator.vibrate(30); return; } openSell(true); };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (lock || !geo) return;
    const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - geo.x0) / geo.cw), y = Math.floor((e.clientY - r.top - geo.y0) / geo.ch); if (x < 0 || y < 0 || x > 2 || y > 4) return;
    const i = y * 3 + x, res = L.sim.tap(i);
    if (res === 'poor') { say('돈이 모자라요! 먼저 붕어빵을 팔아요'); return; }
    if (res === 'batter') pop(i, `-${B.batter}원`, '#ffd6d6'); else if (res === 'bean') pop(i, '팥 쏙!', '#ffd0d0'); else if (res === 'flip') pop(i, '휙!', '#fff'); else if (res === 'take') pop(i, '+1개', '#fff'); else if (res === 'gold') pop(i, '✨황금!', '#ffe066'); else if (res === 'trash') pop(i, '버렸어요', '#bbb');
    if (res && res !== 'wait' && navigator.vibrate) navigator.vibrate(res === 'gold' ? [20, 20, 40] : 12);
  });
  const custEl = {};
  const TAG = ['', '팥 넣기!', '', '뒤집기!', '', '꺼내기!', '탔어요'];
  (function loop(now) {
    if (!cv.isConnected) { if (SOLO_LIVE[a.key] === L) delete SOLO_LIVE[a.key]; return; }
    const dt = Math.min(0.25, (now - last) / 1000) || 0; last = now;
    const T = soloLeft(env, a), s = L.sim, ended = T.closed || T.left <= 0;
    if (!T.paused) shownLeft = T.left;
    lock = T.paused || ended || !!s.over;
    if (!s.over && !T.paused) { if (ended) { s.left = 0; s.over = 'time'; } else { s.step(dt); if (!s.over) s.left = T.left; } }
    s.takeEvents().forEach(e => {
      if (e.t === 'sell') { say(`+${e.v}원` + (e.g ? ' ✨' : '') + (e.tip ? ' · 빨라서 팁!' : ''), 1300); if (navigator.vibrate) navigator.vibrate(18); }
      else if (e.t === 'leave') { say('손님이 그냥 갔어요 💔'); eHeart.classList.remove('hit'); void eHeart.offsetWidth; eHeart.classList.add('hit'); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); }
      else if (e.t === 'burn') pop(e.i, '탔어요!', '#ff8a8a');
      else if (e.t === 'loan') say(`옆 가게가 ${e.v}원을 빌려줬어요`, 2200);
    });
    if ((s.over || ended) && !L.done1) { L.done1 = s; report(true); } if (!s.over) L.done1 = null;
    if (ended && !L.fin) { L.fin = true; report(true); }
    report(false);
    // 위쪽 정보
    const set = (e, v) => { v = String(v); if (e.textContent !== v) e.textContent = v; };
    set(eMoney, s.money + '원'); set(eEarn, `오늘 번 돈 ${s.earned} / ${cf.goal}원`); eBar.style.width = Math.min(100, s.earned / cf.goal * 100) + '%'; eBar.classList.toggle('ok', s.earned >= cf.goal);
    set(eTime, T.paused ? '⏸' : Math.ceil(shownLeft)); eRing.style.setProperty('--p', Math.max(0, Math.min(1, shownLeft / a.dur)) * 360 + 'deg');
    set(eHeart, '♥'.repeat(s.hearts) + '♡'.repeat(Math.max(0, B.hearts - s.hearts)));
    // 손님
    const sig = s.cust.map(q => q.id + ':' + (q.got || 0)).join(',');
    if (sig !== L.csig) { L.csig = sig; for (const k in custEl) delete custEl[k]; custBox.replaceChildren(...s.cust.map(q => { const ring = el('div', { class: 'cu' }, [el('span', { text: BUNG_FACE[q.f % 8] }), el('b', { text: '×' + (q.n - (q.got || 0)) })]); custEl[q.id] = ring; return ring; })); if (!s.cust.length) custBox.append(el('div', { class: 'cuwait', text: '손님을 기다리는 중…' })); }
    s.cust.forEach(q => { const e = custEl[q.id]; if (e) { const k = Math.max(0, q.t / q.T); e.style.setProperty('--p', k * 360 + 'deg'); e.style.setProperty('--c', k > 0.5 ? '#35c76a' : k > 0.25 ? '#f5a301' : '#e63946'); } });
    // 불
    const z = s.zone(); fill.style.height = s.fire + '%'; fire.className = 'bgfire' + (z < 0 ? ' low' : z > 0 ? ' high' : ''); set(fireLab, z < 0 ? '불이 약해요' : z > 0 ? '너무 세요!' : '불 좋아');
    set(sN, (s.stock + s.gold) + '개'); set(sG, '✨ 황금 ' + s.gold); set(badge, s.cust.length); badge.classList.toggle('hidden', !s.cust.length); bServe.classList.toggle('go', s.cust.length > 0 && s.stock + s.gold > 0);
    // 손님 화면(자리 6칸 고정: 누르려는 순간 옆 손님으로 밀리지 않게)
    if (L.sell) {
      if (lock && !T.paused) openSell(false); else if (closeAt && now > closeAt) { closeAt = 0; if (!s.cust.length || !(s.stock + s.gold)) openSell(false); }
      if (BUNG3D.ok !== use3) { use3 = BUNG3D.ok; s3.classList.toggle('hidden', !use3); sGrid.classList.toggle('hidden', use3); dragP = null; }
      if (use3) {
        const W = BUNG3D.W; if (W.cv.parentElement !== s3) { W.clear(); s3.replaceChildren(W.cv, s3b); }
        const P3 = W.frame({ cust: s.cust, stock: s.stock, gold: s.gold, paused: T.paused });
        for (const id in bub) if (!P3 || !P3[id]) { bub[id].b.remove(); delete bub[id]; }
        s.cust.forEach(q => { const p = P3 && P3[q.id]; if (!p) return; let B2 = bub[q.id];
          if (!B2) { B2 = bub[q.id] = { b: el('div', { class: 's3u' }), i: el('i'), o: el('div', { class: 'so' }), sig: -1 }; B2.b.append(B2.o, el('div', { class: 'spt' }, [B2.i])); s3b.append(B2.b); }
          if (B2.sig !== (q.got || 0)) { B2.sig = q.got || 0; B2.o.replaceChildren(...Array.from({ length: q.n }, (_, i) => el('u', { class: i < B2.sig ? 'on' : '', text: '🐟' }))); }
          B2.b.style.left = Math.round(Math.max(34, Math.min(s3.clientWidth - 34, p[0]))) + 'px'; B2.b.style.top = Math.round(p[1]) + 'px'; B2.b.classList.toggle('back', !p[2]); const r = Math.max(0, q.t / q.T); B2.i.style.width = r * 100 + '%'; B2.i.style.background = r > 0.5 ? '#35c76a' : r > 0.25 ? '#f5a301' : '#e63946'; B2.b.classList.toggle('hurry', r <= 0.25); });
      }
      cards.forEach((C, k) => { if (slots[k] != null && !s.cust.some(q => q.id === slots[k]) && !(C.bye && now < C.bye)) { slots[k] = null; C.bye = 0; } });
      s.cust.forEach(q => { if (slots.indexOf(q.id) < 0) { const k = slots.indexOf(null); if (k >= 0) { slots[k] = q.id; cards[k].sig = ''; } } });
      cards.forEach((C, k) => {
        const q = slots[k] == null ? null : s.cust.find(o => o.id === slots[k]), g2 = q ? q.id + ':' + (q.got || 0) : slots[k] == null ? 'x' : C.sig;
        if (g2 !== C.sig) { C.sig = g2; C.b.classList.toggle('empty', !q); C.f.textContent = q ? BUNG_FACE[q.f % 8] : ''; C.o.replaceChildren(...(q ? Array.from({ length: q.n }, (_, i) => el('u', { class: i < (q.got || 0) ? 'on' : '', text: '🐟' })) : [])); }
        if (q) { const r = Math.max(0, q.t / q.T); C.p.style.width = r * 100 + '%'; C.p.style.background = r > 0.5 ? '#35c76a' : r > 0.25 ? '#f5a301' : '#e63946'; C.b.classList.toggle('hurry', r <= 0.25); } else C.p.style.width = '0';
      });
      const todo = s.molds.filter(m => m.s === 3 || m.s === 5).length;
      set(sBack, z < 0 ? '◀ 불판으로 · 🔥 불이 약해요!' : todo ? `◀ 불판으로 · 🐟 ${todo}개가 기다려요!` : '◀ 불판으로'); sBack.classList.toggle('warn', z < 0 || todo > 0);
      set(sTray, `내 붕어빵 🐟 ${s.stock + s.gold}개` + (s.gold ? ` (✨황금 ${s.gold})` : ''));
      set(sHint, sayS && now < sayS.until ? sayS.t : !(s.stock + s.gold) ? '붕어빵이 다 떨어졌어요! 불판으로 가요' : s.cust.length ? (use3 ? '손님을 누르거나 붕어빵을 끌어서 건네주세요!' : '손님을 눌러서 붕어빵을 하나씩 건네주세요!') : '손님을 기다리는 중…');
    }
    // 도움말
    let h = '';
    if (flash && now < flash.until) h = flash.t;
    else if (z < 0) h = '불이 약해요! 🔥 불 지피기를 눌러요';
    else if (z > 0) h = '불이 너무 세요! 금방 타요 · 잠깐 기다려요';
    else if (s.molds.some(m => m.s === 6)) h = '탄 붕어빵은 눌러서 버려요';
    else if (s.molds.some(m => m.s === 5)) h = '다 익었어요! 눌러서 꺼내요 (빨리 꺼내면 ✨황금)';
    else if (s.molds.some(m => m.s === 3)) h = '노릇노릇! 눌러서 뒤집어요';
    else if (s.cust.length && s.stock + s.gold) h = '손님에게 ▶ 를 눌러 직접 건네줘요';
    else if (s.molds.some(m => m.s === 1)) h = '반죽을 한 번 더 눌러 팥을 넣어요';
    else if (s.molds.some(m => m.s === 0)) h = `빈 틀을 눌러 반죽을 부어요 (${B.batter}원)`;
    else h = '익을 때까지 불을 지켜요';
    set(hint, h);
    // 불판
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (W && H) {
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const pad = 8, cw = (W - pad * 2) / 3, ch = (H - pad * 2) / 5, fw = Math.min(cw * 0.86, ch * 1.5); geo = { x0: pad, y0: pad, cw, ch };
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5d6875'); gr.addColorStop(0.7, '#454d58'); gr.addColorStop(1, z > 0 ? '#8a3a22' : z < 0 ? '#3a3f47' : '#6a4630'); rr(c, 1.5, 1.5, W - 3, H - 3, 14, gr, '#20242a', 3);
      s.molds.forEach((m, i) => {
        const cx = pad + (i % 3 + 0.5) * cw, cy = pad + (((i / 3) | 0) + 0.56) * ch;
        bungFish(c, cx, cy, fw * 1.06, '#252a31', '#1a1d22', true);
        if (m.s >= 1) {
          const k = m.s === 1 ? 0 : m.s === 2 ? m.p * 0.12 : m.s === 3 ? 0.12 : m.s === 4 ? (m.good ? 0.5 : 0.68) + m.p * 0.08 : m.s === 5 ? (m.good ? 0.58 : 0.74) + (m.o / B.doneWin) * 0.2 : 1;
          const wob = (m.s === 3 || m.s === 5) ? Math.sin(now / 90 + i) * 1.2 : 0;
          bungFish(c, cx + wob, cy, fw, bungCol(k), m.s === 6 ? '#000' : k < 0.2 ? '#b9b2a2' : '#7a4a1c');
          if (m.s === 2) { c.fillStyle = `rgba(122,31,31,${0.85 - m.p * 0.6})`; c.beginPath(); c.ellipse(cx - fw * 0.1, cy, fw * 0.17, fw * 0.09, 0, 0, 7); c.fill(); }
          if (m.s === 5 && m.good && m.o <= B.goldWin) { c.globalAlpha = 0.6 + Math.sin(now / 120) * 0.4; txt(c, '✨', cx + fw * 0.34, cy - fw * 0.2, fw * 0.24); c.globalAlpha = 1; }
          if (m.s === 6) { c.globalAlpha = 0.6; txt(c, '💨', cx, cy - fw * 0.28 - (now / 40 % 10), fw * 0.22); c.globalAlpha = 1; }
          // 익는 정도 막대
          const bw = fw * 0.7, bx = cx - bw / 2, by = cy + fw * 0.3;
          if (m.s === 2 || m.s === 4) { rr(c, bx, by, bw, 5, 3, 'rgba(0,0,0,.45)'); rr(c, bx, by, Math.max(4, bw * m.p), 5, 3, '#ffd24a'); }
          else if (m.s === 3 || m.s === 5) { const lim = m.s === 3 ? B.flipWin : B.doneWin, q = 1 - m.o / lim; rr(c, bx, by, bw, 5, 3, 'rgba(0,0,0,.45)'); rr(c, bx, by, Math.max(4, bw * q), 5, 3, q > 0.5 ? '#35c76a' : '#ff5a4d'); }
          if (TAG[m.s]) { const urgent = m.s === 3 || m.s === 5, ty = cy - fw * 0.33 + (urgent ? Math.sin(now / 130) * 1.5 : 0); pill(c, TAG[m.s], cx, ty, Math.max(10, Math.min(14, cw * 0.11)), m.s === 6 ? '#333' : urgent ? '#e8590c' : '#b3261e', '#fff'); }
        }
      });
      pops = pops.filter(p => now - p.t < 800); pops.forEach(p => { const k = (now - p.t) / 800; c.globalAlpha = 1 - k; txt(c, p.text, p.x, p.y - 14 - k * 26, 17, p.col, 'center', 'rgba(0,0,0,.6)'); c.globalAlpha = 1; });
      if (T.paused) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H); txt(c, '잠깐 멈춤', W / 2, H / 2, 30, '#fff'); }
    }
    const showOver = L.fin || !!s.over;
    if (showOver) {
      const good = s.earned >= cf.goal;
      set(oBig, L.fin ? '⏰ 영업 끝!' : '🏮 가게 문을 닫았어요');
      set(oSub, L.fin ? `가장 많이 번 돈 ${L.best}원${L.best >= cf.goal ? ' · 목표 달성!' : ''} · 큰 화면에서 순위 발표` : `하트를 다 잃었어요 · 이번 판 ${s.earned}원${good ? ' (목표 달성!)' : ''} · 최고 ${L.best}원`);
      oBtn.classList.toggle('hidden', L.fin || T.left < 15);
    }
    over.classList.toggle('hidden', !showOver);
    requestAnimationFrame(loop);
  })(performance.now());
};
