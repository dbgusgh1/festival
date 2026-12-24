/* 우리 반 게임 페스티벌 — 26 💣 팡팡 워프컵 판정(v4.6). sim.js·sim3.js와 같은 방식: 그리기·통신 없이 계산만 → Node로 자동 시험(test/sim4.test.js)
   원본: pang/index.html (혼자 연습용, 고치지 않음). 규칙·맵·아이템·AI·워프·결승 선발·퀴즈 부활은 원본 코드를 그대로 옮겼고,
   바뀐 것은 연결 방식뿐이다: 원본은 방장 폰이 PeerJS로 계산했지만, 여기서는 교실 화면 한 곳이 6개 예선 방 + 결승을 모두 계산한다.
   ─ 방 나누기(split): 예선은 늘 6개 방, 들어온 인원을 고르게(방마다 많아야 1명 차이). 12명 미만이면 방 수를 줄이고(방마다 2명 이상), 1명이면 연습판(AI 4명과)
   ─ 결승 인원: 원본 5명. 방이 6개보다 적으면 방 수만큼. 방이 1개면 결승 없이 그 방 1등이 우승
   ─ 폰으로 보내는 것: 방마다 따로(packRoom) — 맵은 처음 한 번(base) + 바뀐 칸만(x), 사람·폭탄·불꽃·아이템은 글자 몇 개씩 */
