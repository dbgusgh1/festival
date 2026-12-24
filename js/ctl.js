/* 진행자 조종판. 노트북 화면의 조종판 창(?ctl=방번호), 선생님 폰, 교실 화면의 ⚙ 서랍이 같은 코드를 쓴다.
   - 전광판(교실 화면)에는 버튼·정답이 보이지 않게, 진행은 조종판 창이나 선생님 폰에서 한다.
   - 조종판이 연결되어 있으면 전광판의 ⚙ 서랍은 숨고, 정답 고르기 같은 비밀 정보도 서랍에 그리지 않는다. */
function buildControl(root, ctx) {
  const o = { practice: false, src: 'default', n: 0, auto: true, theme: '', collide: true, nteams: 4, mode: 'race', k: 3, spots: 0, lv: 2, time: 0, rev: 1, tight: 0, snowdur: 0, solodur: 0 };
  const send = ctx.send, S = ctx.S;
  const btn = (t, fn, cls) => el('button', { class: 'b ' + (cls || ''), text: t, onclick: fn });
  const h = t => el('h3', { text: t });
  const sel = (key, pairs) => { const s = el('select', { onchange: e => { const v = e.target.value; o[key] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v; } }, pairs.map(([v, t]) => el('option', { value: v, text: t }))); s.value = String(o[key]); return s; };
  const lab = (t, node) => el('label', { class: 'opt' }, [el('span', { text: t }), node]);

  const status = el('div', { class: 'cstat' });
  const target = el('input', { type: 'number', min: 1, max: 200, placeholder: '예: 30', class: 'num' });
  const tErr = el('div', { class: 'err' });
  const lobby = el('div', { class: 'cblk' }, [h('입장'), el('div', { class: 'row' }, [lab('목표 인원', target), btn('목표 인원이 되면 자동 시작', () => { const n = parseInt(target.value, 10); if (!(n >= 1 && n <= 200)) { tErr.textContent = '1에서 200 사이 숫자를 넣어 주세요.'; return; } tErr.textContent = ''; send({ t: 'target', n }); })]), tErr,
    el('div', { class: 'row' }, [btn('자동 시작 취소', () => send({ t: 'cancel' })), btn('현재 인원으로 시작', () => send({ t: 'begin' }), 'pri')])]);

  const grid = el('div', { class: 'dgrid' }, Object.keys(GAMES).sort((a, b) => GAMES[a].no - GAMES[b].no).map(id => {
    const g = GAMES[id];
    return el('button', { class: 'dest' + (g.ready ? '' : ' off'), disabled: !g.ready || null, onclick: () => send({ t: 'go', gid: id, o: Object.assign({}, o) }) }, [el('b', { text: g.icon + ' ' + g.place }), el('span', { text: g.name + (g.team ? ' · 팀전' : '') + (g.ready ? '' : ' · 준비 중') })]);
  }));
  const pr = el('input', { type: 'checkbox', onchange: e => (o.practice = e.target.checked) });
  const kIn = el('input', { type: 'number', min: 1, max: 50, value: 3, class: 'num', onchange: e => (o.k = Math.max(1, parseInt(e.target.value, 10) || 1)) });
  const lvBtns = [1, 2, 3].map(v => el('button', { class: 'lvbtn lv' + v + (o.lv === v ? ' on' : ''), text: ['', '하 · 쉽게', '중 · 보통', '상 · 어렵게'][v], onclick: () => { o.lv = v; lvBtns.forEach((b, k) => b.classList.toggle('on', k + 1 === v)); } }));
  // 선생님 퀴즈 문제 고르기: 기본 문제 + 내 문제 중에서 체크. 안 고르면 무작위 5개
  const tqList = el('div', { class: 'tqlist' }), tqInfo = el('span', { class: 'hint' }); let tqMine = [];
  const tqAll = () => TQ_DEFAULT.map(q => Object.assign({ src: '기본' }, q)).concat(tqMine.map(q => Object.assign({ src: '내 문제' }, q)));
  let tqOrder = []; const tqSync = () => { const all = tqAll(), on = [...tqList.querySelectorAll('input:checked')].map(i => all[+i.value]).filter(Boolean); tqOrder = tqOrder.filter(t => on.some(q => q.q === t)).concat(on.map(q => q.q).filter(t => !tqOrder.includes(t))); o.tqPick = tqOrder.map(t => on.find(q => q.q === t)).map(q => ({ q: q.q, o: q.o, a: q.a != null ? q.a : null })); tqInfo.textContent = o.tqPick.length ? `${o.tqPick.length}문제 골랐어요 (고른 순서대로 나와요)` : '안 고르면 무작위 5문제'; };
  const tqDraw = () => { const keep = new Set((o.tqPick || []).map(q => q.q)); tqList.replaceChildren(...tqAll().map((q, k) => el('label', { class: 'tqrow' }, [el('input', { type: 'checkbox', value: k, checked: keep.has(q.q) || null, onchange: tqSync }), el('span', { text: `[${q.src}] ${q.q} — ${q.o.join(' / ')}` })]))); tqSync(); };
  if (Net.uid()) Net.on('teachers/' + Net.uid() + '/q/tq', v => { tqMine = Object.values(v || {}); tqDraw(); });
  const tqBox = el('details', { class: 'plbox' }, [el('summary', { text: '🎤 선생님 퀴즈 문제 고르기' }), el('div', { class: 'row wrap' }, [btn('모두 고르기', () => { tqList.querySelectorAll('input').forEach(i => (i.checked = true)); tqSync(); }, 'sm'), btn('모두 빼기', () => { tqList.querySelectorAll('input').forEach(i => (i.checked = false)); tqSync(); }, 'sm'), tqInfo]), tqList,
    el('div', { class: 'hint', text: '내 문제는 선생님 첫 화면의 「문제·사진 관리」에서 추가해요. 고른 뒤 아래 🎤 퀴즈쇼 스튜디오를 누르세요.' })]);
  tqDraw();
  const bRestart = btn('🔄 지금 게임 다시하기 (아래에서 고른 난이도·설정으로)', () => send({ t: 'restart', o: Object.assign({}, o) }), 'warn');
  const dest = el('div', { class: 'cblk' }, [h('난이도와 여행지 고르기 (누르면 바로 날아가요)'), bRestart,
    el('div', { class: 'lvrow' }, [el('span', { text: '난이도' }), ...lvBtns]),
    grid, tqBox]);
  const more = el('div', { class: 'cblk' }, [h('세부 설정 (필요할 때만)'),
    el('div', { class: 'opts' }, [lab('연습판', pr),
      lab('문제 출처', sel('src', [['default', '기본 문제'], ['mine', '내 문제'], ['shared', '공용 창고'], ['mix', '모두 섞어서']])),
      lab('문제·판 수', sel('n', [[0, '게임 기본값'], [1, '1'], [3, '3'], [5, '5'], [8, '8'], [10, '10'], [15, '15'], [20, '20']])),
      lab('OX 제한 시간', sel('time', [[0, '기본 15초'], [5, '5초'], [7, '7초'], [10, '10초'], [15, '15초'], [20, '20초'], [30, '30초'], [60, '60초']])),
      lab('OX 부활 횟수', sel('rev', [[0, '0회'], [1, '1회'], [2, '2회'], [3, '3회'], [4, '4회'], [5, '5회']])),
      lab('술래', sel('auto', [['true', '자동'], ['false', '선생님이 직접']])),
      lab('미로 모양', sel('tight', [[0, '보통 (돌아가는 길 있음)'], [1, '꽉 막힌 미로 (막다른 길만)']])),
      lab('땅따먹기 맵', sel('theme', [['', '무작위'], ['city', '흑백 도시'], ['desert', '사막'], ['sea', '바닷속'], ['night', '밤하늘']])),
      lab('지렁이 충돌', sel('collide', [['true', '켜기'], ['false', '끄기']])),
      lab('눈싸움 한 판', sel('snowdur', [[0, '기본 5분'], [180, '3분'], [300, '5분'], [420, '7분']])),
      lab('지뢰·붕어빵·벽돌·줄다리기 시간', sel('solodur', [[0, '기본(3분 · 줄다리기 2분)'], [120, '2분'], [180, '3분'], [240, '4분'], [300, '5분']])),
      lab('틀린 곳', sel('spots', [[0, '난이도대로'], [3, '3곳'], [5, '5곳'], [7, '7곳']])),
      lab('구슬 경주', sel('mode', [['race', '경주 모드'], ['lottery', '행운 추첨']])), lab('당첨 인원', kIn)])]);

  const bStart = btn('시작', () => send({ t: 'start' }), 'pri'), bPause = btn('일시정지', () => send({ t: 'pause' })), bReveal = btn('정답 공개', () => send({ t: 'reveal' }), 'pri');
  const bNext = btn('다음', () => send({ t: 'next' }), 'pri'), bLook = btn('돌아보기!', () => send({ t: 'look' }), 'warn'), bEnd = btn('지금 끝내고 결과 보기', () => send({ t: 'end' })), bMap = btn('지도로 돌아가기', () => send({ t: 'map' }));
  const bStop = btn('✋ 그만! (미로 끝내기)', () => send({ t: 'end' }), 'warn big');
  const bQr = btn('📱 입장 QR 띄우기', () => send({ t: 'qr' }));
  const bCan = btn('', () => send({ t: S.pub.can }), 'pri');
  const secret = el('div', { class: 'secret' });
  const game = el('div', { class: 'cblk' }, [h('게임 진행'), el('div', { class: 'row wrap' }, [bStart, bStop, bCan, bPause, bReveal, bNext, bLook, bEnd, bMap]), secret]);
  // v4.6 팡팡 워프컵: 시작 전 방 배정 보기 · 학생 두 명을 차례로 눌러 자리 바꾸기(원본 seatSwap) / 경기 중 자기장 속도·전원 선물(원본 교사 모드)
  const pgBox = el('div', { class: 'pgbox' }); game.append(pgBox);
  let pgKey = '', pgSel = null;
  const pgName = id => (S.players && S.players[id] ? nameOf(S.players[id]) : '?');
  function pgDraw() {
    const P = S.pub || {}, pg = (S.priv || {}).pg, on = P.scene === 'game' && P.gid === 'pang';
    if (!on) { if (pgKey) { pgKey = ''; pgSel = null; pgBox.replaceChildren(); } return; }
    const key = P.ph + '|' + JSON.stringify(pg || null) + '|' + pgSel + '|' + (pg ? pg.rooms.map(r => r.map(pgName).join(',')).join('|') : '');
    if (key === pgKey) return; pgKey = key;
    const kids = [el('h3', { text: '💣 팡팡팡' })];
    if (P.ph === 'intro' && pg) {
      kids.push(el('div', { class: 'hint', text: (pg.pr ? '연습판 · ' : '') + (pg.R > 1 ? `예선 ${pg.R}개 방 → 결승 ${pg.F}명` : '방 1개(결승 없이 마지막까지 살아남기)') + ' · 이름을 누른 뒤 바꿀 학생을 누르면 두 자리가 바뀌어요' }));
      if (pg.big > 6) kids.push(el('div', { class: 'err', text: `한 방에 ${pg.big}명인 방이 있어요(37명 이상). 그대로 시작해도 돼요.` }));
      const pick = id => { if (!pgSel) pgSel = id; else { if (pgSel !== id) send({ t: 'pgswap', a: pgSel, b: id }); pgSel = null; } pgKey = ''; pgDraw(); };
      const roomEl = (ids, r) => el('div', { class: 'pgroom' }, [el('b', { text: (pg.R > 1 ? (r + 1) + '방' : '방') + ' · ' + ids.length + '명' })].concat(ids.map(id => btn(pgName(id), () => pick(id), 'sm' + (pgSel === id ? ' pri' : '')))));
      kids.push(el('div', { class: 'pgrooms' }, pg.rooms.map(roomEl)));
    } else if (P.ph === 'play' || P.ph === 'count') {
      kids.push(el('div', { class: 'row wrap' }, [btn(pg && pg.fast ? '🌀 자기장 ×1.5 (보통으로)' : '🌀 자기장 ×1 (빠르게)', () => send({ t: 'pgfast' })), btn('🎁 전원 선물', () => send({ t: 'pggift' }))]));
      kids.push(el('div', { class: 'hint', text: '원본 교사 모드: 예선 자기장 속도 · 살아 있는 모두에게 같은 아이템 하나. 결승은 자기장이 없어요.' }));
    }
    pgBox.replaceChildren(...kids);
  }

  const plist = el('div', { class: 'plist' });
  // 모둠 편성(v5.0): 색깔 칸 판. 학생은 폰에서 고르고, 선생님은 이름을 누른 뒤(여러 명 가능) 칸을 누르거나 끌어다 놓는다. 🧊 얼음이면 학생은 못 바꾼다
  const bTsel = btn('', () => send({ t: 'tsel', on: !(S.pub.tsel && S.pub.tsel.on), n: o.nteams }), 'sm');
  const bTlock = btn('', () => send({ t: 'tsel', on: true, n: o.nteams, lock: !(S.pub.tsel && S.pub.tsel.lock) }), 'ice');
  const nSel = sel('nteams', [[2, '2모둠'], [3, '3모둠'], [4, '4모둠'], [5, '5모둠'], [6, '6모둠']]);
  nSel.addEventListener('change', () => { if (S.pub.tsel && S.pub.tsel.on) send({ t: 'tsel', on: true, n: o.nteams, lock: !!S.pub.tsel.lock }); });
  const tInfo = el('div', { class: 'hint' }), tBoard = el('div', { class: 'tboard' }), picked = new Set(); let tbKey = '';
  const moveTo = (ids, k) => { send({ t: 'team', pids: ids, tm: k }); picked.clear(); tbKey = ''; update(); };
  function drawBoard(ids, n) {
    for (const id of [...picked]) if (!ids.includes(id)) picked.delete(id);
    const key = n + '|' + ids.map(id => id + (S.players[id].tm ?? '') + S.players[id].n + (picked.has(id) ? '*' : '')).join(','); if (key === tbKey) return; tbKey = key;
    const col = k => {
      const T = k == null ? { n: '아직 안 고름', s: '❔', c: '#8d8478', d: '#6b5a45' } : TEAM[k], L = ids.filter(id => { const tm = S.players[id].tm; return k == null ? tm == null || tm >= n : tm === k; });
      const d = el('div', { class: 'tcol' + (k == null ? ' none' : '') + (picked.size ? ' can' : ''), style: `border-color:${T.d};background:${T.c}22`, onclick: () => { if (picked.size) moveTo([...picked], k); } }, [
        el('div', { class: 'tch', style: `background:${T.c}`, text: `${T.s} ${T.n} ${L.length}명` }),
        el('div', { class: 'tcl' }, L.map(id => el('button', { class: 'tchip' + (picked.has(id) ? ' on' : ''), draggable: 'true', text: S.players[id].n, onclick: e => { e.stopPropagation(); if (picked.has(id)) picked.delete(id); else picked.add(id); tbKey = ''; update(); }, ondragstart: e => { e.dataTransfer.setData('text/plain', id); } })))]);
      d.addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); }); d.addEventListener('dragleave', () => d.classList.remove('over'));
      d.addEventListener('drop', e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (S.players[id]) moveTo(picked.has(id) ? [...picked] : [id], k); });
      return d;
    };
    tBoard.replaceChildren(col(null), ...Array.from({ length: n }, (_, k) => col(k)));
  }
  const bFill = btn('안 고른 친구만 채우기', () => send({ t: 'tfill' }), 'sm');
  const tOpts = el('div', { class: 'row wrap' }, [lab('모둠 수', nSel), btn('🎲 모두 섞어서 나누기', () => { if (confirm('지금 모둠을 지우고 모두 새로 섞을까요?')) send({ t: 'teams', n: o.nteams }); }, 'sm'), bFill]);
  const teamBlk = el('div', { class: 'cblk' }, [h('👥 모둠 편성'), bTlock, tInfo, tBoard, tOpts, el('div', { class: 'row' }, [bTsel])]);
  const pCount = el('summary', { text: '참가자 목록' });
  const people = el('div', { class: 'cblk' }, [h('참가자'),
    el('div', { class: 'row wrap' }, [bQr, el('span', { class: 'hint', text: '중간에 나갔다 온 친구, 늦게 온 친구는 이 QR로 들어와요. 지도 화면에서는 저절로 보여요.' })]),
    el('details', { class: 'plbox' }, [pCount, el('div', { class: 'hint', text: '✏️ 이름 다시 = 내보낸 뒤 새 이름으로 다시 들어오게 해요. 🚫 강퇴 = 이 방에 다시 못 들어와요.' }), plist])]);
  // 모둠 순위: 게임마다 1·2·3등 안에 든 친구의 메달을 모은 것
  const bAwNow = btn('📊 지금 순위 보여 주기', () => send({ t: 'award' })), bAwFin = btn('🏆 최종 순위 발표 (꼴찌부터)', () => send({ t: 'award', fin: 1 }), 'pri'), bAwOff = btn('순위 화면 닫기', () => send({ t: 'award', off: 1 }), 'warn');
  const award = el('div', { class: 'cblk' }, [h('🏆 모둠 순위'), el('div', { class: 'row wrap' }, [bAwNow, bAwFin, bAwOff]), el('div', { class: 'hint', text: '게임마다 1·2·3등 안에 든 친구만 메달로 기록해요. 메달이 많은 모둠이 이겨요(같으면 금 → 은 순). 연습 판과 반 전체 게임은 빼요.' })]);
  const letter = el('input', { type: 'text', maxlength: 80, placeholder: '예: 한 학기 동안 고마웠어' });
  const fin = el('div', { class: 'cblk' }, [h('마무리'), lab('편지 끝에 붙일 한마디', letter), el('div', { class: 'row' }, [btn('한마디 저장', () => send({ t: 'letter', text: letter.value })), btn('행사 마치기 (교실로 돌아오기)', () => send({ t: 'finish' }), 'pri')])]);
  // 처음 상태로 되돌리기: 다음 반 수업이나 처음부터 다시 할 때
  const reset = el('div', { class: 'cblk' }, [h('처음 상태로 되돌리기'),
    el('div', { class: 'row wrap' }, [
      btn('🔁 처음부터 (학생은 그대로)', () => { if (confirm('점수·여행 기록을 모두 지우고 입장 화면으로 돌아갈까요?\n학생들은 방에 그대로 남아 있어요.')) send({ t: 'reset' }); }, 'warn'),
      btn('🧹 처음부터 + 학생 모두 내보내기', () => { if (confirm('점수·여행 기록을 지우고 학생도 모두 내보낼까요?\n학생들은 같은 QR로 다시 들어와야 해요. (다음 반 수업할 때)')) send({ t: 'reset', kick: true }); }, 'warn')]),
    el('div', { class: 'hint', text: '방 번호와 QR은 그대로예요. 강퇴한 학생은 계속 못 들어와요.' })]);
  const test = el('div', { class: 'cblk' }, [h('시험용 (실제 학생이 아닌 가상 참가자)'), el('div', { class: 'row' }, [btn('가상 참가자 10명 넣기', () => send({ t: 'bots', n: 10 })), btn('가상 참가자 지우기', () => send({ t: 'nobots' }))])]);
  // 배경음악(v3.6): 소리는 전광판 컴퓨터에서 난다. 켜고 끄기·크기만 여기서
  const bBgm = btn('', () => send({ t: 'bgm' })), bVolDn = btn('🔉 작게', () => send({ t: 'vol', d: -1 }), 'sm'), bVolUp = btn('🔊 크게', () => send({ t: 'vol', d: 1 }), 'sm'), volTxt = el('span', { class: 'hint' });
  const sound = el('div', { class: 'cblk' }, [h('소리'), el('div', { class: 'row wrap' }, [bBgm, bVolDn, volTxt, bVolUp]),
    el('div', { class: 'hint', text: '소리는 전광판(교실 화면) 컴퓨터에서 나요. 전광판에 "🔇 소리 켜기"가 보이면 전광판 화면을 한 번 눌러 주세요. 무궁화·박자·초 세기 게임은 음악 없이 해요.' })]);
  root.replaceChildren(status, lobby, teamBlk, game, award, sound, people, dest, fin, reset, more, test);
  const show = (n, v) => (n.style.display = v ? '' : 'none');
  const teamPick = (id, tm) => {
    const n = Math.max(2, (S.pub.tsel && S.pub.tsel.n) || o.nteams || 4), s2 = el('select', { class: 'tm', onchange: e => send({ t: 'team', pid: id, tm: e.target.value === '' ? null : +e.target.value }) });
    s2.append(el('option', { value: '', text: '모둠 없음' })); for (let k = 0; k < n; k++) s2.append(el('option', { value: k, text: TEAM[k].s + ' ' + TEAM[k].n }));
    s2.value = tm != null && tm < n ? String(tm) : ''; if (tm != null && TEAM[tm]) s2.style.background = TEAM[tm].c; return s2;
  };
  let pkey = '', skey = '';
  const warn = () => ctx.screen ? el('div', { class: 'err', text: '이 서랍은 전광판에 비쳐요. 노트북 조종판 창이나 선생님 폰에서 하세요.' }) : null;

  function drawSecret() {
    const pv = S.priv || {}, P = S.pub || {};
    if (ctx.screen && (pv.need === 'tans' || (pv.review && P.ph === 'review'))) {   // 전광판 서랍에는 비밀 정보를 그리지 않는다
      secret.replaceChildren(el('div', { class: 'err', text: '정답 고르기·답 검토는 전광판에 보이지 않게 노트북 조종판 창이나 선생님 폰에서 해요.' }), el('button', { class: 'b', text: '그래도 여기서 하기 (화면에 보여요)', onclick: () => { ctx.screen = false; skey = ''; update(); ctx.screen = true; } }));
      return;
    }
    if (pv.need === 'tans') {
      secret.replaceChildren(el('h3', { text: '선생님 답 몰래 고르기' }), ...[warn()].filter(Boolean), el('div', { class: 'hint', text: pv.q }),
        el('div', { class: 'dgrid' }, pv.o.map((t, k) => btn(SYM[k] + ' ' + t, () => send({ t: 'tans', v: k })))));
    } else if (pv.review && P.ph === 'review') {
      const groups = pv.review;
      secret.replaceChildren(el('h3', { text: '답 검토 (묶기·제외·가리기 후 점수 확정)' }), ...[warn()].filter(Boolean),
        ...groups.map(g => {
          const into = el('select', { onchange: e => { if (e.target.value) send({ t: 'smerge', from: g.k, into: e.target.value }); } }, [el('option', { value: '', text: '같은 답으로 묶기…' }), ...groups.filter(x => x.k !== g.k).map(x => el('option', { value: x.k, text: x.label }))]);
          return el('div', { class: 'prow' }, [el('span', { class: 'pn', text: `${g.label} · ${g.n}명` + (g.out ? ' (제외)' : '') + (g.hide ? ' (가림)' : '') }), into, btn(g.out ? '제외 취소' : '주제와 안 맞음', () => send({ t: 'sout', k: g.k }), 'sm'), btn(g.hide ? '보이기' : '가리기', () => send({ t: 'shide', k: g.k }), 'sm')]);
        }));
    } else secret.replaceChildren();
  }
  function update() {
    const P = S.pub || {}, ids = Object.keys(S.players || {}).filter(id => S.players[id] && S.players[id].c);
    const g = GAMES[P.gid], where = { lobby: '입장 대기', map: '지도에서 여행지 고르는 중', fly: '이동 중', game: g ? g.place + ' · ' + g.name + (P.lv ? ' · 난이도 ' + LVNAME[P.lv] : '') : '', end: '행사 마침' }[P.scene] || '';
    status.textContent = `방 ${ctx.code} · ${ids.length}명 · ${where}` + (P.practice && P.scene === 'game' ? ' · 연습판' : '');
    // v4.9 연결 지연: 폰이 20초에 한 번 잰 값(players/id/lg = [서버 왕복 ms, 교실→폰 ms])을 모아 한 줄로 보여 준다
    { const L = ids.map(id => ({ id, v: S.players[id].lg })).filter(o => o.v && o.v[0] > 0 && !S.players[o.id].bot);
      if (L.length) { const rt = L.map(o => o.v[0]).sort((a, b) => a - b), dn = L.map(o => o.v[1] || 0).sort((a, b) => a - b), med = a => a[a.length >> 1], worst = L.reduce((a, b) => (b.v[0] > a.v[0] ? b : a));
        const feel = Math.round(med(rt) + med(dn) + 90), tag = feel < 250 ? '좋음' : feel < 400 ? '보통' : '느림';
        status.textContent += `\n📶 폰↔서버 왕복 ${med(rt)}ms · 교실→폰 ${med(dn)}ms · 누른 뒤 보이기까지 약 ${feel}ms (${tag}) · 가장 느린 폰 ${pgName(worst.id)} ${worst.v[0]}ms (${L.length}대)`; status.style.whiteSpace = 'pre-line'; } }
    show(lobby, P.scene === 'lobby'); show(dest, P.scene === 'map' || P.scene === 'game' || P.scene === 'end'); show(bRestart, P.scene === 'game' && !!GAMES[P.gid]);
    show(game, P.scene === 'game'); show(fin, P.scene !== 'lobby'); show(more, P.scene === 'map' || P.scene === 'lobby' || (P.scene === 'game' && P.ph === 'result') || P.scene === 'end');
    const ts = P.tsel || {}; if (ts.on && ts.n && document.activeElement !== nSel && String(ts.n) !== nSel.value) { o.nteams = ts.n; nSel.value = String(ts.n); }
    bTsel.textContent = ts.on ? '모둠 편성 끄기' : '👥 모둠 편성 켜기'; bTsel.className = 'b' + (ts.on ? ' sm' : ' pri');
    show(teamBlk, P.scene !== 'game' && P.scene !== 'fly'); show(tBoard, !!ts.on); show(tOpts, !!ts.on); if (ts.on) drawBoard(ids, ts.n || 4);
    show(award, P.scene === 'map' || P.scene === 'end' || (P.scene === 'game' && P.ph === 'result')); show(bAwOff, !!P.award); const noTm = ids.filter(id => S.players[id].tm == null || (ts.on && S.players[id].tm >= ts.n)).length; show(bFill, !!noTm);
    show(bTlock, !!ts.on); bTlock.textContent = ts.lock ? '🔥 땡! (학생이 다시 고를 수 있게)' : '🧊 얼음! (학생은 못 바꾸게)'; bTlock.className = 'b ' + (ts.lock ? 'warn' : 'ice');
    tInfo.textContent = !ts.on ? '켜면 학생 폰에 색깔 고르는 칸이 나와요. (모둠 게임은 꺼져 있어도 자동으로 나눠요)' : picked.size ? `${picked.size}명 골랐어요 → 옮길 모둠 칸을 누르세요` : (ts.lock ? '🧊 얼음 중: 학생은 못 바꾸고 선생님만 옮길 수 있어요. ' : P.scene === 'lobby' ? '학생이 폰에서 고르는 중이에요. ' : '여행 중에는 선생님만 옮길 수 있어요. ') + '이름을 누르고 칸을 누르거나, 끌어다 놓으세요.' + (noTm ? ` (안 고른 ${noTm}명은 출발할 때 자동으로 들어가요)` : '');
    pCount.textContent = `참가자 목록 (${ids.length}명) · 눌러서 펼치기`;
    show(bStart, P.ph === 'intro'); show(bPause, P.ph === 'play' || (P.gid === 'ox' && P.ph === 'reveal')); bPause.textContent = P.paused ? '계속하기' : '일시정지';
    show(bStop, P.gid === 'maze' && P.ph === 'play');
    bQr.textContent = P.qr ? '📱 입장 QR 숨기기' : '📱 입장 QR 전광판에 띄우기'; show(bQr, P.scene && P.scene !== 'lobby');
    show(bReveal, P.gid === 'ox' && P.ph === 'closed');
    show(bNext, (P.gid === 'ox' && P.ph === 'reveal') || (P.gid === 'red' && P.ph === 'roundend'));
    bNext.textContent = P.gid === 'ox' ? (P.q && P.q.n < P.q.total ? '기다리지 않고 바로 다음 문제' : '바로 결과 보기') : (P.round < P.rounds ? '다음 판' : '결과 보기');
    show(bCan, !!P.can && P.ph !== 'result' && P.ph !== 'intro'); bCan.textContent = P.canLabel || '다음';
    show(bLook, P.gid === 'red' && P.ph === 'play' && P.manual); show(bEnd, P.ph && P.ph !== 'result');
    const bg = P.bgm || { on: true, v: 7 }; bBgm.textContent = bg.on ? '🎵 배경음악 켜짐 (끄기)' : '🔇 배경음악 꺼짐 (켜기)'; bBgm.className = 'b' + (bg.on ? ' pri' : ''); volTxt.textContent = '크기 ' + bg.v + ' / 10';
    const sk = JSON.stringify(S.priv || {}) + P.ph; if (sk !== skey) { skey = sk; drawSecret(); }
    pgDraw();
    const key = ids.map(id => id + (S.players[id].tm ?? '') + (S.players[id].hide ? 'h' : '')).join(',') + '|' + (ts.n || 0);
    if (key !== pkey) {
      pkey = key;
      plist.replaceChildren(...ids.map(id => { const p = S.players[id], T = p.tm != null ? TEAM[p.tm] : null;
        return el('div', { class: 'prow' }, [el('span', { class: 'pn', text: p.n + (p.hide ? ' (가려짐)' : '') }), teamPick(id, p.tm), btn(p.hide ? '보이기' : '이름 가리기', () => send({ t: 'hide', pid: id }), 'sm'), btn('✏️ 이름 다시', () => { if (confirm(`'${p.n}' 학생을 내보낼까요?\n새 이름으로 다시 들어올 수 있어요.`)) send({ t: 'kick', pid: id }); }, 'sm'), btn('🚫 강퇴', () => { if (confirm(`'${p.n}' 학생을 강퇴할까요?\n이 방에는 다시 들어올 수 없어요.`)) send({ t: 'ban', pid: id }); }, 'sm warn')]); }));
    }
  }
  update();
  // 노트북 조종판 창: 스페이스 = 지금 할 진행 버튼, P = 일시정지 (입력 칸에 글을 쓰는 중에는 무시)
  const keyGo = () => [bStart, bCan, bReveal, bNext].find(b => b.style.display !== 'none' && b.isConnected && b.offsetParent);
  if (!ctx.screen) addEventListener('keydown', e => {
    if (!root.isConnected || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
    if (e.code === 'Space') { const b = keyGo(); e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); if (b && !e.repeat) b.click(); }
    else if (e.key === 'p' || e.key === 'P' || e.key === 'ㅔ') { if (bPause.style.display !== 'none') bPause.click(); }
  });
  return { update, opts: () => Object.assign({}, o) };
}

