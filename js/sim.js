/* 우리 반 게임 페스티벌 — 조이스틱 게임 판정 로직 (교실 화면 쪽에서만 실행)
   화면 그리기와 통신이 섞이지 않은 순수 계산 코드라서 Node로 자동 시험할 수 있다.
   난이도 lv: 1 하, 2 중, 3 상 */
(function (root, f) {
  if (typeof module !== 'undefined' && module.exports) module.exports = f();
  else root.Sim = f();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 1600, H = 900;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const LV = v => (v === 1 || v === 3 ? v : 2);

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  // 조이스틱 입력 정리: 길이 1 이하, 아주 작은 떨림은 0
  function inp(i) {
    if (!i) return { x: 0, y: 0 };
    let x = +i.x || 0, y = +i.y || 0;
    const m = Math.hypot(x, y);
    if (m < 0.15) return { x: 0, y: 0 };
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }
  /* v5.1 폰 먼저(js/own.js): 폰이 보낸 내 자리(q)를 교실 화면이 따라간다. 따라갔으면 true(조이스틱 계산은 건너뜀), 예전 폰·가상 참가자는 false.
     sp = 가장 빠를 때 속도, can(x, y) = 갈 수 있는 자리인지. 너무 멀거나 막힌 자리면 받지 않고, 0.6초 넘게 안 맞으면 tp를 올려 폰을 교실 자리로 맞춘다 */
  const tele = pl => { pl.tp = pl.tp == null ? (Math.random() * 36) | 0 : (pl.tp + 1) % 36; pl.fx = null; pl.bad = 0; pl.ft = 0; };
  function follow(pl, i, dt, sp, can) {
    const q = i && i.q; if (!Array.isArray(q) || q.length < 3) return false;
    if (q[2] !== pl.tp) return true;   // 옛 자리(순간이동 전에 보낸 것)
    const k = q.join(), x = q[0] / 10, y = q[1] / 10; pl.ft = (pl.ft || 0) + dt;
    if (k !== pl.fk) {
      const d = Math.hypot(x - pl.x, y - pl.y);
      if (d <= sp * (0.4 + 1.3 * Math.min(3, pl.ft)) && can(x, y)) { pl.fx = x; pl.fy = y; pl.fa = q[3] / 100; pl.fv = Math.max(sp * 0.3, d / 0.12); pl.fk = k; pl.ft = 0; pl.bad = 0; }
      else if ((pl.bad = (pl.bad || 0) + dt) > 0.6) { follow.fix = (follow.fix || 0) + 1; tele(pl); return true; }
    }
    if (pl.fx != null && q[3] == null) { const dx = pl.fx - pl.x, dy = pl.fy - pl.y, d = Math.hypot(dx, dy), m = pl.fv * dt; if (d <= m) { pl.x = pl.fx; pl.y = pl.fy; } else { pl.x += dx / d * m; pl.y += dy / d * m; } }
    return true;
  }
  const mazeBlocked = (m, T, r, x, y) => { const w = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || ty >= m.th) return true; if (tx >= m.tw) return false; return m.t[ty * m.tw + tx] === 1; }; return w(x - r, y - r) || w(x + r, y - r) || w(x - r, y + r) || w(x + r, y + r); };
  /* 폰으로 보내는 상태 줄이기: 정수 목록을 36진수 글자 하나로(파이어베이스는 숫자 하나하나를 따로 다루므로 글자 하나가 훨씬 가볍다) */
  const packInts = a => a.map(n => (n | 0).toString(36)).join(',');
  const unpackInts = s => (typeof s === 'string' ? (s ? s.split(',').map(t => parseInt(t, 36)) : []) : s || []);
  // 길(점 목록)을 짧은 글로: 첫 점과 눈금(u)은 숫자로, 그다음은 앞 점과의 차이를 글자 하나씩(-40~40, 역슬래시는 피함)
  const pc1 = d => { const c = 80 + d; return String.fromCharCode(c === 92 ? 124 + 1 : c); }, up1 = c => (c === 125 ? 92 : c) - 80;
  function packPath(p) {
    if (p.length < 2) return '';
    let m = 1; for (let k = 2; k < p.length; k++) m = Math.max(m, Math.abs(p[k] - p[k - 2]));
    const u = Math.ceil(m / 38), cl = v => Math.max(-40, Math.min(40, v)); let x = p[0], y = p[1], s = packInts([x, y, u]) + ',';
    for (let k = 2; k < p.length; k += 2) { const dx = cl(Math.round((p[k] - x) / u)), dy = cl(Math.round((p[k + 1] - y) / u)); x += dx * u; y += dy * u; s += pc1(dx) + pc1(dy); }
    return s;
  }
  function unpackPath(s) {
    if (!s) return []; const a = s.split(',', 3), o = a.join(',').length + 1, u = parseInt(a[2], 36); let x = parseInt(a[0], 36), y = parseInt(a[1], 36); const p = [x, y];
    for (let k = o; k + 1 < s.length; k += 2) { x += up1(s.charCodeAt(k)) * u; y += up1(s.charCodeAt(k + 1)) * u; p.push(x, y); }
    return p;
  }
  // 사탕 전체: 하나에 4글자(4픽셀 눈금). 큰 사탕은 넷째 글자에 표시, 없어진 칸은 '----'
  const B36 = n => (n < 36 ? '0' : '') + n.toString(36);
  const packOrbs = L => L.map(q => (q.dead ? '----' : B36(q.x >> 2) + B36((q.y >> 2) + (q.big ? 600 : 0)))).join('');
  function unpackOrbs(s) { const o = []; for (let k = 0; k < s.length; k += 4) { if (s[k] === '-') { o.push(-1, -1, 0); continue; } let y = parseInt(s.slice(k + 2, k + 4), 36); const b = y >= 600 ? 1 : 0; o.push(parseInt(s.slice(k, k + 2), 36) * 4, (y - b * 600) * 4, b); } return o; }
  // 폰에서 받은 상태를 그리기 코드가 쓰는 모양으로 되돌린다. prev: 바로 전에 받은 상태(바뀐 것만 온 사탕을 합칠 때)
  function unpackSt(v, prev) {
    if (!v || typeof v !== 'object') return v;
    if (typeof v.ps === 'string') { const p = {}; v.ps.split(';').forEach(e => { if (!e) return; const k = e.lastIndexOf('|'), a = unpackInts(e.slice(k + 1)); p[e.slice(0, k)] = [a[0], a[1], a[2], a[3] / 10, a[4] / 10, a[5] / 10, a[6]]; }); v.p = p; delete v.ps; }
    if (typeof v.cps === 'string') { const t = v.cps, cp = []; for (let k = 0; k + 3 < t.length; k += 4) cp.push(parseInt(t.slice(k + 1, k + 4), 36), +t[k]); v.cp = cp; delete v.cps; }
    if (typeof v.trs === 'string') { const t = v.trs, tr = []; for (let k = 0; k + 3 < t.length; k += 4) tr.push(parseInt(t.slice(k + 1, k + 4), 36), +t[k]); v.tr = tr; delete v.trs; }
    if (v.ws != null) {   // v4.9.2 지렁이 줄임 상태: '길이 상태 부활 몸길|…' + 가끔 오는 학생 순서(wk)
      if (v.wk == null && prev && prev.wk) v.wk = prev.wk;
      if (v.wk) { const ids = v.wk.split(' '); v.w = {}; v.ws.split('|').forEach((e, k) => { if (!ids[k] || !e) return; const a = e.split(' '); v.w[ids[k]] = [+a[0], +a[1], unpackPath(a[3]), +a[2], a[4] == null ? null : +a[4]]; }); } else v.w = (prev && prev.w) || {};
      delete v.ws; if (v.obp != null) { v.ob = unpackOrbs(v.obp); delete v.obp; }
    }
    if (v.w) {
      for (const id in v.w) if (typeof v.w[id][2] === 'string') v.w[id][2] = unpackInts(v.w[id][2]);
      if (v.ob != null) v.ob = unpackInts(v.ob);
      else if (prev && prev.ob) { const ob = prev.ob; if (v.od) { const d = unpackInts(v.od); for (let k = 0; k + 3 < d.length; k += 4) { ob[d[k] * 3] = d[k + 1]; ob[d[k] * 3 + 1] = d[k + 2]; ob[d[k] * 3 + 2] = d[k + 3]; } delete v.od; } v.ob = ob; }
      if (v.mn == null && prev && prev.mn) v.mn = prev.mn;
    }
    return v;
  }
  // 값이 같으면 같은 순위(공동 순위)
  function rankBy(list, key, desc) {
    const a = list.slice().sort((p, q) => (desc ? key(q) - key(p) : key(p) - key(q)));
    let rank = 0, prev = null;
    a.forEach((it, i) => {
      const v = key(it);
      if (prev === null || v !== prev) rank = i + 1;
      it.rank = rank; prev = v;
    });
    return a;
  }

  /* ───────── 09. 체육 OX 서바이벌 (3D) ─────────
     「체육 OX 서바이벌」 1단계 체험판의 규칙을 그대로 옮긴 판정 코드. 좌표는 3D 경기장 단위(x 좌우, z 앞뒤).
     O 구역 중심 (-7,-4), X 구역 중심 (7,-4), 크기 11 x 10. 시간이 끝나면 울타리가 올라오고(1.3초 동안 멈춤) 판정.
     정답 구역 안에 있어야 생존, 틀리거나 구역 밖이면 탈락해 응원석으로 걸어간다.
     부활 미션: 5문제 중 3개 이상 맞히면 다음 문제 시작 때 경기장으로 복귀. 탈락 1번당 시도 1회, 부활 횟수는 선생님이 정한다. */
  const OXW = { ZONE_W: 11, ZONE_D: 10, ZONES: { O: { x: -7, z: -4 }, X: { x: 7, z: -4 } }, PLAY: { x0: -17, x1: 17, z0: -13, z1: 7.5 }, STAND: { x0: -15, x1: 15, z0: 9.6, z1: 13 }, SPEED: 7,
    // 탈락한 친구가 돌아다닐 수 있는 곳: 경기장(+여유)·학교 앞·체육관 건물을 뺀 나머지(왼쪽 나무, 체육관 옆, 아래 응원석 쪽)
    ROAM: { x0: -34, x1: 38, z0: -19.5, z1: 20 },
    // 탈락자 놀거리 — 정답 예측석: 응원석 왼쪽 반이 O, 오른쪽 반이 X. 문제 마감 순간 서 있는 칸이 그 친구의 예측
    PADS: { O: { x0: -15.5, x1: -1.5, z0: 8.8, z1: 13.6 }, X: { x0: 1.5, x1: 15.5, z0: 8.8, z1: 13.6 } },
    FUN: { STAR_R: 1.0, BALL_R: 1.3, GAUGE: 20, PRED_NEED: 2, HEART_CD: 1.5 },
    BLOCK: [{ x0: -17.9, x1: 17.9, z0: -13.9, z1: 8.3 }, { x0: -23, x1: 23, z0: -40, z1: -13.9 }, { x0: 22.6, x1: 37.4, z0: -20.4, z1: -3.6 }] };
  const oxBlocked = (x, z) => OXW.BLOCK.some(B => x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1);
  // 탈락한 친구의 이동: 막힌 곳으로는 그 축만 되돌려 벽을 따라 미끄러지게 한다(ox, oz = 이번 걸음 전 자리)
  function oxRoamFix(p, ox, oz) {
    const R = OXW.ROAM; p.x = clamp(p.x, R.x0, R.x1); p.z = clamp(p.z, R.z0, R.z1);
    if (!oxBlocked(p.x, p.z)) return;
    if (!oxBlocked(p.x, oz)) { p.z = oz; return; }
    if (!oxBlocked(ox, p.z)) { p.x = ox; return; }
    if (!oxBlocked(ox, oz)) { p.x = ox; p.z = oz; return; }
    // 이미 막힌 곳 안에 있으면(예: 걸어 나가는 도중) 가장 가까운 빈 바깥으로
    let best = null, bd = 1e9;
    for (const B of OXW.BLOCK) for (const [x, z] of [[B.x0 - 0.05, p.z], [B.x1 + 0.05, p.z], [p.x, B.z0 - 0.05], [p.x, B.z1 + 0.05]]) {
      if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1 || oxBlocked(x, z)) continue;
      const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = [x, z]; }
    }
    if (best) { p.x = best[0]; p.z = best[1]; } else { p.x = 0; p.z = 11; }
  }
  function oxZoneAt(x, z) {
    for (const k of ['O', 'X']) { const Z = OXW.ZONES[k]; if (Math.abs(x - Z.x) <= OXW.ZONE_W / 2 - 0.2 && Math.abs(z - Z.z) <= OXW.ZONE_D / 2 - 0.2) return k; }
    return null;
  }
  class OX {
    constructor(pids, opts) {
      opts = opts || {};
      this.maxRev = opts.revives != null ? opts.revives : 1;
      this.r = rng(opts.seed || Date.now());
      this.p = {}; this.ph = 'idle'; this.left = 0; this.qNo = 0; this.closeT = 0; this.ev = []; this.emSeq = 0;
      // 탈락자 놀거리: 응원 별, 풍선, 응원 게이지, 하트 날리기 (경기 판정과 섞이지 않게 따로 된 주사위를 쓴다)
      this.r2 = rng((opts.seed || 1) * 13 + 5); this.stars = []; this.balls = []; this.fid = 0; this.starT = 0; this.ballT = 1;
      this.gauge = 0; this.booms = 0; this.hf = []; this.hseq = 0;
      pids.forEach(id => this.add(id));
    }
    rin(R) { return { x: R.x0 + this.r() * (R.x1 - R.x0), z: R.z0 + this.r() * (R.z1 - R.z0) }; }
    roamPt() { for (let k = 0; k < 40; k++) { const p = this.rin(OXW.ROAM); if (!oxBlocked(p.x, p.z)) return p; } return this.rin(OXW.STAND); }
    add(id, shirt) {
      if (this.p[id]) return;
      const s = this.rin({ x0: -12, x1: 12, z0: 1, z1: 7 });
      this.p[id] = { x: s.x, z: s.z, vx: 0, vz: 0, alive: true, pend: false, tried: false, rvOpen: false, used: 0, auto: null, elimQ: null, ans: 0, cor: 0, sh: shirt || 0, em: -1, es: 0,
        star: 0, pop: 0, heart: 0, sent: 0, hcd: 0, pred: null, rp: 0, predOk: 0 };
    }
    canRevive(id) { const p = this.p[id]; return !!p && !p.alive && !p.pend && !p.tried && p.used < this.maxRev && this.ph !== 'ended'; }
    startQ(dur) {
      // 부활 대기자 복귀
      for (const id in this.p) { const p = this.p[id]; if (p.pend) { p.pend = false; p.alive = true; p.auto = null; const s = this.rin({ x0: -1, x1: 1, z0: 3, z1: 6 }); p.x = s.x; p.z = s.z; this.ev.push({ t: 'back', id }); } }
      this.qNo++; this.ph = 'q'; this.left = dur;
    }
    step(dt, inputs) {
      const frozen = this.ph === 'closing';
      for (const id in this.p) {
        const p = this.p[id];
        if (p.auto) { const dx = p.auto.x - p.x, dz = p.auto.z - p.z, d = Math.hypot(dx, dz); if (d < 0.3) { p.auto = null; p.vx = p.vz = 0; } else { p.vx = dx / d * OXW.SPEED * 1.4; p.vz = dz / d * OXW.SPEED * 1.4; } }
        else if (frozen && p.alive) { p.vx = p.vz = 0; }
        else { const i = inp(inputs[id]); p.vx = i.x * OXW.SPEED; p.vz = i.y * OXW.SPEED; }
        p.ox = p.x; p.oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt;
      }
      // 서로 밀어내기
      const L = Object.values(this.p);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z;
        if (a.alive !== b.alive) continue;   // 경기장 안 친구와 밖의 탈락한 친구는 서로 밀지 않는다
        if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.95) continue;
        const d = Math.hypot(dx, dz);
        if (d > 0 && d < 0.95) { const push = (0.95 - d) / 2, nx = dx / d, nz = dz / d; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push; }
      }
      for (const p of L) if (!p.auto) { if (p.alive) { const R = OXW.PLAY; p.x = clamp(p.x, R.x0, R.x1); p.z = clamp(p.z, R.z0, R.z1); } else oxRoamFix(p, p.ox, p.oz); }
      this.fun(dt, L);
      if (this.ph === 'q') { this.left -= dt; if (this.left <= 0) this.close(); }
      else if (this.ph === 'closing') { this.closeT -= dt; if (this.closeT <= 0) this.ph = 'judge'; }
    }
    /* 탈락자 놀거리: 경기장 밖에 별과 풍선이 생기고, 탈락한 친구가 닿으면 줍거나 터뜨린다. 모두 응원 게이지를 채운다 */
    fun(dt, L) {
      const ghosts = L.filter(p => !p.alive), F = OXW.FUN;
      for (const p of L) if (p.hcd > 0) p.hcd -= dt;
      if (!ghosts.length || this.ph === 'ended') return;
      this.starT -= dt; this.ballT -= dt;
      const maxS = Math.min(16, 5 + ghosts.length), maxB = Math.min(7, 2 + Math.ceil(ghosts.length / 3));
      if (this.starT <= 0 && this.stars.length < maxS) { this.starT = 0.5; const q = this.roamPt2(); this.stars.push({ id: ++this.fid, x: q.x, z: q.z }); }
      if (this.ballT <= 0 && this.balls.length < maxB) { this.ballT = 1.8; const q = this.roamPt2(), a = this.r2() * 6.28; this.balls.push({ id: ++this.fid, x: q.x, z: q.z, vx: Math.cos(a) * 0.9, vz: Math.sin(a) * 0.9, c: (this.r2() * 6) | 0, life: 25 }); }
      for (const b of this.balls) {   // 풍선은 천천히 떠다니며 막힌 곳에는 들어가지 않는다
        b.life -= dt; const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt, R = OXW.ROAM;
        if (oxBlocked(nx, b.z) || nx < R.x0 || nx > R.x1) b.vx = -b.vx; else b.x = nx;
        if (oxBlocked(b.x, nz) || nz < R.z0 || nz > R.z1) b.vz = -b.vz; else b.z = nz;
      }
      this.balls = this.balls.filter(b => b.life > 0);
      for (const id in this.p) {
        const p = this.p[id]; if (p.alive) continue;
        for (let k = this.stars.length - 1; k >= 0; k--) { const st = this.stars[k]; if (Math.abs(st.x - p.x) < F.STAR_R && Math.abs(st.z - p.z) < F.STAR_R) { this.stars.splice(k, 1); p.star++; this.ev.push({ t: 'star', id }); this.cheer(1); } }
        for (let k = this.balls.length - 1; k >= 0; k--) { const b = this.balls[k]; if (Math.hypot(b.x - p.x, b.z - p.z) < F.BALL_R) { this.balls.splice(k, 1); p.pop++; this.ev.push({ t: 'pop', id, x: b.x, z: b.z, c: b.c }); this.cheer(2); } }
      }
    }
    roamPt2() { for (let k = 0; k < 40; k++) { const R = OXW.ROAM, x = R.x0 + 1 + this.r2() * (R.x1 - R.x0 - 2), z = R.z0 + 1 + this.r2() * (R.z1 - R.z0 - 2); if (!oxBlocked(x, z)) return { x, z }; } return { x: 0, z: 11 }; }
    cheer(n) { this.gauge += n; if (this.gauge >= OXW.FUN.GAUGE) { this.gauge = 0; this.booms++; this.ev.push({ t: 'boom', n: this.booms }); } }
    // 하트 날리기: 탈락한 친구가 누르면 가장 가까운 생존자에게 하트가 날아가 머리 위에 쌓인다
    heart(id) {
      const p = this.p[id]; if (!p || p.alive || p.hcd > 0 || this.ph === 'ended') return null;
      let best = null, bd = 1e9; for (const o in this.p) { const q = this.p[o]; if (!q.alive) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = o; } }
      if (!best) return null;
      p.hcd = OXW.FUN.HEART_CD; p.sent++; this.p[best].heart++; this.hf.push(id, best, ++this.hseq); if (this.hf.length > 30) this.hf.splice(0, 3);
      this.ev.push({ t: 'heart', id, to: best }); return best;
    }
    padAt(x, z) { for (const k of ['O', 'X']) { const P = OXW.PADS[k]; if (x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1) return k; } return null; }
    close() {
      if (this.ph !== 'q') return; this.left = 0; this.ph = 'closing'; this.closeT = 1.3;
      for (const id in this.p) { const p = this.p[id]; p.pred = !p.alive && !p.auto ? this.padAt(p.x, p.z) : null; }   // 마감 순간 예측석에 선 탈락자의 예측
    }
    grade(a) {
      const res = { correct: [], out: [] };
      for (const id in this.p) {
        const p = this.p[id]; if (!p.alive) continue; p.ans++;
        if (oxZoneAt(p.x, p.z) === a) { p.cor++; res.correct.push(id); } else { res.out.push(id); this.eliminate(id); }
      }
      // 정답 예측: 맞히면 예측 포인트 +1(게이지 +3). 포인트를 PRED_NEED개 모으면 부활 미션 없이 다음 문제에 복귀(선생님이 정한 부활 횟수 안에서)
      res.pred = [];
      for (const id in this.p) {
        const p = this.p[id]; if (!p.pred || p.alive) { p.pred = null; continue; }
        const ok = p.pred === a; p.pred = null;
        if (ok) { p.rp++; p.predOk++; this.cheer(3); }
        let back = false;
        if (ok && p.rp >= OXW.FUN.PRED_NEED && !p.pend && p.used < this.maxRev) { p.pend = true; p.used++; p.rp = 0; back = true; this.emoji(id, 3); }
        res.pred.push({ id, ok, rp: p.rp, back }); this.ev.push({ t: 'pred', id, ok, rp: p.rp, back });
      }
      this.ph = 'graded';
      return res;
    }
    eliminate(id) { const p = this.p[id]; p.alive = false; p.elimQ = this.qNo; p.tried = false; p.rvOpen = false; p.auto = this.rin(OXW.STAND); }
    reviveStart(id) { if (!this.canRevive(id)) return false; const p = this.p[id]; p.tried = true; p.rvOpen = true; return true; }
    reviveEnd(id, score) {
      const p = this.p[id]; if (!p || !p.rvOpen) return null; p.rvOpen = false;
      const pass = score >= 3 && this.ph !== 'ended' && !p.alive;
      if (pass) { p.pend = true; p.used++; this.emoji(id, 3); }
      return pass;
    }
    emoji(id, i) { const p = this.p[id]; if (!p) return; p.em = i; p.es = ++this.emSeq; }
    alive() { return Object.values(this.p).filter(p => p.alive).length; }
    ranking() {   // 생존자 먼저, 그다음 늦게 탈락한 순, 그다음 정답 수
      return Object.keys(this.p).map(id => ({ id, p: this.p[id] }))
        .sort((a, b) => (b.p.alive - a.p.alive) || ((b.p.elimQ == null ? 999 : b.p.elimQ) - (a.p.elimQ == null ? 999 : a.p.elimQ)) || (b.p.cor - a.p.cor))
        .map((o, k, arr) => { const prev = arr[k - 1]; o.rank = prev && prev.p.alive === o.p.alive && prev.p.elimQ === o.p.elimQ && prev.p.cor === o.p.cor ? prev.rank : k + 1; return o; });
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    snap() {
      const o = {};
      for (const id in this.p) {
        const p = this.p[id];
        o[id] = [Math.round(p.x * 100), Math.round(p.z * 100), (p.alive ? 1 : 0) | (p.pend ? 2 : 0) | (this.canRevive(id) ? 4 : 0) | (p.auto ? 8 : 0), p.sh, p.em, p.es, p.heart, p.star, p.rp, p.pop];
      }
      const s = [], b = [];
      for (const q of this.stars) s.push(Math.round(q.x * 100), Math.round(q.z * 100), q.id);
      for (const q of this.balls) b.push(Math.round(q.x * 100), Math.round(q.z * 100), q.c, q.id);
      return { p: o, left: Math.max(0, +this.left.toFixed(1)), ph: this.ph, q: this.qNo, alive: this.alive(), g: { s, b, gg: this.gauge, gm: OXW.FUN.GAUGE, bm: this.booms, hf: this.hf.slice(), need: OXW.FUN.PRED_NEED } };
    }
  }
  OX.W = OXW; OX.zoneAt = oxZoneAt;

  /* ───────── 10. 무궁화 꽃이 피었습니다 ─────────
     하: 술래가 천천히, 돌아본 뒤 0.7초 여유. 중: 0.4초. 상: 0.25초 + 고개만 살짝 돌리는 속임수. */
  class RedLight {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv);
      this.auto = opts.auto !== false; this.dur = opts.dur || 60;
      this.startX = 90; this.finishX = W - 190; this.top = 150; this.speed = 150;
      this.graceT = [0, 0.7, 0.4, 0.25][this.lv];
      this.r = rng(opts.seed || Date.now());
      this.p = {}; this.pids = pids.slice(); this.ph = 'idle'; this.ev = [];
      this.reset();
    }
    add(id) { if (!this.p[id]) { this.pids.push(id); this.p[id] = { x: this.startX, y: this.top + this.r() * (H - this.top - 60), st: 'out', rank: 0 }; } }
    reset() {
      const n = this.pids.length;
      this.pids.forEach((id, k) => {
        this.p[id] = { x: this.startX, y: this.top + 30 + (H - this.top - 80) * ((k + 0.5) / n), st: 'run', rank: 0 };
      });
      this.it = 'back'; this.itT = 0; this.itDur = 3; this.grace = 0; this.nFin = 0; this.left = this.dur;
    }
    start() { this.reset(); this.ph = 'play'; this.nextBack(); }
    /* 노래 속도: n 보통 「무궁화 꽃이 피었습니다」, s 느리게 「무궁~~~~화 꽃이~~~~ 피었습니닷!」(길게 끌다 끝은 빠르게),
       f 빠르게 「무궁화 꽃이 피었~#@$다!」(갑자기 확 끝남). 난이도가 높을수록 빠른 노래가 자주 나온다 */
    /* v3.6: 장승 목소리(sounds/red/*.mp3) 길이에 노래 시간을 맞춘다. 교실 화면이 이 값(vo)대로 소리를 틀기 때문에
       소리가 끝나는 순간 = 장승이 돌아보는 순간이 된다. h(멈칫)·s(끌기)는 두 조각 사이 쉬는 시간(gap)이 매번 달라 예측하기 어렵다.
       q 빠르게→느리게, h "피었…" 멈칫 "습니다!" */
    nextBack() {
      const W = [null, { n: 0.42, s: 0.25, q: 0.15, h: 0.12, f: 0.06 }, { n: 0.3, s: 0.17, q: 0.2, h: 0.18, f: 0.15 }, { n: 0.2, s: 0.1, q: 0.2, h: 0.25, f: 0.25 }][this.lv];
      const RT = [null, [0.8, 0.95], [0.92, 1.1], [0.98, 1.2]][this.lv], GAP = [null, [0.5, 1.2], [0.4, 1.4], [0.3, 1.7]][this.lv];
      let r = this.r(), pat = 'n'; for (const k of ['n', 's', 'q', 'h', 'f']) { if (r < W[k]) { pat = k; break; } r -= W[k]; }
      const rate = +(RT[0] + this.r() * (RT[1] - RT[0])).toFixed(3), VO = RedLight.VO[pat];
      const gap = VO.length < 2 || pat === 'q' ? 0 : +((pat === 's' ? 0.5 : 1) * (GAP[0] + this.r() * (GAP[1] - GAP[0]))).toFixed(2);
      const p1 = VO[0] / rate, p2 = VO.length > 1 ? VO[1] / rate : 0;
      this.pat = pat; this.vo = { pat, rate, gap, at2: +(p1 + gap).toFixed(3) };
      this.it = 'back'; this.itT = 0; this.itDur = p1 + gap + p2 + 0.08;   // 0.08: 목소리 끝 여운
      this.cut = VO.length > 1 ? [+(p1 / this.itDur).toFixed(3), +((p1 + gap) / this.itDur).toFixed(3)] : null;
    }
    peek() { this.it = 'peek'; this.itT = 0; this.itDur = 0.55 + this.r() * 0.35; }
    look() {
      if (this.it === 'look') return;
      const [a, b] = [null, [2.0, 1.0], [1.6, 1.6], [1.2, 2.0]][this.lv];
      this.it = 'look'; this.itT = 0; this.itDur = a + this.r() * b; this.grace = this.graceT;
    }
    toggle() { if (this.ph !== 'play') return; if (this.it !== 'look') this.look(); else this.nextBack(); }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.left -= dt; this.itT += dt;
      if (this.auto && this.itT >= this.itDur) {
        if (this.it === 'back') { if (this.lv === 3 && this.r() < 0.4) this.peek(); else this.look(); }
        else if (this.it === 'peek') { if (this.r() < 0.5) this.look(); else this.nextBack(); }
        else this.nextBack();
      }
      if (this.grace > 0) this.grace -= dt;
      let active = 0;
      for (const id of this.pids) {
        const pl = this.p[id];
        if (pl.st !== 'run') continue;
        const i = inp(inputs[id]);
        if (this.it === 'look') {
          // 돌아본 뒤 반응 시간이 지나고도 조이스틱을 밀고 있으면 탈락
          if (this.grace <= 0 && (i.x || i.y)) { pl.st = 'out'; this.ev.push({ t: 'out', id }); continue; }
        } else {
          pl.x = clamp(pl.x + i.x * this.speed * dt, 30, W - 30);
          pl.y = clamp(pl.y + i.y * this.speed * dt, this.top, H - 30);
          if (pl.x >= this.finishX) { pl.st = 'fin'; pl.rank = ++this.nFin; this.ev.push({ t: 'fin', id, rank: pl.rank }); continue; }
        }
        active++;
      }
      if (this.left <= 0 || active === 0) { this.left = Math.max(0, this.left); this.ph = 'done'; }
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    snap() {
      const o = {};
      for (const id of this.pids) { const p = this.p[id]; o[id] = [p.x | 0, p.y | 0, p.st, p.rank]; }
      return { p: o, it: this.it, pat: this.pat || 'n', cut: this.it === 'back' ? this.cut || null : null, prog: +clamp(this.itT / this.itDur, 0, 1).toFixed(2), left: Math.max(0, +this.left.toFixed(1)), ph: this.ph };
    }
  }
  // 목소리 파일 길이(초): n 보통 · f 빠르게 · s 느리게 끌기(s1,s2) · h 멈칫(h1,h2) · q 빠르게→느리게(q1,q2)
  RedLight.VO = { n: [2.176], f: [1.211], s: [2.359, 0.82], h: [1.571, 0.51], q: [0.709, 1.95] };   // 크롬이 실제로 풀어 낸 길이

  /* ───────── 11. 그림 속 미로 ─────────
     하: 작은 미로. 중: 보통 미로 + 게 2마리. 상: 큰 미로 + 게 4마리. 게에 닿으면 마지막으로 지난 체크포인트(없으면 출발점)로.
     체크포인트: 미로 가로 1/3, 2/3 지점의 세로줄. 그 줄을 넘어간 자리가 다음 부활 자리가 된다. */
  const mazeCps = tw => [Math.round(tw / 3), Math.round(tw * 2 / 3)].map(x => (x % 2 ? x : x + 1));
  const MAZE_SIZE = [null, [14, 8], [20, 11], [26, 14]];
  function genMaze(seed, cw, ch, loops) {
    const r = rng(seed), tw = cw * 2 + 1, th = ch * 2 + 1;
    const t = new Uint8Array(tw * th).fill(1);
    const seen = new Uint8Array(cw * ch);
    const stack = [[0, (ch / 2) | 0]];
    seen[stack[0][1] * cw] = 1; t[(stack[0][1] * 2 + 1) * tw + 1] = 0;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const ds = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
        const nx = cx + dx, ny = cy + dy;
        return nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny * cw + nx];
      });
      if (!ds.length) { stack.pop(); continue; }
      const [dx, dy] = ds[(r() * ds.length) | 0];
      const nx = cx + dx, ny = cy + dy;
      seen[ny * cw + nx] = 1;
      t[(cy * 2 + 1 + dy) * tw + (cx * 2 + 1 + dx)] = 0;
      t[(ny * 2 + 1) * tw + (nx * 2 + 1)] = 0;
      stack.push([nx, ny]);
    }
    // 보통 미로: 벽을 조금 뚫어 돌아가는 길을 만든다. 꽉 막힌 미로(loops=0): 길이 하나뿐이고 막다른 길이 많다
    const nHole = cw * ch * (loops == null ? 0.12 : loops);
    for (let k = 0; k < nHole; k++) {
      const x = 1 + ((r() * (tw - 2)) | 0), y = 1 + ((r() * (th - 2)) | 0);
      if ((x % 2) === (y % 2)) continue;
      t[y * tw + x] = 0;
    }
    const sy = ((ch / 2) | 0) * 2 + 1, ey = ((r() * ch) | 0) * 2 + 1;
    t[ey * tw + tw - 1] = 0;
    return { t, tw, th, start: [1, sy], exit: [tw - 1, ey] };
  }
  class Maze {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv);
      this.seed = opts.seed || 7; this.dur = opts.dur || 90;
      const [cw, ch] = MAZE_SIZE[this.lv]; this.cw = cw; this.ch = ch;
      this.tight = !!opts.tight;
      this.m = genMaze(this.seed, cw, ch, this.tight ? 0 : 0.12);
      this.T = W / this.m.tw; this.rad = this.T * 0.28; this.speed = this.T * 4.2;
      this.r = rng(this.seed + 99);
      this.p = {}; this.pids = []; this.nFin = 0; this.left = this.dur; this.ph = 'idle'; this.ev = [];
      // 게: 출발점에서 먼 길 위에서 시작해 갈림길마다 방향을 바꾼다
      this.crabs = [];
      const open = [];
      for (let y = 1; y < this.m.th - 1; y++) for (let x = Math.ceil(this.m.tw * 0.35); x < this.m.tw - 2; x++) if (!this.m.t[y * this.m.tw + x] && x % 2 && y % 2) open.push([x, y]);
      for (let k = 0; k < [0, 0, 2, 4][this.lv] && open.length; k++) {
        const [x, y] = open.splice((this.r() * open.length) | 0, 1)[0];
        this.crabs.push({ x, y, fx: x, fy: y, tx: x, ty: y, k: 1, dx: 0, dy: 0 });
      }
      this.crabSpeed = [0, 0, 2.2, 3.0][this.lv]; this.cps = mazeCps(this.m.tw);
      pids.forEach(id => this.add(id));
    }
    add(id) {
      if (this.p[id]) return;
      this.pids.push(id);
      this.p[id] = { x: 0, y: 0, st: 'run', rank: 0, time: 0, safe: 0, cpi: -1, cp: null };
      this.home(this.p[id]);
    }
    home(pl) {
      tele(pl);
      if (pl.cp) { const j = this.T * 0.15; pl.x = pl.cp.x + (this.r() - 0.5) * j; pl.y = pl.cp.y + (this.r() - 0.5) * j; pl.safe = 1.5; return; }
      const [sx, sy] = this.m.start, j = this.T * 0.15;
      pl.x = (sx + 0.5) * this.T + (this.r() - 0.5) * j; pl.y = (sy + 0.5) * this.T + (this.r() - 0.5) * j; pl.safe = 1.5;
    }
    start() { this.ph = 'play'; }
    open(x, y) { return x >= 0 && y >= 0 && x < this.m.tw - 1 && y < this.m.th && !this.m.t[y * this.m.tw + x]; }
    wall(x, y) {
      const tx = Math.floor(x / this.T), ty = Math.floor(y / this.T);
      if (tx < 0 || ty < 0 || ty >= this.m.th) return true;
      if (tx >= this.m.tw) return false;
      return this.m.t[ty * this.m.tw + tx] === 1;
    }
    blocked(x, y) {
      const r = this.rad;
      return this.wall(x - r, y - r) || this.wall(x + r, y - r) || this.wall(x - r, y + r) || this.wall(x + r, y + r);
    }
    moveCrabs(dt) {
      for (const cb of this.crabs) {
        cb.k += dt * this.crabSpeed;
        if (cb.k >= 1) {
          cb.fx = cb.tx; cb.fy = cb.ty; cb.k = 0;
          const ds = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => this.open(cb.fx + dx, cb.fy + dy));
          const fwd = ds.filter(([dx, dy]) => !(dx === -cb.dx && dy === -cb.dy));
          const pick = (fwd.length ? fwd : ds)[(this.r() * (fwd.length || ds.length)) | 0] || [0, 0];
          cb.dx = pick[0]; cb.dy = pick[1]; cb.tx = cb.fx + cb.dx; cb.ty = cb.fy + cb.dy;
        }
        cb.x = cb.fx + (cb.tx - cb.fx) * cb.k; cb.y = cb.fy + (cb.ty - cb.fy) * cb.k;
      }
    }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.left -= dt;
      this.moveCrabs(dt);
      let active = 0;
      for (const id of this.pids) {
        const pl = this.p[id];
        if (pl.st !== 'run') continue;
        if (pl.safe > 0) pl.safe -= dt;
        const i = inp(inputs[id]);
        if (!follow(pl, inputs[id], dt, this.speed, (x, y) => !mazeBlocked(this.m, this.T, this.rad * 0.9, x, y))) {
          const nx = pl.x + i.x * this.speed * dt, ny = pl.y + i.y * this.speed * dt;
          if (!this.blocked(nx, pl.y)) pl.x = nx;
          if (!this.blocked(pl.x, ny)) pl.y = ny;
        }
        for (let ci = pl.cpi + 1; ci < this.cps.length; ci++) if (pl.x >= (this.cps[ci] + 0.5) * this.T) {   // 체크포인트 통과: 지금 있는 칸 가운데를 부활 자리로
          pl.cpi = ci; pl.cp = { x: (Math.floor(pl.x / this.T) + 0.5) * this.T, y: (Math.floor(pl.y / this.T) + 0.5) * this.T }; this.ev.push({ t: 'cp', id, n: ci + 1, x: pl.x | 0, y: pl.y | 0 });
        }
        if (pl.safe <= 0) for (const cb of this.crabs) {
          if (Math.hypot((cb.x + 0.5) * this.T - pl.x, (cb.y + 0.5) * this.T - pl.y) < this.T * 0.55) { this.ev.push({ t: 'crab', id, x: pl.x | 0, y: pl.y | 0 }); this.home(pl); break; }
        }
        if (pl.x >= (this.m.tw - 0.5) * this.T) {
          pl.st = 'fin'; pl.rank = ++this.nFin; pl.time = +(this.dur - this.left).toFixed(2);
          this.ev.push({ t: 'fin', id, rank: pl.rank, time: pl.time });
        } else active++;
      }
      if (this.left <= 0 || active === 0) { this.left = Math.max(0, this.left); this.ph = 'done'; }
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    snap() {
      const o = {}, cr = [];
      for (const id of this.pids) { const p = this.p[id]; o[id] = [p.x | 0, p.y | 0, p.st, p.rank, p.safe > 0 ? 1 : 0, p.cpi + 1, p.tp]; }
      for (const cb of this.crabs) cr.push(+((cb.x + 0.5) * this.T).toFixed(0), +((cb.y + 0.5) * this.T).toFixed(0), cb.dx);
      return { p: o, cr, left: Math.max(0, +this.left.toFixed(1)), ph: this.ph };
    }
  }

  /* ───────── 13. 땅따먹기 (큰 맵) ─────────
     맵: 96 x 54칸(한 칸 25). 칸 종류 0 보통, 1 바위(못 지나감·못 칠함), 2 느린 땅, 3 빠른 길.
     포털 두 짝, 랜드마크(★)는 칸의 절반 넘게 칠한 팀이 가져가 끝날 때 +3점.
     중·상에는 움직이는 방해꾼이 있어 땅 밖에 나온 친구나 그 선에 닿으면 선이 지워진다.
     상에서는 내 선을 내가 밟아도 끊긴다. */
  const GW = 96, GH = 54, CELL = 25, BASE = 7, TW = GW * CELL, TH = GH * CELL;
  const ITEM_KINDS = ['bolt', 'shield', 'snow', 'portal', 'paint'];
  function basesFor(nt) {
    const L = 2, R = GW - BASE - 2, T = 2, B = GH - BASE - 2, MX = ((GW - BASE) / 2) | 0;
    return nt <= 2 ? [[L, T], [R, B]] : nt === 3 ? [[L, T], [R, T], [MX, B]] : [[L, T], [R, T], [L, B], [R, B]];
  }
  // 맵 만들기: 같은 씨앗·테마·난이도·팀 수면 교실 화면과 학생 폰이 똑같은 맵을 만든다
  function terrMap(seed, theme, lv, nt, plain) {
    lv = LV(lv); nt = clamp(nt || 4, 2, 4);
    const r = rng(seed * 31 + 7), tile = new Uint8Array(GW * GH), bases = basesFor(nt);
    const idx = (x, y) => y * GW + x, inb = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH;
    const reserved = new Uint8Array(GW * GH);
    const reserve = (x0, y0, w, h, pad) => { for (let y = y0 - pad; y < y0 + h + pad; y++) for (let x = x0 - pad; x < x0 + w + pad; x++) if (inb(x, y)) reserved[idx(x, y)] = 1; };
    bases.forEach(([x, y]) => reserve(x, y, BASE, BASE, 3));
    // 랜드마크: 가운데 하나 + 양옆
    const lmSpots = [[GW / 2 - 2, GH / 2 - 2], [GW * 0.27 - 2, GH / 2 - 2], [GW * 0.73 - 2, GH / 2 - 2], [GW / 2 - 2, GH * 0.2 - 2], [GW / 2 - 2, GH * 0.8 - 2]].slice(0, plain ? 0 : [0, 3, 4, 5][lv]);
    const landmarks = lmSpots.map(([x, y]) => ({ x: x | 0, y: y | 0, w: 4, h: 4 }));
    landmarks.forEach(L => reserve(L.x, L.y, L.w, L.h, 2));
    // 포털 두 짝 (하는 한 짝)
    const portals = [];
    const pPairs = [[[GW * 0.3, GH * 0.12], [GW * 0.7, GH * 0.88]], [[GW * 0.7, GH * 0.12], [GW * 0.3, GH * 0.88]]].slice(0, plain ? 0 : lv === 1 ? 1 : 2);
    pPairs.forEach(([a, b]) => { const A = idx(a[0] | 0, a[1] | 0), B = idx(b[0] | 0, b[1] | 0); portals.push([A, B]); reserve(a[0] | 0, a[1] | 0, 1, 1, 2); reserve(b[0] | 0, b[1] | 0, 1, 1, 2); });
    const paint = (x0, y0, w, h, v, round) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        if (!inb(x, y) || reserved[idx(x, y)]) continue;
        if (round) { const nx = (x - x0 + 0.5) / w - 0.5, ny = (y - y0 + 0.5) / h - 0.5; if (nx * nx + ny * ny > 0.25 + r() * 0.04) continue; }
        if (v === 1 || !tile[idx(x, y)]) tile[idx(x, y)] = v;
      }
    };
    // 빠른 길(도시의 큰길, 바다의 해류, 밤하늘의 별똥길, 사막의 바람길)
    const lanes = plain ? 0 : [0, 1, 2, 2][lv];
    for (let k = 0; k < lanes; k++) {
      if (k % 2 === 0) { const y = (GH * (k === 0 ? 0.36 : 0.64)) | 0; paint(10, y, GW - 20, 2, 3); }
      else { const x = (GW * (k === 1 ? 0.5 : 0.25)) | 0; paint(x, 8, 2, GH - 16, 3); }
    }
    // v4.9.2 길을 막는 바위·건물은 모두 없앰(선생님이 정함) → 어디로든 갈 수 있다. 느린 땅은 난이도가 높을수록 많다
    const nRock = 0, nSlow = plain ? 0 : [0, 4, 7, 9][lv];
    const shape = { city: [3, 6, 3, 5, false], desert: [3, 6, 3, 6, true], sea: [3, 7, 3, 6, true], night: [3, 5, 3, 5, true] }[theme] || [3, 6, 3, 5, true];
    for (let k = 0; k < nRock; k++) {
      const w = shape[0] + ((r() * (shape[1] - shape[0] + 1)) | 0), h = shape[2] + ((r() * (shape[3] - shape[2] + 1)) | 0);
      paint(2 + ((r() * (GW - w - 4)) | 0), 2 + ((r() * (GH - h - 4)) | 0), w, h, 1, shape[4]);
    }
    for (let k = 0; k < nSlow; k++) { const s = 5 + ((r() * 4) | 0); paint(4 + ((r() * (GW - s - 8)) | 0), 4 + ((r() * (GH - s - 8)) | 0), s + 2, s, 2, true); }
    // 바위로 갇힌 빈 칸은 바위로 메운다(어디서든 걸어서 갈 수 있게)
    const seen = new Uint8Array(GW * GH), q = [idx(bases[0][0] + 1, bases[0][1] + 1)]; seen[q[0]] = 1;
    while (q.length) { const c = q.pop(), x = c % GW, y = (c / GW) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) return; const n = idx(nx, ny); if (seen[n] || tile[n] === 1) return; seen[n] = 1; q.push(n); }); }
    for (let c = 0; c < GW * GH; c++) if (!seen[c] && tile[c] !== 1) tile[c] = 1;
    landmarks.forEach(L => { L.cells = []; for (let y = L.y; y < L.y + L.h; y++) for (let x = L.x; x < L.x + L.w; x++) L.cells.push(idx(x, y)); });
    let free = 0; for (let c = 0; c < GW * GH; c++) if (tile[c] !== 1) free++;
    return { tile, bases, landmarks, portals, free, lv, nt, theme };
  }

  class Terr {
    constructor(pids, teams, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.dur = opts.dur || 120; this.practice = !!opts.practice;
      this.r = rng(opts.seed || Date.now());
      let nt = opts.nt || 0; for (const id in teams) nt = Math.max(nt, (teams[id] || 0) + 1); this.nt = clamp(nt || 2, 2, 4);
      this.map = terrMap(opts.seed || 1, opts.theme || 'city', this.lv, this.nt, opts.plain);
      this.tile = this.map.tile;
      this.own = new Int8Array(GW * GH).fill(-1);
      this.trail = new Int16Array(GW * GH).fill(-1);
      this.list = []; this.p = {}; this.items = []; this.itemT = 2; this.itemId = 0; this.capBuf = [];
      this.gridVer = 1; this.left = this.dur; this.ph = 'idle'; this.ev = [];
      this.map.bases.forEach(([bx, by], tm) => {
        for (let y = by; y < by + BASE; y++) for (let x = bx; x < bx + BASE; x++) this.own[y * GW + x] = tm;
      });
      // 움직이는 방해꾼
      this.haz = [];
      for (let k = 0; k < (this.practice ? 0 : [0, 0, 2, 4][this.lv]); k++) {
        for (let tries = 0; tries < 50; tries++) {
          const x = GW * (0.25 + this.r() * 0.5), y = GH * (0.2 + this.r() * 0.6);
          if (this.tile[((y | 0) * GW) + (x | 0)] === 1) continue;
          const a = this.r() * Math.PI * 2, v = this.lv === 3 ? 150 : 115;
          this.haz.push({ x: x * CELL, y: y * CELL, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: 2 + this.r() * 3 });
          break;
        }
      }
      pids.forEach(id => this.add(id, teams[id] || 0));
    }
    add(id, tm) {
      if (this.p[id]) return;
      tm = clamp(tm || 0, 0, this.nt - 1);
      const pl = { id, idx: this.list.length, tm, x: 0, y: 0, cells: [], bolt: 0, shield: 0, slow: 0, inv: 0, pcd: 0 };
      this.list.push(pl); this.p[id] = pl; this.spawn(pl);
    }
    // 이전 칸 → 지금 칸 사이에 건너뛴 칸들을 순서대로 지나간 것으로 처리한다(실제 이동처럼 가로 먼저, 막히면 세로 먼저)
    bridge(pl, a, b) {
      let x = a % GW, y = (a / GW) | 0; const x1 = b % GW, y1 = (b / GW) | 0, dx = x1 - x, dy = y1 - y;
      if (Math.abs(dx) + Math.abs(dy) <= 1 || Math.abs(dx) > 8 || Math.abs(dy) > 8) return;
      const xFirst = !dx || !dy || this.tile[y * GW + x1] !== 1;
      while (x !== x1 || y !== y1) {
        if (xFirst ? x !== x1 : y === y1) x += Math.sign(x1 - x); else y += Math.sign(y1 - y);
        const m = y * GW + x; if (m === b) break;
        if (this.tile[m] === 1) continue;
        const ti = this.trail[m];
        if (ti >= 0 && this.list[ti].tm !== pl.tm) this.cut(this.list[ti], pl.id, 'step');
        if (this.own[m] === pl.tm) { if (pl.cells.length) this.capture(pl); }
        else { if (this.trail[m] === -1) this.trail[m] = pl.idx; if (!pl.cells.includes(m)) pl.cells.push(m); }
      }
    }
    spawn(pl) {
      tele(pl);
      pl.pc = null;   // 다시 태어나면 '이전 칸' 기록을 지운다
      const [bx, by] = this.map.bases[pl.tm];
      pl.x = (bx + 1 + this.r() * (BASE - 2)) * CELL; pl.y = (by + 1 + this.r() * (BASE - 2)) * CELL; pl.inv = Math.max(pl.inv, 1);
    }
    start() { this.ph = 'play'; }
    solid(x, y) { if (x < 0 || y < 0 || x >= TW || y >= TH) return true; return this.tile[((y / CELL) | 0) * GW + ((x / CELL) | 0)] === 1; }
    clearTrail(pl) {
      for (const c of pl.cells) if (this.trail[c] === pl.idx) this.trail[c] = -1;
      pl.cells = [];
    }
    cut(v, by, why) {
      if (v.inv > 0) return;
      if (v.shield > 0) { v.shield = 0; v.inv = 1.2; this.ev.push({ t: 'block', id: v.id, by, x: v.x | 0, y: v.y | 0 }); return; }
      const x = v.x | 0, y = v.y | 0;
      this.clearTrail(v); this.spawn(v); this.ev.push({ t: 'cut', id: v.id, by, why, x, y });
    }
    // 칸 차지: 빈 땅은 물론 상대 팀 땅도 빼앗는다(steal). 단, 각 팀 출발 기지 칸은 보호한다(다시 태어날 자리)
    isBaseCell(c) { if (!this.baseOf) { this.baseOf = new Int8Array(GW * GH).fill(-1); this.map.bases.forEach(([bx, by], tm) => { for (let y = by; y < by + BASE; y++) for (let x = bx; x < bx + BASE; x++) this.baseOf[y * GW + x] = tm; }); } return this.baseOf[c] >= 0; }
    claimCell(c, tm, steal) {
      const o = this.own[c];
      if (this.tile[c] === 1 || o === tm) return 0;
      if (o !== -1) { if (!steal || this.isBaseCell(c)) return 0; this.stolen = (this.stolen || 0) + 1; }
      this.own[c] = tm; if (this.capBuf.length < 6000) this.capBuf.push(c, tm); return 1;   // capBuf: 땅 지도를 폰에 보내기 전까지 새로 차지한 칸
    }
    capture(pl) {
      const tm = pl.tm, own = this.own;
      let gained = 0; this.stolen = 0;
      for (const c of pl.cells) gained += this.claimCell(c, tm, true);   // 상대 땅 위에 그은 선도 내 땅이 된다
      this.clearTrail(pl);
      // 맵 가장자리에서 시작해 우리 팀 땅을 넘지 못하는 물을 붓는다. 물이 닿지 않은 빈 칸이 둘러싸인 칸이다.
      const seen = new Uint8Array(GW * GH), q = [];
      const push = c => { if (!seen[c] && own[c] !== tm) { seen[c] = 1; q.push(c); } };
      for (let x = 0; x < GW; x++) { push(x); push((GH - 1) * GW + x); }
      for (let y = 0; y < GH; y++) { push(y * GW); push(y * GW + GW - 1); }
      while (q.length) {
        const c = q.pop(), x = c % GW, y = (c / GW) | 0;
        if (x > 0) push(c - 1); if (x < GW - 1) push(c + 1);
        if (y > 0) push(c - GW); if (y < GH - 1) push(c + GW);
      }
      for (let c = 0; c < GW * GH; c++) if (!seen[c]) gained += this.claimCell(c, tm, true);   // 둘러싼 안쪽은 상대 땅이어도 빼앗는다
      if (gained) this.gained(pl, gained, this.stolen);
    }
    gained(pl, n, st) {
      this.gridVer++;
      this.items = this.items.filter(it => this.own[it.c] === -1);
      this.ev.push({ t: 'cap', id: pl.id, n, st: st || 0, x: pl.x | 0, y: pl.y | 0 });
    }
    paintBomb(pl) {
      const cx = (pl.x / CELL) | 0, cy = (pl.y / CELL) | 0; let n = 0;
      for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) {
        if (x < 0 || y < 0 || x >= GW || y >= GH || (x - cx) ** 2 + (y - cy) ** 2 > 17) continue;
        const c = y * GW + x; if (this.trail[c] >= 0) continue; n += this.claimCell(c, pl.tm);
      }
      if (n) this.gained(pl, n);
    }
    spawnItem() {
      const kinds = this.practice ? ['bolt', 'shield'] : ITEM_KINDS;
      for (let tries = 0; tries < 60; tries++) {
        // 맵을 8구역으로 나눠 차례로 돌아가며 놓아 한쪽에 몰리지 않게 한다
        const zone = this.itemId % 8, zx = zone % 4, zy = (zone / 4) | 0;
        const x = ((zx + this.r()) * GW / 4) | 0, y = ((zy + this.r()) * GH / 2) | 0, c = y * GW + x;
        if (this.tile[c] === 1 || this.own[c] !== -1 || this.trail[c] !== -1 || this.items.some(i => i.c === c)) continue;
        this.items.push({ id: ++this.itemId, c, k: kinds[(this.r() * kinds.length) | 0] });
        return;
      }
      this.itemId++;
    }
    moveHaz(dt) {
      for (const h of this.haz) {
        h.turn -= dt;
        if (h.turn <= 0) { h.turn = 2 + this.r() * 3; const a = Math.atan2(h.vy, h.vx) + (this.r() - 0.5) * 1.6, v = Math.hypot(h.vx, h.vy); h.vx = Math.cos(a) * v; h.vy = Math.sin(a) * v; }
        const nx = h.x + h.vx * dt; if (this.solid(nx, h.y) || this.own[((h.y / CELL) | 0) * GW + ((nx / CELL) | 0)] >= 0 && this.inBase(nx, h.y)) h.vx = -h.vx; else h.x = nx;
        const ny = h.y + h.vy * dt; if (this.solid(h.x, ny) || this.own[((ny / CELL) | 0) * GW + ((h.x / CELL) | 0)] >= 0 && this.inBase(h.x, ny)) h.vy = -h.vy; else h.y = ny;
        // 닿은 선 지우기
        const hc = ((h.y / CELL) | 0) * GW + ((h.x / CELL) | 0);
        for (const d of [0, -1, 1, -GW, GW]) { const ti = this.trail[hc + d]; if (ti >= 0) this.cut(this.list[ti], null, 'haz'); }
        for (const pl of this.list) if (pl.cells.length && Math.hypot(pl.x - h.x, pl.y - h.y) < 34) this.cut(pl, null, 'haz');
      }
    }
    inBase(x, y) { const cx = (x / CELL) | 0, cy = (y / CELL) | 0; return this.map.bases.some(([bx, by]) => cx >= bx - 1 && cy >= by - 1 && cx < bx + BASE + 1 && cy < by + BASE + 1); }
    step(dt, inputs) {
      // 교실 컴퓨터가 잠깐 버벅여 한 번에 긴 시간이 오면, 작은 걸음 여러 번으로 나눈다(칸을 건너뛰어 땅이 덜 칠해지는 것 방지)
      if (dt > 0.035) { const k = Math.min(40, Math.ceil(dt / 0.03)); for (let s = 0; s < k; s++) this.step(dt / k, inputs); return; }
      if (this.ph !== 'play') return;
      this.left -= dt;
      this.itemT -= dt;
      if (this.itemT <= 0) { this.itemT = this.lv === 1 ? 2 : 2.6; if (this.items.length < 12) this.spawnItem(); }
      this.moveHaz(dt);
      for (const pl of this.list) {
        ['bolt', 'shield', 'slow', 'inv', 'pcd'].forEach(k => { if (pl[k] > 0) pl[k] = Math.max(0, pl[k] - dt); });
        const i = inp(inputs[pl.id]);
        const here = this.tile[((pl.y / CELL) | 0) * GW + ((pl.x / CELL) | 0)];
        const sp = 260 * (pl.bolt > 0 ? 1.45 : 1) * (pl.slow > 0 ? 0.5 : 1) * (here === 2 ? 0.55 : here === 3 ? 1.5 : 1);
        const nx = clamp(pl.x + i.x * sp * dt, 4, TW - 4), ny = clamp(pl.y + i.y * sp * dt, 4, TH - 4);
        if (!follow(pl, inputs[pl.id], dt, 260 * (pl.bolt > 0 ? 1.45 : 1) * 1.5, (x, y) => x >= 3 && y >= 3 && x <= TW - 3 && y <= TH - 3 && !this.solid(x, y))) {
          if (!this.solid(nx, pl.y)) pl.x = nx;
          if (!this.solid(pl.x, ny)) pl.y = ny;
        }
        let c = ((pl.y / CELL) | 0) * GW + ((pl.x / CELL) | 0); const c0 = c;
        if (pl.pcd <= 0) for (const [a, b] of this.map.portals) {
          const to = c === a ? b : c === b ? a : -1;
          if (to >= 0) { pl.x = (to % GW + 0.5) * CELL; pl.y = (((to / GW) | 0) + 0.5) * CELL; pl.pcd = 1.6; tele(pl); this.ev.push({ t: 'warp', id: pl.id, x: pl.x | 0, y: pl.y | 0 }); c = to; break; }
        }
        // 빠르게 또는 대각선으로 움직여 칸을 건너뛰면, 건너뛴 칸도 지나간 것으로 친다.
        // (대각선 틈이 있으면 둘러싼 안쪽 계산이 그 틈으로 새어 나가 동그라미 가운데가 안 채워졌다)
        const pc = pl.pc; pl.pc = c;
        if (pc != null && c === c0 && pc !== c) this.bridge(pl, pc, c);
        // 상대의 닫히지 않은 선을 밟았는가
        const ti = this.trail[c];
        if (ti >= 0 && this.list[ti].tm !== pl.tm) this.cut(this.list[ti], pl.id, 'step');
        // 상: 내 선을 내가 밟으면 끊긴다(방금 지나온 몇 칸은 빼고)
        if (this.lv === 3 && ti === pl.idx && pl.cells.length > 4 && pl.cells.indexOf(c) < pl.cells.length - 4) { this.cut(pl, pl.id, 'self'); continue; }
        // 아이템: 이 반복문에서 먼저 처리된(=교실 화면이 먼저 도착했다고 판정한) 한 명만 받는다
        const ii = this.items.findIndex(it => it.c === c);
        if (ii >= 0) {
          const it = this.items.splice(ii, 1)[0];
          this.ev.push({ t: 'item', id: pl.id, k: it.k, x: pl.x | 0, y: pl.y | 0 });
          if (it.k === 'bolt') pl.bolt = 5;
          else if (it.k === 'shield') pl.shield = 8;
          else if (it.k === 'snow') {
            for (const o of this.list) if (o.tm !== pl.tm && Math.hypot(o.x - pl.x, o.y - pl.y) < 300) { o.slow = 3; this.ev.push({ t: 'slowed', id: o.id }); }
          } else if (it.k === 'portal') { this.clearTrail(pl); this.spawn(pl); continue; }
          else if (it.k === 'paint') this.paintBomb(pl);
        }
        if (this.own[c] === pl.tm) { if (pl.cells.length) this.capture(pl); }
        else if (this.tile[c] !== 1 && pl.cells[pl.cells.length - 1] !== c) {
          if (this.trail[c] === -1) this.trail[c] = pl.idx;
          if (!pl.cells.includes(c)) pl.cells.push(c);
        }
      }
      if (this.left <= 0) { this.left = 0; this.ph = 'done'; this.list.forEach(pl => this.clearTrail(pl)); }
    }
    counts() { const n = [0, 0, 0, 0]; for (let c = 0; c < GW * GH; c++) if (this.own[c] >= 0) n[this.own[c]]++; return n.slice(0, this.nt); }
    percents() { return this.counts().map(n => +(n * 100 / this.map.free).toFixed(1)); }
    stars() {   // 랜드마크마다 칸의 절반 넘게 칠한 팀
      return this.map.landmarks.map(L => { const n = [0, 0, 0, 0]; L.cells.forEach(c => { if (this.own[c] >= 0) n[this.own[c]]++; }); const m = Math.max(...n); return m * 2 > L.cells.length ? n.indexOf(m) : -1; });
    }
    scores() { const pc = this.percents(), st = this.stars(); return pc.map((p, tm) => { const s = st.filter(o => o === tm).length; return { tm, pc: p, star: s, v: +(p + s * 3).toFixed(1) }; }); }
    gridStr() {   // 칸 주인을 줄여서 적는다: 글자 + 반복 횟수(36진수) + ','
      let s = '', prev = null, n = 0;
      for (let c = 0; c <= GW * GH; c++) {
        const ch = c === GW * GH ? null : this.own[c] < 0 ? '.' : String(this.own[c]);
        if (ch === prev) { n++; continue; }
        if (prev !== null) s += prev + n.toString(36) + ',';
        prev = ch; n = 1;
      }
      return s;
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    // 폰용: 그리는 중인 선(tr)을 '팀 숫자 + 칸 번호 36진수 3자리' 글자 하나로
    netSnap() {
      const s = this.snap(); let t = '';
      for (let k = 0; k < s.tr.length; k += 2) t += s.tr[k + 1] + s.tr[k].toString(36).padStart(3, '0');
      delete s.tr; s.trs = t;
      let cp = ''; for (let k = 0; k < this.capBuf.length; k += 2) cp += this.capBuf[k + 1] + this.capBuf[k].toString(36).padStart(3, '0'); if (cp) s.cps = cp;
      // 친구들 상태도 글자 하나로: 아이디|x,y,팀,번개,방패,느려짐(0.1초 단위 정수);…
      const ps = []; for (const id in s.p) { const a = s.p[id]; ps.push(id + '|' + packInts([a[0], a[1], a[2], Math.round(a[3] * 10), Math.round(a[4] * 10), Math.round(a[5] * 10), a[6]])); }
      delete s.p; s.ps = ps.join(';'); return s;
    }
    snap() {
      const o = {}, tr = [], hz = [];
      for (const pl of this.list) o[pl.id] = [pl.x | 0, pl.y | 0, pl.tm, +pl.bolt.toFixed(1), +pl.shield.toFixed(1), +pl.slow.toFixed(1), pl.tp];
      for (let c = 0; c < GW * GH; c++) if (this.trail[c] >= 0) tr.push(c, this.list[this.trail[c]].tm);
      for (const h of this.haz) hz.push(h.x | 0, h.y | 0, h.vx > 0 ? 1 : -1);
      return { p: o, tr, hz, it: this.items.map(i => [i.c, i.k]), pc: this.percents(), lm: this.stars(), gv: this.gridVer, left: Math.max(0, +this.left.toFixed(1)), ph: this.ph };
    }
  }
  function gridParse(s) {   // gridStr의 반대: 칸마다 -1(빈 칸) 또는 팀 번호
    const out = new Int8Array(GW * GH).fill(-1); let i = 0;
    (s || '').split(',').forEach(tok => { if (!tok) return; const v = tok[0] === '.' ? -1 : +tok[0], n = parseInt(tok.slice(1), 36); out.fill(v, i, i + n); i += n; });
    return out;
  }
  Terr.GW = GW; Terr.GH = GH; Terr.CELL = CELL; Terr.BASE = BASE; Terr.TW = TW; Terr.TH = TH;

  /* ───────── 14. 지렁이 키우기 ─────────
     하: 느리게. 중: 보통 + 가시 5개. 상: 빠르게 + 가시 10개. 머리가 가시에 닿으면 흩어진다. */
  /* v4.9.2 (선생님이 정함): 맵 넓이 2배(2400×1350 → 3392×1908), 사탕 110 → 360개, 작은 사탕 +2 · 큰 사탕 +8, 길어질수록 몸도 굵어진다(wormFat).
     길이(점수)는 끝없이 늘지만 화면 속 몸은 90마디까지만 → 폰으로 보내는 양과 맵이 꽉 차는 것을 막는다 */
  const MW = 3392, MH = 1908, ORBS = 360, SEG = 90;
  const wormFat = len => 1 + Math.min(1.1, Math.max(0, len - 8) / 110);
  class Worm {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv);
      this.dur = opts.dur || 90; this.collide = opts.collide !== false;
      this.r = rng(opts.seed || Date.now());
      this.base = 8; this.gap = Worm.GAP; this.lives = opts.lives == null ? 5 : opts.lives; this.speed = Worm.SPEED[this.lv]; this.turn = Worm.TURN;   // lives: 부활 가능 횟수
      this.w = {}; this.pids = []; this.orbs = []; this.left = this.dur; this.ph = 'idle'; this.ev = [];
      this.mines = [];
      for (let k = 0; k < (this.collide ? [0, 0, 8, 16][this.lv] : 0); k++) this.mines.push({ x: 200 + this.r() * (MW - 400), y: 200 + this.r() * (MH - 400), r: 26 });
      this.obDirty = new Set(); for (let k = 0; k < ORBS; k++) this.orbs.push(this.newOrb());
      pids.forEach(id => this.add(id));
    }
    newOrb() {
      for (let k = 0; k < 10; k++) { const o = { x: 40 + this.r() * (MW - 80), y: 40 + this.r() * (MH - 80), tmp: 0, big: this.r() < 0.08 ? 1 : 0 }; if (!this.mines || this.mines.every(m => Math.hypot(m.x - o.x, m.y - o.y) > 60)) return o; }
      return { x: 40 + this.r() * (MW - 80), y: 40, tmp: 0, big: 0 };
    }
    add(id) { if (this.w[id]) return; this.pids.push(id); this.w[id] = { len: this.base, dead: 0, pts: [], x: 0, y: 0, a: 0, ta: 0, life: this.lives, out: 0 }; this.place(this.w[id]); }
    putOrb(o) { this.obDirty = this.obDirty || new Set(); let k = this.orbs.findIndex(q => q.dead); if (k < 0) { if (this.orbs.length >= ORBS + 260) return; k = this.orbs.length; this.orbs.push(o); } else this.orbs[k] = o; this.obDirty.add(k); }
    place(w) {
      let best = null, bd = -1;
      for (let k = 0; k < 14; k++) {
        const x = 120 + this.r() * (MW - 240), y = 120 + this.r() * (MH - 240);
        let d = 1e9;
        for (const id of this.pids) { const o = this.w[id]; if (o !== w && !o.dead) for (let n = 0; n < o.pts.length; n += 3) d = Math.min(d, Math.hypot(o.pts[n].x - x, o.pts[n].y - y)); }
        for (const m of this.mines) d = Math.min(d, Math.hypot(m.x - x, m.y - y) * 1.5);
        if (d > bd) { bd = d; best = [x, y]; }
      }
      w.x = best[0]; w.y = best[1]; w.a = w.ta = this.r() * Math.PI * 2; w.len = this.base; w.dead = 0; tele(w);
      w.pts = []; for (let k = 0; k < w.len; k++) w.pts.push({ x: w.x - Math.cos(w.a) * this.gap * k, y: w.y - Math.sin(w.a) * this.gap * k });
    }
    start() { this.ph = 'play'; }
    kill(id, why) {
      const w = this.w[id];
      if (w.life > 0) w.life--; else w.out = 1;   // 부활을 다 쓰면 탈락(길이 기록은 남는다)
      this.ev.push({ t: 'die', id, why, x: w.x | 0, y: w.y | 0, life: w.life, out: w.out });
      for (let n = 0; n < w.pts.length; n += 2) this.putOrb({ x: clamp(w.pts[n].x, 20, MW - 20), y: clamp(w.pts[n].y, 20, MH - 20), tmp: 1, big: 0 });
      this.ov = (this.ov || 0) + 1;
      w.dead = 2; w.pts = [];
    }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.left -= dt;
      if (this.pids.length && this.pids.every(id => this.w[id].out)) this.left = 0;
      for (const id of this.pids) {
        const w = this.w[id];
        if (w.out) continue;
        if (w.dead > 0) { w.dead -= dt; if (w.dead <= 0) { this.place(w); this.ev.push({ t: 'respawn', id }); } continue; }
        const i = inp(inputs[id]), own = follow(w, inputs[id], dt, this.speed, (x, y) => x >= 11 && y >= 11 && x <= MW - 11 && y <= MH - 11) && w.fx != null && w.ft < 0.6;   // 0.6초 넘게 소식이 없으면 조이스틱 방향으로 스스로 간다
        if (own) {   // 폰이 보낸 머리 자리 + 그 뒤로 흐른 만큼 앞
          const tx = w.fx + Math.cos(w.fa) * this.speed * w.ft, ty = w.fy + Math.sin(w.fa) * this.speed * w.ft, k = Math.min(1, dt * 12); w.a = w.ta = w.fa;
          w.x += Math.cos(w.a) * this.speed * dt; w.y += Math.sin(w.a) * this.speed * dt; w.x += (tx - w.x) * k; w.y += (ty - w.y) * k;
        } else {
        if (i.x || i.y) w.ta = Math.atan2(i.y, i.x);   // 손을 떼면 마지막 방향 유지
        let d = w.ta - w.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        w.a += clamp(d, -this.turn * dt, this.turn * dt);
        w.x += Math.cos(w.a) * this.speed * dt; w.y += Math.sin(w.a) * this.speed * dt;
        }
        if (w.x < 12 || w.x > MW - 12) { w.x = clamp(w.x, 12, MW - 12); w.a = w.ta = Math.PI - w.a; }
        if (w.y < 12 || w.y > MH - 12) { w.y = clamp(w.y, 12, MH - 12); w.a = w.ta = -w.a; }
        const h = w.pts[0];
        if (Math.hypot(w.x - h.x, w.y - h.y) >= this.gap) { w.pts.unshift({ x: w.x, y: w.y }); }
        const fat = wormFat(w.len), nseg = Math.min(SEG, w.len);
        while (w.pts.length > nseg) w.pts.pop();
        for (let k = this.orbs.length - 1; k >= 0; k--) {
          const o = this.orbs[k]; if (o.dead) continue; const R = (o.big ? 32 : 24) * fat;
          if (Math.abs(o.x - w.x) < R && Math.abs(o.y - w.y) < R && Math.hypot(o.x - w.x, o.y - w.y) < R) {
            w.len += o.big ? 8 : 2;
            if (o.big) this.ev.push({ t: 'big', id, x: o.x | 0, y: o.y | 0 });
            this.orbs[k] = o.tmp ? { x: -1, y: -1, big: 0, dead: 1 } : this.newOrb(); this.obDirty.add(k);   // 칸 번호를 그대로 두어 폰에는 바뀐 칸만 보낸다
            this.ov = (this.ov || 0) + 1;
          }
        }
      }
      if (this.collide) {
        const dead = [];
        // 지렁이마다 몸을 감싸는 상자를 먼저 구해 두고, 머리가 상자 밖이면 몸 마디를 하나하나 보지 않는다(사람이 많을 때 렉 방지)
        for (const id of this.pids) {
          const o = this.w[id]; if (o.out || o.dead > 0 || !o.pts.length) { o.bb = null; continue; }
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          for (const p of o.pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
          o.fat = wormFat(o.len); o.bb = [x0 - 34, y0 - 34, x1 + 34, y1 + 34];
        }
        for (const id of this.pids) {
          const w = this.w[id]; if (w.out || w.dead > 0) continue;
          if (this.mines.some(m => Math.hypot(m.x - w.x, m.y - w.y) < m.r + 8 * w.fat)) { dead.push([id, 'mine']); continue; }
          outer: for (const od of this.pids) {
            if (od === id) continue;
            const o = this.w[od]; if (o.dead > 0 || !o.bb || w.x < o.bb[0] || w.x > o.bb[2] || w.y < o.bb[1] || w.y > o.bb[3]) continue;
            const hit = 7.5 * (o.fat + w.fat);   // 굵은 몸은 굵은 만큼 닿는다
            for (let n = 0; n < o.pts.length; n++) {
              const p = o.pts[n];
              if (Math.abs(p.x - w.x) < hit && Math.abs(p.y - w.y) < hit && Math.hypot(p.x - w.x, p.y - w.y) < hit) { dead.push([id, 'body']); break outer; }
            }
          }
        }
        dead.forEach(([id, why]) => this.kill(id, why));
      }
      if (this.left <= 0) { this.left = 0; this.ph = 'done'; }
    }
    ranking() { return rankBy(this.pids.map(id => ({ id, len: this.w[id].len })), o => o.len, true); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    snap() {
      const o = {};
      for (const id of this.pids) {
        const w = this.w[id], pts = [];
        for (let n = 0; n < w.pts.length; n += 2) pts.push(w.pts[n].x | 0, w.pts[n].y | 0);
        o[id] = [w.len, w.out ? 2 : w.dead > 0 ? 1 : 0, pts, w.life];
      }
      const ob = []; for (const q of this.orbs) ob.push(q.dead ? -1 : q.x | 0, q.dead ? -1 : q.y | 0, q.big);
      const mn = []; for (const m of this.mines) mn.push(m.x | 0, m.y | 0);
      return { w: o, ob, mn, ov: this.ov || 0, left: Math.max(0, +this.left.toFixed(1)), ph: this.ph };
    }
    // 학생 폰으로 보내는 가벼운 상태: 몸은 마디를 건너뛰어 지렁이당 최대 약 40점(글자 하나로), 사탕은 1초에 한 번 전체·그 사이엔 바뀐 칸만
    // v4.9.2: 몸은 앞 점과의 차이를 글자 하나씩으로(packPath, 한 점 2글자), 학생 id는 가끔만(wk) → 맵·몸이 커져도 보내는 양은 전보다 적다
    netSnap() {
      const o = [];
      for (const id of this.pids) {
        const w = this.w[id], pts = [], stp = Math.max(2, Math.ceil(w.pts.length / 28));
        for (let n = 0; n < w.pts.length; n += stp) pts.push(w.pts[n].x | 0, w.pts[n].y | 0);
        const tl = w.pts[w.pts.length - 1]; if (tl && (w.pts.length - 1) % stp) pts.push(tl.x | 0, tl.y | 0);
        o.push([w.len, w.out ? 2 : w.dead > 0 ? 1 : 0, w.life, packPath(pts), w.tp].join(' '));
      }
      const out = { ws: o.join('|'), ov: this.ov || 0, left: Math.max(0, +this.left.toFixed(1)), ph: this.ph };
      const full = !(this.netN % 24), n = (this.netN = (this.netN || 0) + 1);
      if (full || n <= 3 || this.wkN !== this.pids.length) { this.wkN = this.pids.length; out.wk = this.pids.join(' '); }
      // 사탕: 3초에 한 번 전체, 그 사이엔 바뀐 칸만. 소식 하나를 놓쳐도 되게 최근 3번에 바뀐 칸을 같이 보낸다
      this.odLog = (this.odLog || []).concat([Array.from(this.obDirty)]).slice(-3); this.obDirty.clear();
      if (full) { out.obp = packOrbs(this.orbs); }
      else { const set = new Set([].concat(...this.odLog)); if (set.size) { const d = []; for (const k of set) { const q = this.orbs[k]; d.push(k, q.dead ? -1 : q.x | 0, q.dead ? -1 : q.y | 0, q.big); } out.od = packInts(d); } }
      if (n === 1 || n % 16 === 0) { const mn = []; for (const m of this.mines) mn.push(m.x | 0, m.y | 0); out.mn = mn; }
      return out;
    }
  }
  Worm.SPEED = [0, 150, 175, 205]; Worm.TURN = 4.2; Worm.GAP = 13; Worm.SEG = SEG; Worm.MW = MW; Worm.MH = MH; Worm.fat = wormFat;

  return { follow, tele, mazeBlocked, W, H, LV, rng, inp, rankBy, packInts, unpackInts, packPath, unpackPath, packOrbs, unpackOrbs, unpackSt, genMaze, MAZE_SIZE, mazeCps, OX, RedLight, Maze, terrMap, gridParse, Terr, Worm };
});
