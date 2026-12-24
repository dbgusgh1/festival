/* 학생 폰: 조이스틱과 내 정보만 보여 준다. 판정은 하지 않고 조이스틱 방향만 보낸다. */

/* 포춘쿠키: 세 번 두드리면 휘황찬란하게 깨진다 */
function cookieStage(root, title) {
  return new Promise(done => {
    const cv = el('canvas', { class: 'cookie', width: 720, height: 720 }), hint = el('div', { class: 'big', text: title }), sub = el('div', { class: 'sub', text: '쿠키를 톡톡 두드려요 (0/3)' });
    root.replaceChildren(el('div', { class: 'stage' }, [hint, cv, sub]));
    const c = cv.getContext('2d'); let taps = 0, shake = 0, burst = 0, parts = [], t0 = performance.now(), alive = true;
    cv.addEventListener('pointerdown', () => {
      if (burst) return; taps++; shake = 0.35; sub.textContent = `쿠키를 톡톡 두드려요 (${taps}/3)`;
      if (navigator.vibrate) navigator.vibrate(30);
      if (taps >= 3) { burst = performance.now(); sub.textContent = ''; for (let k = 0; k < 140; k++) { const a = Math.random() * 6.28, v = 300 + Math.random() * 900; parts.push({ x: 360, y: 360, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, h: (Math.random() * 360) | 0, s: 8 + Math.random() * 16, star: k % 4 === 0, r: Math.random() * 6 }); } if (navigator.vibrate) navigator.vibrate([60, 40, 120]); }
    });
    function half(dir, off, rot) {
      c.save(); c.translate(360 + dir * off, 380 + off * 0.3); c.rotate(dir * rot); c.fillStyle = '#f5bd55'; c.strokeStyle = '#a86a1c'; c.lineWidth = 12; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(0, -130); c.quadraticCurveTo(dir * 190, -230, dir * 235, 20); c.quadraticCurveTo(dir * 130, 150, 0, 40); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(dir * 120, -90, 50, 22, dir * 0.6, 0, 7); c.fill(); c.restore();
    }
    (function loop(now) {
      if (!alive) return; const t = (now - t0) / 1000, dt = 1 / 60;
      c.clearRect(0, 0, 720, 720);
      if (!burst) {
        if (shake > 0) shake -= dt;
        c.save(); c.translate(shake > 0 ? Math.sin(t * 80) * 14 : 0, Math.sin(t * 2.5) * 12);
        for (let k = 0; k < 8; k++) { const a = t * 0.8 + k * 0.785; txt(c, '✦', 360 + Math.cos(a) * 300, 360 + Math.sin(a) * 300, 34 + Math.sin(t * 4 + k) * 10, `hsl(${k * 45} 95% 65%)`); }
        half(-1, 0, 0); half(1, 0, 0);
        c.strokeStyle = '#7a4a10'; c.lineWidth = 8; c.lineCap = 'round';
        for (let k = 0; k < taps; k++) { c.beginPath(); c.moveTo(330 + k * 40, 260); c.lineTo(300 + k * 50, 320); c.lineTo(350 + k * 30, 370); c.lineTo(320 + k * 45, 430); c.stroke(); }
        c.restore();
      } else {
        const k = (now - burst) / 1000;
        c.save(); c.translate(360, 360); c.rotate(k * 1.5);
        for (let n = 0; n < 16; n++) { c.rotate(Math.PI / 8); c.fillStyle = `hsla(${n * 22 + k * 200},100%,65%,${Math.max(0, 0.9 - k * 0.5)})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-60, -900); c.lineTo(60, -900); c.fill(); }
        c.restore();
        c.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - k * 2.5)})`; c.fillRect(0, 0, 720, 720);
        half(-1, k * 420, k * 2); half(1, k * 420, k * 2);
        parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.r += dt * 8; if (p.star) txt(c, '★', p.x, p.y, p.s * 2.2, `hsl(${p.h} 100% 65%)`); else { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = `hsl(${p.h} 95% 60%)`; c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); c.restore(); } });
        if (k > 1.5) { alive = false; done(); return; }
      }
      requestAnimationFrame(loop);
    })(t0);
  });
}