/* 선생님 폰 조종 화면 */
async function startCtl(code) {
  const base = 'rooms/' + code, app = $('#app'); document.body.className = 'ctl';
  const meta = await Net.get(base + '/meta');
  if (!meta || meta.owner !== Net.uid()) { app.replaceChildren(el('div', { class: 'card', text: '이 방을 연 선생님 계정으로 로그인해야 조종할 수 있어요.' })); return; }
  const S = { pub: {}, players: {}, priv: {} }, box = el('div', { class: 'ctlbox' });
  // 설정(잘 안 보이는 곳): 선생님 폰 연결 QR. 전광판에는 절대 띄우지 않는다.
  const phoneUrl = appUrl('?ctl=' + code), qr = el('div', { class: 'ctlqr' });
  const setup = el('details', { class: 'cset' }, [el('summary', { text: '⚙ 설정 · 선생님 폰으로도 조종하기' }),
    el('div', { class: 'hint', text: '폰 카메라로 아래 QR을 찍고, 같은 선생님 아이디로 로그인하면 폰도 조종판이 돼요. 노트북 창과 폰을 함께 써도 서로 맞춰져요.' }), qr,
    el('div', { class: 'hint', text: phoneUrl }),
    el('div', { class: 'hint', text: '키보드: 스페이스 = 지금 할 진행(시작·공개·다음) · P = 일시정지' }),
    navLink('문제·사진 관리 (선생님 첫 화면)', '?teacher')]);
  setup.addEventListener('toggle', () => { if (setup.open && !qr.firstChild) { if (window.QRCode) new QRCode(qr, { text: phoneUrl, width: 200, height: 200 }); else qr.textContent = 'QR을 만들 수 없어요. 위 주소를 폰에서 여세요.'; } });
  app.replaceChildren(el('h2', { text: `진행자 조종판 · 방 ${code}` }), el('div', { class: 'hint', text: '이 창은 선생님만 보는 노트북 화면에 두고, 전광판 창은 빔·TV 화면에 전체 화면(F11)으로 띄워요.' }), box, setup);
  const ui = buildControl(box, { code, S, send: m => Net.set(base + '/cmd', Object.assign({ ts: Net.now(), id: Math.random() }, m)) });
  // 전광판에 "조종판이 연결됐어요"를 알린다 → 전광판의 ⚙ 버튼과 안내가 숨는다
  const beat = () => { if (!box.isConnected) { clearInterval(hb); return; } Net.set(base + '/meta/ctl', Net.now()); };
  const hb = setInterval(beat, 3000); beat();
  Net.on(base + '/pub', v => { S.pub = v || {}; ui.update(); }); Net.on(base + '/players', v => { S.players = v || {}; ui.update(); }); Net.on(base + '/priv', v => { S.priv = v || {}; ui.update(); });
}