(function (root, f) {
  if (typeof module !== 'undefined' && module.exports) module.exports = f(require('./sim.js'));
  else root.Sim4 = f(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  const rng = Sim.rng;
  const N = 195, D = [1, -1, -13, 13];
  const R = Math.round, abs = Math.abs;
  const X = k => k % 13, Y = k => Math.floor(k / 13);
  const pos = p => R(p.x) + 13 * R(p.y), dist = (a, b) => abs(X(a) - X(b)) + abs(Y(a) - Y(b)), depth = k => Math.min(X(k), 12 - X(k), Y(k), 14 - Y(k));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ICONS = ['💣', '🔥', '👟', '🧤', '✖️', '⏱️', '🐢', '🐝', '🛸'];
  const EMO = ['😂', '😱', '🔥'];
  const SKINS = '학생 소녀 소년 회사원 아빠 개구리 아기 고양이 강아지 토끼'.split(' ');
  /* 맵 7개(원본 lands 그대로): [이름, 특징, 색(바닥·바닥2·벽 가운데·벽 밝은·벽 어두운), 기호, 위 5줄 × 왼쪽 6칸(좌우·위아래 대칭)] */
  const LANDS = [
    ['🌳 클래식 공원', '클로버 위에서 가속'],
    ['⚓ 보물섬 갑판', '중앙 갑판에서 가속', 'df994e efb866 109dbb 81fff2 086389', '✦', ['..wgtw', '.#.#w#', 'gw.#..', 'w#w.g.', '.t..#.']],
    ['❄ 얼음 빙하', '빙판에서 가속', '91dcfb c4f4ff 609af6 f5ffff 3754ab', '❄', ['..gw.w', '.##t.#', 'w..w.g', 't.##..', 'g.w...']],
    ['🌿 정글 유적', '꽃밭에서 은신과 가속', '51965e 63aa54 637049 cac988 384c31', '♥', ['..w#wg', '.g.t.#', 'w#.#.w', '#.w.g.', 'w.t#..']],
    ['🌋 용암 화산', '열기 위에서 가속', '73607a 867283 4a3546 956157 2f1c36', '◆', ['..wg.t', '.###.w', 'g..w.#', 't#w.g.', '...w..']],
    ['⚡ 사이버 네온', '네온 통로에서 가속', '344480 3e5292 532ab5 9c6bff 211252', '⚡', ['..t#w.', '.w.g.#', '#.w#..', 'gw.t.g', '.#w...']],
    ['⚽ 학교 운동장', '하프라인에서 가속', '42bd83 74d58c 2365bd 60abff 173974', '★', ['..wgtw', '.#w#.#', 't.g..w', 'w#..#.', 'g.w...']]
  ];
  const ROW6 = ['', '.w#g..', 'g.w.#.', 'w.g#w.', '.wgw..', 'g.#.w.', 'w.g...'], ROW7 = ['', 'wt....', '.t.g..', 'g.wt..', 'w.t...', '.wt...', 't.w...'];
  // 처음 자리: 원본 5곳(네 모서리 + 가운데) + 6명 이상인 방을 위한 4곳(위·아래 가운데, 왼쪽·오른쪽 가운데)
  const SPAWN = [14, 24, 170, 180, 97, 19, 175, 92, 102];
  const ROOM_LAND = [0, 2, 1, 4, 5, 3], HALL_LAND = 6;   // 예선 1~6방 맵(원본 createArena 그대로), 결승·대기실은 학교 운동장
  const HALL_X = [3, 6, 9, 3, 6, 9];
  // 부활 퀴즈(원본 bank 12문제 그대로): [문제, 정답, 오답]
  const QUIZ = [['축구에서 한 팀의 기본 인원은?', 11, 9], ['탁구 한 게임의 기본 목표 점수는?', 11, 15], ['풋살 한 팀의 기본 인원은?', 5, 6], ['배드민턴 복식 한 팀은?', 2, 4], ['농구 자유투 성공은 몇 점?', 1, 2], ['배구 실내 6인제 한 팀의 인원은?', 6, 7],
    ['탁구 듀스 이후 필요한 점수 차는?', 2, 1], ['농구에서 한 팀의 코트 인원은?', 5, 7], ['축구 페널티킥 지점은 골라인에서 몇 m?', 11, 9], ['올림픽 오륜기의 고리 수는?', 5, 6], ['킨볼 경기에서 동시에 뛰는 팀 수는?', 3, 2], ['배드민턴 한 게임의 기본 목표 점수는?', 21, 15]];
  const C = { QUAL: 120, FINAL: 120, FINAL_CD: 3, PRACTICE: 60, QUIZ_N: 5, QUIZ_WAIT: 2, ROOM_MAX: 7, FINALISTS: 5, BOT_QUIZ: 0.75 };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const skinOf = (id, s) => (typeof s === 'number' && s >= 0 && s < 10 ? s | 0 : hash(String(id)) % 10);   // 캐릭터: 안 고르면 무작위(같은 친구는 늘 같은 캐릭터)
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };

  /* 방 나누기: 예선 방 수와 방마다 인원. 30 → 5×6, 31 → 6·5·5·5·5·5, 11 → 3·2·2·2·2, 2 → 2(방 1개), 1 → 1(연습판) */
  function split(n) {
    if (n <= 1) return [Math.max(0, n)];
    const rooms = n >= 12 ? 6 : Math.max(1, Math.floor(n / 2)), base = Math.floor(n / rooms), extra = n % rooms;
    const a = []; for (let i = 0; i < rooms; i++) a.push(base + (i < extra ? 1 : 0));
    return a;
  }
  const finalists = rooms => (rooms >= 6 ? C.FINALISTS : rooms);

  /* 맵 만들기(원본 layout): 0번(클래식)은 무작위 상자, 나머지는 대칭 무늬. 6명 이상인 방은 늘어난 처음 자리 둘레의 상자를 치운다 */
  function layout(id, r, n) {
    const sp = SPAWN.slice(0, Math.max(5, n || 0)), pick = a => a[(r() * a.length) | 0], a = [];
    if (!id) {
      for (let k = 0; k < N; k++) a.push(!depth(k) || !(X(k) % 2 || Y(k) % 2) ? '#' : sp.some(j => dist(k, j) < 2) ? '' : pick(['w', 'w', 'w', 'w', 'g', 'g', '', '', '']));
      [30, 34, 160, 164, 94, 100].forEach(k => { a[k] = 't'; });
    } else {
      for (let k = 0; k < N; k++) {
        if (!depth(k)) { a.push('#'); continue; }
        const x = Math.min(X(k), 12 - X(k)), y = Math.min(Y(k), 14 - Y(k));
        const ch = y === 6 ? ROW6[id][x - 1] : y === 7 ? ROW7[id][x - 1] : LANDS[id][4][y - 1][x - 1];
        a.push(ch === '.' ? '' : ch);
      }
    }
    sp.slice(5).forEach(k => { [k, k + 1, k - 1, k + 13, k - 13].forEach(j => { if (depth(j) && (j === k || a[j] !== '#') && a[j] !== 'g') a[j] = ''; }); });
    return a;
  }
  const hallMap = () => { const a = []; for (let k = 0; k < N; k++) a.push(depth(k) ? '' : '#'); return a; };
  // 빨라지는 땅(원본 terrain·stride): 맵마다 다른 무늬 위에서 조금 빨라진다
  const terrain = (id, k) => { const x = X(k), y = Y(k); return [k % 11 === 0, y === 7 || x === 6, (x + y) % 3 === 0, false, (x === 3 || x === 9) && y % 2 === 1, x === 6 || y === 7, y === 7][id]; };
  function stride(id, a, p) { const k = pos(p); if (id === 3) return a[k] === 'g' ? 1.24 : 1; return terrain(id, k) ? [1.1, 1.16, 1.27, 1, 1.22, 1.18, 1.16][id] : 1; }
  /* 한 칸 움직이기(원본 move): 칸 가운데로 맞추며 가고, 모서리에 걸리면 옆으로 미끄러져 돈다. 폰도 내 캐릭터를 미리 그릴 때 이 함수를 쓴다 */
  function moveWith(p, d, dt, can, st) {
    p.walk = false; if (!(d >= 0 && d < 4)) return;
    p.d = d;
    const k = pos(p), a = d < 2 ? 'x' : 'y', b = d < 2 ? 'y' : 'x', v = (3.55 + 0.48 * (p.v - 1 + (p.m === 8 ? 1 : 0))) * dt * st, sign = d === 0 || d === 3 ? 1 : -1, off = p[b] - R(p[b]), along = (p[a] - R(p[a])) * sign;
    if (!can(k + D[d]) && along >= -0.001) {
      const side = (a === 'x' ? 13 : 1) * Math.sign(off);
      if (!p.bot && abs(off) > 0.12 && can(k + side) && can(k + side + D[d])) { p[b] += Math.sign(off) * v; p.walk = true; }
      return;
    }
    if (abs(off) > 0.001) { p[b] -= Math.sign(off) * Math.min(v, abs(off)); p.walk = true; return; }
    p[a] += sign * (can(k + D[d]) ? v : Math.min(v, -along)); p.walk = true;
  }
  const living = g => g.P.filter(p => !p.dead);
  // 선발 순서(원본 duel): 처치 → 수집 → 회피 → 추첨(lot). 순위(byPlace): 살아 있음 → 늦게 탈락 → 같은 순서
  const duel = (a, b) => b.kills - a.kills || b.loot - a.loot || b.dodge - a.dodge || a.lot - b.lot;
  const byPlace = (a, b) => (a.dead ? 1 : 0) - (b.dead ? 1 : 0) || (b.dead || 0) - (a.dead || 0) || duel(a, b);

  /* ───────── 경기장 하나(예선 방·대기실·결승) — 원본의 S ───────── */
  function Room(r, id, rnd, E, o) {
    o = o || {};
    this.r = r; this.id = id; this.rnd = rnd; this.E = E; this.final = !!o.final; this.hall = !!o.hall;
    this.P = []; this.t = 0; this.z = 0; this.ring = 0; this.fast = false; this.B = []; this.F = {}; this.ash = {}; this.I = {}; this.sky = [];
    this.supply = 18; this.rain = 80; this.msg = ''; this.msgEnd = 0; this.boom = 0; this.ping = 0; this.gate = 0; this.closed = false; this.waiting = !!o.hall; this.warn = false;
    this.a = []; this.av = 0; this.ch = {}; this.nch = 0; this.mv = 0;   // av: 폰으로 보낸 맵 판, ch: 그 뒤로 바뀐 칸, mv: 사람 목록 판
  }
  const RP = Room.prototype;
  RP.relayout = function (n) { this.a = this.hall ? hallMap() : layout(this.id, this.rnd, n); this.rebase(); };
  RP.rebase = function () { this.av++; this.ch = {}; this.nch = 0; };
  RP.seta = function (k, v) { if (this.a[k] === v) return; this.a[k] = v; if (!(k in this.ch)) this.nch++; this.ch[k] = v; };
  RP.bombAt = function (k) { for (let i = 0; i < this.B.length; i++) if (this.B[i].k === k) return this.B[i]; return null; };
  RP.free = function (k) { const a = this.a[k]; return a === '' || a === 'g'; };
  RP.can = function (p, k) { if (!this.free(k)) return false; if (p.m === 7) return true; const b = this.bombAt(k); return !b || b.pass.indexOf(p.i) >= 0; };
  RP.say = function (t) { this.msg = t; this.msgEnd = this.t + 2.3; };
  RP.drop = function (k, i) { this.I[k] = { i, t: this.t + 0.65 }; };
  RP.rare = function () { return 4 + ((this.rnd() * 5) | 0); };
  RP.basic = function () { return [0, 0, 1, 1, 2, 2, 3][(this.rnd() * 7) | 0]; };
  RP.get = function (p, i) {
    p.loot++; p.bag.push(i); this.ping++;
    if (i === 0) p.b = Math.min(7, p.b + 1);
    if (i === 1) p.f++;
    if (i === 2) p.v = Math.min(5, p.v + 1);
    if (i === 3) p.glove = true;
    if (i === 4) p.cross = (p.cross || 0) + 1;
    if (i === 5) p.r++;
    if (i >= 6) { p.hp = i === 6 ? 2 : 1; p.m = i; }
  };
  RP.plant = function (p, remote) {
    const k = pos(p);
    if (this.bombAt(k) || this.B.filter(b => b.i === p.i).length >= p.b || (remote && !p.r)) return;
    if (remote) p.r--;
    const x = !!p.cross; if (x) p.cross--;
    this.B.push({ k, i: p.i, r: !!remote, x, f: p.f + (this.t >= 80 ? 2 : 0), at: this.t + (remote ? 8 : 2.15), pass: this.P.filter(q => pos(q) === k).map(q => q.i) });
    p.next = this.t + 0.35;
  };
  RP.toss = function (p) {   // 🧤 던지기: 바라보는 쪽으로 지금 칸이나 앞 칸의 폭탄을 끝까지
    if (!p.glove) return;
    const k = pos(p), d = D[p.d], b = this.bombAt(k) || this.bombAt(k + d); if (!b) return;
    let j = b.k;
    while (depth(j + d) && this.a[j + d] !== 'z') j += d;
    if (j === b.k) return;
    const v = -d;
    if (!this.free(j) || this.bombAt(j)) { j += v; while (j !== b.k && (!this.free(j) || this.bombAt(j))) j += v; }
    if (j !== b.k) { b.from = b.k; b.flight = this.t + 0.32; b.k = j; b.pass = this.P.filter(q => pos(q) === j).map(q => q.i); }
  };
  RP.rays = function (b, fn) {
    fn(b.k);
    const dirs = b.x ? [12, -12, 14, -14] : D;
    for (let n0 = 0; n0 < dirs.length; n0++) {
      const d = dirs[n0]; let k = b.k;
      for (let n = 0; n < (b.x ? 13 : b.f); n++) { k += d; const a = this.a[k]; if (a === '#' || a === 'z' || a == null) break; fn(k); if (!b.x && (a || this.bombAt(k))) break; }
    }
  };
  RP.explode = function (b) {
    const ix = this.B.indexOf(b); if (ix < 0) return;
    this.B.splice(ix, 1); this.boom++;
    const chain = [];
    this.rays(b, k => {
      const a = this.a[k], q = this.bombAt(k); if (q) chain.push(q);
      if (this.I[k] && this.I[k].t <= this.t) delete this.I[k];
      if (a === 't') this.seta(k, 'h');
      else if (a) { this.seta(k, ''); if (a === 'h') this.drop(k, this.rare()); else if (a === 'w' && this.rnd() < 0.73) this.drop(k, this.basic()); }
      this.ash[k] = this.t + 2; this.F[k] = { i: b.i, t: this.t + 0.48, start: this.t };
    });
    this.E.push({ t: 'boom', r: this.r, fin: this.final });
    chain.forEach(q => this.explode(q));
  };
  RP.hit = function (p, i) {
    if (i !== -2) { if (p.u > this.t) return; if (p.hp) { if (!--p.hp) p.m = 0; p.u = this.t + 0.95; return; } }
    p.dead = Math.max(0.001, this.t);
    const q = i >= 0 ? this.P[i] : null; if (q && q !== p) q.kills++;
    this.say((i === -2 ? '🌀 붕괴' : q ? q.n : '☄ 하늘 폭탄') + ' 💥 ' + p.n);
    const spots = [], at = pos(p);
    for (let k = 0; k < N; k++) if (this.free(k) && dist(k, at) <= 3 && !this.I[k] && !this.bombAt(k)) spots.push(k);
    shuffle(spots, this.rnd);
    for (let j = 0; j < Math.ceil(p.bag.length / 3) && spots.length; j++) this.drop(spots.pop(), p.bag[(this.rnd() * p.bag.length) | 0]);
    this.E.push({ t: 'die', r: this.r, id: p.id, by: q && q !== p && !q.ph ? q.id : null, why: i === -2 ? 'zone' : i === -1 ? 'sky' : q === p ? 'self' : 'bomb', fin: this.final });
  };
  RP.move = function (p, d, dt) { moveWith(p, d, dt, k => this.can(p, k), stride(this.id, this.a, p)); };
  RP.escapeRoute = function (p, k, danger) {
    const bad = new Set(danger), Q = [[k, 0]], seen = new Set([k]);
    this.rays({ k, f: p.f + (this.t >= 80 ? 2 : 0), x: !!p.cross }, j => bad.add(j));
    for (let q = 0; q < Q.length; q++) {
      const j = Q[q][0], n = Q[q][1];
      if (!bad.has(j)) return true;
      if (n < 4) for (const d of D) { const h = j + d; if (!seen.has(h) && !danger.has(h) && this.can(p, h)) { seen.add(h); Q.push([h, n + 1]); } }
    }
    return false;
  };
  /* 가상 참가자·연결이 끊긴 친구의 AI(원본 ai 그대로): 위험한 칸을 피하고 아이템·상자·적 쪽으로, 빠져나갈 길이 있을 때만 폭탄 */
  RP.ai = function (p, again) {
    const danger = new Set(Object.keys(this.F).map(Number)); this.B.forEach(b => this.rays(b, k => danger.add(k))); this.sky.forEach(b => danger.add(b.k));
    const k = pos(p), Q = [[k, -1, 0]], seen = new Set([k]), foes = this.P.filter(q => q !== p && !q.dead).map(pos);
    let best = -1e6, choice = -1;
    for (let q = 0; q < Q.length; q++) {
      const j = Q[q][0], d = Q[q][1], n = Q[q][2];
      let score = -n * 0.78 + (this.I[j] ? 23 : 0) + (danger.has(j) ? -120 : 0) + (depth(j) <= this.ring + 1 && this.t > 35 ? -30 : 0);
      const near = D.some(o => { const a = this.a[j + o]; return a === 'w' || a === 't' || a === 'h'; });
      let en = Infinity; for (let e = 0; e < foes.length; e++) en = Math.min(en, dist(j, foes[e]));
      score += (near ? 3 : 0) - Math.min(20, en) * 0.9 + this.rnd();
      if (score > best) { best = score; choice = d; }
      if (j === k && !danger.has(k) && p.next < this.t && (near || en <= p.f) && this.rnd() < 0.4 && this.escapeRoute(p, k, danger)) { this.plant(p); return again ? choice : this.ai(p, true); }
      if (n < 12) for (let l = 0; l < 4; l++) { const h = j + D[l]; if (!seen.has(h) && this.can(p, h) && !this.F[h] && (!danger.has(h) || danger.has(j))) { seen.add(h); Q.push([h, d < 0 ? l : d, n + 1]); } }
    }
    return choice;
  };
  /* 1틱(원본 tick): 40초부터 붕괴(보라 경고 → 바깥 줄부터 닫힘, 결승은 없음), 18초마다 중앙 보급, 80초부터 서든데스(화력 +2·하늘 폭탄) */
  RP.tick = function (dt, dirOf) {
    this.t += dt; if (this.t < 0) return;
    const t = this.t;
    if (t >= 40 && !this.final) this.z += dt * (this.fast ? 1.5 : 1);
    const bounds = [7, 27, 43, 55, 65];
    this.warn = bounds[this.ring] - this.z < 5;
    if (this.z >= bounds[this.ring]) {
      this.ring++;
      for (let k = 0; k < N; k++) if (depth(k) === this.ring) { this.seta(k, 'z'); delete this.I[k]; delete this.F[k]; }
      this.B = this.B.filter(b => depth(b.k) > this.ring);
    }
    if (t >= this.supply) { this.supply += 18; const k = [97, 96, 98, 84, 110].find(j => this.free(j) && !this.bombAt(j)); if (k != null) { this.drop(k, this.rare()); this.I[k].crate = true; this.say('🎁 중앙 보급 도착'); } }
    if (t >= 80 && t - dt < 80) { this.B.forEach(b => { b.f += 2; }); this.say('☄ 서든데스 · 화력 +2'); }
    if (t >= this.rain) { this.rain += 3; const fr = []; for (let k = 0; k < N; k++) if (this.free(k)) fr.push(k); if (fr.length) this.sky.push({ k: fr[(this.rnd() * fr.length) | 0], t: t + 1.35 }); }
    this.sky = this.sky.filter(b => { if (b.t > t) return true; if (this.free(b.k)) this.B.push({ k: b.k, i: -1, at: t, f: 3, pass: [] }); return false; });
    for (const k in this.ash) if (this.ash[k] < t) delete this.ash[k];
    for (const k in this.F) if (this.F[k].t < t) delete this.F[k];
    this.B.slice().forEach(b => { if (b.at <= t || this.F[b.k]) this.explode(b); });
    for (let n = 0; n < this.P.length; n++) {
      const p = this.P[n];
      if (p.dead) continue;
      if (this.a[pos(p)] === 'z') { if (p.rev > t) { p.x = 6; p.y = 7; p.tp = ((p.tp || 0) + 1) % 36; } else { this.hit(p, -2); continue; } }
      if (p.bot && p.idleBot) { p.plan = -1; }   // v4.6.1 폰이 꺼진 친구: AI 대신 제자리에 멈춤
      else if (p.bot && (!p.think || p.think < t)) { p.think = t + 0.10; p.plan = this.ai(p); }
      if (!p.bot && p.pp) {   // v4.6.1 폰이 먼저 움직인 위치를 쓴다(왕복 지연으로 끌려가지 않게) — 너무 멀거나 막힌 칸이면 무시
        // v5.0.3 순간이동 번호(tp): 교실이 자리를 옮겼을 때만 올라가고, 폰은 이 번호가 바뀔 때만 자리를 맞춘다. 늦게 온 옛 위치에 끌려가지 않는다
        const w = p.want; p.want = null; const dd = dirOf(p); p.walk = dd >= 0; if (dd >= 0) p.d = dd;
        if (w) { const k2 = R(w[1]) * 13 + R(w[0]); const go = abs(w[0] - p.x) + abs(w[1] - p.y), max = 1.6 + Math.min(5, 6.5 * (t - (p.wAt == null ? t : p.wAt)));   // 소식이 끊겼던 만큼은 멀리 와도 받아 준다
          if (go <= max && (k2 === pos(p) || this.can(p, k2))) { p.x = w[0]; p.y = w[1]; p.wBad = 0; if (p.wNew) p.wAt = t; }
          else if ((p.wBad = (p.wBad || 0) + dt) > 0.7) { p.wBad = 0; p.wAt = t; p.tp = ((p.tp || 0) + 1) % 36; }   // 계속 안 맞으면 교실 위치로 한 번 맞춘다
          p.wNew = false; }
      } else {
      if (p.bot && p.plan < 0) { const a = abs(p.x - R(p.x)) > 0.11 ? 'x' : 'y'; if (abs(p[a] - R(p[a])) > 0.11) p[a] += Math.sign(R(p[a]) - p[a]) * dt * 3; }
      this.move(p, p.bot ? p.plan : dirOf(p), dt);
      }
      const k = pos(p);
      for (let i = 0; i < this.B.length; i++) { const b = this.B[i]; if (b.k !== k && b.pass.indexOf(p.i) >= 0) b.pass = b.pass.filter(j => j !== p.i); }
      if (this.F[k]) this.hit(p, this.F[k].i);
      else if (D.some(d => this.F[k + d]) && !(p.evade > t)) { p.evade = t + 0.7; p.dodge++; }
      if (!p.dead && this.I[k]) { this.get(p, this.I[k].i); delete this.I[k]; this.E.push({ t: 'pick', r: this.r, id: p.id }); }
    }
  };

  /* ───────── 워프컵 전체(원본 cupStart·cupStep·warp·finalCall·cupEnd·revive) ───────── */
  class Pang {
    constructor(ids, o) {
      o = o || {};
      this.seed = o.seed || 1; this.r = rng(this.seed); this.E = []; this.ph = 'wait';
      this.practice = !!o.practice; this.info = o.info || (id => ({ n: String(id), s: null, bot: false }));
      this.seats = []; this.people = {}; this.qual = null; this.views = {}; this.inb = {}; this.round = 0; this.elapsed = 0; this.fast = false;
      this.rooms = []; this.hall = null; this.fin = null; this.ranked = []; this.R = 0; this.F = 0; this.ver = 0; this.swaps = 0;
      this.arrange(shuffle(ids.slice(), this.r));
    }
    get pids() { return Object.keys(this.people); }
    /* ── 시작 전 자리 ── */
    arrange(list) { const sz = split(list.length); this.seats = []; let i = 0; sz.forEach(n => { this.seats.push(list.slice(i, i + n)); i += n; }); this.ver++; }
    seatOf(id) { for (let r = 0; r < this.seats.length; r++) { const j = this.seats[r].indexOf(id); if (j >= 0) return [r, j]; } return null; }
    flat() { return [].concat.apply([], this.seats); }
    seatAdd(id) {
      const n = this.flat().length + 1, sz = split(n);
      if (sz.length !== this.seats.length) { const l = this.flat(); l.push(id); this.arrange(l); return; }
      let m = 0; this.seats.forEach((s, r) => { if (s.length < this.seats[m].length) m = r; }); this.seats[m].push(id); this.ver++;
    }
    seatRemove(id) {
      const at = this.seatOf(id); if (!at) return false;
      this.seats[at[0]].splice(at[1], 1);
      const l = this.flat();
      if (split(l.length).length !== this.seats.length) { this.arrange(l); return true; }
      for (;;) { let mx = 0, mn = 0; this.seats.forEach((s, r) => { if (s.length > this.seats[mx].length) mx = r; if (s.length < this.seats[mn].length) mn = r; }); if (this.seats[mx].length - this.seats[mn].length <= 1) break; this.seats[mn].push(this.seats[mx].pop()); }
      this.ver++; return true;
    }
    swap(a, b) {   // 조종판: 두 학생 자리 바꾸기(원본 seatSwap) — 시작 전에만
      if (this.round || a === b) return false;
      const p = this.seatOf(a), q = this.seatOf(b); if (!p || !q) return false;
      this.seats[p[0]][p[1]] = b; this.seats[q[0]][q[1]] = a; this.ver++; this.swaps++; return true;
    }
    /* ── 사람 ── */
    person(id, r, i, old) {   // 원본 createArena의 p: 결승은 장비·기록을 처음부터(이름·캐릭터·추첨 값만 이어 감)
      const inf = this.info(id) || {}, k = SPAWN[i % SPAWN.length], vb = !!inf.bot || !!(old && old.vb);
      const s = old ? old.s : skinOf(id, inf.s);
      return { id, i, n: old ? old.n : String(inf.n || '친구').slice(0, 8), s: s | 0, vb, bot: vb || !!(old && old.bot) || !!inf.away, x: X(k), y: Y(k), v: 1, b: 2, f: 1, d: 3, hp: 0, m: 0, r: 0, u: 0, kills: 0, loot: 0, dodge: 0, dead: 0, next: 0, emoji: '', until: 0, bag: [], walk: false, arena: r, lot: old ? old.lot : this.r(), used: false, right: 0, qk: 0, qi: -1, qw: 0, qf: 0, seen: [] };
    }
    add(id) {   // 방에 들어온 친구(같은 id로 다시 들어오면 같은 자리)
      if (this.people[id] || this.seatOf(id)) return false;
      if (this.round === 0) { this.seatAdd(id); return true; }
      if (this.round === 1) {
        const open = this.rooms.filter(g => !g.closed && !g.gate).sort((a, b) => living(a).length - living(b).length), g = open[0];
        if (g && living(g).length < C.ROOM_MAX) {   // 진행 중인 예선 방 중 사람이 가장 적은 방으로(3초 무적)
          const p = this.person(id, g.r, g.P.length); this.people[id] = p; this.place(g, p); g.P.push(p); g.mv++;
          Object.assign(p, { u: g.t + 3, rev: g.t + 3 }); this.views[id] = g.r; g.say('👋 ' + p.n + ' 합류 · 3초 무적'); this.E.push({ t: 'join', id, r: g.r });
          return true;
        }
        const w = (g || this.rooms[0]); const p = this.person(id, w.r, -1); p.dead = Math.max(0.001, w.t); p.late = true; this.people[id] = p; this.views[id] = w.r;   // 자리가 없으면 관전 + 퀴즈
        return true;
      }
      const p = this.person(id, this.R, -1); p.dead = 0.001; p.late = true; this.people[id] = p; this.views[id] = this.fin ? this.R + 1 : 0;
      return true;
    }
    leave(id) { if (this.round === 0) { this.seatRemove(id); return; } this.setAI(id, true); }
    setAI(id, on) { const p = this.people[id]; if (p && !p.vb && p.bot !== !!on) { p.bot = !!on; p.idleBot = !!on; p.think = 0; p.want = null; } }   // v4.6.1 폰이 꺼진 친구는 AI가 대신 뛰지 않고 제자리
    place(g, p) {   // 가장 안쪽의 빈 칸(원본 revive의 자리 고르기)
      let best = -1, bk = 97;
      for (let k = 0; k < N; k++) if (g.free(k) && !g.bombAt(k) && !g.F[k] && !living(g).some(q => q !== p && pos(q) === k) && depth(k) > best) { best = depth(k); bk = k; }
      g.seta(bk, ''); delete g.F[bk]; g.B = g.B.filter(b => b.k !== bk);
      p.x = X(bk); p.y = Y(bk); p.walk = false; p.tp = ((p.tp || 0) + 1) % 36; p.want = null; p.wAt = null; p.wBad = 0;
    }
    arenaOf(p) { if (!p) return null; if (this.round === 2) return this.fin && this.fin.P.indexOf(p) >= 0 ? this.fin : null; if (p.ported) return this.hall; return this.rooms[p.arena] || null; }
    /* ── 시작(원본 cupStart) ── */
    start() {
      if (this.round) return;
      let seats = this.seats.map(s => s.slice());
      const humans = this.flat().length;
      this.solo = humans <= 1;
      if (this.solo) { seats = [seats[0] ? seats[0].slice() : []]; for (let k = 1; seats[0].length < 5; k++) seats[0].push('ai' + k); }   // 연습판: AI 4명과 원본 「혼자 연습」처럼
      this.R = seats.length; this.F = this.practice || this.R < 2 ? 0 : finalists(this.R); this.single = this.R === 1;
      this.rooms = seats.map((ids, r) => {
        const g = new Room(r, ROOM_LAND[r % 6], rng(this.seed * 31 + r * 7919 + 1), this.E);
        ids.forEach((id, i) => { const p = this.person(id, r, i); if (/^ai\d$/.test(id)) Object.assign(p, { n: 'AI ' + id.slice(2), vb: true, bot: true, ai0: true }); this.people[id] = p; g.P.push(p); this.views[id] = r; });
        g.sim = this; g.relayout(ids.length); return g;
      });
      this.hall = new Room(this.R, HALL_LAND, rng(this.seed * 7 + 3), this.E, { hall: true }); this.hall.sim = this; this.hall.relayout(0);
      this.round = 1; this.ph = 'play'; this.elapsed = 0; this.dur = this.practice ? C.PRACTICE : C.QUAL;
      this.E.push({ t: 'start' });
    }
    living() { return this.pids.filter(id => !this.people[id].dead); }
    /* ── 입력: 폰이 in/내id 에 쓰는 것 { d 방향(-1~3), b 💣·e ⏱설치·r 폭파·f 던지기·m 이모지 누른 횟수, mi 이모지, z [퀴즈 번호, 고른 답, 누른 횟수], w [누른 횟수, 관전할 방] } ── */
    input(id, raw) {
      const p = this.people[id]; if (!p || !raw) return;
      let L = this.inb[id];
      if (!L) { L = this.inb[id] = { b: raw.b | 0, e: raw.e | 0, r: raw.r | 0, f: raw.f | 0, m: raw.m | 0, zk: raw.z ? raw.z[0] : null, za: raw.z ? raw.z[1] : null, zn: raw.z ? raw.z[2] : null, wn: raw.w ? raw.w[0] : null }; return; }   // 처음 본 값은 지난 게임에서 남은 것일 수 있어 기준으로만(in/ 은 게임이 바뀌어도 남는다)
      const cnt = k => { const v = raw[k] | 0, o = L[k] | 0; L[k] = v; if (v === o) return 0; const n = (v - o + 1000) % 1000; return n > 3 ? 0 : n; };   // 크게 뛰면(폰을 새로고침해 0부터) 기준만 다시
      const nb = cnt('b'), ne = cnt('e'), nr = cnt('r'), nf = cnt('f'), nm = cnt('m');
      const watch = p.dead || p.ported || (this.round === 2 && !(this.fin && this.fin.P.indexOf(p) >= 0));
      if (raw.w && raw.w.length === 2 && L.wn !== raw.w[0]) { L.wn = raw.w[0]; const w = raw.w[1] | 0; if (watch && this.round === 1 && w >= 0 && w <= this.R) this.views[id] = w; }
      if (raw.z && raw.z.length >= 2 && (L.zk !== raw.z[0] || L.za !== raw.z[1] || L.zn !== raw.z[2])) { L.zk = raw.z[0]; L.za = raw.z[1]; L.zn = raw.z[2]; this.answer(id, raw.z[0] | 0, raw.z[1] | 0); }
      if (watch || p.bot) return;
      if (raw.p && raw.p.length >= 2 && (raw.p[2] == null || raw.p[2] === (p.tp || 0))) { const x = raw.p[0] / 100, y = raw.p[1] / 100; if (isFinite(x) && isFinite(y)) { const s = x + ',' + y + ',' + raw.d + ',' + raw.h; if (s !== p.wS) { p.wS = s; p.wNew = true; } p.pp = true; p.want = [x, y]; } }   // v4.6.1 폰 위치
      const g = this.arenaOf(p); if (!g || g.gate || g.hall || g.t < 0) return;
      if (nm) { p.emoji = EMO[clamp(raw.mi | 0, 0, 2)]; p.until = g.t + 1.6; }
      for (let n = 0; n < nb; n++) g.plant(p);
      for (let n = 0; n < ne; n++) g.plant(p, true);
      if (nr) g.B.filter(b => b.r && b.i === p.i).forEach(b => g.explode(b));
      for (let n = 0; n < nf; n++) g.toss(p);
    }
    dirOf(p) { if (p.ph) return -1; const v = this.inputs && this.inputs[p.id]; const d = v ? +v.d : -1; return d >= 0 && d < 4 ? d | 0 : -1; }
    step(dt, inputs) {
      if (this.round !== 1 && this.round !== 2) return;
      this.inputs = inputs || {};
      for (const id in this.inputs) this.input(id, this.inputs[id]);
      this.cupStep(dt);
    }
    cupStep(dt) {
      this.elapsed += dt;
      const dirOf = p => this.dirOf(p);
      if (this.round === 1) {
        for (const g of this.rooms) {
          g.fast = this.fast;
          if (g.gate) { if (this.elapsed >= g.gate) this.warp(g, living(g)[0]); continue; }
          if (g.closed && !living(g).length) { g.t = this.elapsed; continue; }
          g.tick(dt, dirOf);
          const live = living(g);
          if (!g.closed && live.length <= 1) {   // 마지막 생존자(동시 탈락이면 원본 순위로 한 명) → 1등, 1.45초 뒤 결승 대기실로 워프
            const p = live[0] || g.P.filter(q => !q.ph).sort(byPlace)[0];
            if (p) {
              p.dead = 0; p.first = true; p.u = 1e9; p.walk = false; g.gate = this.elapsed + 1.45; g.B = []; g.F = {}; g.sky = [];
              g.msg = '🌀 ' + p.n + ' 1위 · 결승 대기실로 이동'; g.msgEnd = 1e9; this.E.push({ t: 'gate', r: g.r, id: p.id });
            }
          }
        }
        this.hall.t = this.elapsed;
        // v5.0.3 워프 완료된 빈 방을 보던 친구는 2초 뒤 아직 겨루는 방(없으면 결승 대기실)으로 저절로 넘어간다
        const run = this.rooms.filter(g => !g.closed && !g.gate).sort((a, b) => living(b).length - living(a).length)[0], to = run ? run.r : this.R;
        for (const g of this.rooms) if (g.closed && !living(g).length && this.elapsed > (g.doneAt || 0) + 2) for (const id in this.views) if (this.views[id] === g.r) this.views[id] = to;
        for (const id in this.people) { const p = this.people[id]; this.quizTick(p, dt); if (p.pending) this.revive(p); }
        if (this.single && this.rooms[0].closed) this.cupEnd();   // 방이 하나면 1등이 정해지면 끝
        else if (this.elapsed >= this.dur - 1e-6) this.finalCall();
        else if (this.rooms.every(g => g.closed)) {   // 모든 방이 워프 완료면 2분을 기다리지 않고 4초 뒤 바로 결승(결승이 없는 판은 결과)
          if (this.allAt == null) { this.allAt = this.elapsed; this.hall.msg = '🏆 곧 결승을 시작해요!'; this.hall.msgEnd = 1e9; }
          if (this.elapsed >= this.allAt + 4) this.finalCall();
        }
      } else if (this.round === 2) {
        const g = this.fin; g.tick(dt, dirOf);
        if (g.t >= C.FINAL - 1e-6 || (g.t >= 0 && living(g).length < 2)) this.cupEnd();
      }
    }
    warp(g, p) {
      const hall = this.hall; if (!p) { g.gate = 0; g.closed = true; g.doneAt = this.elapsed; return; }
      p.ported = true; p.arena = hall.r; this.views[p.id] = hall.r;
      g.P[p.i] = Object.assign({}, p, { dead: g.t || 0.01, ph: true }); g.mv++;
      p.i = hall.P.length; p.x = HALL_X[p.i % 6]; p.y = p.i % 6 < 3 ? 5 : 9; p.walk = false; p.u = 0; p.d = 3;
      hall.P.push(p); hall.mv++;
      hall.P.slice().sort(duel).forEach((a, i) => { a.seed = i + 1; });
      g.B = []; g.F = {}; g.sky = []; g.gate = 0; g.closed = true; g.doneAt = this.elapsed;
      g.msg = p.n + ' 워프 완료'; g.msgEnd = 1e9;
      this.E.push({ t: 'warp', r: g.r, id: p.id });
    }
    rankQual() {   // 원본 finalCall의 선발 순서: 방 1등 먼저, 그다음 처치 → 수집 → 회피 → 추첨
      return Object.keys(this.people).map(id => this.people[id]).filter(p => !p.dead && !p.ai0).sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || duel(a, b));
    }
    finalCall() {
      for (const g of this.rooms) if (!g.closed && !g.gate) { const top = living(g).sort(duel)[0]; if (top) top.first = true; }
      const eligible = this.rankQual();
      this.ranked = eligible.map(p => ({ id: p.id, n: p.n, k: p.kills, l: p.loot, first: !!p.first }));
      this.qual = Object.assign({}, this.people);
      if (this.F < 2 || eligible.length < 2) { this.cupEnd(); return; }
      const picks = eligible.slice(0, this.F);
      const g = this.fin = new Room(this.R + 1, HALL_LAND, rng(this.seed * 13 + 5), this.E, { final: true }); g.sim = this;
      picks.forEach((q, i) => { const p = this.person(q.id, g.r, i, q); p.bot = q.bot; p.fin = true; this.people[q.id] = p; g.P.push(p); });
      g.relayout(picks.length); g.t = -C.FINAL_CD; g.msg = '🏆 결승 · 동일한 기본 장비로 시작'; g.msgEnd = 4;
      for (const id in this.views) this.views[id] = this.R + 1;
      this.round = 2; this.E.push({ t: 'final', ids: picks.map(p => p.id) });
    }
    cupEnd() { if (this.round === 3) return; this.round = 3; this.ph = 'done'; if (!this.qual) { this.finalCallRank(); } this.E.push({ t: 'end' }); }
    finalCallRank() { const e = this.rankQual(); this.ranked = e.map(p => ({ id: p.id, n: p.n, k: p.kills, l: p.loot, first: !!p.first })); this.qual = Object.assign({}, this.people); }
    /* ── 퀴즈 부활(원본 newQ·cupAct·revive): 예선 탈락 → 5문제 맞히면 한 번 부활(3초 무적). 틀리면 정답을 2초 보여 주고 다음 문제 ── */
    canQuiz(p) { return !!p && this.round === 1 && !!p.dead && !p.used && !p.pending && !p.ph && !p.ai0; }
    newQ(p) {
      const n = QUIZ.length; let idx;
      if (!p.seen || p.seen.length >= n) p.seen = [];
      do { idx = (this.r() * n) | 0; } while (p.seen.indexOf(idx) >= 0 && p.seen.length < n);
      p.seen.push(idx); p.qi = idx; p.qk = (p.qk + 1) % 1000; p.qf = this.r() < 0.5 ? 1 : 0; p.qw = 0; p.bq = 1.5 + this.r() * 3;
    }
    quizTick(p, dt) {
      if (!this.canQuiz(p)) return;
      if (p.qi < 0) { this.newQ(p); return; }
      if (p.qw > 0) { p.qw -= dt; if (p.qw <= 1e-6) { p.qw = 0; this.newQ(p); } return; }
      if (p.vb) { p.bq -= dt; if (p.bq <= 0) this.answer(p.id, p.qk, this.r() < C.BOT_QUIZ ? 1 : 2); }   // 가상 참가자: 75% 맞힘
    }
    answer(id, k, a) {   // a: 1 = 정답 칸, 2 = 오답 칸 (원본 bank[n][1]·[2]). 교실 화면이 채점
      const p = this.people[id]; if (!this.canQuiz(p) || p.qw > 0 || p.qi < 0 || k !== p.qk) return null;
      const ok = a === 1; this.E.push({ t: 'quiz', id, ok });
      if (!ok) { p.qw = C.QUIZ_WAIT; p.qx = a; p.nw = (p.nw || 0) + 1; return false; }
      p.right++; p.nq = (p.nq || 0) + 1;
      if (p.right >= C.QUIZ_N) this.revive(p); else this.newQ(p);
      return true;
    }
    revive(p) {
      const old = this.rooms[p.arena], inOld = !!old && old.P[p.i] === p;
      const games = this.rooms.filter(g => !g.gate && (inOld ? g.P.some(q => q.dead) : true));
      games.sort((a, b) => Number(a.closed) - Number(b.closed) || Number(a === old) - Number(b === old) || living(b).length - living(a).length);
      if (!games.length) { p.pending = true; return; }
      const g = games[0];
      if (g.closed && !living(g).length) { g.t = this.elapsed; g.F = {}; g.I = {}; g.B = []; g.sky = []; g.z = 0; g.ring = 0; g.relayout(g.P.length); g.rain = this.elapsed + 3; g.supply = this.elapsed + 12; g.msg = ''; g.msgEnd = 0; }
      let j;
      if (g === old && inOld) j = p.i;
      else if (inOld) {
        j = g.P.findIndex(q => q.dead);
        const other = g.P[j]; old.P[p.i] = other; other.i = p.i; other.arena = old.r; g.P[j] = p;
        for (const b of old.B) if (b.i === p.i) b.i = -1;
        for (const b of g.B) if (b.i === j) b.i = -1;
        old.mv++;
      } else { j = g.P.length; g.P.push(p); }   // 늦게 들어와 관전하던 친구
      p.i = j; p.arena = g.r; this.place(g, p);
      Object.assign(p, { dead: 0, used: true, pending: false, u: g.t + 3, rev: g.t + 3, walk: false, first: false, qw: 0 });
      g.mv++; this.views[p.id] = g.r; g.msg = '✨ ' + p.n + ' 부활 · 3초 무적'; g.msgEnd = g.t + 3;
      this.E.push({ t: 'revive', id: p.id, r: g.r });
    }
    /* ── 결과 ── */
    ranking() {   // 결승 순위 → 결승에 못 간 생존자(선발 순서) → 예선 탈락(늦게 탈락한 순)
      const out = [], seen = {}, Q = this.qual || this.people;
      const push = (p, o) => { if (!p || seen[p.id] || p.ai0) return; seen[p.id] = 1; out.push(Object.assign({ id: p.id, n: p.n, s: p.s, kills: p.kills, loot: p.loot, dodge: p.dodge, alive: !p.dead, first: !!p.first, rv: !!p.used }, o)); };
      if (this.fin) this.fin.P.slice().sort(byPlace).forEach(p => push(p, { fin: true }));
      const all = Object.keys(Q).map(id => Q[id]);
      all.filter(p => !p.dead).sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || duel(a, b)).forEach(p => push(p, {}));
      all.filter(p => p.dead).sort(byPlace).forEach(p => push(p, {}));
      out.forEach((o, i) => { o.rank = i + 1; });
      return out;
    }
    winner() { const r = this.ranking(); return r[0] || null; }
    takeEvents() { const e = this.E.slice(); this.E.length = 0; return e; }
    /* ── 폰으로 보내는 것 ── */
    counts() { return this.rooms.map(g => living(g).length).concat([this.hall ? this.hall.P.length : 0, this.fin ? living(this.fin).length : 0]); }
    common() {   // 모두가 받는 작은 정보(/st/c): 바뀔 때만 보낸다
      return { ph: this.round, R: this.R || this.seats.length, F: this.F, n: this.counts(), L: (this.rooms.length ? this.rooms : this.seats).map((g, r) => ROOM_LAND[r % 6]), fast: this.fast ? 1 : 0, pr: this.practice ? 1 : 0, sg: this.single ? 1 : 0, big: Math.max.apply(null, [0].concat(this.seats.map(s => s.length))) };
    }
    viewOf(id) {   // 한 사람 정보(/st/v/id): [보는 방, 상태, 맞힌 수, 문제 차례, 문제 번호, 틀린 뒤 남은 0.1초, 보기 순서, 내 방, 틀린 답]
      const p = this.people[id];
      if (!p) { const s = this.seatOf(id); return s ? [s[0], 0, 0, 0, -1, 0, 0, s[0], 0] : null; }
      const fl = (p.dead ? 1 : 0) | (this.canQuiz(p) ? 2 : 0) | (p.ported ? 4 : 0) | (p.used ? 8 : 0) | (p.fin ? 16 : 0) | (p.pending ? 32 : 0) | (p.late ? 64 : 0) | (p.first ? 128 : 0);
      const v = this.views[id];
      return [v == null ? p.arena : v, fl, p.right | 0, p.qk | 0, p.qi | 0, Math.ceil((p.qw || 0) * 10), p.qf | 0, p.arena, p.qx | 0];
    }
    snap() { return { c: this.common() }; }
    netSnap() { return this.snap(); }
  }
  const B36 = n => { n = clamp(n | 0, 0, 1295); return (n < 36 ? '0' : '') + n.toString(36); };
  const C36 = n => clamp(n | 0, 0, 35).toString(36);
  const P36 = s => parseInt(s, 36);
  const TILE = { '': '.', '#': '#', w: 'w', g: 'g', t: 't', h: 'h', z: 'z' };
  /* 방 하나를 폰으로 보낼 모양으로(meta/pg/방): base(a)·사람 목록(m)은 바뀔 때만, 상태(s)는 1초 8번
     s = { t 방 시각×100, e 경과×10, av 맵 판, x 바뀐 칸, p 사람(한 명 19글자), b 폭탄, f 불꽃, i 아이템, k 하늘 폭탄 경고, fl 상태, r 붕괴 단계, g 알림, sd 대기실 순위 } */
  function packBase(g) { return { v: g.av, s: g.a.map(a => TILE[a] || '.').join('') }; }
  function packMembers(g) { return g.P.map(p => [p.ph ? '' : String(p.id), p.n, p.s, p.ph ? 1 : 0]); }
  function packRoom(g) {
    const t = g.t, live = !(g.closed && !living(g).length);
    let x = ''; for (const k in g.ch) x += B36(+k) + (TILE[g.ch[k]] || '.');
    let p = '';
    for (const q of g.P) {
      const fl = (q.walk ? 1 : 0) | (q.dead ? 2 : 0) | (q.u > t ? 4 : 0) | (q.glove ? 8 : 0) | (q.first ? 16 : 0) | (q.bot ? 32 : 0) | (q.ph ? 64 : 0);
      p += B36(R(q.x * 90)) + B36(R(q.y * 90)) + C36(q.d) + B36(fl) + C36(q.hp) + C36(q.m) + C36(q.until > t ? EMO.indexOf(q.emoji) + 1 : 0) + C36(q.kills) + B36(q.loot) + C36(q.b) + C36(q.f) + C36(q.v) + C36(q.r) + C36(q.cross || 0) + C36(q.rev > t ? Math.ceil(q.rev - t) : 0);
    }
    let b = ''; for (const o of g.B) { const fly = o.flight > t; b += B36(o.k) + (o.i < 0 ? 'z' : C36(o.i)) + C36((o.r ? 1 : 0) | (o.x ? 2 : 0) | (fly ? 4 : 0)) + B36(Math.ceil((o.at - t) * 10)) + (fly ? B36(o.from) + C36(Math.ceil((o.flight - t) * 100)) : ''); }
    let f = ''; for (const k in g.F) f += B36(+k) + C36((t - g.F[k].start) * 50);
    let i = ''; for (const k in g.I) { const o = g.I[k]; if (o.t > t + 0.6) continue; i += B36(+k) + C36(o.i + (o.crate ? 10 : 0)); }
    let k = ''; for (const o of g.sky) k += B36(o.k);
    const fl = (g.warn ? 1 : 0) | (g.gate ? 2 : 0) | (g.closed ? 4 : 0) | (g.waiting ? 8 : 0) | (g.final ? 16 : 0) | (g.fast ? 32 : 0);
    const s = { t: live ? Math.round(t * 100) : 0, e: live && g.sim ? Math.round(g.sim.elapsed * 10) : 0, av: g.av, mv: g.mv, p, fl, r: g.ring, id: g.id };
    if (x) s.x = x; if (b) s.b = b; if (f) s.f = f; if (i) s.i = i; if (k) s.k = k;
    if (g.msgEnd > t && g.msg) s.g = g.msg;
    s.tp = g.P.map(q => C36(q.tp || 0)).join('');   // 순간이동 번호(예전 폰은 무시한다)
    if (g.hall) s.sd = g.P.map(q => C36(q.seed || 0)).join('');
    return s;
  }
  /* 폰: 받은 방 { a, m, s } → 그리기용(원본 S와 같은 이름) */
  function unpackRoom(raw, prev) {
    if (!raw || !raw.s) return prev || null;
    if (raw.mv != null && raw.s.mv != null && raw.mv !== raw.s.mv) return prev || null;   // 사람 목록과 상태가 따로 도착하는 사이: 짝이 맞을 때까지 앞 그림 유지(부활 때 남의 자리로 튀지 않게)
    const s = raw.s, base = raw.a && raw.a.s ? raw.a.s : null;
    const V = prev || { ash: {}, fx: [], seenF: {} };   // 재·불꽃 튀김은 폰이 스스로 기억한다
    V.av = raw.a ? raw.a.v : 0; V.baseS = base; V.id = s.id | 0;
    const a = []; const bs = base || ''; for (let n = 0; n < N; n++) { const ch = bs[n] || '#'; a.push(ch === '.' ? '' : ch); }
    if (s.x && raw.a && s.av === raw.a.v) for (let n = 0; n + 2 < s.x.length; n += 3) { const ch = s.x[n + 2]; a[P36(s.x.substr(n, 2))] = ch === '.' ? '' : ch; }
    V.a = a; V.t = (s.t | 0) / 100; V.e = (s.e | 0) / 10; V.warn = !!(s.fl & 1); V.gate = !!(s.fl & 2); V.closed = !!(s.fl & 4); V.waiting = !!(s.fl & 8); V.final = !!(s.fl & 16); V.fast = !!(s.fl & 32); V.ring = s.r | 0;
    V.msg = s.g || ''; V.msgEnd = s.g ? V.t + 1 : 0;
    const M = raw.m || [], P = [], ps = s.p || '';
    // 한 명 19글자: x(2) y(2) 방향(1) 상태(2) 방어(1) 탈것(1) 이모지(1) 처치(1) 수집(2) 💣(1) 🔥(1) 👟(1) ⏱(1) ✖(1) 부활 무적 남은 초(1)
    for (let n = 0; n < M.length && (n + 1) * 19 <= ps.length; n++) {
      const o = n * 19, at = j => P36(ps[o + j]), fl = P36(ps.substr(o + 5, 2)), em = at(9), rv = at(18);
      P.push({ i: n, id: M[n][0], n: M[n][1], s: M[n][2] | 0, x: P36(ps.substr(o, 2)) / 90, y: P36(ps.substr(o + 2, 2)) / 90, d: at(4), walk: !!(fl & 1), dead: fl & 2 ? 1 : 0, u: fl & 4 ? V.t + 0.5 : 0, glove: !!(fl & 8), first: !!(fl & 16), bot: !!(fl & 32), ph: !!(fl & 64),
        hp: at(7), m: at(8), emoji: em ? EMO[em - 1] : '', until: em ? V.t + 0.5 : 0, kills: at(10), loot: P36(ps.substr(o + 11, 2)), b: at(13), f: at(14), v: at(15), r: at(16), cross: at(17), rev: rv ? V.t + rv : 0 });
    }
    V.P = P;
    const B = [], bs2 = s.b || '';
    for (let n = 0; n + 6 <= bs2.length;) { const k = P36(bs2.substr(n, 2)), ow = bs2[n + 2], fl = P36(bs2[n + 3]), left = P36(bs2.substr(n + 4, 2)) / 10, o = { k, i: ow === 'z' ? -1 : P36(ow), r: !!(fl & 1), x: !!(fl & 2), at: V.t + left }; n += 6; if (fl & 4) { o.from = P36(bs2.substr(n, 2)); o.flight = V.t + P36(bs2[n + 2]) / 100; n += 3; } B.push(o); }
    V.B = B;
    const F = {}, fs = s.f || ''; for (let n = 0; n + 3 <= fs.length; n += 3) { const k = P36(fs.substr(n, 2)), age = P36(fs[n + 2]) / 50; F[k] = { start: V.t - age, t: V.t - age + 0.48 }; }
    V.F = F;
    const I = {}, is = s.i || ''; for (let n = 0; n + 3 <= is.length; n += 3) { const v = P36(is[n + 2]); I[P36(is.substr(n, 2))] = { i: v % 10, crate: v >= 10 }; }
    V.I = I;
    const sky = [], ks = s.k || ''; for (let n = 0; n + 2 <= ks.length; n += 2) sky.push({ k: P36(ks.substr(n, 2)) });
    V.sky = sky;
    if (s.tp) for (let n = 0; n < P.length; n++) P[n].tp = P36(s.tp[n] || '0');
    if (s.sd) for (let n = 0; n < P.length; n++) P[n].seed = P36(s.sd[n] || '0');
    return V;
  }

  /* ───────── 보낼 것 정하기(교실 화면 → 폰) ─────────
     경로는 base 아래 상대 경로: st(모두가 받음: c 공통 · v/학생id 한 사람씩) · pg/방(그 방을 보는 폰만 받음: a 맵 · m 사람 목록 · s 상태)
     pang.js 가 st → rooms/방번호/st, pg → rooms/방번호/meta/pg 로 쓴다(Firebase 규칙을 바꾸지 않으려고 이미 있는 meta 아래에 둠).
     공통·한 사람 정보는 바뀔 때만, 방 상태는 1초 8번(바뀌었을 때만), 맵은 처음 한 번 + 바뀐 칸(40칸이 넘으면 새 맵으로) */
  class Outbox {
    constructor(sim, now) { this.sim = sim; this.now = now || (() => Date.now()); this.acc = 1; this.C = ''; this.V = {}; this.rm = {}; }
    rooms() { const g = this.sim; return g.round === 2 ? [g.fin] : g.round === 1 ? g.rooms.concat([g.hall]) : []; }
    tick(dt, force) {
      const g = this.sim, out = [], ids = g.round ? Object.keys(g.people) : g.flat();
      if (force) {
        const v = {}; ids.forEach(id => { const a = g.viewOf(id); if (a) { v[id] = a; this.V[id] = JSON.stringify(a); } });
        const c = g.common(); this.C = JSON.stringify(c); c.ts = this.now(); out.push(['st', { c, v }]);
        if (!g.round) { out.push(['pg', null]); this.rm = {}; }
      } else {
        const c = g.common(), cs = JSON.stringify(c); if (cs !== this.C) { this.C = cs; c.ts = this.now(); out.push(['st/c', c]); }
        for (const id of ids) { const a = g.viewOf(id), s = JSON.stringify(a); if (a && s !== this.V[id]) { this.V[id] = s; out.push(['st/v/' + id, a]); } }
      }
      this.acc += dt;
      if (this.acc >= 0.125 || force) {
        this.acc = Math.min(0.125, Math.max(0, this.acc - 0.125));
        for (const r of this.rooms()) {
          const k = String(r.r), m = this.rm[k] || (this.rm[k] = { av: -1, mv: -1, s: '' });
          if (r.nch > 40) r.rebase();
          if (m.av !== r.av || force) { m.av = r.av; out.push(['pg/' + k + '/a', packBase(r)]); }
          if (m.mv !== r.mv || force) { m.mv = r.mv; out.push(['pg/' + k + '/mv', r.mv]); out.push(['pg/' + k + '/m', packMembers(r)]); }
          const s = packRoom(r), ss = JSON.stringify(s);
          if (ss !== m.s || force) { m.s = ss; s.ts = this.now(); out.push(['pg/' + k + '/s', s]); }
        }
      }
      return out;
    }
  }
  return { skinOf, Outbox, Pang, Room, split, finalists, layout, hallMap, moveWith, stride, terrain, living, duel, byPlace, packRoom, packBase, packMembers, unpackRoom, LANDS, ICONS, EMO, SKINS, QUIZ, C, ROOM_LAND, HALL_LAND, SPAWN, pos, depth, X, Y, D, N };
});