async function startPlayer(code) {
  const app = $('#app'), base = 'rooms/' + code; document.body.className = 'phone';
  if (window.loadStep) loadStep('학생 로그인 중');
  const uid = await Net.anon(), mine = base + '/players/' + uid;
  if (window.loadStep) loadStep(code + '번 방 찾는 중');
  if (!(await Net.get(base + '/meta'))) { app.replaceChildren(el('div', { class: 'card' }, [el('div', { class: 'big', text: `${code}번 방을 찾을 수 없어요` }), el('div', { class: 'sub', text: '교실 화면의 방 번호를 다시 확인해 주세요.' }), navLink('처음으로', '?', 'b pri')])); return; }
  if (await Net.get(base + '/pub/ban/' + uid)) { app.replaceChildren(el('div', { class: 'card' }, [el('div', { class: 'big', text: '선생님이 이 방에서 내보냈어요' }), el('div', { class: 'sub', text: '이 방에는 다시 들어올 수 없어요. 궁금한 점은 선생님께 말씀드려요.' })])); return; }
  let me = await Net.get(mine);
  if (!me || !me.n) {
    // 다른 브라우저로 다시 들어온 친구: 나가 있는 캐릭터 중에서 내 캐릭터를 고르면 점수·기록을 이어 간다
    const all = (await Net.get(base + '/players')) || {};
    const away = Object.keys(all).filter(id => id !== uid && all[id] && all[id].n && all[id].c && !all[id].bot && all[id].on === false).sort((a, b) => (all[a].n > all[b].n ? 1 : -1));
    me = await new Promise(res => {
      const inp = el('input', { type: 'text', maxlength: 8, placeholder: '닉네임 (8자까지)' }), err = el('div', { class: 'err' });
      inp.addEventListener('input', () => (err.textContent = ''));
      const go = () => { const n = inp.value.trim(); if (!n) { err.textContent = '닉네임을 먼저 적어 주세요.'; return; } const m = { n }; Net.set(mine, m); res(m); };
      const pick = id => { const o = all[id]; if (!confirm(`'${o.n}'(으)로 이어서 할까요?\n내 캐릭터가 맞을 때만 눌러 주세요.`)) return; const m = { n: o.n, c: o.c, it: o.it || null, claim: id }; Net.set(mine, m); res(m); };
      const back = away.length ? el('div', { class: 'card' }, [el('div', { class: 'sub', text: '아까 들어왔다가 나갔나요? 내 이름을 누르면 점수 그대로 이어서 해요' }), el('div', { class: 'claim' }, away.map(id => el('button', { class: 'b', text: '↩ ' + all[id].n, onclick: () => pick(id) })))]) : null;
      app.replaceChildren(...[el('div', { class: 'card' }, [el('div', { class: 'big', text: '우리 반 게임 페스티벌' }), el('div', { class: 'sub', text: `${code}번 방에 들어가요` }), inp, err, el('button', { class: 'b pri', text: '새로 입장', onclick: go })]), back].filter(Boolean));
    });
  }
  if (!me.c) {
    await cookieStage(app, '여행 친구가 들어 있는 포춘쿠키');
    // 쿠키가 깨지면 여행 친구 두 명이 나온다 → 하나를 골라 함께 떠난다 (생김새·들고 있는 물건·운세가 서로 다르다)
    const c1 = 1 + ((Math.random() * 99999) | 0); let c2 = c1; while (c2 % 60 === c1 % 60) c2 = 1 + ((Math.random() * 99999) | 0);
    const its = shuffle(ITEM_KEYS).slice(0, 2), cand = [{ c: c1, it: its[0] }, { c: c2, it: its[1] }];
    const pickd = await new Promise(res => {
      const cards = cand.map((o, k) => {
        const cv = el('canvas', { width: 300, height: 340, class: 'pcv' });
        const box = el('button', { class: 'pcard', onclick: () => res(o) }, [cv, el('div', { class: 'pit', text: ITEMS[o.it].n + (o.c % 12 === 0 ? ' · ✦ 황금' : '') }), el('div', { class: 'pft', text: FORTUNES[o.c % FORTUNES.length] }), el('div', { class: 'b pri sm2', text: '이 친구로!' })]);
        const c = cv.getContext('2d'); requestAnimationFrame(function l(ms) { if (!cv.isConnected) return; c.clearRect(0, 0, 300, 340); drawChar(c, 135, 190, 78, o.c, { face: 'laugh', item: o.it, bob: -Math.abs(Math.sin(ms / 180 + k * 1.3)) * 18 }); requestAnimationFrame(l); });
        return box;
      });
      app.replaceChildren(el('div', { class: 'stage' }, [el('div', { class: 'big', text: '여행 친구가 두 명 나왔어요!' }), el('div', { class: 'sub', text: '함께 떠날 친구를 한 명 골라요' }), el('div', { class: 'pick2' }, cards)]));
    });
    me.c = pickd.c; me.it = pickd.it; CHAR_ITEM[me.c] = me.it;
    const cv = el('canvas', { width: 400, height: 400, class: 'reveal' });
    await new Promise(res => {
      app.replaceChildren(el('div', { class: 'stage' }, [el('div', { class: 'big', text: me.c % 12 === 0 ? '황금 친구와 함께 떠나요!' : '이 친구와 함께 떠나요!' }), cv, el('div', { class: 'slip', text: '오늘의 여행 운세 · ' + FORTUNES[me.c % FORTUNES.length] }), el('button', { class: 'b pri', text: '여행 출발', onclick: res })]));
      const c = cv.getContext('2d'); (function l(ms) { if (!cv.isConnected) return; c.clearRect(0, 0, 400, 400); drawChar(c, 200, 210, 110, me.c, { face: 'laugh', bob: -Math.abs(Math.sin(ms / 180)) * 24, name: me.n }); requestAnimationFrame(l); })(0);
    });
    Net.set(mine + '/it', me.it); Net.set(mine + '/c', me.c);
  }
  if (me.it) CHAR_ITEM[me.c] = me.it;
  Net.set(mine + '/on', true); Net.gone(mine + '/on', false);

  /* ── 본 화면 ── */
  const tpick = el('div', { id: 'tpick', class: 'hidden' }); let tpKey = '';
  const drawTpick = ts => {   // 모둠 고르기: 누르면 그 모둠으로 들어가고, 마감 전까지는 다시 바꿀 수 있다
    const n = ts.n || 4, mine2 = me.tm, key = n + '|' + mine2 + '|' + (ts.cnt || []).join(',') + '|' + !!ts.lock;
    if (key === tpKey) return; tpKey = key;
    tpick.classList.toggle('ice', !!ts.lock); const T = mine2 != null && mine2 < n ? TEAM[mine2] : null;
    tpick.replaceChildren(el('div', { class: 'tph', text: ts.lock ? (T ? `🧊 얼음! 나는 ${T.s} ${T.n}팀` : '🧊 얼음! 선생님이 모둠을 정해 주실 거예요') : T ? `나는 ${T.s} ${T.n}팀! 얼음 전까지 바꿀 수 있어요` : '👥 내 모둠 색깔을 골라요' }),
      el('div', { class: 'tpg' }, Array.from({ length: n }, (_, k) => el('button', { class: 'tpb' + (mine2 === k ? ' on' : ''), style: `background:${TEAM[k].c};border-color:${TEAM[k].d}`, disabled: ts.lock || null,
        text: `${TEAM[k].s} ${TEAM[k].n} · ${(ts.cnt || [])[k] || 0}명`, onclick: () => { if (S.pub.tsel && S.pub.tsel.lock) return; me.tm = k; Net.set(mine + '/tm', k); tpKey = ''; } }))));
  };
  const pv = el('canvas', { id: 'pv' }), pask = el('div', { id: 'pask', class: 'hidden' }), big = el('div', { class: 'big' }), sub = el('div', { class: 'sub' }), msg = el('div', { id: 'pmsg' }, [big, sub]);
  const toast = el('div', { id: 'ptoast' }), knob = el('div', { id: 'pknob' }), jbase = el('div', { id: 'pbase' }, [knob]), joy = el('div', { id: 'pjoy' }, [el('div', { class: 'jhint', text: '화면 아무 곳이나 누르고 밀어요' })]);
  const nick = el('b', { text: me.n }), score = el('span', { text: '0점' }), place = el('div', { id: 'pplace' });
  const overlay = el('div', { id: 'pover', class: 'hidden' });
  // 연결이 늦을 때(폰이 잠들었다 깨거나 와이파이가 흔들릴 때): 안내 + 다시 연결 + 처음부터 다시 들어가기(같은 캐릭터로 돌아온다)
  const reEnter = el('a', { class: 'b link', href: appUrl('?r=' + code), text: '처음부터 다시 들어가기' }); if (window.GAS_BASE) reEnter.target = '_top';
  const netBar = el('div', { id: 'pnet', class: 'hidden' }, [el('span', { text: '📶 교실 화면과 연결이 늦어요 · 다시 연결하는 중…' }), el('button', { class: 'b', text: '다시 연결', onclick: () => { Net.kick(); kickAt = performance.now(); } }), reEnter]);
  const fsBtn = el('button', { id: 'pfs', title: '전체화면', text: '⛶', onclick: () => FS.toggle() }); if (!FS.ok()) fsBtn.style.display = 'none';
  let rlArm = 0; const rlBtn = el('button', { id: 'preload', title: '새로고침', text: '🔄', onclick: () => { if (performance.now() - rlArm < 3000) { rlBtn.textContent = '…'; location.reload(); return; } rlArm = performance.now(); rlBtn.textContent = '한 번 더!'; rlBtn.classList.add('arm'); setTimeout(() => { if (performance.now() - rlArm >= 2900) { rlBtn.textContent = '🔄'; rlBtn.classList.remove('arm'); } }, 3000); } });   // v3.7: 위쪽 띠에 들어가므로 짧게('새로고침' 글자는 넓은 화면에서만 CSS로 붙는다)   // 조이스틱 옆이라 실수로 눌리지 않게 두 번 눌러야 한다   // 렉이 걸리면 눌러요: 같은 캐릭터·점수로 다시 들어온다
  document.addEventListener('fullscreenchange', () => (fsBtn.textContent = FS.on() ? '🗗' : '⛶'));
  // v3.7: 새로고침 단추를 위쪽 띠로 옮김(아래 안내 글자를 가리던 문제). body.pl = 게임 화면(가로 화면 배치용)
  app.replaceChildren(el('div', { id: 'ptop' }, [nick, score, place, rlBtn, fsBtn]), el('div', { id: 'pmid' }, [pv, pask, tpick, msg]), joy, jbase, toast, overlay, netBar);
  document.body.classList.add('pl');
  let hbAt = performance.now(), conn = true, lostAt = 0, kickAt = 0;
  Net.on(base + '/meta/hb', () => (hbAt = performance.now()));
  Net.conn(v => { conn = v; if (!v) lostAt = performance.now(); });
  const stale = () => document.visibilityState === 'visible' && (performance.now() - hbAt > 7000 || (!conn && performance.now() - lostAt > 2500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && performance.now() - hbAt > 5000) { Net.kick(); kickAt = performance.now(); } });
  const c = pv.getContext('2d');
  const S = { pub: {}, st: null, players: { [uid]: me }, grid: null, disp: {}, fallT: {}, born: {}, t: 0, me: uid, phone: true };
  window.__phone = S;   // 시험용(화면 상태 확인)
  let lastMsg = null, askKey = null, askClosed = null, env = { sel: {}, me: uid, pub: () => S.pub, send: e => Net.ev(base + '/ev/' + uid, Object.assign({ q: S.pub.ask && S.pub.ask.key, ct: Net.now(), n: Date.now() + Math.random() }, e)) };
  let lastOx = null, lastRes = null, endInfo = null, lastTs = 0, toastT = 0, cam = { x: 800, y: 450 }, endShown = false, joined = true;

  Net.on(base + '/pub', v => { const prev = S.pub; S.pub = v || {}; if (prev.gid !== S.pub.gid || prev.scene !== S.pub.scene) { S.disp = {}; S.fallT = {}; lastOx = null; if (S.pub.ph !== 'result') lastRes = null; lastMsg = null; } if (S.pub.ph === 'play' && S.pub.gid === 'ox') lastOx = null; if (S.pub.scene === 'end') showEnd(); if (S.pub.scene === 'lobby' && prev.scene && prev.scene !== 'lobby') { endShown = false; endInfo = null; lastRes = null; overlay.classList.add('hidden'); overlay.replaceChildren(); } });
  // 지렁이: 사탕·가시가 안 바뀌면 빠진 채로 온다 → 앞에 받은 것을 그대로 쓴다
  // 땅따먹기: 땅을 차지한 순간 선은 바로 사라지지만 새 땅 지도는 조금 늦게 올 수 있다 → 지도가 따라올 때까지 전의 선을 함께 그린다
  // 받은 상태가 얼마나 늦게 왔는지(보낸 시각과의 차이) 2초치를 모아, 캐릭터를 늦춰 보여 주는 시간을 와이파이 상태에 맞춘다
  // (거의 늦게 온 만큼 + 0.06초. 그 사이 새 위치가 늦으면 0.08초까지 마지막 속도로 이어 가 멈칫하지 않게)
  const lag = [];
  Net.on(base + '/st', v => {
    const J = JOYDEF[S.pub.gid]; S.st = J && J.unpack ? J.unpack(v, S.st) : Sim.unpackSt(v, S.st); wormFix(S.st);   // Firebase가 빈 목록을 지워도 지렁이 자료 모양을 맞춘다
    if (v && v.ts) { lag.push(Net.now() - v.ts); if (lag.length > 16) lag.shift(); if (lag.length >= 4) { const sv = lag.slice().sort((a, b) => a - b), p95 = sv[Math.min(sv.length - 1, Math.floor(sv.length * 0.95))], want = Math.max(120, Math.min(700, p95 + 60)); LERP.DELAY += (want - LERP.DELAY) * (want > LERP.DELAY ? 0.3 : 0.05); } }
  });   // 줄여서 보낸 상태(땅따먹기 선, 지렁이 몸·사탕 바뀐 것만)를 풀어 쓴다
  Net.on(base + '/grid', v => (S.grid = v));
  // v4.9 연결 지연 재기: 20초에 한 번, 서버에 한 줄 쓰고 답이 올 때까지 걸린 시간(왕복)을 재서 players/내id/lg 에 [왕복 ms, 교실→폰 중간값 ms]로 적는다 → 조종판 맨 위에 보임
  { let rtt = 0, sent = ''; const ping = () => { if (document.hidden || !conn || !joined || !S.players || !S.players[uid]) return;   /* 내보낸 학생 폰이 빈 자료를 되살리지 않게 */ const sv = lag.slice().sort((a, b) => a - b), v = [Math.round(rtt / 10) * 10, Math.round((sv.length ? sv[sv.length >> 1] : 0) / 10) * 10], t0 = performance.now(), sig = v.join(); if (rtt && sig === sent) { Net.get(base + '/meta/owner').then(() => (rtt = performance.now() - t0)); return; } sent = sig; Promise.resolve(Net.set(mine + '/lg', v)).then(() => (rtt = performance.now() - t0)); }; setTimeout(ping, 4000); setTimeout(ping, 9000); setInterval(ping, 20000); }
  Net.on(base + '/img', v => { S.img = v; if (env.diff) env.diff.setImg(v); });
  Net.on(base + '/players', v => { S.players = v || {}; noteItems(S.players); const m = S.players[uid]; if (m) me = m; else if (joined && S.pub.ban && S.pub.ban[uid]) { joined = false; app.replaceChildren(el('div', { class: 'card' }, [el('div', { class: 'big', text: '선생님이 이 방에서 내보냈어요' }), el('div', { class: 'sub', text: '이 방에는 다시 들어올 수 없어요. 궁금한 점은 선생님께 말씀드려요.' })])); } else if (joined) { joined = false; app.replaceChildren(el('div', { class: 'card' }, [el('div', { class: 'big', text: '방에서 나왔어요' }), navLink('다시 들어가기', '?r=' + code, 'b pri')])); } });
  Net.on(base + '/sc/' + uid, v => (score.textContent = (v || 0) + '점'));
  Net.on(base + '/pv/' + uid, v => {
    if (!v || v.ts === lastTs) return; lastTs = v.ts;
    if (v.k === 'msg' || (v.k === 'diff' && v.b)) { lastMsg = v; v.rt = performance.now(); if (navigator.vibrate) navigator.vibrate(40); } if (v.k === 'diff' && env.diff) env.diff.mark(v);
    if (v.k === 'ox' && ox && ox.ui && Net.now() - v.ts < 4000) { if (v.r === 'out') oxToast('😵 아쉬워요! 탈락', '응원석에서 친구들을 응원해 주세요'); else oxToast('🎉 정답! 생존', `정답은 ${v.a}`); if (navigator.vibrate) navigator.vibrate(v.r === 'out' ? [80, 60, 80] : 40); }
    if (v.k === 'oxback' && ox && ox.ui) oxToast('💪 부활 성공!', '경기장으로 돌아왔어요');
    if (v.k === 'oxmsg' && ox && ox.ui && Net.now() - v.ts < 4000) oxToast(v.b, v.s, 1800);
    if (v.k === 'ox') lastOx = v.r; else if (v.k === 'res') lastRes = v; else if (v.k === 'end') { endInfo = v; showEnd(); }
    const TH = THEMES[S.pub.theme] || THEMES.city;
    const T = { out: '삐익! 움직이다 걸렸어요', fin: `골인! ${v.rank}등`, cut: v.why === 'self' ? '내 선을 밟았어요! 기지에서 다시' : v.why === 'haz' ? TH.haz + '에 닿았어요! 기지에서 다시' : '선이 끊겼어요! 기지에서 다시 출발', block: '방패가 막아 줬어요!', slowed: '눈송이에 맞아 느려졌어요', die: v.out ? '😵 부활 5번을 다 썼어요! 탈락' : (v.why === 'mine' ? '가시에 찔렸어요! 2초 뒤 다시' : '흩어졌어요! 2초 뒤 다시 출발') + (v.life != null ? ` · 남은 부활 ${v.life}번` : ''), crab: '집게! 체크포인트로 돌아가요', jt: v.b, cp: `🚩 체크포인트 ${v.n} 통과!`, warp: '🌀 순간 이동!', item: v.it ? ITEM_ICON[v.it][0] + ' ' + ITEM_ICON[v.it][2] + ' 획득!' : '' }[v.k];
    if (T && Net.now() - v.ts < 4000) { toast.textContent = T; toast.className = 'on'; toastT = performance.now(); if (navigator.vibrate) navigator.vibrate(60); }
  });

  /* 조이스틱(v4.0 떠다니는 조이스틱): 노란 칸뿐 아니라 게임 화면(위쪽 지도) 어디를 눌러도 그 자리가 중심이 된다.
     예전에는 아래 칸 안에서만 잡혀서, 화면 위쪽을 누른 학생은 움직이지 못했다(가로 화면·작은 폰에서 칸이 좁음).
     끝까지 민 뒤 더 끌면 동그라미가 손가락을 따라온다 → 손이 미끄러져도 계속 그 방향으로 움직인다.
     동그라미(jbase)는 화면 기준(position: fixed)이라 칸 테두리만큼 어긋나지 않는다 */
  let jv = { x: 0, y: 0 }, sent = { x: 0, y: 0 }, pid = null, org = null, JR = 55, capEl = null;   // JR: 끝까지 미는 거리(태블릿은 조이스틱이 커서 더 길다)
  const setKnob = () => (knob.style.transform = `translate(${jv.x * JR}px,${jv.y * JR}px)`);
  const placeBase = (x, y) => { jbase.style.left = x + 'px'; jbase.style.top = y + 'px'; };
  let restKey = '';
  const restBase = () => {   // 손을 떼고 있을 때: 노란 칸 가운데(OX 3D는 왼쪽 아래)에 흐리게
    if (pid != null || joy.classList.contains('hidden')) return;
    const r = joy.getBoundingClientRect(), ox3 = document.body.classList.contains('ox3'), k = [r.left, r.top, r.width, r.height, ox3].join();
    if (k === restKey) return; restKey = k;
    if (ox3) placeBase(r.left + 87, r.bottom - 93); else placeBase(r.left + r.width / 2, r.top + r.height / 2);
  };
  addEventListener('resize', () => (restKey = ''));
  const joyOn = () => !joy.classList.contains('hidden');
  function joyDown(e) {
    if (pid != null || !joyOn()) return false;
    pid = e.pointerId; capEl = e.currentTarget; JR = Math.max(40, (jbase.offsetWidth || 130) * 0.42);
    try { capEl.setPointerCapture(pid); } catch (er) { }
    org = { x: e.clientX, y: e.clientY }; placeBase(e.clientX, e.clientY); jbase.classList.add('on'); restKey = '';
    jv = { x: 0, y: 0 }; setKnob(); e.preventDefault(); return true;
  }
  function joyMove(e) {
    if (e.pointerId !== pid) return;
    let x = (e.clientX - org.x) / JR, y = (e.clientY - org.y) / JR; const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; if (m > 1.35) { org.x = e.clientX - x * JR * 1.35; org.y = e.clientY - y * JR * 1.35; placeBase(org.x, org.y); } }   // 너무 멀리 끌면 동그라미가 따라온다
    jv = { x, y }; setKnob(); sendJoy(false); e.preventDefault();
  }
  const up = e => { if (e.pointerId !== pid) return; pid = null; capEl = null; jv = { x: 0, y: 0 }; setKnob(); jbase.classList.remove('on'); sendJoy(true); restBase(); };
  for (const t of [joy, pv]) { t.addEventListener('pointermove', joyMove); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up); t.addEventListener('lostpointercapture', up); }
  joy.addEventListener('pointerdown', joyDown);
  joy.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  // 보내기: 손가락이 움직이면 바로(최대 1초 20번), 방향 16가지 × 세기 3단계로 정리해 같은 값은 다시 보내지 않는다
  let sentAt = 0;
  /* 행동 단추(v4.0 새 조이스틱 게임: 💨 돌진·던지기): 누를 때마다 번호(a)를 하나 올려 조이스틱과 같이 보낸다 → 교실 화면이 새 번호를 보면 한 번 행동 */
  let actN = 0, actKey = '';
  const actBtn = el('button', { id: 'pact', class: 'hidden' });
  actBtn.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); actN++; sendJoy(true); actBtn.classList.remove('pop'); void actBtn.offsetWidth; actBtn.classList.add('pop'); if (navigator.vibrate) navigator.vibrate(25); });
  app.append(actBtn);
  const quant = () => { const m = Math.hypot(jv.x, jv.y), A = actN ? { a: actN } : {}; if (m < 0.15) return Object.assign({ x: 0, y: 0 }, A); const a = Math.round(Math.atan2(jv.y, jv.x) / (Math.PI / 8)) * (Math.PI / 8), g = m < 0.45 ? 0.4 : m < 0.8 ? 0.7 : 1; return Object.assign({ x: +(Math.cos(a) * g).toFixed(2), y: +(Math.sin(a) * g).toFixed(2) }, A); };
  const sendJoy = force => { if (OWN.on) return;   /* v5.1 폰 먼저 게임은 js/own.js가 자리와 함께 보낸다 */ const q = quant(); if (q.x === sent.x && q.y === sent.y && q.a === sent.a) return; const now = performance.now(); if (!force && now - sentAt < 50) return; sentAt = now; sent = q; Net.set(base + '/in/' + uid, q); };
  setInterval(() => sendJoy(true), 100);

  /* 이모션: 화면 가운데 내 캐릭터를 누르면 10가지 중 하나(바로 전과 다른 것)를 한다. 교실 화면의 내 캐릭터도 같이 움직인다 */
  let myEmo = null, emoBox = null;
  function emote() {
    let i; do { i = (Math.random() * EMOTES.length) | 0; } while (myEmo && i === myEmo.i && EMOTES.length > 1);
    myEmo = { i, t: Net.now() }; Net.set(mine + '/emo', myEmo); if (navigator.vibrate) navigator.vibrate(25);
  }
  env.emote = emote; env.emo = () => myEmo;
  pv.addEventListener('pointerdown', e => {
    if (joyDown(e)) return;   // 조이스틱 게임 중에는 화면 어디를 눌러도 조이스틱
    if (!emoBox) return; const r = pv.getBoundingClientRect(), k = pv.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    if (Math.hypot(x - emoBox.x, y - emoBox.y) < emoBox.r) emote();
  });

  /* ── 체육 OX 서바이벌: 원본 폰 화면(문제 칸·조이스틱·이모지·부활 미션)을 3D 쿼터뷰 위에 올린다 ── */
  const pmid = $('#pmid', app);
  var ox = { ui: null, tv: false, rvOn: false, toastH: 0, shKey: '' };
  function oxToast(main, sub, ms) { const t = ox.ui.toast; t.replaceChildren(main, sub ? el('small', { text: sub }) : ''); t.classList.add('show'); clearTimeout(ox.toastH); ox.toastH = setTimeout(() => t.classList.remove('show'), ms || 2200); }
  function oxUI() {
    if (ox.ui) return ox.ui;
    const qnum = el('span', { id: 'qnum', text: '대기' }), qtext = el('span', { id: 'qtext' }), qtimer = el('span', { id: 'qtimer', text: '–' });
    const stat = el('span', { class: 'chip', id: 'ostat' });
    const viewBtn = el('button', { class: 'chip', text: '📺 TV', onclick: () => { ox.tv = !ox.tv; viewBtn.textContent = ox.tv ? '📱 내 시점' : '📺 TV'; } });
    const pal = el('div', { id: 'emojiPal', class: 'hidden' }, OX3D.EMOJIS.map((e, i) => el('button', { text: e, onclick: () => { env.send({ k: 'emo', i }); pal.classList.add('hidden'); } })));
    const emo = el('button', { id: 'emojiBtn', text: '😊', onclick: () => pal.classList.toggle('hidden') });
    const hBtn = el('button', { id: 'heartBtn', class: 'hidden', text: '💗', onclick: () => { env.send({ k: 'heart' }); hBtn.classList.remove('pop'); void hBtn.offsetWidth; hBtn.classList.add('pop'); if (navigator.vibrate) navigator.vibrate(20); } });
    const rvBtn = el('button', { id: 'reviveBtn', class: 'hidden', onclick: () => startRevive() });
    const cheer = el('div', { id: 'cheerTag', class: 'hidden' }), toastEl = el('div', { id: 'oxtoast' });
    const rvProg = el('span'), rvBody = el('div', { class: 'mbody' });
    const rv = el('div', { id: 'revive', class: 'overlay hidden' }, [el('div', { class: 'modal', style: 'width:min(460px,100%)' }, [el('div', { class: 'mhead' }, ['💪 부활 미션 ', el('span', { class: 'sp' }), rvProg]), rvBody])]);
    const sw = el('div', { class: 'swatches' }), shirt = el('div', { id: 'oxshirt' }, [el('b', { text: '옷 색깔 고르기' }), sw]);
    const msg3 = el('div', { id: 'ox3msg', class: 'hidden' });
    ox.ui = { root: el('div', { id: 'oxui' }, [el('div', { id: 'topbar' }, [stat, el('span', { class: 'sp' }), viewBtn]), el('div', { id: 'qbar' }, [qnum, qtext, qtimer]), el('div', { id: 'qhint', text: '⭕ 왼쪽 파란 칸 · ❌ 오른쪽 빨간 칸' }), shirt, msg3, emo, hBtn, pal, rvBtn, cheer, toastEl, rv]),
      qnum, qtext, qtimer, stat, rvBtn, hBtn, cheer, toast: toastEl, rv, rvProg, rvBody, sw, shirt, pal, msg3 };
    return ox.ui;
  }
  // 부활 미션 (원본 startRevive와 같음): 5문제 중 3개 이상이면 다음 문제 때 복귀. 채점은 교실 화면이 다시 한다.
  function startRevive() {
    const my = S.st && S.st.p && S.st.p[uid]; if (!my || !(my[2] & 4) || ox.rvOn) return;
    ox.rvOn = true; env.send({ k: 'rvs' });
    const U = ox.ui, idx = shuffle(OX_REVIVE_BANK.map((_, k) => k)).slice(0, 5), answers = []; let i = 0, score = 0;
    U.rv.classList.remove('hidden');
    const show = () => {
      U.rvProg.textContent = `${i + 1} / 5 · 맞힘 ${score}`;
      const q = OX_REVIVE_BANK[idx[i]];
      const ans = a => {
        const ok = a === q[1]; if (ok) score++; answers.push(a);
        U.rvBody.replaceChildren(el('div', { style: 'text-align:center;padding:24px 0' }, [el('div', { style: 'font-size:60px', text: ok ? '⭕' : '❌' }), el('div', { class: 'big', text: ok ? '정답!' : '아쉬워요' }), el('div', { class: 'muted', text: `정답은 ${q[1]}` })]));
        setTimeout(() => { i++; if (i < 5) show(); else finish(); }, 850);
      };
      U.rvBody.replaceChildren(el('p', { class: 'muted', text: '5문제 중 3개 이상 맞히면 부활!' }), el('div', { class: 'big', style: 'font-size:24px;line-height:1.4', text: q[0] }),
        el('div', { class: 'oxbtns' }, [el('button', { style: 'background:#dfe8ff', text: '⭕', onclick: () => ans('O') }), el('button', { style: 'background:#ffe0e0', text: '❌', onclick: () => ans('X') })]));
    };
    const finish = () => {
      const pass = score >= 3; env.send({ k: 'rv', qs: idx, a: answers });
      U.rvProg.textContent = `결과 ${score} / 5`;
      U.rvBody.replaceChildren(el('div', { style: 'text-align:center;padding:18px 0' }, [el('div', { style: 'font-size:60px', text: pass ? '💪' : '📣' }), el('div', { class: 'big', text: pass ? '부활 성공!' : '부활 실패' }),
        el('p', { text: pass ? '다음 문제가 시작되면 경기장으로 돌아가요.' : '응원석에서 친구들을 응원해 주세요!' }), el('button', { class: 'btn y', text: '확인', onclick: () => { U.rv.classList.add('hidden'); ox.rvOn = false; } })]));
    };
    show();
  }
  function oxFrame(P, st) {
    const U = oxUI(); if (!U.root.isConnected) pmid.append(U.root);
    OX3D.load();
    if (OX3D.ready) { OX3D.attach(pmid); OX3D.frame({ st, pub: P, players: S.players, me: uid, tv: ox.tv, nameOf: pl => nameOf(pl) }); }
    U.msg3.classList.toggle('hidden', OX3D.ready); U.msg3.textContent = OX3D.failed ? '3D 화면을 불러오지 못했어요. 교실 화면을 보며 조이스틱으로 움직여요.' : '3D 경기장 불러오는 중…';
    const [num, text, tm, warn] = oxQbar(P, st);
    if (U.qnum.textContent !== num) U.qnum.textContent = num; if (U.qtext.textContent !== text) U.qtext.textContent = text; if (U.qtimer.textContent !== tm) U.qtimer.textContent = tm; U.qtimer.classList.toggle('warn', !!warn);
    const my = st.p && st.p[uid], n = Object.keys(st.p || {}).length, sTxt = `🏫 ${code} · 👥 ${n} · 🙋 ${st.alive != null ? st.alive : n}`;
    if (U.stat.textContent !== sTxt) U.stat.textContent = sTxt;
    const canRv = !!my && !!(my[2] & 4) && !ox.rvOn && P.ph !== 'result', alive = !my || !!(my[2] & 1), pend = !!my && !!(my[2] & 2);
    U.rvBtn.classList.toggle('hidden', !canRv);
    if (canRv) U.rvBtn.textContent = '💪 부활 미션 도전!';
    // 탈락했을 때: 하트 버튼과 놀거리 기록(별·풍선·예측 포인트), 예측석에 서 있으면 무엇을 예측 중인지
    U.hBtn.classList.toggle('hidden', alive || P.ph === 'result');
    const G = st.g || {}, need = G.need || 2, PAD = Sim.OX.W.PADS, mx = my ? my[0] / 100 : 0, mz = my ? my[1] / 100 : 0;
    const pad = ['O', 'X'].find(k => mx >= PAD[k].x0 && mx <= PAD[k].x1 && mz >= PAD[k].z0 && mz <= PAD[k].z1);
    const line1 = pend ? '✅ 부활 확정! 다음 문제에 경기장으로 돌아가요' : P.ph === 'play' && pad ? `🎯 지금 ${pad === 'O' ? '⭕' : '❌'} 예측 중! 마감 때까지 그 자리에` : '📣 별·풍선을 찾고, 문제가 나오면 응원석 ⭕/❌ 예측석에 서요';
    const ct = `${line1}\n⭐ ${my ? my[7] || 0 : 0}  🎈 ${my ? my[9] || 0 : 0}  🎯 예측 ${my ? my[8] || 0 : 0}/${need}  · 💗로 생존자 응원`;
    U.cheer.classList.toggle('hidden', alive); if (U.cheer.textContent !== ct) U.cheer.textContent = ct;
    // 옷 색깔(원본 입장 화면의 8색): 게임 시작 전 안내 화면에서 고른다
    const curSh = me.sh != null ? me.sh : (me.c || 0) % 8, shKey = curSh + ':' + P.ph;
    U.shirt.classList.toggle('hidden', P.ph !== 'intro');
    if (shKey !== ox.shKey) { ox.shKey = shKey; U.sw.replaceChildren(...OX3D.SHIRTS.map((cl, i) => el('button', { style: 'background:' + cl, class: i === curSh ? 'on' : '', onclick: () => { me.sh = i; Net.set(mine + '/sh', i); } }))); }
  }

  function showEnd() {
    if (endShown || S.pub.scene !== 'end' || !endInfo) return; endShown = true; overlay.classList.remove('hidden');
    cookieStage(overlay, '행운의 편지가 든 포춘쿠키').then(() => {
      const st = endInfo.st || {}, L = [];
      if (st.fall) L.push(`바닥이 ${st.fall}번 갈라져도 다시 돌아온 너,`); if (st.oxout) L.push(`OX에서 탈락해도 응원석에서 끝까지 친구들을 응원한 너,`); if (st.revive) L.push(`부활 미션을 ${st.revive}번 성공하고 다시 달려 나온 너,`); if (st.out) L.push(`술래에게 ${st.out}번 걸리고도 다시 달린 너,`); if (st.die) L.push(`지렁이가 ${st.die}번 흩어져도 다시 출발한 너,`); if (st.cut) L.push('선이 끊겨도 다시 그리러 나간 너,'); if (st.fin) L.push(`결승선을 ${st.fin}번 통과한 너,`); if (st.star) L.push(`응원석에서 별을 ${st.star}개 모아 친구들을 응원한 너,`); if (st.pred) L.push(`정답 예측을 ${st.pred}번 맞힌 눈치 백단 너,`); if (st.heartIn) L.push(`친구들에게 하트를 ${st.heartIn}개나 받은 너,`); if (st.heartOut) L.push(`살아남은 친구에게 하트를 ${st.heartOut}번 날려 준 너,`); if (st.mole) L.push(`두더지를 ${st.mole}마리나 잡은 날쌘 너,`); if (st.fix) L.push(`그림 ${st.fix}곳을 고쳐 준 꼼꼼한 너,`);
      if (st.skystar) L.push(`하늘도시에 마음 별을 ${st.skystar}개 띄운 따뜻한 너,`);
      for (const k in JOYDEF) if (JOYDEF[k].letter) L.push(...JOYDEF[k].letter(st));
      L.push(KIND_LINES[me.c % KIND_LINES.length]); L.push(KIND_LINES[(me.c + 3) % KIND_LINES.length]);
      overlay.replaceChildren(el('div', { class: 'letter' }, [el('div', { class: 'lt', text: `${me.n}에게 온 행운의 편지` }), ...L.map(t => el('p', { text: t })), S.pub.letter ? el('p', { class: 'tl', text: '선생님의 한마디: ' + S.pub.letter }) : null, el('div', { class: 'mission', text: '이 편지를 옆 친구에게 소리 내어 읽어 주면 행운이 두 배가 돼요.' })]));
    });
  }

  const VIEW = { maze: 300, terr: 560, worm: 1400 }; let miniTerr = null, miniRev = -1, miniAt = 0;   // v4.0 지렁이: 720 → 1400 (폰에서 둘레가 두 배 가까이 넓게 보여 부딪히기 전에 피할 수 있게)
  let frameErr = 0, own3 = null;   // own3: 폰 화면을 직접 그리는 게임(v4.4 눈싸움 3D)
  function frame(ms) { try { frameBody(ms); } catch (e) { console.error(e); if (!frameErr++) setTimeout(() => { throw e; }); requestAnimationFrame(frame); } }
  function frameBody(ms) {
    S.t = ms / 1000; const P = S.pub, g = GAMES[P.gid], st = S.st || {}, t = S.t; LERP.frame++; LERP.ts = st.ts || null; LERP.now = Net.now(); LERP.me = uid;
    const w = pv.clientWidth, hgt = pv.clientHeight, dpr = Math.min(1.5, devicePixelRatio || 1);   // 폰 화면 해상도는 1.5배까지만(그리는 양을 줄여 끊김 방지)
    if (pv.width !== Math.round(w * dpr) || pv.height !== Math.round(hgt * dpr)) { pv.width = Math.round(w * dpr); pv.height = Math.round(hgt * dpr); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pv.width, pv.height);
    if (toastT && ms - toastT > 2200) { toast.className = ''; toastT = 0; }
    const slow = stale(); netBar.classList.toggle('hidden', !slow); if (slow && performance.now() - kickAt > 12000) { Net.kick(); kickAt = performance.now(); }
    const isG = P.scene === 'game' && !!GAMEDEF[P.gid], askOn = isG && P.ask && !['intro', 'count', 'result'].includes(P.ph);
    const play = P.scene === 'game' && !isG && (P.ph === 'play' || P.ph === 'count');
    pv.classList.toggle('hidden', !!askOn); pask.classList.toggle('hidden', !askOn);
    if (askOn && (P.ask.key !== askKey || !!P.ask.closed !== askClosed)) {
      if (P.ask.key !== askKey && !(lastMsg && performance.now() - lastMsg.rt < 4000)) lastMsg = null;
      askKey = P.ask.key; askClosed = !!P.ask.closed; env.diff = null; env.c = me.c; env.name = me.n; env.marble = P.gid === 'marble'; env.hat = { mole: 'explorer', beat: 'band', taste: 'party', tquiz: 'party', memory: 'city', zoom: 'explorer', ten: 'city', marble: null, diff: 'night' }[P.gid];
      env.teamColor = null;
      renderAsk(pask, P.ask, env); if (env.diff) env.diff.setImg(S.img);
    }
    // 게임이 끝나 입력 화면이 닫히면 내용을 비운다 → 숨은 그림판이 뒤에서 계속 그려지며 폰이 느려지는 것을 막는다
    if (!askOn) { if (askKey !== null || pask.firstChild) { pask.replaceChildren(); env.diff = null; document.body.classList.remove('askfull'); } askKey = null; }   // v4.7 askfull: 화면을 통째로 쓰는 입력 화면(지뢰 찾기·붕어빵)이 아래 글자 칸을 숨겼던 것을 되돌림
    if (env.diff && P.df) env.diff.setFixed(P.df.fixed);
    const oxOn = P.scene === 'game' && P.gid === 'ox';
    document.body.classList.toggle('ox3', oxOn); document.body.classList.toggle('oxres', oxOn && P.ph === 'result');
    if (oxOn) oxFrame(P, st); else { OX3D.detach(); if (ox.ui) { ox.ui.root.remove(); ox.ui.rv.classList.add('hidden'); ox.rvOn = false; } }
    // v4.4 JOYDEF[gid].own 이 있으면 그 게임이 폰 화면(3D·조작 단추)을 통째로 그린다. 결과 화면에서는 보통 화면으로 돌아온다
    const J3 = P.scene === 'game' && P.ph !== 'result' && JOYDEF[P.gid] && JOYDEF[P.gid].own ? JOYDEF[P.gid].own : null;
    if (J3 !== own3) { if (own3) own3.off(); own3 = J3; document.body.classList.toggle('own3', !!J3); }
    if (J3) J3.frame({ root: pmid, P, st, S, uid, me, act: actN, send: q => Net.set(base + '/in/' + uid, q) });
    joy.classList.toggle('hidden', !!J3 || !(play || (oxOn && P.ph !== 'result'))); jbase.classList.toggle('hidden', joy.classList.contains('hidden')); if (!joyOn() && pid != null) up({ pointerId: pid }); restBase();
    const ptxt = P.scene === 'game' || P.scene === 'fly' ? (g ? g.icon + ' ' + g.place : '') : P.scene === 'end' ? '🏫 교실' : '', pk = ptxt + (P.lv || '') + P.scene;
    if (place.dataset.k !== pk) { place.dataset.k = pk; place.replaceChildren(ptxt, (P.scene === 'game' || P.scene === 'fly') && P.lv ? el('span', { class: 'lvb', style: 'background:' + LVCOL[P.lv], text: LVNAME[P.lv] }) : ''); }
    let B = '', U = '', cls = '';
    OWN.frame(S, uid, jv, actN, q => { sent = { x: 9, y: 9 }; Net.set(base + '/in/' + uid, q); });
    const J = P.scene === 'game' ? JOYDEF[P.gid] : null, VW = VIEW[P.gid] || (J && J.view);   // v4.0 새 조이스틱 게임(js/joy.js)
    const view = P.scene === 'game' && VW && S.st && (P.ph !== 'intro' || P.gid === 'worm' || J); emoBox = null;
    const act = J && J.act && play && P.ph === 'play' && !P.paused ? J.act(P, st, uid) : null;
    if (actBtn.classList.contains('hidden') === !!act) actBtn.classList.toggle('hidden', !act);
    if (act) { const k = act.label + '|' + !!act.ready; if (k !== actKey) { actKey = k; actBtn.textContent = act.label; actBtn.classList.toggle('wait', !act.ready); } }   // 사탕 나라는 출발 전에도 내 위치를 보여 준다
    if (view) {
      let mx = cam.x, my = cam.y;
      let ck = 0.25;
      if (P.gid === 'worm') {   // 내 지렁이 머리(부드럽게 미끄러지는 자리)를 화면 가운데에 둔다 → 바닥이 뚝뚝 끊기지 않고 흘러간다
        const wm = st.w && st.w[uid], sm = wormSync(S)[uid];
        if (sm && sm.path) { mx = sm.hx; my = sm.hy; ck = Math.hypot(mx - cam.x, my - cam.y) > 400 ? 1 : 0.45; } else if (wm && wm[2] && wm[2].length) { mx = wm[2][0]; my = wm[2][1]; }
      } else if (st.p && st.p[uid] && (P.gid === 'maze' || P.gid === 'terr' || J)) {   // 이번 장면의 부드러운 내 위치를 먼저 계산해 카메라를 정확히 맞춘다(그리기도 같은 값을 쓴다)
        const d = lerpTo(S.disp, uid, st.p[uid][0], st.p[uid][1]); mx = d.x; my = d.y; ck = 1;
      } else if (st.p && st.p[uid]) { mx = st.p[uid][0]; my = st.p[uid][1]; }
      cam.x += (mx - cam.x) * ck; cam.y += (my - cam.y) * ck;
      const sc = pv.width / VW;
      c.fillStyle = J ? J.bg : P.gid === 'maze' ? '#1e7fd6' : P.gid === 'worm' ? '#ff8fc7' : '#222'; c.fillRect(0, 0, pv.width, pv.height);
      c.setTransform(sc, 0, 0, sc, pv.width / 2 - cam.x * sc, pv.height / 2 - cam.y * sc);
      const hw = pv.width / sc / 2, hh = pv.height / sc / 2; VIEWBOX = { x0: cam.x - hw, x1: cam.x + hw, y0: cam.y - hh, y1: cam.y + hh };   // 화면 밖은 그리지 않는다
      try { if (J) J.phone(c, S); else if (P.gid === 'maze') drawMaze(c, S); else if (P.gid === 'terr') drawTerr(c, S); else drawWorm(c, S); } finally { VIEWBOX = null; }
      if (J && J.mini && pv.width > 40) { const mw = pv.width * 0.34, mh = mw * J.miniRatio; c.setTransform(1, 0, 0, 1, 0, 0); J.mini(c, S, { x: pv.width - mw - 8 * dpr, y: 8 * dpr, w: mw, h: mh }, dpr, t); }
      if (P.gid === 'worm') {   // 내 지렁이 표시: 출발 전·다시 나타난 직후에는 크게 깜빡이는 동그라미, 오른쪽 위에는 전체 지도
        const ws = st.w || {}, mw = ws[uid];
        if (mw) { if (S.wDead && !mw[1]) S.wRing = t + 2.5; S.wDead = !!mw[1]; }
        const ring = mw && !mw[1] && mw[2] && mw[2].length && (P.ph === 'intro' || P.ph === 'count' || t < (S.wRing || 0));
        if (ring) { const r = 70 + Math.sin(t * 8) * 12, hs = (S.wsm || {})[uid], hx = hs && hs.path ? hs.hx : mw[2][0], hy = hs && hs.path ? hs.hy : mw[2][1]; c.lineWidth = 8; c.strokeStyle = '#fff'; c.beginPath(); c.arc(hx, hy, r, 0, 7); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#e63946'; c.stroke(); txt(c, '▼ 여기가 나!', hx, hy - r - 26, 30, '#e63946', 'center', '#fff'); }
        else if (mw && !mw[1] && mw[2] && mw[2].length) { const hs = (S.wsm || {})[uid], hx = hs && hs.path ? hs.hx : mw[2][0], hy = hs && hs.path ? hs.hy : mw[2][1]; c.lineWidth = 6; c.strokeStyle = '#e63946'; c.beginPath(); c.arc(hx, hy, 34, 0, 7); c.stroke(); txt(c, '▼ 나', hx, hy - 70, 56, '#e63946', 'center', '#fff'); }   // v4.0 넓게 볼 때도 내 지렁이가 어디인지 늘 표시
        const MW = Sim.Worm.MW, MH = Sim.Worm.MH, mwid = pv.width * 0.36, mhei = mwid * MH / MW, ox = pv.width - mwid - 8 * dpr, oy = 8 * dpr, k = mwid / MW;
        c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,240,248,.92)'; c.fillRect(ox, oy, mwid, mhei); c.lineWidth = 2 * dpr; c.strokeStyle = '#e6398b'; c.strokeRect(ox, oy, mwid, mhei);
        for (const id in ws) { const w = ws[id]; if (id === uid || w[1] || !w[2] || !w[2].length) continue; c.fillStyle = 'rgba(80,60,90,.55)'; c.beginPath(); c.arc(ox + w[2][0] * k, oy + w[2][1] * k, 2.2 * dpr, 0, 7); c.fill(); }
        if (mw && !mw[1] && mw[2] && mw[2].length) { const bl = Math.floor(t * 4) % 2 || !ring; c.fillStyle = bl ? '#e63946' : '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 2 * dpr; c.beginPath(); c.arc(ox + mw[2][0] * k, oy + mw[2][1] * k, 5 * dpr, 0, 7); c.fill(); c.stroke(); }
        c.strokeStyle = '#ffd400'; c.lineWidth = 1.5 * dpr; c.strokeRect(ox + (cam.x - VIEW.worm / 2) * k, oy + (cam.y - pv.height / sc / 2) * k, VIEW.worm * k, pv.height / sc * k);
      }
      if (P.gid === 'terr' && S.board && pv.width > 40) {   // (화면 폭이 0인 순간엔 건너뜀) 작은 전체 지도: 내 위치와 우리 팀 땅. 판이 바뀔 때만(최대 1초 2번) 작게 다시 그려 둔다
        const mw = pv.width * 0.34, mh = mw * Sim.Terr.TH / Sim.Terr.TW, mx = pv.width - mw - 8 * dpr, my = 8 * dpr;
        if (!miniTerr || miniTerr.width !== Math.round(mw) || (miniRev !== S.boardRev && performance.now() - miniAt > 500)) { miniTerr = miniTerr && miniTerr.width === Math.round(mw) ? miniTerr : document.createElement('canvas'); miniTerr.width = Math.round(mw); miniTerr.height = Math.round(mh); miniTerr.getContext('2d').drawImage(S.board, 0, 0, miniTerr.width, miniTerr.height); miniRev = S.boardRev; miniAt = performance.now(); }
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.92; c.drawImage(miniTerr, mx, my, mw, mh); c.globalAlpha = 1;
        c.lineWidth = 2 * dpr; c.strokeStyle = '#fff'; c.strokeRect(mx, my, mw, mh);
        const k = mw / Sim.Terr.TW; c.strokeStyle = '#ffd400'; c.strokeRect(mx + (cam.x - VIEW.terr / 2) * k, my + (cam.y - pv.height / sc / 2) * k, VIEW.terr * k, pv.height / sc * k);
        c.fillStyle = '#e63946'; c.beginPath(); c.arc(mx + cam.x * k, my + cam.y * k, 4 * dpr, 0, 7); c.fill();
      }
    } else if (!J3) {
      const hatBy = { ox: 'band', red: 'gym', maze: 'explorer', terr: P.theme && THEMES[P.theme] ? THEMES[P.theme].hat : 'city' }[P.scene === 'game' || P.scene === 'fly' ? P.gid : ''] || (P.scene === 'end' ? 'party' : null);
      const s = Math.min(pv.width, pv.height) * 0.26;
      const jm = Math.hypot(jv.x, jv.y);
      const co = { hat: hatBy, face: P.scene === 'end' || lastOx === 'right' ? 'laugh' : lastOx === 'fell' ? 'shock' : 'smile', cheer: P.scene === 'end' || lastOx === 'right', walk: jm, dir: jm > 0.15 ? Math.atan2(jv.y, jv.x) : null, bob: jm > 0.15 ? 0 : -Math.abs(Math.sin(t * 3)) * s * 0.15, team: P.gid === 'terr' && P.scene === 'game' && me.tm != null ? me.tm : null };
      emoBox = { x: pv.width / 2, y: pv.height / 2, r: s * 1.5 };
      if (emoteOn(myEmo, Net.now())) { co.bob = 0; co.walk = 0; drawEmote(c, pv.width / 2, pv.height / 2, s, me.c, co, myEmo.i, (Net.now() - myEmo.t) / 1000 / EMOTE_DUR); }
      else drawChar(c, pv.width / 2, pv.height / 2, s, me.c, co);
    }
    const tsOn = P.scene === 'lobby' && P.tsel && P.tsel.on; tpick.classList.toggle('hidden', !tsOn); if (tsOn) drawTpick(P.tsel);
    if (P.scene === 'lobby') { B = tsOn ? '' : '입장 완료!'; U = tsOn ? '' : '내 캐릭터를 톡 눌러 봐요!'; }
    else if (P.scene === 'map') { B = '다음 여행지는?'; U = '선생님이 지도를 보고 있어요 · 캐릭터를 눌러 봐요'; }
    else if (P.scene === 'fly') { B = g ? `${g.place}(으)로 날아가는 중` : ''; U = '열기구 꽉 잡아요'; }
    else if (P.scene === 'end') { B = '여행 끝!'; U = '교실에 돌아왔어요'; }
    else if (P.scene === 'game') {
      const my = st.p && st.p[uid];
      if (P.ph === 'intro') { B = g.name; U = (RULES[P.gid] || [''])[0]; }
      else if (P.ph === 'count') { B = String(Math.max(0, Math.ceil((P.t - Net.now()) / 1000)) || '출발!'); U = isG ? '큰 화면을 보세요' : '조이스틱 준비'; }
      else if (P.ph === 'result') { if (lastRes) { B = (lastRes.team != null ? TEAM[lastRes.team].s + ' ' + TEAM[lastRes.team].n + '팀 ' : '') + lastRes.rank + '등'; U = lastRes.v + (lastRes.unit || ''); } else if (lastMsg) { B = lastMsg.b; U = lastMsg.s || ''; } else { B = '결과 발표'; U = '교실 화면을 보세요'; } }
      else if (isG) {
        if (lastMsg) { B = lastMsg.b; U = lastMsg.s || ''; cls = lastMsg.c || ''; }
        else if (P.ph === 'teacher') { B = '선생님이 답을 고르는 중'; U = '큰 화면을 보세요'; }
        else if (P.ph === 'review') { B = '선생님이 답을 확인 중'; U = '조금만 기다려요'; }
        else if (P.ph === 'show') { B = '큰 화면을 기억해요!'; U = ''; }
        else { B = ''; U = P.ask && P.ask.closed ? '마감됐어요. 큰 화면을 보세요' : '큰 화면을 보며 폰으로 답해요'; }
      }
      else if (P.gid === 'ox') {
        if (P.ph === 'play' && my) { const z = my[0] < 640 ? 'O' : my[0] > 960 ? 'X' : '-'; B = z === '-' ? '위험 구역!' : `지금 ${z} 구역`; U = z === '-' ? '어서 O나 X로 걸어가요' : `남은 시간 ${Math.ceil(st.left || 0)}초`; cls = z === 'O' ? 'blue' : z === 'X' ? 'red' : 'warn'; }
        else if (P.ph === 'closed') { B = '마감!'; U = my && my[2] === 'fall' ? '으악, 바닥이 갈라졌어요' : '정답 공개를 기다려요'; }
        else if (P.ph === 'reveal') { B = lastOx === 'right' ? '정답! +10점' : lastOx === 'wrong' ? '아쉬워요' : lastOx === 'fell' ? '떨어졌어요' : '정답 공개'; U = lastOx === 'right' && P.practice ? '연습판은 점수가 없어요' : '다음 문제에 다시 가운데에서 출발해요'; cls = lastOx === 'right' ? 'green' : ''; }
      } else if (P.gid === 'red') {
        if (!my) { B = '다음 판부터 함께해요'; }
        else if (my[2] === 'out') { B = '삐익! 걸렸어요'; U = '다음 판에 다시 나와요'; }
        else if (my[2] === 'fin') { B = `골인! ${my[3]}등`; cls = 'green'; }
        else if (P.ph === 'play') { if (st.it === 'look') { B = '멈춰!!'; U = '손을 떼요'; cls = 'red'; } else { B = '지금이야!'; U = '오른쪽으로 밀어요'; cls = 'green'; } }
        else { B = `${P.round}판 끝`; U = '다음 판을 기다려요'; }
      } else if (P.gid === 'maze') { if (my && my[2] === 'fin') { B = `보물 발견! ${my[3]}등`; cls = 'green'; } else { U = `출구는 오른쪽 끝 · 🚩 ${my ? my[5] || 0 : 0}/2${(st.cr || []).length ? ' · 게 조심' : ''} · 남은 ${Math.ceil(st.left || 0)}초`; } }
      else if (P.gid === 'terr') { if (my) { const fx = []; if (my[3] > 0) fx.push(`⚡ 번개 ${my[3]}초`); if (my[4] > 0) fx.push(`🛡 방패 ${my[4]}초`); if (my[5] > 0) fx.push(`❄ 느려짐 ${my[5]}초`); const T = TEAM[my[2]], stars = (st.lm || []).filter(o => o === my[2]).length; U = `${T.s} ${T.n}팀 ${(st.pc || [])[my[2]] || 0}%${stars ? ' ★' + stars : ''} · 남은 ${Math.ceil(st.left || 0)}초` + (fx.length ? ' · ' + fx.join(' ') : ''); } }
      else if (J) { const a = J.status(P, st, uid) || []; B = a[0] || ''; U = a[1] || ''; cls = a[2] || ''; }
      else if (P.gid === 'worm') { const ws = st.w || {}, mw = ws[uid]; if (mw) { const lf = mw[3] != null ? mw[3] : 5; if (mw[1] === 2) { B = '탈락!'; U = '부활 5번을 다 썼어요 · 큰 화면에서 친구들을 응원해요'; cls = 'red'; } else if (mw[1]) { B = '흩어졌어요!'; U = `2초 뒤 다시 출발 · 남은 부활 ${lf}번`; } else if (P.ph === 'intro' || P.ph === 'count') { B = '빨간 동그라미가 내 지렁이!'; U = '오른쪽 위 작은 지도에서 내 위치를 확인해요'; } else { const rank = 1 + Object.keys(ws).filter(i => ws[i][0] > mw[0]).length; U = `길이 ${mw[0]} · ${rank}등 · ❤ 부활 ${lf}번 · 남은 ${Math.ceil(st.left || 0)}초`; } } }
      if (P.paused) { B = '잠깐 멈춤'; U = ''; }
    }
    if (P.award && (P.scene === 'map' || P.scene === 'end')) {   // 모둠 순위: 큰 화면에서 다 공개된 뒤에만 폰에 우리 모둠 등수를 보여 준다
      const A = P.award, R = A.rows || [], r = R.find(o => o.tm === me.tm);
      if (awardShown(A, Net.now()) < R.length) { B = '두구두구두구…'; U = '큰 화면에서 모둠 순위를 발표해요'; cls = ''; }
      else if (r) { B = `${TEAM[r.tm].s} ${TEAM[r.tm].n}팀 ${r.rank}등!`; U = `🥇${r.m[0]} 🥈${r.m[1]} 🥉${r.m[2]} · 메달 ${r.v}개`; cls = r.rank === 1 ? 'green' : ''; }
    }
    if (big.textContent !== B) big.textContent = B; if (sub.textContent !== U) sub.textContent = U;
    msg.className = cls + (view && !B ? ' slim' : '');
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
