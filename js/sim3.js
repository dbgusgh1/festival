/* 우리 반 게임 페스티벌 — 새 조이스틱 게임 판정(v4.0~). sim.js와 같은 방식: 그리기·통신 없이 계산만 → Node로 자동 시험
   지금 들어 있는 게임: 16 폭탄 돌리기(Bomb) · 17 범퍼카 밀어내기(Bumper) · 18 반 전체 보스전(Boss) · 21 Rock · 22 Wind · 24 Run · 25 눈싸움 킬 대결(Snow, v4.5)
   폰으로 보내는 상태는 줄여서(pack) 보낸다: 학생 id 목록(ix)은 가끔, 위치는 매번 글자 몇 개씩 → 30명이어도 폰 1대 초당 약 2KB */
(function (root, f) {
  if (typeof module !== 'undefined' && module.exports) module.exports = f(require('./sim.js'));
  else root.Sim3 = f(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const { rng, inp, rankBy } = Sim;
  const LV = v => (v === 1 || v === 3 ? v : 2);
  /* 위치 묶어 보내기: 사람마다 x/2, y/2를 36진수 2글자씩 + 글자 몇 개(상태). ids 순서는 ix에 */
  const B36 = n => { n = clamp(n | 0, 0, 1295); return (n < 36 ? '0' : '') + n.toString(36); };
  const C36 = n => clamp(n | 0, 0, 35).toString(36);
  function packPos(ids, get, extra) {   // get(id) → [x, y, ...작은 정수(0~35)]
    let s = '';
    for (const id of ids) { const a = get(id); s += B36(a[0] / 2) + B36(a[1] / 2); for (let k = 2; k < 2 + extra; k++) s += C36(a[k]); }
    return s;
  }
  const tpStr = g => g.pids.map(id => C36(g.p[id].tp || 0)).join('');   // v5.1 순간이동 번호(js/own.js). 위치 글자와 따로 두어 예전 폰도 깨지지 않는다
  function unpackPos(ix, s, extra) {
    const p = {}, w = 4 + extra; if (!ix || typeof s !== 'string') return p;
    for (let i = 0; i < ix.length; i++) {
      const o = i * w; if (o + w > s.length) break;
      const a = [parseInt(s.substr(o, 2), 36) * 2, parseInt(s.substr(o + 2, 2), 36) * 2];
      for (let k = 0; k < extra; k++) a.push(parseInt(s[o + 4 + k], 36));
      p[ix[i]] = a;
    }
    return p;
  }

  /* ───────── 16. 폭탄 돌리기 (화산섬) ─────────
     판이 시작되면 몇 명이 폭탄을 든다. 폭탄을 든 친구가 다른 친구에게 닿으면 폭탄이 넘어간다(방금 준 친구에게 1.5초 동안 되돌려 줄 수 없음).
     심지가 다 타면 "펑!" — 그때 든 친구는 얼굴이 까매지고 2.5초 쉰다. 탈락은 없다. 여러 판 뒤 펑이 적은 순, 같으면 폭탄을 든 시간이 짧은 순.
     하: 폭탄 적게(8명당 1개), 남은 시간 숫자로 보임 · 중: 6명당 1개, 숫자 없이 불꽃만 · 상: 5명당 1개, 받은 폭탄은 1초 동안 못 넘김 */
  const BA = { x0: 70, x1: 1530, y0: 172, y1: 836 };   // 경기장(교실 화면 좌표)
  class Bomb {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.r = rng(opts.seed || Date.now());
      this.rounds = clamp(opts.rounds | 0 || 3, 1, 8); this.round = 0;
      this.R = 20; this.speed = 200; this.hold = 1.12;   // 폭탄을 들면 조금 빨라진다(쫓아가 넘길 수 있게)
      this.div = [0, 8, 6, 5][this.lv]; this.passCd = [0, 0.3, 0.5, 1.0][this.lv]; this.fuseR = [null, [16, 20], [13, 21], [11, 22]][this.lv];
      this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.sub = 'wait'; this.left = 0; this.max = 1; this.gapT = 0; this.ixV = 0;
      this.rocks = [];
      for (let k = 0; k < 40 && this.rocks.length < 5; k++) {
        const r = 38 + this.r() * 22, x = 260 + this.r() * 1080, y = 300 + this.r() * 400;
        if (this.rocks.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + 150)) this.rocks.push({ x: x | 0, y: y | 0, r: r | 0 });
      }
      pids.forEach(id => this.add(id));
    }
    spot() {
      let best = null, bd = -1;
      for (let k = 0; k < 16; k++) {
        const x = BA.x0 + 40 + this.r() * (BA.x1 - BA.x0 - 80), y = BA.y0 + 40 + this.r() * (BA.y1 - BA.y0 - 80);
        if (this.rocks.some(o => Math.hypot(o.x - x, o.y - y) < o.r + this.R + 10)) continue;
        let d = 1e9; for (const id of this.pids) { const q = this.p[id]; d = Math.min(d, Math.hypot(q.x - x, q.y - y)); }
        if (d > bd) { bd = d; best = [x, y]; }
      }
      return best || [800, 520];
    }
    add(id) {
      if (this.p[id]) return; const [x, y] = this.spot();
      this.p[id] = { x, y, vx: 0, vy: 0, b: 0, cd: 0, nb: null, nbT: 0, boom: 0, hold: 0, stun: 0, pass: 0 }; Sim.tele(this.p[id]);
      this.pids.push(id); this.ixV++;
    }
    keep(p) {   // 경기장 안, 바위 바깥
      const R = this.R;
      for (const o of this.rocks) { const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), m = o.r + R; if (d < m) { const u = d || 1; p.x = o.x + (d ? dx / u : 1) * m; p.y = o.y + (d ? dy / u : 0) * m; } }
      p.x = clamp(p.x, BA.x0 + R, BA.x1 - R); p.y = clamp(p.y, BA.y0 + R, BA.y1 - R);
    }
    start() { this.ph = 'play'; this.newRound(); }
    nBombs() { const n = this.pids.length; return n < 2 ? 1 : clamp(Math.round(n / this.div), 1, n - 1); }
    newRound() {
      this.round++; this.sub = 'run';
      this.max = this.left = this.fuseR[0] + this.r() * (this.fuseR[1] - this.fuseR[0]);
      const ids = this.pids.slice(), nb = this.nBombs();
      for (const id of ids) { const p = this.p[id]; p.b = 0; p.stun = 0; p.nb = null; p.nbT = 0; }
      // 폭탄은 앞 판에서 펑이 적었던 친구부터(같으면 무작위) — 한 친구에게만 몰리지 않게
      ids.sort(() => this.r() - 0.5).sort((a, b) => this.p[a].boom - this.p[b].boom);
      ids.slice(0, nb).forEach(id => { this.p[id].b = 1; this.p[id].cd = 1.0; });
      this.ev.push({ t: 'round', n: this.round, nb, ids: ids.slice(0, nb) });
    }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      const R = this.R, ids = this.pids;
      if (this.sub === 'run') this.left -= dt; else this.gapT -= dt;
      for (const id of ids) {
        const p = this.p[id];
        if (p.stun > 0) { p.stun -= dt; p.vx *= 0.8; p.vy *= 0.8; }
        else if (Sim.follow(p, inputs[id], dt, this.speed * this.hold, (x, y) => x > BA.x0 && y > BA.y0 && x < BA.x1 && y < BA.y1)) p.vx = p.vy = 0;   // v5.1 폰이 움직인 자리를 따라간다
        else {
          const i = inp(inputs[id]), sp = this.speed * (p.b ? this.hold : 1), k = Math.min(1, dt * 12);
          p.vx += (i.x * sp - p.vx) * k; p.vy += (i.y * sp - p.vy) * k;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; this.keep(p);
        if (p.b) { p.hold += dt; p.cd -= dt; }
        if (p.nbT > 0) p.nbT -= dt;
      }
      // 서로 겹치지 않게 살짝 밀어낸다
      for (let i = 0; i < ids.length; i++) {
        const a = this.p[ids[i]];
        for (let j = i + 1; j < ids.length; j++) {
          const b = this.p[ids[j]], dx = b.x - a.x, dy = b.y - a.y;
          if (dx > 2 * R || dx < -2 * R || dy > 2 * R || dy < -2 * R) continue;
          const d = Math.hypot(dx, dy); if (d >= 2 * R) continue;
          const u = d || 1, push = (2 * R - d) / 2, nx = d ? dx / u : 1, ny = d ? dy / u : 0;
          a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        }
      }
      for (const id of ids) this.keep(this.p[id]);   // 밀려서 벽·바위 밖으로 나가지 않게
      if (this.sub === 'run') {
        // 폭탄 넘기기: 든 친구가 닿은(몸 사이 8px 이내) 친구에게. 받은 친구는 잠깐 못 넘기고, 준 친구에게는 1.5초 동안 못 돌려준다
        for (const id of ids) {
          const h = this.p[id]; if (!h.b || h.cd > 0) continue;
          let to = null, bd = 2 * R + 8;
          for (const q of ids) {
            if (q === id) continue; const o = this.p[q];
            if (o.b || o.stun > 0 || (q === h.nb && h.nbT > 0)) continue;
            const d = Math.hypot(o.x - h.x, o.y - h.y); if (d < bd) { bd = d; to = q; }
          }
          if (to) { const o = this.p[to]; h.b = 0; h.pass++; o.b = 1; o.cd = Math.max(0.25, this.passCd); o.nb = id; o.nbT = 1.5; this.ev.push({ t: 'pass', id, to, x: o.x | 0, y: o.y | 0 }); }
        }
        if (this.left <= 0) {
          this.left = 0; const out = [];
          for (const id of ids) { const p = this.p[id]; if (!p.b) continue; p.b = 0; p.boom++; p.stun = 2.5; out.push(id); this.ev.push({ t: 'boom', id, x: p.x | 0, y: p.y | 0 }); }
          this.sub = 'gap'; this.gapT = 3.5; this.last = out;
          this.ev.push({ t: 'end', n: this.round, ids: out, last: this.round >= this.rounds });
        }
      } else if (this.gapT <= 0) {
        if (this.round >= this.rounds) this.ph = 'done'; else this.newRound();
      }
    }
    ranking() { return rankBy(this.pids.map(id => ({ id, boom: this.p[id].boom, hold: +this.p[id].hold.toFixed(1), pass: this.p[id].pass })), o => o.boom * 100000 + Math.round(o.hold * 10), false); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    holders() { return this.pids.filter(id => this.p[id].b).length; }
    // 교실 화면용(전부): p[id] = [x, y, 상태(1 폭탄·2 펑 쉬는 중), 펑 횟수, 든 시간]
    snap() {
      const p = {};
      for (const id of this.pids) { const q = this.p[id]; p[id] = [q.x | 0, q.y | 0, (q.b ? 1 : 0) | (q.stun > 0 ? 2 : 0), q.boom, +q.hold.toFixed(1)]; }
      return { p, rk: this.rocks.map(o => [o.x, o.y, o.r]), left: Math.max(0, +this.left.toFixed(1)), fz: +clamp(1 - this.left / this.max, 0, 1).toFixed(2), round: this.round, rounds: this.rounds, sub: this.sub, nb: this.holders(), last: this.sub === 'gap' ? this.last : null, ph: this.ph };
    }
    // 폰용(줄인 것): 학생 id 목록은 바뀌었을 때와 2초마다, 위치·상태는 매번 묶어서
    netSnap() {
      this.netN = (this.netN || 0) + 1;
      const o = { pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, (q.b ? 1 : 0) | (q.stun > 0 ? 2 : 0), q.boom]; }, 2),
        left: Math.max(0, +this.left.toFixed(1)), fz: +clamp(1 - this.left / this.max, 0, 1).toFixed(2), round: this.round, rounds: this.rounds, sub: this.sub, nb: this.holders(), ph: this.ph, iv: this.ixV, tq: tpStr(this) };
      if (this.sentIx !== this.ixV || this.netN % 16 === 0) { this.sentIx = this.ixV; o.ix = this.pids.join(','); o.rk = this.rocks.map(r => [r.x, r.y, r.r]); }
      return o;
    }
  }
  Bomb.A = BA;
  /* ───────── 17. 범퍼카 밀어내기 (놀이공원) ─────────
     물 위에 뜬 둥근 판에서 범퍼카끼리 부딪혀 밀어낸다. 판 밖으로 나가면 풍덩! 2초 뒤 판 가운데 쪽에서 다시 나온다(탈락 없음).
     떨어지기 직전 3초 안에 마지막으로 부딪힌 친구가 ⭐+1. 별이 많은 순, 같으면 덜 떨어진 순.
     💨 돌진 단추: 미는 방향으로 확 튀어 나가고, 돌진하는 동안은 무거워서(3배) 더 세게 민다.
     하: 판이 그대로·덜 미끄러움·돌진 2.5초마다 · 중: 판이 조금 줄어듦·돌진 2초 · 상: 판이 많이 줄고 더 미끄러움·돌진 1.5초 */
  const BW = 1.3, BC = { x: 800 * BW, y: 530 * BW, rx: 660 * BW, ry: 318 * BW };   // v4.3: 판(세계)을 1.3배로 넓힘 — 교실 화면은 1/1.3로 줄여 그린다
  class Bumper {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.r = rng(opts.seed || Date.now());
      this.dur = opts.dur || 90; this.left = this.dur; this.R = 24;
      this.kMin = [0, 0.9, 0.72, 0.58][this.lv]; this.k = 1; this.fric = [0, 2.3, 1.8, 1.35][this.lv]; this.cdMax = [0, 2.5, 2.0, 1.5][this.lv];
      this.acc = 1100; this.vmax = 340; this.la0 = opts.la0 || (() => 0);   // v4.3: 판이 넓어져 조금 빠르게
      this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.ixV = 0; this.t = 0;
      pids.forEach(id => this.add(id));
    }
    inside(x, y, m) { const dx = (x - BC.x) / (BC.rx * this.k - (m || 0)), dy = (y - BC.y) / (BC.ry * this.k - (m || 0)); return dx * dx + dy * dy <= 1; }
    spot(f) {
      let best = null, bd = -1;
      for (let n = 0; n < 18; n++) {
        const a = this.r() * 6.283, q = Math.sqrt(this.r()) * f, x = BC.x + Math.cos(a) * BC.rx * this.k * q, y = BC.y + Math.sin(a) * BC.ry * this.k * q;
        let d = 1e9; for (const id of this.pids) { const o = this.p[id]; if (o.st === 0 || o.st === 2) d = Math.min(d, Math.hypot(o.x - x, o.y - y)); }
        if (d > bd) { bd = d; best = [x, y]; }
      }
      return best;
    }
    add(id) {
      if (this.p[id]) return; const [x, y] = this.spot(0.85);
      this.p[id] = { x, y, vx: 0, vy: 0, dir: Math.atan2(BC.y - y, BC.x - x), st: this.ph === 'play' ? 2 : 0, sh: 1.0, fall: 0, cd: 0, dash: 0, la: this.la0(id) | 0, star: 0, falls: 0, hit: null, hitT: -9 };   // st 0 판 위, 1 떨어지는 중, 2 다시 나옴(잠깐 무적)
      this.pids.push(id); this.ixV++;
    }
    start() { this.ph = 'play'; }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.t += dt; this.left -= dt;
      const el = this.dur - this.left; this.k = 1 - (1 - this.kMin) * clamp((el - 15) / Math.max(1, this.dur - 30), 0, 1);
      const R = this.R, ids = this.pids, f = Math.exp(-this.fric * dt);
      for (const id of ids) {
        const p = this.p[id], raw = inputs[id] || {};
        if (p.st === 1) { p.fall -= dt; p.x += p.vx * dt * 0.3; p.y += p.vy * dt * 0.3; if (p.fall <= 0) { const [x, y] = this.spot(0.5); Object.assign(p, { x, y, vx: 0, vy: 0, st: 2, sh: 1.5, hit: null }); this.ev.push({ t: 'back', id }); } continue; }
        if (p.st === 2) { p.sh -= dt; if (p.sh <= 0) p.st = 0; }
        if (p.cd > 0) p.cd -= dt; if (p.dash > 0) p.dash -= dt;
        const i = inp(raw);
        if (i.x || i.y) { p.vx += i.x * this.acc * dt; p.vy += i.y * this.acc * dt; p.dir = Math.atan2(i.y, i.x); }
        // 돌진 단추: 폰이 누를 때마다 a(번호)를 하나씩 올려 보낸다 → 새 번호가 오면 한 번 돌진(la0: 게임을 만들 때 폰이 마지막으로 보낸 번호 → 전 게임에서 남은 번호로 저절로 돌진하지 않게)
        if (raw.a != null && raw.a !== p.la) {
          { if (p.cd <= 0 && p.st !== 1) { const dx = i.x || i.y ? i.x : Math.cos(p.dir), dy = i.x || i.y ? i.y : Math.sin(p.dir), m = Math.hypot(dx, dy) || 1; p.vx += dx / m * 430; p.vy += dy / m * 430; p.dash = 0.35; p.cd = this.cdMax; this.ev.push({ t: 'dash', id, x: p.x | 0, y: p.y | 0 }); } }
          p.la = raw.a;
        }
        p.vx *= f; p.vy *= f;
        const sp = Math.hypot(p.vx, p.vy), cap = p.dash > 0 ? 700 : this.vmax; if (sp > cap) { p.vx *= cap / sp; p.vy *= cap / sp; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      // 부딪힘: 같은 무게면 서로 튕기고, 돌진 중이면 3배 무겁다. 마지막으로 부딪힌 친구를 기억한다(별 주인)
      for (let a = 0; a < ids.length; a++) {
        const A = this.p[ids[a]]; if (A.st !== 0) continue;
        for (let b = a + 1; b < ids.length; b++) {
          const B = this.p[ids[b]]; if (B.st !== 0) continue;
          const dx = B.x - A.x, dy = B.y - A.y; if (dx > 2 * R || dx < -2 * R || dy > 2 * R || dy < -2 * R) continue;
          const d = Math.hypot(dx, dy); if (d >= 2 * R) continue;
          const nx = d ? dx / d : 1, ny = d ? dy / d : 0, ma = A.dash > 0 ? 3 : 1, mb = B.dash > 0 ? 3 : 1, sep = 2 * R - d;
          A.x -= nx * sep * mb / (ma + mb); A.y -= ny * sep * mb / (ma + mb); B.x += nx * sep * ma / (ma + mb); B.y += ny * sep * ma / (ma + mb);
          const vr = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
          if (vr < 0) {
            const j = Math.max(-(1 + 1.15) * vr, 90) / (1 / ma + 1 / mb);   // 살짝 닿아도 '통!' 하고 튕긴다
            A.vx -= j / ma * nx; A.vy -= j / ma * ny; B.vx += j / mb * nx; B.vy += j / mb * ny;
            A.hit = ids[b]; A.hitT = this.t; B.hit = ids[a]; B.hitT = this.t;
            if (-vr > 160) this.ev.push({ t: 'bump', x: ((A.x + B.x) / 2) | 0, y: ((A.y + B.y) / 2) | 0, s: Math.min(3, (-vr / 200) | 0) });
          }
        }
      }
      for (const id of ids) {
        const p = this.p[id]; if (p.st === 1 || this.inside(p.x, p.y)) continue;
        p.st = 1; p.fall = 2.0; p.falls++; p.dash = 0;
        const by = p.hit && this.t - p.hitT < 3 && this.p[p.hit] ? p.hit : null;
        if (by) { this.p[by].star++; this.ev.push({ t: 'ko', id: by, v: id, x: p.x | 0, y: p.y | 0 }); }
        else this.ev.push({ t: 'fall', id, x: p.x | 0, y: p.y | 0 });
      }
      if (this.left <= 1e-6) { this.left = 0; this.ph = 'done'; }
    }
    flags(p) { return p.st | (p.dash > 0 ? 4 : 0) | (p.cd > 0 ? 8 : 0); }   // 1 떨어짐 · 2 무적 · 4 돌진 중 · 8 돌진 준비 중
    dirI(p) { return ((Math.round(p.dir / 6.2832 * 36) % 36) + 36) % 36; }
    ranking() { return rankBy(this.pids.map(id => ({ id, star: this.p[id].star, falls: this.p[id].falls })), o => o.star * 1000 - o.falls, true); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    snap() {
      const p = {};
      for (const id of this.pids) { const q = this.p[id]; p[id] = [q.x | 0, q.y | 0, this.flags(q), q.star, q.falls, this.dirI(q)]; }
      return { p, k: +this.k.toFixed(3), left: Math.max(0, +this.left.toFixed(1)), dur: this.dur, ph: this.ph };
    }
    netSnap() {
      this.netN = (this.netN || 0) + 1;
      const o = { pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, this.flags(q), q.star, this.dirI(q)]; }, 3), k: +this.k.toFixed(3), left: Math.max(0, +this.left.toFixed(1)), dur: this.dur, ph: this.ph, iv: this.ixV };
      if (this.sentIx !== this.ixV || this.netN % 16 === 0) { this.sentIx = this.ixV; o.ix = this.pids.join(','); }
      return o;
    }
  }
  Bumper.C = BC; Bumper.W = BW;
  function unpackIx(v, prev, extra) {
   // ix가 빠진 상태는 앞에 받은 id 목록으로
    if (!v || typeof v !== 'object' || typeof v.pp !== 'string') return v;
    const ix = v.ix ? v.ix.split(',') : prev && prev.iv === v.iv ? prev.ixA : null;
    if (!ix) return Object.assign({}, v, { p: {}, ixA: null, wait: 1 });
    return Object.assign({}, v, { p: unpackPos(ix, v.pp, extra), ixA: ix });
  }

  /* ───────── 18. 반 전체 보스전: 먹구름 대왕 (구름 왕국) ─────────
     대왕 체력 = 6 + 인원 × (하 2.6 · 중 3.4 · 상 4.2), 구슬은 0.4~0.55초마다 하나씩 생긴다(30명·중: 체력 108, 2분 동안 생기는 구슬 약 240개)
     반 전체가 한 팀. 들판에 떨어진 ☀햇살 구슬을 주워(닿으면 자동) ☀ 던지기 단추를 누르면 위로 똑바로 날아간다.
     좌우로 움직이는 먹구름 대왕 바로 아래에서 던져야 맞는다. 제한 시간 안에 체력을 0으로 만들면 반 전체 승리.
     대왕의 번개: 빨간 동그라미가 먼저 생기고 1.3초 뒤 번쩍 → 안에 있던 친구는 1.8초 찌릿(구슬도 떨어뜨림). v4.3: 목숨 3개 — 세 번째 찌릿이면 탈락(구름 위로 쉬러 감), 모두 탈락하면 반 전체 패배.
     중·상: 대왕 바로 아래로 비가 쏟아지기도 한다(아래에 서 있으면 찌릿) → 언제 아래로 들어갈지 눈치 게임.
     하: 번개 4.5초마다·느린 대왕 · 중: 3.2초마다 + 가끔 비 · 상: 2.3초마다 + 자주 비, 번개 예고가 짧다 */
  const BF = { x0: 60, x1: 1540, y0: 380, y1: 850, bossY: 250, bossW: 300 };
  class Boss {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.r = rng(opts.seed || Date.now());
      this.dur = opts.dur || 120; this.left = this.dur; this.t = 0; this.R = 20; this.speed = 230; this.la0 = opts.la0 || (() => 0);
      this.atkIv = [0, 4.5, 3.3, 2.7][this.lv]; this.orbIv = [0, 0.4, 0.5, 0.55][this.lv]; this.orbT = 0; this.warnT = [0, 1.4, 1.3, 1.1][this.lv]; this.rainP = [0, 0, 0.3, 0.35][this.lv];   // v4.3: 목숨이 생겨 상을 조금 순하게
      this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.ixV = 0;
      this.orbs = []; this.shots = []; this.warns = []; this.rain = null; this.atkT = 3; this.bx = 800; this.bvx = 0; this.flash = 0; this.hitsTotal = 0; this.orbV = 0;
      pids.forEach(id => this.add(id));
      this.hpMax = this.hp = this.calcHp(pids.length);
    }
    calcHp(n) { return Math.max(5, Math.round((6 + Math.max(1, n) * [0, 2.3, 3.0, 3.7][this.lv]) * (this.dur / 120))); }   // v4.3: 탈락이 생겨서 조금 낮춤   // 사람이 많을수록 체력도 많다
    add(id) {
      if (this.p[id]) return;
      const x = BF.x0 + 60 + this.r() * (BF.x1 - BF.x0 - 120), y = BF.y1 - 40 - this.r() * 140;
      this.p[id] = { x, y, vx: 0, vy: 0, orb: 0, stun: 0, hits: 0, throws: 0, lives: 3, out: 0, la: this.la0(id) | 0 }; Sim.tele(this.p[id]);
      this.pids.push(id); this.ixV++;
      if (this.ph === 'play') { this.hpMax += 3; this.hp += 3; }   // 중간에 들어오면 대왕도 조금 튼튼해진다
    }
    start() { this.ph = 'play'; for (let k = 0; k < this.orbGoal(); k++) this.spawnOrb(); }
    orbGoal() { return Math.min(24, 4 + Math.ceil(this.pids.length * 0.4)); }   // 바닥에 동시에 있는 구슬 수
    spawnOrb() {
      for (let k = 0; k < 12; k++) {
        const x = BF.x0 + 40 + this.r() * (BF.x1 - BF.x0 - 80), y = BF.y0 + 30 + this.r() * (BF.y1 - BF.y0 - 60);
        if (this.warns.some(w => Math.hypot(w.x - x, w.y - y) < w.r + 20)) continue;
        this.orbs.push({ x: x | 0, y: y | 0 }); this.orbV++; return;
      }
    }
    zap(p, id, why) { p.stun = 1.8; p.inv = 3.3; p.lives--; if (p.lives <= 0) { p.out = 1; p.lives = 0; } if (p.orb) { p.orb = 0; this.orbs.push({ x: p.x | 0, y: Math.min(BF.y1 - 10, p.y + 30) | 0 }); this.orbV++; } this.ev.push({ t: 'zap', id, why, x: p.x | 0, y: p.y | 0, lives: p.lives, out: p.out }); }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.t += dt; this.left -= dt; if (this.flash > 0) this.flash -= dt;
      const ids = this.pids, rage = 1 - this.hp / this.hpMax;
      // 대왕 움직임: 좌우로 오가다 가끔 방향을 확 바꾼다(체력이 줄수록 빨라짐)
      const sp = (110 + rage * 140) * [0, 0.8, 1, 1.2][this.lv];
      if (!this.bvx) this.bvx = sp;
      if (this.r() < dt * 0.25) this.bvx = -Math.sign(this.bvx) * sp;
      this.bvx = Math.sign(this.bvx) * sp; this.bx += this.bvx * dt;
      if (this.bx < 260) { this.bx = 260; this.bvx = sp; } if (this.bx > 1340) { this.bx = 1340; this.bvx = -sp; }
      for (const id of ids) {
        const p = this.p[id], raw = inputs[id] || {};
        if (p.out) { if (raw.a != null) p.la = raw.a; continue; }   // 탈락: 움직이지도 줍지도 못함
        if (p.inv > 0) p.inv -= dt;   // 찌릿 뒤 1.5초는 또 맞지 않음(깜빡깜빡)
        if (p.stun > 0) { p.stun -= dt; p.vx = p.vy = 0; if (raw.a != null) p.la = raw.a; continue; }
        const i = inp(raw); p.vx = i.x * this.speed; p.vy = i.y * this.speed;
        if (Sim.follow(p, raw, dt, this.speed, (x, y) => x >= BF.x0 && y >= BF.y0 - 1 && x <= BF.x1 && y <= BF.y1 + 1)) p.vx = p.vy = 0;
        p.x = clamp(p.x + p.vx * dt, BF.x0 + this.R, BF.x1 - this.R); p.y = clamp(p.y + p.vy * dt, BF.y0, BF.y1);
        if (!p.orb) for (let k = 0; k < this.orbs.length; k++) { const o = this.orbs[k]; if (Math.abs(o.x - p.x) < 34 && Math.abs(o.y - p.y) < 34) { this.orbs.splice(k, 1); this.orbV++; p.orb = 1; this.ev.push({ t: 'pick', id }); break; } }
        if (raw.a != null && raw.a !== p.la) { p.la = raw.a; if (p.orb) { p.orb = 0; p.throws++; this.shots.push({ x: p.x, y: p.y - 30, id }); this.ev.push({ t: 'throw', id, x: p.x | 0, y: p.y | 0 }); } }
      }
      // 햇살 구슬: 위로 날아가 대왕 높이에서 맞았는지 본다
      for (let k = this.shots.length - 1; k >= 0; k--) {
        const s = this.shots[k]; s.y -= 950 * dt;
        if (s.y <= BF.bossY + 70) {
          this.shots.splice(k, 1);
          if (this.hp > 0 && Math.abs(s.x - this.bx) < BF.bossW / 2) { this.hp--; this.hitsTotal++; this.flash = 0.25; const pl = this.p[s.id]; if (pl) pl.hits++; this.ev.push({ t: 'hit', id: s.id, x: s.x | 0, hp: this.hp }); if (this.hp <= 0) { this.ev.push({ t: 'win' }); this.ph = 'done'; this.win = true; } }
          else this.ev.push({ t: 'miss', id: s.id, x: s.x | 0 });
        }
      }
      if (this.ph !== 'play') return;
      // 공격: 번개(빨간 동그라미 예고 → 번쩍), 중·상은 가끔 대왕 바로 아래 비
      this.atkT -= dt * (1 + rage * 0.5);
      if (this.atkT <= 0) {
        this.atkT = this.atkIv * (0.8 + this.r() * 0.4);
        if (this.rainP && this.r() < this.rainP && !this.rain) { this.rain = { x: this.bx, w: 300, t: 0, warn: this.warnT, on: 1.1 }; this.ev.push({ t: 'rain' }); }
        else {
          const live = ids.filter(id => this.p[id].stun <= 0 && !this.p[id].out && !(this.p[id].inv > 0)), n = Math.max(1, Math.ceil(live.length / 5));
          for (let k = 0; k < n; k++) {
            const tg = live.length ? this.p[live[(this.r() * live.length) | 0]] : null;
            const x = tg ? tg.x + (this.r() - 0.5) * 60 : BF.x0 + this.r() * (BF.x1 - BF.x0), y = tg ? tg.y + (this.r() - 0.5) * 40 : BF.y0 + this.r() * (BF.y1 - BF.y0);
            this.warns.push({ x: clamp(x, BF.x0, BF.x1) | 0, y: clamp(y, BF.y0, BF.y1) | 0, r: 78, t: 0, d: this.warnT });
          }
          this.ev.push({ t: 'warn', n });
        }
      }
      for (let k = this.warns.length - 1; k >= 0; k--) {
        const w = this.warns[k]; w.t += dt;
        if (w.t >= w.d) { this.warns.splice(k, 1); this.ev.push({ t: 'bolt', x: w.x, y: w.y }); for (const id of ids) { const p = this.p[id]; if (!p.out && p.stun <= 0 && !(p.inv > 0) && Math.hypot(p.x - w.x, (p.y - w.y) * 1.25) < w.r) this.zap(p, id, 'bolt'); } }
      }
      if (this.rain) {
        const R = this.rain; R.t += dt;
        if (R.t >= R.warn) for (const id of ids) { const p = this.p[id]; if (!p.out && p.stun <= 0 && !(p.inv > 0) && Math.abs(p.x - R.x) < R.w / 2) this.zap(p, id, 'rain'); }
        if (R.t >= R.warn + R.on) this.rain = null;
      }
      this.orbT -= dt; if (this.orbT <= 0 && this.orbs.length < this.orbGoal()) { this.orbT = this.orbIv; this.spawnOrb(); }   // 구슬은 조금씩 새로 생긴다(던질 수 있는 양 = 대왕을 이기는 빠르기)
      if (ids.length && ids.every(id => this.p[id].out)) { this.ph = 'done'; this.win = false; this.ev.push({ t: 'allout' }); }   // 모두 탈락 → 패배
      if (this.left <= 1e-6) { this.left = 0; this.ph = 'done'; this.win = false; }
    }
    ranking() { return rankBy(this.pids.map(id => ({ id, hits: this.p[id].hits, throws: this.p[id].throws })), o => o.hits * 1000 + o.throws, true); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    flags(p) { return (p.orb ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.out ? 4 : 0) | (p.inv > 0 && p.stun <= 0 ? 8 : 0); }   // 8: 찌릿 뒤 잠깐 안 맞음(깜빡)
    common() {
      return { no: this.pids.filter(id => this.p[id].out).length, bx: this.bx | 0, hp: this.hp, hpMax: this.hpMax, fl: this.flash > 0 ? 1 : 0, rage: +(1 - this.hp / this.hpMax).toFixed(2), sh: this.shots.map(s => [s.x | 0, s.y | 0]),
        wn: this.warns.map(w => [w.x, w.y, w.r, +(w.t / w.d).toFixed(2)]), rn: this.rain ? [this.rain.x | 0, this.rain.w, +(this.rain.t / this.rain.warn).toFixed(2)] : null,
        left: Math.max(0, +this.left.toFixed(1)), dur: this.dur, ph: this.ph, win: this.ph === 'done' ? !!this.win : null };
    }
    snap() {
      const p = {}; for (const id of this.pids) { const q = this.p[id]; p[id] = [q.x | 0, q.y | 0, this.flags(q), q.hits, q.lives]; }
      const ob = []; for (const o of this.orbs) ob.push(o.x, o.y);
      return Object.assign({ p, ob }, this.common());
    }
    netSnap() {
      this.netN = (this.netN || 0) + 1;
      const o = Object.assign({ pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, this.flags(q), Math.min(35, q.hits), q.lives]; }, 3), iv: this.ixV, tq: tpStr(this) }, this.common());
      if (this.sentOb !== this.orbV || this.netN % 8 === 0) { this.sentOb = this.orbV; o.ob = packPos(this.orbs.map((_, k) => k), k => [this.orbs[k].x, this.orbs[k].y], 0); }
      if (this.sentIx !== this.ixV || this.netN % 16 === 0) { this.sentIx = this.ixV; o.ix = this.pids.join(','); }
      return o;
    }
  }
  Boss.F = BF;

  /* ───────── 21. 바위 대왕 감옥 탈출 (바위 계곡) ─────────
     네모난 감옥 안에서 위쪽 성벽의 바위 대왕 꽝꽝이가 돌을 던진다. 떨어질 자리에 빨간 표시가 먼저(하 2초·중 1.5초·상 1초) 깜빡이고 돌이 쿵!
     맞으면 하트 -1, 1.2초 비틀, 2초 무적. 하트 0개면 유령이 되어 계속 돌아다니고, 별을 하나 주우면 하트 1개로 되살아난다(탈락 없음).
     바닥의 ⭐: 보통 1점, 빨간 표시 안에 생긴 위험한 별은 3점. 점수 = 별 점수 − 맞은 횟수.
     공격: 돌 하나(친구를 노림) · 돌 소나기(중·상) · 굴러오는 큰 돌(한 줄, 중·상) · 초록 안전지대만 살아남기(중·상, 가끔) · 가짜 표시가 한 번 옮겨감(상)
     상: 감옥 벽이 점점 안쪽으로 좁혀진다 */
  const RC = { x0: 230, x1: 1370, y0: 250, y1: 862 };
  class Rock {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.r = rng(opts.seed || Date.now());
      this.dur = opts.dur || 90; this.left = this.dur; this.t = 0; this.R = 20; this.speed = 235;
      this.warn = [0, 2.0, 1.5, 1.0][this.lv]; this.iv = [0, 2.3, 1.75, 1.3][this.lv]; this.atkT = 2.5;
      this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.ixV = 0; this.atk = []; this.stars = []; this.starV = 0; this.starT = 0; this.k = 1; this.vx = 800; this.vdir = 1; this.aid = 0;
      pids.forEach(id => this.add(id));
    }
    box() { const k = this.k, cx = (RC.x0 + RC.x1) / 2, cy = (RC.y0 + RC.y1) / 2, hw = (RC.x1 - RC.x0) / 2 * k, hh = (RC.y1 - RC.y0) / 2 * (0.5 + 0.5 * k); return { x0: cx - hw, x1: cx + hw, y0: RC.y1 - hh * 2, y1: RC.y1 }; }
    rndIn(m) { const b = this.box(); return [b.x0 + m + this.r() * (b.x1 - b.x0 - 2 * m), b.y0 + m + this.r() * (b.y1 - b.y0 - 2 * m)]; }
    add(id) {
      if (this.p[id]) return; const [x, y] = this.rndIn(40);
      this.p[id] = { x, y, hp: 3, ghost: 0, stun: 0, inv: this.ph === 'play' ? 2 : 0, pts: 0, hits: 0, stars: 0 }; Sim.tele(this.p[id]);
      this.pids.push(id); this.ixV++;
    }
    start() { this.ph = 'play'; const n = this.starGoal(); for (let k = 0; k < n; k++) this.spawnStar(); }
    starGoal() { return Math.min(20, 3 + Math.ceil(this.pids.length / 4)); }
    spawnStar(x, y, v) { if (x == null) [x, y] = this.rndIn(30); this.stars.push({ x: x | 0, y: y | 0, v: v || 1 }); this.starV++; }
    // 공격 만들기 — 모든 공격은 '예고(q 0→1)' 뒤에 맞는지 판정한다
    attack() {
      const lv = this.lv, R = this.r(), b = this.box(), live = this.pids.filter(id => !this.p[id].ghost);
      const aim = () => { const tg = live.length ? this.p[live[(this.r() * live.length) | 0]] : null; return tg ? [clamp(tg.x + (this.r() - 0.5) * 70, b.x0 + 30, b.x1 - 30), clamp(tg.y + (this.r() - 0.5) * 50, b.y0 + 30, b.y1 - 30)] : this.rndIn(60); };
      const base = { id: ++this.aid, t: 0, d: this.warn };
      let kind = 'one';
      if (lv >= 2) kind = R < 0.42 ? 'one' : R < 0.67 ? 'rain' : R < 0.87 ? 'roll' : 'safe';
      if (kind === 'safe' && this.atk.some(a => a.k === 'safe')) kind = 'one';
      if (kind === 'one') {
        const n = lv === 1 ? 1 : 1 + Math.floor(this.pids.length / 12);
        for (let k = 0; k < n; k++) { const [x, y] = aim(), a = Object.assign({}, base, { id: ++this.aid, k: 'one', x: x | 0, y: y | 0, r: 85 }); if (lv === 3 && this.r() < 0.3) { const [fx, fy] = this.rndIn(80); a.fake = [fx | 0, fy | 0]; } this.atk.push(a); }
      } else if (kind === 'rain') {
        const n = 4 + Math.floor(this.pids.length / 6) + (lv === 3 ? 3 : 0);
        for (let k = 0; k < n; k++) { const [x, y] = this.rndIn(40); this.atk.push(Object.assign({}, base, { id: ++this.aid, k: 'one', x: x | 0, y: y | 0, r: 52, small: 1 })); }
      } else if (kind === 'roll') {
        const y = b.y0 + 60 + this.r() * (b.y1 - b.y0 - 120), dir = this.r() < 0.5 ? 1 : -1;
        this.atk.push(Object.assign({}, base, { k: 'roll', y: y | 0, h: 100, dir, rx: dir > 0 ? b.x0 - 60 : b.x1 + 60 }));
      } else {
        const zs = []; for (let k = 0; k < 3; k++) { const [x, y] = this.rndIn(120); zs.push([x | 0, y | 0]); }
        this.atk.push(Object.assign({}, base, { k: 'safe', zs, r: 120, d: this.warn + 1.2 }));
      }
      // 위험한 별: 돌 하나 표시 안에 가끔 3점짜리 별
      const one = this.atk.filter(a => a.k === 'one' && a.t === 0 && !a.small);
      if (one.length && this.r() < 0.45) { const a = one[0]; this.spawnStar(a.x + (this.r() - 0.5) * 40, a.y + (this.r() - 0.5) * 30, 3); }
      this.vx = clamp((this.atk.length ? this.atk[this.atk.length - 1].x || 800 : 800), 300, 1300);
      this.ev.push({ t: 'throw', k: kind });
    }
    hit(id, p, why) {
      if (p.ghost || p.inv > 0) return;
      p.hp--; p.hits++; p.stun = 1.2; p.inv = 2.2;
      if (p.hp <= 0) { p.hp = 0; p.ghost = 1; }
      this.ev.push({ t: 'hit', id, why, x: p.x | 0, y: p.y | 0, ghost: p.ghost });
    }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.t += dt; this.left -= dt;
      if (this.lv === 3) this.k = 1 - 0.3 * clamp((this.dur - this.left - 20) / Math.max(1, this.dur - 35), 0, 1);
      const b = this.box(), R = this.R;
      for (const id of this.pids) {
        const p = this.p[id]; if (p.inv > 0) p.inv -= dt;
        if (p.stun > 0) { p.stun -= dt; }
        else { const i = inp(inputs[id]), sp = this.speed * (p.ghost ? 1.1 : 1); if (!Sim.follow(p, inputs[id], dt, this.speed * 1.1, (x, y) => x >= RC.x0 && y >= RC.y0 && x <= RC.x1 && y <= RC.y1)) { p.x += i.x * sp * dt; p.y += i.y * sp * dt; } }
        p.x = clamp(p.x, b.x0 + R, b.x1 - R); p.y = clamp(p.y, b.y0 + R, b.y1 - R);
        for (let k = this.stars.length - 1; k >= 0; k--) {
          const s = this.stars[k]; if (Math.abs(s.x - p.x) > 32 || Math.abs(s.y - p.y) > 32) continue;
          this.stars.splice(k, 1); this.starV++; p.pts += s.v; p.stars++;
          const rev = p.ghost; if (rev) { p.ghost = 0; p.hp = 1; p.inv = 2; }
          this.ev.push({ t: 'star', id, v: s.v, rev, x: s.x, y: s.y }); break;
        }
      }
      this.atkT -= dt; if (this.atkT <= 0) { this.atkT = this.iv * (0.85 + this.r() * 0.3); this.attack(); }
      for (let k = this.atk.length - 1; k >= 0; k--) {
        const a = this.atk[k]; a.t += dt;
        if (a.fake && a.t >= a.d * 0.5) { a.x = a.fake[0]; a.y = a.fake[1]; a.fake = null; a.moved = 1; }
        if (a.k === 'one' && a.t >= a.d) {
          this.atk.splice(k, 1); this.ev.push({ t: 'land', x: a.x, y: a.y, small: a.small || 0 });
          for (const id of this.pids) { const p = this.p[id]; if (Math.hypot(p.x - a.x, (p.y - a.y) * 1.2) < a.r) this.hit(id, p, 'rock'); }
        } else if (a.k === 'roll' && a.t >= a.d) {
          a.rx += a.dir * 1500 * dt;
          for (const id of this.pids) { const p = this.p[id]; if (Math.abs(p.y - a.y) < a.h / 2 + 10 && Math.abs(p.x - a.rx) < 55) this.hit(id, p, 'roll'); }
          if (a.rx < b.x0 - 120 || a.rx > b.x1 + 120) this.atk.splice(k, 1);
        } else if (a.k === 'safe' && a.t >= a.d) {
          this.atk.splice(k, 1); this.ev.push({ t: 'quake' });
          for (const id of this.pids) { const p = this.p[id]; if (!a.zs.some(([x, y]) => Math.hypot(p.x - x, (p.y - y) * 1.2) < a.r)) this.hit(id, p, 'quake'); }
        }
      }
      this.starT -= dt; if (this.starT <= 0 && this.stars.length < this.starGoal()) { this.starT = 0.7; this.spawnStar(); }
      // 대왕은 다음 돌 쪽으로 성벽 위를 걸어 다닌다
      this.vxNow = (this.vxNow || 800) + clamp(this.vx - (this.vxNow || 800), -400 * dt, 400 * dt);
      if (this.left <= 1e-6) { this.left = 0; this.ph = 'done'; }
    }
    score(p) { return p.pts - p.hits; }
    ranking() { return rankBy(this.pids.map(id => { const p = this.p[id]; return { id, sc: this.score(p), pts: p.pts, hits: p.hits }; }), o => o.sc * 1000 - o.hits, true); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    flags(p) { return (p.ghost ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.inv > 0 ? 4 : 0); }
    common() {
      const b = this.box();
      return { bx: [b.x0 | 0, b.y0 | 0, b.x1 | 0, b.y1 | 0], vx: (this.vxNow || 800) | 0,
        at: this.atk.map(a => a.k === 'one' ? ['o', a.x, a.y, a.r, +Math.min(1, a.t / a.d).toFixed(2), a.moved ? 1 : 0] : a.k === 'roll' ? ['r', a.y, a.h, a.dir, +Math.min(1, a.t / a.d).toFixed(2), a.rx | 0] : ['s', a.zs, a.r, +Math.min(1, a.t / a.d).toFixed(2)]),
        left: Math.max(0, +this.left.toFixed(1)), dur: this.dur, ph: this.ph };
    }
    snap() {
      const p = {}; for (const id of this.pids) { const q = this.p[id]; p[id] = [q.x | 0, q.y | 0, this.flags(q), q.hp, this.score(q)]; }
      const st = []; for (const s of this.stars) st.push(s.x, s.y, s.v);
      return Object.assign({ p, st }, this.common());
    }
    netSnap() {
      this.netN = (this.netN || 0) + 1;
      const o = Object.assign({ pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, this.flags(q), q.hp, clamp(this.score(q) + 10, 0, 35)]; }, 3), iv: this.ixV, tq: tpStr(this) }, this.common());
      if (this.sentSt !== this.starV || this.netN % 8 === 0) { this.sentSt = this.starV; o.st = []; for (const s of this.stars) o.st.push(s.x, s.y, s.v); }
      if (this.sentIx !== this.ixV || this.netN % 16 === 0) { this.sentIx = this.ixV; o.ix = this.pids.join(','); }
      return o;
    }
  }
  Rock.C = RC;

  /* ───────── 22. 바람 부는 얼음판 (얼음 호수) ─────────
     미끄러운 둥근 얼음판. 바람 요정이 2.5초 전에 방향을 알려 주고(화살표) 3초 동안 세게 민다 → 반대쪽으로 조이스틱을 밀어 버틴다.
     판 밖으로 미끄러지면 풍덩! 3초 뒤 가운데에서 다시(1.5초 무적). 덜 빠진 순, 같으면 판 위에 오래 있던 순.
     하: 바람이 한쪽에서만 · 중: 네 방향이 번갈아, 판이 조금씩 작아짐 · 상: 여덟 방향 + 회오리(빙글빙글), 판이 더 작아짐 */
  const WC = { x: 800, y: 540, rx: 600, ry: 300 };
  class Wind {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.r = rng(opts.seed || Date.now());
      this.dur = opts.dur || 90; this.left = this.dur; this.t = 0; this.R = 22;
      this.fric = [0, 1.1, 0.85, 0.7][this.lv]; this.acc = 650; this.vmax = 330; this.F = [0, 270, 330, 390][this.lv]; this.kMin = [0, 1, 0.78, 0.62][this.lv];
      this.k = 1; this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.ixV = 0;
      this.fixDir = Math.floor(this.r() * 4) * Math.PI / 2;
      this.w = { ph: 0, t: 0, d: 2.5, dir: 0, swirl: 0 };   // ph 0 잔잔 · 1 예고 · 2 바람
      pids.forEach(id => this.add(id));
    }
    inside(x, y, m) { const dx = (x - WC.x) / (WC.rx * this.k - (m || 0)), dy = (y - WC.y) / (WC.ry * this.k - (m || 0)); return dx * dx + dy * dy <= 1; }
    spot(f) {
      let best = null, bd = -1;
      for (let n = 0; n < 16; n++) {
        const a = this.r() * 6.283, q = Math.sqrt(this.r()) * f, x = WC.x + Math.cos(a) * WC.rx * this.k * q, y = WC.y + Math.sin(a) * WC.ry * this.k * q;
        let d = 1e9; for (const id of this.pids) { const o = this.p[id]; if (o.st !== 1) d = Math.min(d, Math.hypot(o.x - x, o.y - y)); }
        if (d > bd) { bd = d; best = [x, y]; }
      }
      return best;
    }
    add(id) { if (this.p[id]) return; const [x, y] = this.spot(0.8); this.p[id] = { x, y, vx: 0, vy: 0, st: this.ph === 'play' ? 2 : 0, sh: 1.5, fall: 0, falls: 0, on: 0, face: 0 }; this.pids.push(id); this.ixV++; }
    start() { this.ph = 'play'; this.w = { ph: 0, t: 0, d: 2.0, dir: 0, swirl: 0 }; }
    nextWind() {
      const w = this.w;
      if (w.ph === 0) {
        w.ph = 1; w.t = 0; w.d = this.lv === 3 ? 1.8 : 2.5;
        w.swirl = this.lv === 3 && this.r() < 0.3 ? (this.r() < 0.5 ? 1 : -1) : 0;
        w.dir = this.lv === 1 ? this.fixDir : this.lv === 2 ? Math.floor(this.r() * 4) * Math.PI / 2 : Math.floor(this.r() * 8) * Math.PI / 4;
        this.ev.push({ t: 'warn', dir: w.dir, swirl: w.swirl });
      } else if (w.ph === 1) { w.ph = 2; w.t = 0; w.d = this.lv === 1 ? 3 : 3.5; this.ev.push({ t: 'blow' }); }
      else { w.ph = 0; w.t = 0; w.d = 1.6 + this.r() * 1.6; }
    }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.t += dt; this.left -= dt;
      const el = this.dur - this.left; this.k = 1 - (1 - this.kMin) * clamp((el - 15) / Math.max(1, this.dur - 30), 0, 1);
      const w = this.w; w.t += dt; if (w.t >= w.d) this.nextWind();
      const R = this.R, ids = this.pids, f = Math.exp(-this.fric * dt), ramp = w.ph === 2 ? Math.min(1, w.t / 0.4) : 0;
      for (const id of ids) {
        const p = this.p[id];
        if (p.st === 1) { p.fall -= dt; if (p.fall <= 0) { const [x, y] = this.spot(0.35); Object.assign(p, { x, y, vx: 0, vy: 0, st: 2, sh: 1.5 }); this.ev.push({ t: 'back', id }); } continue; }
        if (p.st === 2) { p.sh -= dt; if (p.sh <= 0) p.st = 0; }
        p.on += dt;
        const i = inp(inputs[id]); if (i.x || i.y) { p.vx += i.x * this.acc * dt; p.vy += i.y * this.acc * dt; p.face = Math.atan2(i.y, i.x); }
        if (ramp > 0) {
          let fx, fy;
          if (w.swirl) { const dx = p.x - WC.x, dy = (p.y - WC.y) * 2, m = Math.hypot(dx, dy) || 1; fx = -dy / m * w.swirl + dx / m * 0.35; fy = (dx / m * w.swirl + dy / m * 0.35) * 0.5; }   // 회오리: 돌면서 바깥으로
          else { fx = Math.cos(w.dir); fy = Math.sin(w.dir); }
          p.vx += fx * this.F * ramp * dt; p.vy += fy * this.F * ramp * dt;
        }
        p.vx *= f; p.vy *= f; const sp = Math.hypot(p.vx, p.vy); if (sp > this.vmax) { p.vx *= this.vmax / sp; p.vy *= this.vmax / sp; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (let a = 0; a < ids.length; a++) {
        const A = this.p[ids[a]]; if (A.st === 1) continue;
        for (let b = a + 1; b < ids.length; b++) {
          const B = this.p[ids[b]]; if (B.st === 1) continue;
          const dx = B.x - A.x, dy = B.y - A.y; if (dx > 2 * R || dx < -2 * R || dy > 2 * R || dy < -2 * R) continue;
          const d = Math.hypot(dx, dy); if (d >= 2 * R) continue;
          const nx = d ? dx / d : 1, ny = d ? dy / d : 0, sep = (2 * R - d) / 2; A.x -= nx * sep; A.y -= ny * sep; B.x += nx * sep; B.y += ny * sep;
          const vr = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny; if (vr < 0) { const j = Math.max(-vr, 40); A.vx -= j * nx; A.vy -= j * ny; B.vx += j * nx; B.vy += j * ny; }
        }
      }
      for (const id of ids) { const p = this.p[id]; if (p.st === 1 || this.inside(p.x, p.y)) continue; p.st = 1; p.fall = 3; p.falls++; this.ev.push({ t: 'fall', id, x: p.x | 0, y: p.y | 0 }); }
      if (this.left <= 1e-6) { this.left = 0; this.ph = 'done'; }
    }
    ranking() { return rankBy(this.pids.map(id => ({ id, falls: this.p[id].falls, on: +this.p[id].on.toFixed(1) })), o => -o.falls * 10000 + o.on, true); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    dirI(a) { return ((Math.round(a / 6.2832 * 36) % 36) + 36) % 36; }
    common() { const w = this.w; return { k: +this.k.toFixed(3), w: [w.ph, w.swirl ? (w.swirl > 0 ? 36 : 37) : this.dirI(w.dir), +Math.min(1, w.t / w.d).toFixed(2)], left: Math.max(0, +this.left.toFixed(1)), dur: this.dur, ph: this.ph }; }
    snap() { const p = {}; for (const id of this.pids) { const q = this.p[id]; p[id] = [q.x | 0, q.y | 0, q.st, q.falls, this.dirI(q.face)]; } return Object.assign({ p }, this.common()); }
    netSnap() {
      this.netN = (this.netN || 0) + 1;
      const o = Object.assign({ pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, q.st, Math.min(35, q.falls), this.dirI(q.face)]; }, 3), iv: this.ixV }, this.common());
      if (this.sentIx !== this.ixV || this.netN % 16 === 0) { this.sentIx = this.ixV; o.ix = this.pids.join(','); }
      return o;
    }
  }
  Wind.C = WC;

  /* ───────── 24. 굴러오는 바위 탈출 (산길) ─────────
     옆으로 긴 산길. 뒤에서 큰 바위가 굴러온다(점점 빨라지고, 맨 앞 친구와 너무 멀어지면 더 빨라져서 모두가 한 화면 안에 있게).
     조이스틱으로 달리고(위아래 길 바꾸기), ⤴ 점프 단추로 통나무·구덩이를 넘는다. v4.3: 바위에 처음 닿으면 납작! 1.5초 뒤 바위 앞에서 한 번만 다시 달리고, 두 번째로 닿으면 탈락.
     구덩이에 빠지면 1.2초 멈췄다가 조금 뒤에서, 떨어지는 돌(중·상, 빨간 표시)·좌우로 굴러다니는 작은 돌(상)·울타리 틈(상).
     결승선에 들어온 순서, 시간이 다 되면 멀리 간 순. 코스는 seed로 만들어서 폰도 똑같이 그린다(runCourse) */
  const RN = { y0: 340, y1: 840, R: 20 };
  function runCourse(seed, lv) {
    lv = LV(lv); const r = rng((seed | 0) + 77), L = [0, 11000, 12500, 14000][lv], ob = [];
    let x = 1350;   // 출발 뒤 조금은 장애물 없이 달리기
    while (x < L - 400) {
      const q = r(), y0 = RN.y0, y1 = RN.y1, H = y1 - y0;
      if (q < 0.34) { const full = lv >= 2 && r() < 0.5; const a = full ? y0 : y0 + r() * H * 0.4; ob.push({ k: 'log', x: x | 0, a: a | 0, b: (full ? y1 : a + H * 0.6) | 0 }); }
      else if (q < 0.62) { const n = lv === 1 ? 1 : 2; for (let m = 0; m < n; m++) ob.push({ k: 'pit', x: (x + m * 40 * r()) | 0, y: (y0 + 70 + r() * (H - 140)) | 0, rx: (60 + r() * 30) | 0, ry: 42 }); }
      else if (q < 0.8 || lv < 3) { const gy = y0 + 80 + r() * (H - 160); ob.push({ k: 'bush', x: x | 0, y: gy | 0, r: 46 }); }   // 덤불: 못 지나가는 둥근 장애물(돌아가기)
      else if (lv === 3 && q < 0.9) { const g = y0 + 60 + r() * (H - 200); ob.push({ k: 'fence', x: x | 0, g0: g | 0, g1: (g + 140) | 0 }); }   // 울타리: 틈으로만
      else ob.push({ k: 'roller', x: x | 0, ph: r() * 6.28, sp: 1.2 + r() * 0.8 });   // 위아래로 구르는 작은 돌
      x += [0, 430, 370, 320][lv] + r() * 220;
    }
    return { L, ob };
  }
  class Run {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.seed = opts.seed || Date.now(); this.r = rng(this.seed);
      this.C = runCourse(this.seed, this.lv); this.dur = opts.dur || 100; this.left = this.dur; this.t = 0; this.la0 = opts.la0 || (() => 0);
      this.speed = 230; this.bx = 0; this.vb0 = [0, 135, 140, 160][this.lv];   // v4.3: 탈락이 생겨서 바위를 조금 느리게(빨라져도 달리기 230보다 느림)
      this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.ixV = 0; this.order = []; this.drops = []; this.dropT = 3;
      pids.forEach(id => this.add(id));
    }
    add(id) {
      if (this.p[id]) return; const n = this.pids.length;
      const x = this.ph === 'play' ? this.bx + 340 : 360 + (n % 5) * 34, y = RN.y0 + 40 + ((n * 61) % (RN.y1 - RN.y0 - 80));
      this.p[id] = { x, y, jz: 0, jt: 0, jcd: 0, stun: 0, inv: 0, fin: 0, ft: 0, hits: 0, lives: 2, out: 0, la: this.la0(id) | 0 };
      this.pids.push(id); this.ixV++;
    }
    start() { this.ph = 'play'; }
    rollerY(o) { return RN.y0 + 30 + (RN.y1 - RN.y0 - 60) * (0.5 + 0.5 * Math.sin(this.t * o.sp + o.ph)); }
    lead() { let m = 0; for (const id of this.pids) { const p = this.p[id]; if (!p.fin && !p.out && p.x > m) m = p.x; } return m; }
    squash(id, p) {
      p.hits++; p.lives--;
      if (p.lives <= 0) { p.out = 1; p.ox = Math.min(p.x, this.C.L) | 0; p.stun = 0; p.jt = 0; p.jz = 0; this.ev.push({ t: 'out', id }); return; }   // 두 번째: 탈락(다시 안 살아남)
      p.stun = 1.5; p.inv = 2.5; p.x = this.bx + 560; this.ev.push({ t: 'squash', id });   // 첫 번째: 바위 조금 앞에서(바위가 1.5초 동안 다가오는 만큼 더 앞에) 한 번 더
    }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.t += dt; this.left -= dt;
      const el = this.dur - this.left, R = RN.R, L = this.C.L;
      const lead = this.lead(), vb = this.vb0 * (1 + Math.min(0.25, el / 160)) + Math.max(0, lead - this.bx - 1250) * 2.5;
      this.bx += vb * dt; if (this.bx > L - 200) this.bx = L - 200;
      for (const id of this.pids) {
        const p = this.p[id], raw = inputs[id] || {};
        if (p.out) { p.x = this.cam() + 800; p.y = (RN.y0 + RN.y1) / 2; continue; }   // 탈락: 몸은 없고, 폰 화면이 경주를 따라가며 보여 준다
        if (p.fin) continue;
        if (p.jt > 0) { p.jt -= dt; p.jz = Math.sin(Math.min(1, 1 - p.jt / 0.6) * Math.PI); if (p.jt <= 0) { p.jt = 0; p.jz = 0; } }
        if (p.jcd > 0) p.jcd -= dt;
        if (raw.a != null && raw.a !== p.la) { p.la = raw.a; if (p.stun <= 0 && p.jt <= 0 && p.jcd <= 0) { p.jt = 0.6; p.jcd = 0.8; this.ev.push({ t: 'jump', id }); } }
        if (p.stun > 0) { p.stun -= dt; continue; }
        const i = inp(raw), ox = p.x;
        p.x += i.x * this.speed * dt; p.y = clamp(p.y + i.y * this.speed * 0.9 * dt, RN.y0 + R, RN.y1 - R);
        // 장애물
        for (const o of this.C.ob) {
          if (o.x < ox - 160 || o.x > p.x + 160) continue;
          if (o.k === 'log' && p.jt <= 0 && p.y > o.a - R && p.y < o.b + R && ox <= o.x - R && p.x > o.x - R) p.x = o.x - R;   // 통나무: 점프 안 하면 막힘
          else if (o.k === 'fence' && (p.y < o.g0 + R || p.y > o.g1 - R) && ox <= o.x - R && p.x > o.x - R) p.x = o.x - R;   // 울타리: 틈으로만(점프로 못 넘음)
          else if (o.k === 'bush') { const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), m = o.r + R; if (d < m) { const u = d || 1; p.x = o.x + dx / u * m; p.y = clamp(o.y + dy / u * m, RN.y0 + R, RN.y1 - R); } }
          else if (o.k === 'pit' && p.jt <= 0 && ((p.x - o.x) / o.rx) ** 2 + ((p.y - o.y) / o.ry) ** 2 < 0.7) { p.stun = 1.2; p.x = Math.max(this.bx + 260, o.x - o.rx - 120); this.ev.push({ t: 'pit', id, x: o.x, y: o.y }); break; }
          else if (o.k === 'roller' && p.jt <= 0 && Math.abs(p.x - o.x) < 34 && Math.abs(p.y - this.rollerY(o)) < 40) { p.stun = 1.0; p.x -= 60; this.ev.push({ t: 'bonk', id, x: o.x | 0, y: this.rollerY(o) | 0 }); break; }
        }
        if (p.inv > 0) p.inv -= dt;
        if (p.x < this.bx + 150 + R && p.stun <= 0 && !(p.inv > 0)) { this.squash(id, p); if (p.out) continue; }
        if (p.x < this.bx + 150 + R) p.x = this.bx + 150 + R;   // 무적일 때도 바위 속으로는 못 들어감
        if (p.x >= L) { p.x = L + 40 + (this.order.length % 6) * 30; p.fin = 1; p.ft = el; this.order.push(id); this.ev.push({ t: 'finish', id, rank: this.order.length }); }
      }
      // 떨어지는 돌(중·상): 맨 앞 친구들 근처에 빨간 표시 → 1.3초 뒤 쿵
      if (this.lv >= 2) {
        this.dropT -= dt; if (this.dropT <= 0) { this.dropT = this.lv === 3 ? 2.2 : 3.2; const x = clamp(lead - 80 - this.r() * 500, this.bx + 400, L - 300), y = RN.y0 + 60 + this.r() * (RN.y1 - RN.y0 - 120); if (x > this.bx + 300) this.drops.push({ x: x | 0, y: y | 0, r: 70, t: 0, d: 1.3 }); }
        for (let k = this.drops.length - 1; k >= 0; k--) { const d = this.drops[k]; d.t += dt; if (d.t >= d.d) { this.drops.splice(k, 1); this.ev.push({ t: 'drop', x: d.x, y: d.y }); for (const id of this.pids) { const p = this.p[id]; if (!p.fin && !p.out && p.stun <= 0 && p.jt <= 0 && Math.hypot(p.x - d.x, (p.y - d.y) * 1.2) < d.r) { p.stun = 1.3; this.ev.push({ t: 'bonk', id, x: d.x, y: d.y }); } } } }
      }
      if (this.pids.length && this.pids.every(id => this.p[id].fin || this.p[id].out)) { this.ph = 'done'; }   // 모두 도착했거나 탈락
      if (this.left <= 1e-6) { this.left = 0; this.ph = 'done'; }
    }
    cam() { return Math.max(0, Math.min(this.C.L + 300 - 1600, this.bx - 150)); }
    ranking() { const fin = {}; this.order.forEach((id, k) => (fin[id] = k)); return rankBy(this.pids.map(id => { const p = this.p[id]; return { id, fin: p.fin, ft: p.ft, out: p.out, x: p.out ? p.ox : Math.min(p.x, this.C.L) | 0, k: p.fin ? fin[id] : 0 }; }), o => o.fin ? 1e7 - o.k : o.x, true); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    flags(p) { return (p.jt > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.fin ? 4 : 0) | (p.out ? 8 : 0) | (p.lives === 1 ? 16 : 0); }   // 16: 목숨이 하나 남음
    common() { return { no: this.pids.filter(id => this.p[id].out).length, cs: [this.seed, this.lv], bx: this.bx | 0, cx: this.cam() | 0, tt: +this.t.toFixed(2), dr: this.drops.map(d => [d.x, d.y, d.r, +(d.t / d.d).toFixed(2)]), nf: this.order.length, left: Math.max(0, +this.left.toFixed(1)), dur: this.dur, ph: this.ph }; }
    snap() { const p = {}; for (const id of this.pids) { const q = this.p[id]; p[id] = [q.x | 0, q.y | 0, this.flags(q), Math.round(q.jz * 9)]; } return Object.assign({ p }, this.common()); }
    netSnap() {   // x는 화면 왼쪽(카메라)에서 잰 값으로 보낸다(길이 1만 px이 넘어도 글자 2개로)
      this.netN = (this.netN || 0) + 1; const cx = this.cam();
      const o = Object.assign({ pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x - cx + 300, q.y, this.flags(q), Math.round(q.jz * 9)]; }, 2), iv: this.ixV }, this.common());
      if (this.sentIx !== this.ixV || this.netN % 16 === 0) { this.sentIx = this.ixV; o.ix = this.pids.join(','); }
      return o;
    }
  }
  Run.N = RN;
  function unpackRun(v, prev) {
    const st = unpackIx(v, prev, 2); if (!st || typeof st !== 'object' || typeof v.pp !== 'string') return st;
    for (const id in st.p) st.p[id][0] += (v.cx | 0) - 300;
    return st;
  }
  function unpackRock(v, prev) {
    const st = unpackIx(v, prev, 3); if (!st || typeof st !== 'object' || typeof v.pp !== 'string') return st;
    for (const id in st.p) st.p[id][4] -= 10;   // 점수는 +10 해서 보냄(음수 대비)
    if (!v.st) st.st = (prev && prev.st) || [];
    return st;
  }
  function unpackBoss(v, prev) {
    const st = unpackIx(v, prev, 3); if (!st || typeof st !== 'object' || typeof v.pp !== 'string') return st;
    if (typeof v.ob === 'string') { const ob = []; for (let i = 0; i + 4 <= v.ob.length; i += 4) ob.push(parseInt(v.ob.substr(i, 2), 36) * 2, parseInt(v.ob.substr(i + 2, 2), 36) * 2); st.ob = ob; }
    else st.ob = (prev && prev.ob) || [];
    return st;
  }

  // 폰에서 받은 줄인 상태 → 교실 화면과 같은 모양(p[id] = [x, y, 상태, 펑]). 빠진 id 목록·바위는 앞에 받은 것을 쓴다
  function unpackBomb(v, prev) {
    if (!v || typeof v !== 'object' || typeof v.pp !== 'string') return v;
    const ix = v.ix ? v.ix.split(',') : prev && prev.iv === v.iv ? prev.ixA : null;
    if (!ix) return Object.assign({}, v, { p: {}, rk: v.rk || (prev && prev.rk) || [], ixA: null, wait: 1 });
    return Object.assign({}, v, { p: unpackPos(ix, v.pp, 2), ixA: ix, rk: v.rk || (prev && prev.rk) || [] });
  }


  /* ───────── 19. 청기 백기 (운동회 마당) — 명령 만들기·판정 (교실 화면 games2.js가 씀) ─────────
     cur = 지금 공식 깃발 상태 {b: 청기 0/1, w: 백기 0/1}. 명령의 '~하지 마'는 그 깃발을 그대로 두라는 뜻(바뀌면 틀림) */
  const FNAME = { b: '청기', w: '백기' }, ACT = [['내려', '내리고', '내리지 마', '내리지 말고'], ['올려', '올리고', '올리지 마', '올리지 말고']];
  function flagCmd(r, lv, cur) {
    lv = LV(lv); const pick = () => (r() < 0.5 ? 'b' : 'w'), other = f => (f === 'b' ? 'w' : 'b');
    const x = r(); let parts;
    if (lv === 1) parts = [[pick(), 0]];
    else if (lv === 2) parts = x < 0.6 ? [[pick(), 0]] : x < 0.85 ? [['b', 0], ['w', 0]] : [[pick(), 1]];
    else parts = x < 0.3 ? (r() < 0.5 ? [['b', 1], ['w', 0]] : [['w', 0], ['b', 1]]) : x < 0.5 ? [['b', 0], ['w', 0]] : x < 0.65 ? (r() < 0.5 ? [['b', 0], ['w', 1]] : [['w', 1], ['b', 0]]) : x < 0.85 ? [[pick(), 0]] : [[pick(), 1]];
    if (parts.length === 2 && r() < 0.5 && !(parts[0][1] || parts[1][1])) parts.reverse();
    const tg = { b: cur.b, w: cur.w }, words = [], voice = [];
    parts.forEach(([f, neg], k) => {
      const act = cur[f] ? 0 : 1, last = k === parts.length - 1;   // 언제나 '바뀌는 쪽'을 말한다(하지 마 = 바꾸면 틀림)
      if (!neg) tg[f] = act;
      words.push(FNAME[f] + ' ' + ACT[act][(neg ? 2 : 0) + (last ? 0 : 1)]);
      voice.push(f, (act ? 'up' : 'dn') + (neg ? 'n' : '') + (last ? '' : '2'));   // 목소리 파일 이름: b·w + up/dn(+n=하지 마)(+2=이어 말하기)
    });
    return { text: words.join(' ') + '!', parts, target: tg, trap: parts.some(p => p[1]), voice };
  }
  // 판정: evs = [{at, b, w}] (그 학생이 보낸 깃발 상태들), 마감 시각까지 마지막 상태가 목표와 같으면 정답. rt = 마지막으로 바꾼 시각 - 시작
  function flagJudge(evs, cur, target, t0, t1) {
    let st = { b: cur.b, w: cur.w }, lastAt = t0;
    (evs || []).filter(e => e.at <= t1).sort((a, b) => a.at - b.at).forEach(e => { if (e.b !== st.b || e.w !== st.w) lastAt = e.at; st = { b: e.b ? 1 : 0, w: e.w ? 1 : 0 }; });
    const ok = st.b === target.b && st.w === target.w;
    return { ok, st, rt: ok ? Math.max(0, lastAt - t0) : t1 - t0 };
  }

  /* ───────── 20. 폭탄 단추 고르기 (장난감 공장) — 판마다 단추 6개 중 폭탄·황금 정하기 ─────────
     하: 폭탄 1 · 중: 폭탄 1 + 황금 1 · 상: 폭탄 2 + 황금 1. 공개 순서: 보통 단추 → 황금 → 폭탄이 마지막 쪽(두근두근) */
  function btnRound(r, lv) {
    lv = LV(lv); const idx = [0, 1, 2, 3, 4, 5].sort(() => r() - 0.5), type = Array(6).fill('safe');
    const nb = lv === 3 ? 2 : 1, ng = lv === 1 ? 0 : 1;
    idx.slice(0, nb).forEach(k => (type[k] = 'bomb')); idx.slice(nb, nb + ng).forEach(k => (type[k] = 'gold'));
    const safe = [0, 1, 2, 3, 4, 5].filter(k => type[k] === 'safe').sort(() => r() - 0.5), gold = type.indexOf('gold'), bombs = [0, 1, 2, 3, 4, 5].filter(k => type[k] === 'bomb');
    const tail = (gold >= 0 ? [gold] : []).concat(bombs).concat(safe.splice(0, 1)).sort(() => r() - 0.5);
    return { type, order: safe.concat(tail) };
  }


  /* ───────── 25. 눈싸움 킬 대결 (겨울 운동장) — v4.5 (v4.4 깃발 빼앗기에서 깃발을 모두 없앰) ─────────
     학교탈출 「3인칭 눈싸움」의 규칙 계산을 30명 15:15 로 옮긴 것. 단위는 m, 좌표는 x(동서)·z(남북)·y(높이).
     빨강(0) 진지는 +z 쪽 끝, 파랑(1) 진지는 -z 쪽 끝. yaw 0 이면 -z 쪽을 본다. 눈 벽은 굵은 선분(두께 WR)으로 계산.
     · 눈덩이 2번 맞으면 탈락, 마지막 눈덩이를 맞힌 팀에 킬 +1. 킬이 많은 팀 승리 → 같으면 맞힌 횟수 → 무승부
     · 탈락하면 겨울 상식 퀴즈(js/snowquiz.js): 5개를 맞히면 우리 진지에서 부활(2초 무적), 틀리면 3초 쉬고 다음 문제. 부활은 3번까지
     · 부활을 다 쓰고 또 탈락하면 유령: 벽을 통과하고 사람의 0.8배 빠르기, 눈은 못 던짐. 상대 몸에 이어서 5초 붙으면 그 친구가 1단계 커진다
       (1 → 1.35 → 1.7배, 맞는 범위도 같이). 한 번 키운 친구에게는 그 유령이 20초 동안 못 붙고, 붙은 유령이 없는 채로 10초가 지나면 원래 크기
     · 눈보라: 1·2·3·4분이 되면 안전 구역 넓이가 80·60·40·20%로(5초 동안 좁아짐). 밖에서 5초 넘게 있으면 탈락(킬 없음). 진지·부활 자리·⭐도 안쪽으로 옮긴다
     · 가만히 있으면 쪼그려 0.42초마다 눈 1개(최대 5개), 우리 진지 안에서는 두 배 빨리
     · ⭐ 큰 눈덩이(맞으면 1번 + 둘레 친구도 1번 — 「2번 맞으면 탈락」은 그대로): 진지마다 하나, 지는 팀은 두 배 자주(10초), 이기는 팀은 30초, 같으면 20초
     · 폰 입력: {x, y}=이동(세계 방향, -1~1) · w=바라보는 방향(0~255) · h=던지기 누르는 중 · n=던진 횟수 · c=세기(0~9) · e=위아래 각(×100) · g=조준 대상(pids 번호, 없으면 -1)
                · z=[몇 번째로 받은 문제, 문제 번호, 고른 답] — 퀴즈를 푸는 동안만. 맞았는지는 교실 화면이 정한다
     · 폰으로 보내는 상태: 사람마다 글자 7개 + 쓴 부활 1개, 눈덩이는 처음 3번만 출발 값(그 뒤엔 번호만), 일어난 일은 1.5초 동안. 안전 구역은 시간만으로 정해지므로 보내지 않는다
     하: 자동 조준 13° · 중: 10° · 상: 7.5° */
  const SN = { AX: 24, AZ: 40, G: 15, P_SPD: 5.4, P_AIM_SPD: 2.4, P_R: 0.42, WR: 0.78, H_STAND: 1.75, H_CROUCH: 1.0, CROUCH_DELAY: 0.2,
    AMMO_MAX: 5, AMMO_RE: 3, RELOAD: 0.42, RELOAD_BASE: 0.21, CHARGE_T: 0.7, V_MIN: 11, V_MAX: 25, ELEV_BIAS: 0.11, THROW_CD: 0.3,
    BALL_R: 0.14, BIG_R: 0.4, BIG_SPLASH: 2.4, BIG_FROM: 15, BIG_EVERY: 20, BIG_PICK: 1.3, HP: 2, IFRAME: 0.5, SPAWN_INV: 2, DUR: 300,
    QUIZ_N: 5, QUIZ_WAIT: 3, LIVES: 3, DBL: 60, WIPE: 10,   // DBL: 마지막 몇 초는 킬 2배 · WIPE: 한 팀이 모두 유령이면 몇 초 뒤 끝
                                                // 퀴즈 부활: 맞혀야 하는 수 · 틀렸을 때 쉬는 초 · 부활 횟수
    G_SPD: 4.32, G_TOUCH: 1.15, G_OFF: 1.5, G_TIME: 5, G_CD: 20, G_HOLD: 10, SIZE: [1, 1.35, 1.7],   // 유령: 빠르기(사람의 0.8배) · 붙는/떨어지는 거리 · 키우는 초 · 같은 친구 쿨타임 · 커진 채로 있는 초
    ZONE: [1, 0.8, 0.6, 0.4, 0.2], ZONE_EVERY: 60, ZONE_MOVE: 5, ZONE_WARN: 10, ZONE_OUT: 5,          // 눈보라: 넓이 비율 · 줄어드는 간격 · 좁아지는 초 · 미리 알리는 초 · 밖에서 버티는 초
    LOCK_DIST: 34, LOB_DIST: 24, FZ: 34, BASE_R: 8, ITEM: [4.8, 33], YAWK: Math.PI * 2 / 256, XR: 26, ZR: 42, VR: 26 };
  SN.SPAWN = (function () { const a = []; for (let k = 0; k < 9; k++) a.push([-6 + k * 1.5, 36.6]); for (let k = 0; k < 7; k++) a.push([-5.4 + k * 1.8, 31.9]); return a; })();
  /* 안전 구역(눈보라): 시간만으로 정해진다 → 교실 화면과 폰이 같은 함수를 쓴다. 돌려주는 값 { n: 몇 번 줄었나, k: 가로·세로 비율(√넓이), hx, hz: 가운데에서 가장자리까지, next: 다음에 줄어들 때까지 초(없으면 null),
     to: 부활·진지가 쓰는 단계(10초 전 예고부터는 다음 구역), bk: 그 비율 } */
  function snowZone(t, dur) {
    const Z = SN.ZONE, M = Z.length - 1, n = Math.min(M, Math.max(0, Math.floor(t / SN.ZONE_EVERY + 1e-6))), q = i => Math.sqrt(Z[i]);
    let k = q(n); const f = (t - n * SN.ZONE_EVERY) / SN.ZONE_MOVE; if (n > 0 && f < 1) k = q(n - 1) + (k - q(n - 1)) * Math.max(0, f);
    const next = n < M && (n + 1) * SN.ZONE_EVERY < dur - 0.5 ? (n + 1) * SN.ZONE_EVERY - t : null, to = next != null && next <= SN.ZONE_WARN ? n + 1 : n;
    return { n, k, hx: SN.AX * k, hz: SN.AZ * k, next, to, bk: q(to) };
  }
  const snowOut = (Z, x, z) => Math.abs(x) > Z.hx + 0.01 || Math.abs(z) > Z.hz + 0.01;
  /* 단계마다 진지 가운데 z·반지름, ⭐ 자리, 부활 자리(빨강 쪽. 파랑은 앞뒤·좌우로 뒤집은 자리) — 벽과 겹치지 않고 걸어 나올 수 있는 곳만 고른다 */
  let snBases = null;
  function snowBase(i) {
    if (!snBases) snBases = SN.ZONE.map((a, j) => {
      const k = Math.sqrt(a), hx = SN.AX * k, hz = SN.AZ * k, f = snField(snCell(0, 3)), free = (x, z, m) => { const c = snCell(x, z); return !snowInWall(x, 0.3, z, m) && c >= 0 && f[c] < 65535; };
      let it = SN.ITEM; if (j) { let bd = 1e9; for (let x = -6; x <= 6; x += 0.5) for (let z = hz - 7; z <= hz - 2; z += 0.5) { const d = Math.hypot(x - SN.ITEM[0] * k, z - SN.ITEM[1] * k); if (d < bd && free(x, z, 1)) { bd = d; it = [x, z]; } } }
      let sp = SN.SPAWN; if (j) { sp = []; const mx = Math.min(hx - 1.4, 12); for (let r = 0; r < 4; r++) for (let x = -mx; x <= mx + 0.01; x += mx / 6) { const z = hz - 1.5 - r * 1.5; if (free(x, z, SN.P_R + 0.2)) sp.push([x, z]); } }
      return { z: SN.FZ * k, r: Math.max(4, SN.BASE_R * k), item: it, spawn: sp };
    });
    return snBases[i];
  }
  /* 눈 벽 [x1, z1, x2, z2, 높이]: 한쪽 구석만 적고 좌우·앞뒤로 뒤집어 대칭으로 만든다(두 팀이 똑같은 맵) */
  const SNOW_WALLS = (function () {
    const out = [], Q = [[5, 4, 9, 5.5, 1.35], [17, 3, 17, 8, 1.8], [11, 9, 15, 9.5, 1.35], [3, 10, 3, 14.5, 1.6], [7, 14, 11, 13, 1.35], [20, 13, 20, 18, 1.8], [13, 17, 17, 18, 1.35], [4.5, 19.5, 9, 20, 1.35], [11, 24, 15.5, 23.5, 1.35], [19, 25, 19, 30, 1.8], [12, 30.5, 12, 35, 1.6],
      [7.6, 31.2, 7.6, 37, 1.8], [2.6, 29.5, 6.2, 29.5, 1.35]];   // 마지막 두 개 = 진지(눈 요새)의 옆 벽·앞 벽. 가운데 5m가 문
    Q.forEach(([a, b, c, d, h]) => out.push([a, b, c, d, h], [-a, b, -c, d, h], [a, -b, c, -d, h], [-a, -b, -c, -d, h]));
    [[-2.5, 7, 2.5, 7, 1.35], [-2.2, 17, 2.2, 17, 1.5], [-3, 24.5, 3, 24.5, 1.35]].forEach(([a, b, c, d, h]) => out.push([a, b, c, d, h], [a, -b, c, -d, h]));
    out.push([-2.5, 0, 2.5, 0, 1.5], [10, 0, 14, 0, 1.35], [-14, 0, -10, 0, 1.35]);
    return out;
  })();
  const SNW = SNOW_WALLS.map((a, i) => { const dx = a[2] - a[0], dz = a[3] - a[1], L = Math.hypot(dx, dz); return { i, ax: a[0], az: a[1], bx: a[2], bz: a[3], h: a[4], dx, dz, len: L, l2: L * L, nx: -dz / L, nz: dx / L,
    minx: Math.min(a[0], a[2]) - SN.WR - 0.5, maxx: Math.max(a[0], a[2]) + SN.WR + 0.5, minz: Math.min(a[1], a[3]) - SN.WR - 0.5, maxz: Math.max(a[1], a[3]) + SN.WR + 0.5 }; });
  // 벽 찾기를 빠르게: 4m 칸마다 그 칸에 걸치는 벽 목록
  const SNG = (function () { const g = {}; SNW.forEach(w => { for (let x = Math.floor(w.minx / 4); x <= Math.floor(w.maxx / 4); x++) for (let z = Math.floor(w.minz / 4); z <= Math.floor(w.maxz / 4); z++) (g[x + ',' + z] = g[x + ',' + z] || []).push(w); }); return g; })();
  const SNE = [];
  const snowNear = (x, z) => SNG[Math.floor(x / 4) + ',' + Math.floor(z / 4)] || SNE;
  function snowWd(w, x, z) { let t = ((x - w.ax) * w.dx + (z - w.az) * w.dz) / w.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = w.ax + w.dx * t - x, pz = w.az + w.dz * t - z; return Math.sqrt(px * px + pz * pz); }
  /* (x, y, z)가 벽 속인가(반지름 r만큼 부풀림). 벽 윗면은 가운데가 높고 가장자리가 낮다(원본과 같음) */
  function snowInWall(x, y, z, r) {
    const L = snowNear(x, z);
    for (let i = 0; i < L.length; i++) { const w = L[i]; if (x < w.minx || x > w.maxx || z < w.minz || z > w.maxz) continue; const d = snowWd(w, x, z); if (d < SN.WR + r) { const k = Math.min(d, SN.WR) / SN.WR; if (y < w.h * (1 - 0.3 * k * k) + r * 0.6) return w; } }
    return null;
  }
  function snowBlocked(ax, ay, az, bx, by, bz) { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), n = Math.max(2, Math.ceil(L / 0.45)); for (let i = 1; i < n; i++) { const t = i / n; if (snowInWall(ax + dx * t, ay + (by - ay) * t, az + dz * t, -0.12)) return true; } return false; }
  function snowWalkClear(ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), n = Math.max(2, Math.ceil(L / 0.5)); for (let i = 1; i <= n; i++) { const t = i / n, x = ax + dx * t, z = az + dz * t; if (Math.abs(x) > SN.AX - 0.6 || Math.abs(z) > SN.AZ - 0.6 || snowInWall(x, 0.3, z, SN.P_R * 0.9)) return false; } return true; }
  function snowCollide(a) {
    for (let it = 0; it < 2; it++) { const L = snowNear(a.x, a.z); for (let i = 0; i < L.length; i++) { const w = L[i]; if (a.x < w.minx || a.x > w.maxx || a.z < w.minz || a.z > w.maxz) continue; let t = ((a.x - w.ax) * w.dx + (a.z - w.az) * w.dz) / w.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      let px = a.x - (w.ax + w.dx * t), pz = a.z - (w.az + w.dz * t), d = Math.sqrt(px * px + pz * pz); const m = SN.WR + SN.P_R; if (d < m) { if (d < 1e-4) { px = w.nx; pz = w.nz; d = 1; } a.x += px / d * (m - d); a.z += pz / d * (m - d); } } }
    const lx = SN.AX - 0.6, lz = SN.AZ - 0.6; if (a.x < -lx) a.x = -lx; if (a.x > lx) a.x = lx; if (a.z < -lz) a.z = -lz; if (a.z > lz) a.z = lz;
  }
  /* 한 걸음 움직이기: 교실 화면의 판정과 폰의 「내 눈사람 바로 움직이기」가 같은 함수를 쓴다(프레임 수가 달라도 같은 결과가 나오게 지수 감쇠) */
  function snowMove(p, mx, mz, spd, dt) { const k = 1 - Math.exp(-12 * dt); p.vx += (mx * spd - p.vx) * k; p.vz += (mz * spd - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; snowCollide(p); }
  /* 유령의 한 걸음: 벽을 통과하고 운동장 밖으로는 못 나간다(폰도 같은 함수) */
  function snowFly(p, mx, mz, dt) { const k = 1 - Math.exp(-6 * dt), lx = SN.AX - 0.3, lz = SN.AZ - 0.3; p.vx += (mx * SN.G_SPD - p.vx) * k; p.vz += (mz * SN.G_SPD - p.vz) * k; p.x = clamp(p.x + p.vx * dt, -lx, lx); p.z = clamp(p.z + p.vz * dt, -lz, lz); }
  /* 포물선 풀기: s에서 t로 빠르기 v. 낮은 길(hi=false) / 높은 길(벽 너머) */
  function snowSolve(sx, sy, sz, tx, ty, tz, v, hi) {
    const dx = tx - sx, dz = tz - sz, d = Math.hypot(dx, dz), h = ty - sy, v2 = v * v, G = SN.G, disc = v2 * v2 - G * (G * d * d + 2 * h * v2); if (disc < 0 || d < 0.01) return null;
    const r = Math.sqrt(disc), th = Math.atan((v2 + (hi ? r : -r)) / (G * d)), vh = v * Math.cos(th); return { vx: dx / d * vh, vz: dz / d * vh, vy: v * Math.sin(th), T: d / vh };
  }
  function snowArcClear(sx, sy, sz, s, skipEnd) { const dt = 0.04, n = Math.ceil(s.T / dt) - (skipEnd || 2); for (let i = 1; i <= n; i++) { const t = i * dt, y = sy + s.vy * t - 0.5 * SN.G * t * t; if (y < 0.05 || snowInWall(sx + s.vx * t, y, sz + s.vz * t, SN.BALL_R * 0.6)) return false; } return true; }
  /* 지금 던지면 나갈 눈덩이(자동 조준 포함). 폰의 궤도 점선과 교실 화면의 판정이 같이 쓴다. tg = 조준 대상 {x, z, vx, vz, crouch, sz(크기)} 또는 null */
  function snowPlan(p, c, pitch, tg, lead, lobE) {
    const v = SN.V_MIN + (SN.V_MAX - SN.V_MIN) * c, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const sx = p.x + fx * 0.35 + rx * 0.28, sy = 1.62, sz = p.z + fz * 0.35 + rz * 0.28; let s = null, lob = false;
    if (tg) {
      const ty = (tg.crouch ? 0.72 : 1.15) * (tg.sz || 1); let tt = 0, px = tg.x, pz = tg.z;
      for (let k = 0; k < 2; k++) { px = tg.x + (tg.vx || 0) * tt * lead; pz = tg.z + (tg.vz || 0) * tt * lead; s = snowSolve(sx, sy, sz, px, ty, pz, v, false); if (!s) break; tt = s.T; }
      if (s && !snowArcClear(sx, sy, sz, s, 3)) { const s2 = snowSolve(sx, sy, sz, px + (lobE ? lobE[0] : 0), ty, pz + (lobE ? lobE[1] : 0), v, true); s = s2 && snowArcClear(sx, sy, sz, s2, 3) ? s2 : null; lob = !!s; }
    }
    const ok = !!s;
    if (!s) { const el = pitch + SN.ELEV_BIAS, ch = Math.cos(el); s = { vx: fx * v * ch, vz: fz * v * ch, vy: v * Math.sin(el) }; }
    return { sx, sy, sz, vx: s.vx, vy: s.vy, vz: s.vz, ok, lob };
  }
  /* 자동 조준 대상 고르기(원본 findLock): list = [{x, z, crouch, sz, k}] 상대 팀. 화면 가운데에 가깝고 가까운 친구, 벽 뒤는 24m 안만. 돌려주는 값 {k, vis} 또는 null */
  function snowLock(p, list, lockDeg, cur) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), D = 180 / Math.PI; let best = null, bv = 1e9;
    for (let i = 0; i < list.length; i++) {
      const T = list[i], dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz); if (d > SN.LOCK_DIST || d < 0.5) continue;
      const c = (dx * fx + dz * fz) / d; if (c < 0.5) continue; const ang = Math.acos(Math.min(1, c)) * D, keep = cur != null && T.k === cur;
      if (ang > (keep ? lockDeg * 1.8 + 12 : lockDeg + Math.atan(1.3 / d) * D)) continue;
      const ey = p.crouch ? 1.0 : 1.6, h = (T.crouch ? SN.H_CROUCH : SN.H_STAND) * (T.sz || 1), vis = !snowBlocked(p.x, ey, p.z, T.x, h - 0.12, T.z) || !snowBlocked(p.x, ey, p.z, T.x, h * 0.6, T.z);
      if (!vis && d > SN.LOB_DIST) continue; const sc = ang + d * 0.15 + (vis ? 0 : 4) - (keep ? 6 : 0); if (sc < bv) { bv = sc; best = { k: T.k, vis }; }
    }
    return best;
  }
  function snowHit(x, y, z, r, a) {   // 눈덩이(반지름 r)가 눈사람 a에 맞았나. 유령이 키운 친구(a.sz)는 맞는 범위도 그만큼 크다. 머리 위쪽은 둥글게
    const k = a.sz || 1, h = (a.crouch ? SN.H_CROUCH : SN.H_STAND) * k, R = SN.P_R * 0.85 * k + r, e = 0.25 * k; if (y < -r || y > h + r * 0.5) return false;
    const dx = x - a.x, dz = z - a.z, d2 = dx * dx + dz * dz; if (d2 > R * R) return false;
    if (y > h - e) { const hy = y - (h - e); if (d2 + hy * hy * 2.2 > R * R) return false; } return true;
  }
  /* 가상 참가자 길 찾기: 1m 칸 지도에서 목적지까지의 걸음 수를 미리 채워 두고(목적지 칸마다 한 번), 걸음 수가 줄어드는 쪽으로 간다 */
  const SNGW = 48, SNGH = 80; let snWalk = null, snFields = {}, snFieldN = 0;
  function snGrid() {
    if (snWalk) return snWalk; snWalk = new Uint8Array(SNGW * SNGH);
    for (let cz = 0; cz < SNGH; cz++) for (let cx = 0; cx < SNGW; cx++) { const x = cx - 23.5, z = cz - 39.5; snWalk[cz * SNGW + cx] = Math.abs(x) < SN.AX - 0.7 && Math.abs(z) < SN.AZ - 0.7 && !snowInWall(x, 0.3, z, SN.P_R + 0.1) ? 1 : 0; }
    return snWalk;
  }
  function snCell(x, z) {   // (x, z)에서 가장 가까운 걸을 수 있는 칸
    const W = snGrid(), cx = clamp(Math.floor(x + 24), 0, SNGW - 1), cz = clamp(Math.floor(z + 40), 0, SNGH - 1); if (W[cz * SNGW + cx]) return cz * SNGW + cx;
    let best = -1, bd = 1e9;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const ax = cx + dx, az = cz + dz; if (ax < 0 || az < 0 || ax >= SNGW || az >= SNGH || !W[az * SNGW + ax]) continue; const d = (ax - 23.5 - x) * (ax - 23.5 - x) + (az - 39.5 - z) * (az - 39.5 - z); if (d < bd) { bd = d; best = az * SNGW + ax; } }
    return best;
  }
  const SN8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function snField(goal) {
    let f = snFields[goal]; if (f) return f;
    if (snFieldN++ > 500) { snFields = {}; snFieldN = 0; }
    const W = snGrid(), q = new Int16Array(SNGW * SNGH); f = new Uint16Array(SNGW * SNGH).fill(65535); let h = 0, t = 0; f[goal] = 0; q[t++] = goal;
    while (h < t) {
      const c = q[h++], cx = c % SNGW, cz = (c / SNGW) | 0, d = f[c] + 1;
      for (let k = 0; k < 8; k++) { const ax = cx + SN8[k][0], az = cz + SN8[k][1]; if (ax < 0 || az < 0 || ax >= SNGW || az >= SNGH) continue; const n = az * SNGW + ax; if (!W[n] || f[n] <= d) continue; if (k > 3 && (!W[cz * SNGW + ax] || !W[az * SNGW + cx])) continue; f[n] = d; q[t++] = n; }
    }
    return (snFields[goal] = f);
  }
  function snowStep(x, z, gx, gz) {   // 지금 자리에서 목적지 쪽으로 다음에 갈 점 [x, z]
    const goal = snCell(gx, gz), cur = snCell(x, z); if (goal < 0 || cur < 0) return [gx, gz];
    const f = snField(goal); let c = cur, out = [(cur % SNGW) - 23.5, ((cur / SNGW) | 0) - 39.5];
    for (let s = 0; s < 6; s++) {
      const cx = c % SNGW, cz = (c / SNGW) | 0; let best = -1, bd = f[c];
      for (let k = 0; k < 8; k++) { const ax = cx + SN8[k][0], az = cz + SN8[k][1]; if (ax < 0 || az < 0 || ax >= SNGW || az >= SNGH) continue; const n = az * SNGW + ax; if (f[n] < bd && !(k > 3 && (f[cz * SNGW + ax] === 65535 || f[az * SNGW + cx] === 65535))) { bd = f[n]; best = n; } }
      if (best < 0) break; c = best; const px = (c % SNGW) - 23.5, pz = ((c / SNGW) | 0) - 39.5;
      if (s > 0 && !snowWalkClear(x, z, px, pz)) break; out = [px, pz];
    }
    return c === goal && snowWalkClear(x, z, gx, gz) ? [gx, gz] : out;
  }
  /* 눈덩이가 나이 t(초)일 때 있는 곳. 폰도 같은 식으로 그려서 교실 화면과 똑같은 길을 난다 */
  function snowBallAt(b, t, o) { o = o || {}; o.x = b.x0 + b.vx * t; o.y = b.y0 + b.vy * t - 0.5 * SN.G * t * t; o.z = b.z0 + b.vz * t; return o; }
  function snowBallDead(b, x, y, z) { return y < b.r * 0.5 || !!snowInWall(x, y, z, b.r * 0.6) || ((Math.abs(x) > SN.AX + 1.2 || Math.abs(z) > SN.AZ + 1.2) && y < 2.4); }
  // 줄여 보내기: 2글자(0~1295)에 자리·빠르기를 담는다
  const snQ = (v, R) => clamp(Math.round((v + R) / (2 * R) * 1295), 0, 1295), snD = (n, R) => n / 1295 * 2 * R - R;
  const snE2 = n => { n = clamp(n | 0, 0, 1295); return (n < 36 ? '0' : '') + n.toString(36); }, snE3 = n => { const s = (((n | 0) % 46656 + 46656) % 46656).toString(36); return s.length < 3 ? ('00' + s).slice(-3) : s; };
  const snRound = (v, R) => snD(snQ(v, R), R);
  class Snow {
    constructor(pids, opts) {
      opts = opts || {};
      this.lv = LV(opts.lv); this.r = rng(opts.seed || Date.now());
      this.dur = opts.dur || SN.DUR; this.left = this.dur; this.t = 0;
      this.lock = [0, 13, 10, 7.5][this.lv]; this.Z = snowZone(0, this.dur); this.told = 0;
      this.qa = (opts.quiz || []).map(q => (typeof q === 'number' ? q : q.ans));   // 퀴즈 정답 자리(문제 번호 순서대로)
      this.p = {}; this.pids = []; this.ev = []; this.ph = 'idle'; this.ixV = ((opts.seed || 0) % 997) * 100; this.netN = 0;   // ixV: 판마다 다른 번호에서 시작(전 판의 id 목록과 섞이지 않게)
      this.sc = [0, 0]; this.hits = [0, 0]; this.qw = {}; this.wipe = null; this.dblOn = 0;   // sc = 팀 킬 수 · qw = 문제별 틀린 수 · wipe = 모두 유령이 된 팀과 남은 초
      this.B = []; this.bid = 0; this.it = [SN.BIG_FROM, SN.BIG_FROM];   // 큰 눈덩이가 나올 때까지 남은 시간(0 이하 = 놓여 있음)
      this.elog = []; this.eseq = 0;
      const tm = opts.teams || {}, order = pids.slice();
      for (let i = order.length - 1; i > 0; i--) { const j = (this.r() * (i + 1)) | 0, x = order[i]; order[i] = order[j]; order[j] = x; }
      order.forEach(id => this.add(id, tm[id]));
    }
    count(tm, out) { let n = 0; for (const id of this.pids) { const q = this.p[id]; if (q.tm === tm && !q.gone && (out == null || q.out === out)) n++; } return n; }
    /* 방에서 나간(내보낸) 친구: 맞지도 막지도 붙지도 않게 운동장에서 뺀다 */
    leave(id) { const p = this.p[id]; if (!p || p.gone) return; p.gone = 1; p.big = 0; p.gl = 0; p.sz = 1; p.gt = null; p.gp = 0; p.vx = p.vz = 0; }
    gauss() { return (this.r() + this.r() + this.r() - 1.5) * 1.15; }
    add(id, tm) {   // 팀을 안 정해 주면 사람이 적은 쪽으로(인원 차 1명 이내)
      if (this.p[id]) return;
      if (tm !== 0 && tm !== 1) { const a = this.count(0), b = this.count(1); tm = a < b ? 0 : b < a ? 1 : (this.r() < 0.5 ? 0 : 1); }
      const p = { tm, x: 0, z: 0, vx: 0, vz: 0, yaw: 0, hp: SN.HP, ammo: SN.AMMO_MAX, rel: 0, still: 0, crouch: 0, cd: 0, hit: 0, inv: 0, big: 0, aim: 0, tn: null, ai: null,
        out: 0, rv: 0, oz: 0,                                               // out 0 싸우는 중 · 1 퀴즈 푸는 중 · 2 유령 / rv 쓴 부활 수 / oz 안전 구역 밖에 있은 초
        qn: 0, qi: -1, qk: (this.r() * 1296) | 0, lk: 0, dq: [], nq: 0,       // 퀴즈: 맞힌 수 · 지금 문제 번호 · 몇 번째로 받은 문제 · 쉬는 시간 · 남은 문제 묶음 · 이번 판에 맞힌 수
        gt: null, gp: 0, gc: {}, at: 0,                                      // 유령: 붙은 상대 · 붙어 있은 초 · 쿨타임(친구 id → 끝나는 시각) / at = 지금 유령이 붙어 있나(당하는 쪽)
        gl: 0, gs: 0, sz: 1,                                                 // 커진 단계(0~2) · 원래 크기로 돌아갈 때까지 남은 초 · 크기
        nk: 0, nh: 0, nm: 0, nt: 0, ng: 0 };                                 // 킬 · 맞힌 수 · 탈락 · 던진 수 · 유령으로 키운 수
      this.p[id] = p; this.pids.push(id); this.ixV++; this.place(p);
    }
    place(p) {   // 우리 팀 쪽 끝 + 안전 구역 안의 빈자리(다른 친구와 가장 먼 곳)에 세운다. 곧 줄어들 때(10초 전부터)는 다음 구역 안으로
      const s = p.tm ? -1 : 1, L = snowBase(this.Z.to).spawn; let best = 0, bd = -1;
      for (let k = 0; k < L.length; k++) { const x = L[k][0] * s, z = L[k][1] * s; let d = 400; for (const id of this.pids) { const q = this.p[id]; if (q !== p && !q.out && !q.gone) d = Math.min(d, (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z)); } d += this.r() * 0.3; if (d > bd) { bd = d; best = k; } }
      p.x = L[best][0] * s; p.z = L[best][1] * s; p.vx = p.vz = 0; p.yaw = p.tm ? Math.PI : 0; p.oz = 0; if (p.ai) p.ai.yaw = p.yaw;
    }
    start() { this.ph = 'play'; }
    inBase(p) { const b = snowBase(this.Z.to); return Math.hypot(p.x, p.z - b.z * (p.tm ? -1 : 1)) < b.r; }
    log(k, a, b, c, n) { this.elog.push([++this.eseq, k, a, b, c | 0, n | 0, this.t]); }
    step(dt, inputs) {
      if (this.ph !== 'play') return;
      this.t += dt; this.left -= dt;
      const Z = this.Z = snowZone(this.t, this.dur);
      if (Z.to > this.told) { this.told = Z.to; this.ev.push({ t: 'warn', n: Z.to }); }   // 눈보라 10초 전
      for (const id of this.pids) this.stepP(id, this.p[id], inputs[id] || SNE, dt);
      this.stepBalls(); this.stepGhosts(dt); this.stepItems(dt);
      if (this.dbl() && !this.dblOn) { this.dblOn = 1; this.ev.push({ t: 'double' }); }
      this.stepWipe(dt); if (this.ph !== 'play') return;
      while (this.elog.length && this.t - this.elog[0][6] > 1.5) this.elog.shift();
      if (this.left <= 0) { this.left = 0; this.ph = 'done'; this.ev.push({ t: 'end' }); }
    }
    dbl() { return this.dur >= 180 && this.left <= SN.DBL; }   // 마지막 1분 킬 2배(3분 이상 판만)
    /* 한 팀이 모두 유령이 되면 10초 뒤 판을 끝낸다 */
    stepWipe(dt) {
      let w = -1; for (let tm = 0; tm < 2; tm++) { const n = this.count(tm); if (n > 0 && this.count(tm, 2) === n) { w = w < 0 ? tm : 2; } }
      if (w < 0) { this.wipe = null; return; }
      if (!this.wipe) { this.wipe = { tm: w, left: SN.WIPE }; this.ev.push({ t: 'wipe', tm: w }); }
      this.wipe.left -= dt; if (this.wipe.left <= 0) { this.wipe.left = 0; this.ph = 'done'; this.ev.push({ t: 'end', wipe: w }); }
    }
    stepP(id, p, raw, dt) {
      if (p.gone) return;
      if (p.tn == null && raw.n != null) p.tn = raw.n;   // 처음 본 번호로는 던지지 않는다(전 게임의 번호일 수 있음)
      if (p.out === 1) { if (raw.n != null) p.tn = raw.n; this.stepQuiz(id, p, raw, dt); return; }
      p.cd = Math.max(0, p.cd - dt); p.hit = Math.max(0, p.hit - dt); p.inv = Math.max(0, p.inv - dt);
      let mx = +raw.x || 0, mz = +raw.y || 0, ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; } if (ml < 0.15) { mx = mz = ml = 0; }
      if (p.ai) p.yaw = p.ai.yaw; else if (raw.w != null) p.yaw = (+raw.w || 0) * SN.YAWK; else if (ml > 0) p.yaw = Math.atan2(-mx, -mz);
      if (p.out === 2) { if (raw.n != null) p.tn = raw.n; snowFly(p, mx, mz, dt); return; }   // 유령: 떠다니기만 한다
      p.aim = raw.h ? 1 : 0;
      snowMove(p, mx, mz, p.aim ? SN.P_AIM_SPD : SN.P_SPD, dt);
      if (raw.n != null && raw.n !== p.tn) { p.tn = raw.n; this.throwBy(id, p, clamp((+raw.c || 0) / 9, 0, 1), clamp((+raw.e || 0) / 100, -0.6, 0.6), raw.g); }
      // 가만히 있으면 쪼그려 앉아 눈을 줍는다
      if (ml > 0 || p.aim || p.cd > 0) { p.still = 0; p.crouch = 0; p.rel = 0; }
      else { p.still += dt; if (p.still > SN.CROUCH_DELAY) { p.crouch = 1; if (p.ammo < SN.AMMO_MAX) { p.rel += dt; const need = this.inBase(p) ? SN.RELOAD_BASE : SN.RELOAD; if (p.rel >= need) { p.rel -= need; p.ammo++; } } else p.rel = 0; } }
      // 눈보라: 안전 구역 밖에서 이어서 5초 넘게 있으면 탈락(킬 없음)
      if (snowOut(this.Z, p.x, p.z)) { p.oz += dt; if (p.oz > SN.ZONE_OUT) this.knock(id, this.pids.indexOf(id), p, null); } else p.oz = 0;
    }
    /* ── 퀴즈 부활 ── */
    nextQ(p) {   // 다음 문제: 이번 판에 맞힌 문제는 다시 안 나온다. 다 쓰면 다시 섞는다(바로 앞 문제가 이어서 나오지 않게)
      const N = this.qa.length; if (!p.dq.length) { const d = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = (this.r() * (i + 1)) | 0, x = d[i]; d[i] = d[j]; d[j] = x; } if (N > 1 && d[N - 1] === p.qi) d.unshift(d.pop()); p.dq = d; }
      p.qi = p.dq.pop(); p.qk = (p.qk + 1) % 1296;
    }
    stepQuiz(id, p, raw, dt) {
      if (p.lk > 0) { p.lk -= dt; if (p.lk > 1e-6) return; p.lk = 0; if (!this.qa.length) { this.respawn(id, p); return; } this.nextQ(p); }   // 틀리면 3초 쉬고 다음 문제
      const z = raw.z; if (z && !p.ai) this.answer(id, z[0], z[1], z[2]);
    }
    /* 답 하나 채점: k = 몇 번째로 받은 문제, qi = 문제 번호, a = 고른 답. 쉬는 중이거나 지금 문제가 아니면 받지 않는다(null) */
    answer(id, k, qi, a) {
      const p = this.p[id]; if (!p || p.out !== 1 || p.gone || p.lk > 0 || k !== p.qk || qi !== p.qi || a == null) return null;
      const ok = (a | 0) === this.qa[qi]; this.ev.push({ t: 'quiz', id, ok });
      if (!ok) { this.qw[qi] = (this.qw[qi] || 0) + 1; p.dq.unshift(qi); p.lk = SN.QUIZ_WAIT; return false; }   // 틀린 문제는 맨 뒤로(나중에 다시 나올 수 있음)
      p.qn++; p.nq++; if (p.qn >= SN.QUIZ_N) this.respawn(id, p); else this.nextQ(p); return true;
    }
    throwBy(id, p, c, pitch, g) {
      if (p.out || p.ammo <= 0 || p.cd > 0) return false;
      let tg = null; const q = g != null && g >= 0 ? this.p[this.pids[g | 0]] : null;
      if (q && q.tm !== p.tm && !q.out && !q.gone) {   // 조준 대상은 정말 앞쪽에 있을 때만 믿는다
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.5 && d < SN.LOCK_DIST + 4 && (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d > Math.cos((this.lock * 1.8 + 22) * Math.PI / 180)) tg = q;
      }
      this.spawn(id, p, snowPlan(p, c, pitch, tg, 0.6, tg ? [this.gauss() * 0.4, this.gauss() * 0.4] : null)); return true;
    }
    spawn(id, p, s) {
      const big = !!p.big; p.big = 0; p.ammo--; p.cd = SN.THROW_CD; p.nt++; p.still = 0; p.crouch = 0;
      // 폰에 보내는 값(2글자)과 똑같이 맞춰 둔다 → 교실 화면과 폰의 눈덩이가 같은 길을 난다
      const b = { n: ++this.bid, own: id, tm: p.tm, x0: snRound(s.sx, SN.XR), y0: s.sy, z0: snRound(s.sz, SN.ZR), vx: snRound(s.vx, SN.VR), vy: snRound(s.vy, SN.VR), vz: snRound(s.vz, SN.VR), t0: Math.round(this.t * 50) / 50, r: big ? SN.BIG_R : SN.BALL_R, big, age: 0, sq: (p.tn | 0) & 1023, sent: 0 };
      this.B.push(b); this.ev.push({ t: 'throw', id, big }); return b;
    }
    stepBalls() {
      const o = {};
      for (let k = this.B.length - 1; k >= 0; k--) {
        const b = this.B[k], a0 = b.age, a1 = Math.max(a0, this.t - b.t0), sp = Math.hypot(b.vx, b.vz) + Math.abs(b.vy - SN.G * a1), n = Math.max(1, Math.ceil(sp * (a1 - a0) / 0.3)); let dead = a1 > 6;
        for (let i = 1; i <= n && !dead; i++) { snowBallAt(b, a0 + (a1 - a0) * i / n, o); dead = this.ballAt(b, o.x, o.y, o.z); }
        b.age = a1; if (dead) this.B.splice(k, 1);
      }
    }
    ballAt(b, x, y, z) {
      for (let i = 0; i < this.pids.length; i++) {   // 같은 팀·탈락한 친구·유령은 그냥 지나간다
        const id = this.pids[i], q = this.p[id]; if (q.tm === b.tm || q.out || q.gone) continue;
        if (snowHit(x, y, z, b.r, q)) { this.damage(id, i, q, b); if (b.big) this.splash(b, x, z, id); return true; }
      }
      if (snowBallDead(b, x, y, z)) { if (b.big) { this.splash(b, x, z, null); this.log('B', 0, 0, 0, b.n); } return true; }
      return false;
    }
    damage(id, vi, q, b) {
      const si = this.pids.indexOf(b.own), sh = this.p[b.own];
      if (q.inv > 0 || q.hit > 0) { this.log('k', vi + 1, si + 1, 0, b.n); return; }   // 방금 부활했거나 방금 맞음: 막힘
      q.hp--; q.hit = SN.IFRAME; if (sh) sh.nh++; this.hits[b.tm]++;
      this.ev.push({ t: 'hit', id: b.own, to: id, big: b.big, hp: q.hp, x: q.x, z: q.z });
      this.log('h', vi + 1, si + 1, q.hp + (b.big ? 10 : 0), b.n);
      if (q.hp <= 0) this.knock(id, vi, q, b);
    }
    splash(b, x, z, skip) {
      for (let i = 0; i < this.pids.length; i++) { const id = this.pids[i], q = this.p[id]; if (id === skip || q.tm === b.tm || q.out || q.gone) continue; if ((q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < SN.BIG_SPLASH * SN.BIG_SPLASH) this.damage(id, i, q, b); }
    }
    /* 탈락. b = 마지막 눈덩이(있으면 그 팀에 킬 +1), 눈보라로 탈락하면 null(킬 없음). 부활을 다 썼으면 유령이 된다 */
    knock(id, vi, q, b) {
      const gh = q.rv >= SN.LIVES, pt = b ? (this.dbl() ? 2 : 1) : 0; let si = -1;
      if (b) { this.sc[b.tm] += pt; si = this.pids.indexOf(b.own); const s = this.p[b.own]; if (s) s.nk++; }
      q.hp = 0; q.nm++; q.crouch = 0; q.vx = q.vz = 0; q.big = 0; q.aim = 0; q.inv = 0; q.oz = 0; q.gl = 0; q.gs = 0; q.sz = 1; q.at = 0;
      if (gh) { q.out = 2; q.gt = null; q.gp = 0; } else { q.out = 1; q.qn = 0; q.lk = 0; if (this.qa.length) this.nextQ(q); else q.lk = 10; }   // (퀴즈 파일을 못 읽었으면 10초 뒤 부활)
      if (q.ai) q.ai.qk = null;
      this.ev.push({ t: 'out', id, by: b ? b.own : null, tm: b ? b.tm : null, gh, pt }); this.log('m', vi + 1, si + 1, gh ? 1 : 0, 0);
    }
    respawn(id, p) { p.out = 0; p.rv++; p.hp = SN.HP; p.ammo = Math.max(p.ammo, SN.AMMO_RE); p.inv = SN.SPAWN_INV; p.hit = 0; p.cd = 0; p.still = 0; p.rel = 0; this.place(p); this.ev.push({ t: 'spawn', id }); this.log('s', this.pids.indexOf(id) + 1, 0, 0, 0); }
    /* ── 유령: 상대 몸에 이어서 5초 붙으면 1단계 키운다 ── */
    canGrip(g, qid) { const q = this.p[qid]; return !!q && q.tm !== g.tm && !q.out && !q.gone && !(q.inv > 0) && !(g.gc[qid] > this.t); }
    stepGhosts(dt) {
      for (const id of this.pids) this.p[id].at = 0;
      for (let i = 0; i < this.pids.length; i++) {
        const g = this.p[this.pids[i]]; if (g.out !== 2 || g.gone) continue;
        const far = q => Math.hypot(q.x - g.x, q.z - g.z) - SN.P_R * (q.sz - 1);
        if (g.gt != null && (!this.canGrip(g, g.gt) || far(this.p[g.gt]) > SN.G_OFF)) { g.gt = null; g.gp = 0; }   // 떨어지면 처음부터 다시
        if (g.gt == null) { let bd = SN.G_TOUCH; for (const qid of this.pids) { const q = this.p[qid]; if (q.tm === g.tm || q.out) continue; const d = far(q); if (d < bd && this.canGrip(g, qid)) { bd = d; g.gt = qid; } } g.gp = 0; }
        if (g.gt == null) continue;
        const q = this.p[g.gt]; q.at = 1; g.gp += dt;
        if (g.gp >= SN.G_TIME - 1e-6) {
          const up = q.gl < 2 ? 1 : 0; if (up) { q.gl++; q.sz = SN.SIZE[q.gl]; g.ng++; } q.gs = SN.G_HOLD;
          g.gc[g.gt] = this.t + SN.G_CD; this.ev.push({ t: 'grow', id: this.pids[i], to: g.gt, lv: q.gl, up }); this.log('u', this.pids.indexOf(g.gt) + 1, i + 1, q.gl, up); g.gt = null; g.gp = 0;
        }
      }
      for (const id of this.pids) { const q = this.p[id]; if (!q.gl) continue; if (q.at) q.gs = SN.G_HOLD; else { q.gs -= dt; if (q.gs <= 1e-6) { q.gl = 0; q.gs = 0; q.sz = 1; } } }   // 유령이 떨어진 뒤 10초
    }
    stepItems(dt) {   // ⭐ 큰 눈덩이: 지는 팀 진지에는 두 배 자주. 진지와 함께 안전 구역 안으로 옮겨진다
      const I = snowBase(this.Z.to).item;
      for (let tm = 0; tm < 2; tm++) {
        const s = tm ? -1 : 1, x = I[0] * s, z = I[1] * s;
        if (this.it[tm] > 0) { const d = this.sc[tm] - this.sc[1 - tm]; this.it[tm] -= dt * (d < 0 ? 2 : d > 0 ? 2 / 3 : 1); if (this.it[tm] <= 0) { this.it[tm] = 0; this.ev.push({ t: 'big', tm }); } continue; }
        for (let i = 0; i < this.pids.length; i++) { const id = this.pids[i], q = this.p[id]; if (q.tm !== tm || q.out || q.gone || q.big || Math.hypot(q.x - x, q.z - z) > SN.BIG_PICK) continue; q.big = 1; if (q.ammo < 1) q.ammo = 1; this.it[tm] = SN.BIG_EVERY; this.ev.push({ t: 'bigpick', id }); this.log('g', i + 1, tm, 0, 0); break; }
      }
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    badQ(n) { return Object.keys(this.qw).map(k => ({ i: +k, n: this.qw[k] })).sort((a, b) => b.n - a.n).slice(0, n || 3); }   // 가장 많이 틀린 문제
    winner() { const s = this.sc, h = this.hits; return s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : h[0] > h[1] ? 0 : h[1] > h[0] ? 1 : -1; }   // 킬 → 같으면 맞힌 횟수 → 그래도 같으면 무승부(-1)
    ranking() { return rankBy(this.pids.map(id => { const q = this.p[id]; return { id, tm: q.tm, kills: q.nk, hits: q.nh, outs: q.nm, grow: q.ng, rv: q.rv, quiz: q.nq, v: q.nk * 1000 + q.nh }; }), o => o.v, true); }
    /* 상태 비트: 1 쪼그림 · 2 퀴즈 푸는 중 · 4 유령 · 8 부활 직후 · 16 큰 눈덩이 · 32 나감.  보낼 때는 글자 하나(싸우는 중 = 쪼그림 + 무적×2 + ⭐×4 + 커진 단계×8, 퀴즈 24, 유령 25, 나감 26) */
    flags(q) { return q.gone ? 34 : q.out === 1 ? 2 : q.out === 2 ? 4 : (q.crouch ? 1 : 0) | (q.inv > 0 ? 8 : 0) | (q.big ? 16 : 0); }
    common() { return { t: +this.t.toFixed(2), sc: this.sc.slice(), dur: this.dur, left: Math.max(0, +this.left.toFixed(1)), ph: this.ph, x2: this.dbl() ? 1 : 0, wp: this.wipe ? [this.wipe.tm, Math.ceil(this.wipe.left)] : null, it: [this.it[0] <= 0 ? 1 : 0, this.it[1] <= 0 ? 1 : 0] }; }
    /* 교실 화면이 그릴 때 쓰는 상태(줄이지 않음). 폰이 풀어 쓴 모양(unpackSnow)과 같다 */
    snap() {
      const p = {}, Q = {}, G = {}, K = {}, O = {};
      for (const id of this.pids) {
        const q = this.p[id]; p[id] = [q.x, q.z, q.yaw, this.flags(q), q.hp, q.ammo, q.tm, q.gl, q.rv]; if (q.gone) continue;
        if (q.out === 1) Q[id] = { i: q.qi, k: q.qk, n: q.qn, w: q.lk }; else if (q.out === 2) { if (q.gt != null) G[id] = { v: q.gt, k: q.gp / SN.G_TIME }; for (const v in q.gc) if (q.gc[v] > this.t) (K[id] = K[id] || {})[v] = q.gc[v]; } else if (q.oz > 0) O[id] = SN.ZONE_OUT - q.oz;
      }
      return Object.assign({ p, Q, G, K, O, ix: this.pids.join(','), B: this.B.slice(), full: 1, es: this.eseq, hits: this.hits.slice(), win: this.ph === 'done' ? this.winner() : null,
        E: this.elog.map(e => ({ q: e[0], k: e[1], a: 'hkmsgu'.indexOf(e[1]) >= 0 ? this.pids[e[2] - 1] : e[2], b: 'hkmu'.indexOf(e[1]) >= 0 ? this.pids[e[3] - 1] || null : e[3], c: e[4], n: e[5] })) }, this.common());
    }
    netSnap() {
      this.netN++; const ix = id => snE2(this.pids.indexOf(id) + 1);
      let pp = '', rv = '', qz = '', gh = '', oz = '', gc = ''; const slow = this.sentIx !== this.ixV || this.netN % 16 === 0;
      for (let i = 0; i < this.pids.length; i++) {
        const q = this.p[this.pids[i]], me = snE2(i + 1); rv += q.rv;
        pp += snE2(snQ(q.x, SN.XR)) + snE2(snQ(q.z, SN.ZR)) + C36(Math.round((((q.yaw % 6.2832) + 6.2832) % 6.2832) / 6.2832 * 36) % 36) + C36(q.gone ? 26 : q.out ? 23 + q.out : (q.crouch ? 1 : 0) + (q.inv > 0 ? 2 : 0) + (q.big ? 4 : 0) + q.gl * 8) + C36(q.hp * 6 + q.ammo);
        if (q.gone) continue;
        if (q.out === 1) qz += me + snE2(q.qi) + snE2(q.qk) + C36(q.qn) + C36(Math.min(35, Math.ceil(q.lk * (q.lk > 3.5 ? 1 : 10))));   // 퀴즈: 누가 · 문제 번호 · 몇 번째 · 맞힌 수 · 쉬는 시간(0.1초)
        else if (q.out === 2) { if (q.gt != null) gh += me + ix(q.gt) + C36(Math.min(35, Math.floor(q.gp / SN.G_TIME * 35))); if (slow) for (const v in q.gc) if (q.gc[v] > this.t) gc += me + ix(v) + C36(Math.ceil(q.gc[v] - this.t)); }   // 유령: 누가 · 누구에게 · 게이지 / 쿨타임은 2초에 한 번
        else if (q.oz > 0) oz += me + C36(clamp(Math.ceil((SN.ZONE_OUT - q.oz) * 7), 0, 35));   // 눈보라 속: 누가 · 남은 시간
      }
      let nb = '', al = '';
      for (const b of this.B) {   // 눈덩이: 처음 3번만 출발 값을 다 보내고, 그 뒤에는 날고 있는 번호만
        al += snE3(b.n);
        if (b.sent < 3) { b.sent++; nb += snE3(b.n) + ix(b.own) + snE2(snQ(b.x0, SN.XR)) + snE2(snQ(b.z0, SN.ZR)) + snE2(snQ(b.vx, SN.VR)) + snE2(snQ(b.vy, SN.VR)) + snE2(snQ(b.vz, SN.VR)) + snE3(Math.round(b.t0 * 50)) + C36((b.big ? 1 : 0) | (b.tm ? 2 : 0)) + snE2(b.sq); }
      }
      let e = ''; for (const v of this.elog) e += snE3(v[0]) + v[1] + snE2(v[2]) + snE2(v[3]) + C36(v[4]) + snE3(v[5]);
      const c = this.common(), o = { pp, rv, iv: this.ixV, t: c.t, sc: c.sc, ph: c.ph, it: c.it[0] + '' + c.it[1], al, es: this.eseq };
      if (nb) o.nb = nb; if (e) o.e = e; if (qz) o.qz = qz; if (gh) o.gh = gh; if (oz) o.oz = oz;
      if (slow) { this.sentIx = this.ixV; o.ix = this.pids.join(','); o.tm = this.pids.map(id => this.p[id].tm).join(''); o.dur = this.dur; o.hits = this.hits.slice(); o.gc = gc || '-'; }
      return o;
    }
    /* ── 가상 참가자: 가까운 상대에게 던지기 · 눈이 떨어지면 쪼그려 줍기 · 안전 구역 안에 있기 · 유령이 붙으면 도망 · 탈락하면 퀴즈 · 유령이 되면 상대 쫓기 ── */
    botInput(id, dt) {
      const p = this.p[id]; if (!p) return { x: 0, y: 0 };
      const a = p.ai || (p.ai = { yaw: p.yaw, role: [0, 0, 1, 2, 0, 1, 2, 0][this.count(p.tm) + this.pids.indexOf(id) & 7], t: this.r() * 0.3, mx: 0, mz: 0, th: 1 + this.r() * 2, side: this.r() < 0.5 ? -1 : 1, rest: 0, px: null, pz: 0, qk: null, qt: 0 });
      if (p.gone || this.ph !== 'play') { a.mx = a.mz = 0; a.px = null; return { x: 0, y: 0 }; }
      if (p.out === 1) {   // 퀴즈: 2~6초 생각하고 넷에 셋쯤 맞힌다
        a.mx = a.mz = 0; a.px = null; a.rest = 0; if (p.lk > 0 || !this.qa.length) return { x: 0, y: 0 };
        if (a.qk !== p.qk) { a.qk = p.qk; a.qt = 2 + this.r() * 4; } a.qt -= dt; if (a.qt <= 0) { a.qk = null; this.answer(id, p.qk, p.qi, this.r() < 0.75 ? this.qa[p.qi] : (this.qa[p.qi] + 1) % 2); } return { x: 0, y: 0 };
      }
      a.t -= dt; a.th -= dt;
      if (a.t <= 0) { a.t = 0.2 + this.r() * 0.1; if (p.out === 2) this.ghostThink(p, a); else this.botThink(id, p, a); }
      return { x: a.mx, y: a.mz };
    }
    ghostThink(p, a) {   // 쿨타임이 아닌 가장 가까운 상대를 쫓는다(앉아 있는 친구를 조금 더 좋아함)
      let T = p.gt != null ? this.p[p.gt] : null, bd = 1e9;
      if (!T) for (const qid of this.pids) { if (!this.canGrip(p, qid)) continue; const q = this.p[qid], d = Math.hypot(q.x - p.x, q.z - p.z) - (q.crouch ? 5 : 0); if (d < bd) { bd = d; T = q; } }
      if (!T) { if (a.px == null || Math.hypot(a.px - p.x, a.pz - p.z) < 2) { a.px = (this.r() * 2 - 1) * this.Z.hx; a.pz = (this.r() * 2 - 1) * this.Z.hz; } T = { x: a.px, z: a.pz }; }
      const dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz); if (d < 0.3) { a.mx = a.mz = 0; return; } a.mx = dx / d; a.mz = dz / d; a.yaw = Math.atan2(-dx, -dz);
    }
    botThink(id, p, a) {
      const me = p.tm, s = me ? -1 : 1, r = this.r, Z = this.Z, hx = SN.AX * Z.bk - 1.6, hz = SN.AZ * Z.bk - 1.6, home = snowBase(Z.to).z * s;
      let near = null, nd = 1e9;
      for (const qid of this.pids) { const q = this.p[qid]; if (q.tm === me || q.out || q.gone) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < nd) { nd = d; near = q; } }
      const away = Math.abs(p.x) > hx + 0.8 || Math.abs(p.z) > hz + 0.8;   // (곧) 눈보라에 잠길 자리
      if (p.at) a.fear = (a.fear == null ? 1 + r() * 7 : a.fear) - 0.25; else a.fear = null; const run = p.at && a.fear <= 0;   // 유령이 붙은 것을 1~8초 뒤에 알아챈다(사람처럼 늦게 피하기도 함)
      // 눈이 떨어지면 잠깐 멈춰 줍는다(눈보라나 유령을 피할 때는 그냥 달린다)
      if (a.rest > 0) { a.rest -= 0.25; if (away || run || (a.role !== 1 && p.ammo >= SN.AMMO_MAX) || (nd < 5 && p.ammo > 1)) a.rest = 0; }
      else if (!away && !run && (p.ammo === 0 || (p.ammo <= 1 && nd > 14))) a.rest = 2.2;
      let gx, gz;
      if (away) { gx = clamp(p.x, -hx + 1, hx - 1); gz = clamp(p.z, -hz + 1, hz - 1); a.px = null; }
      else if (run) { if (a.px == null || Math.hypot(a.px - p.x, a.pz - p.z) < 3) { a.px = (p.x > 0 ? -1 : 1) * r() * hx; a.pz = clamp(p.z + (r() < 0.5 ? -1 : 1) * (8 + r() * 6), -hz, hz); } gx = a.px; gz = a.pz; }
      else if (a.role === 0 && near && (nd > 8 || snowBlocked(p.x, 1.6, p.z, near.x, 1.2, near.z))) { gx = near.x; gz = near.z; a.px = null; }   // 공격: 상대가 보이는 곳까지 다가간다
      else {   // 공격(가까움) = 옆으로 움직이며 던지기 · 지키기 = 우리 진지 앞 · 돌아다니기 = 가운데
        if (a.px == null || Math.hypot(a.px - p.x, a.pz - p.z) < 1.5 || r() < 0.04) {
          if (a.role === 0) { a.side = -a.side; a.px = p.x + a.side * (3 + r() * 4); a.pz = p.z + (r() * 2 - 1) * 4; } else if (a.role === 1) { a.px = (r() * 2 - 1) * 9; a.pz = home - s * r() * 12 * Z.bk; } else { a.px = (r() * 2 - 1) * hx; a.pz = (r() * 2 - 1) * hz * 0.5; }
        }
        gx = a.px; gz = a.pz;
      }
      gx = clamp(gx, -hx, hx); gz = clamp(gz, -hz, hz);
      let dx = gx - p.x, dz = gz - p.z; const d = Math.hypot(dx, dz);
      if (a.rest > 0 || d < 0.5) { a.mx = a.mz = 0; if (d < 0.5) { a.px = null; if (a.role === 1 && !away && !run) a.rest = 3 + r() * 5; } }   // 지키는 친구는 자리에 앉아 기다린다(유령이 붙기 쉬움)
      else {
        if (d < 2.6 && snowWalkClear(p.x, p.z, gx, gz)) { dx /= d; dz /= d; }
        else { const w = snowStep(p.x, p.z, gx, gz), m = Math.hypot(w[0] - p.x, w[1] - p.z) || 1; dx = (w[0] - p.x) / m; dz = (w[1] - p.z) / m; }   // 벽을 돌아가는 길(칸 지도)
        a.mx = dx; a.mz = dz; a.yaw = Math.atan2(-dx, -dz);
      }
      // 던지기: 보이는 적, 또는 가까우면 벽 너머로
      if (near && a.th <= 0 && p.ammo > 0 && p.cd <= 0 && nd < 17) {
        const vis = !snowBlocked(p.x, 1.6, p.z, near.x, near.crouch ? 0.9 : 1.6, near.z);
        if (vis || nd < 11) {
          const err = 1.25 + nd * 0.16, tg = { x: near.x + this.gauss() * err, z: near.z + this.gauss() * err, vx: near.vx, vz: near.vz, crouch: near.crouch, sz: near.sz };
          p.yaw = a.yaw = Math.atan2(-(near.x - p.x), -(near.z - p.z));
          this.spawn(id, p, snowPlan(p, clamp((nd - 2) / 15, 0.25, 1), 0.08, tg, 0.5, null)); a.th = 2.4 + r() * 3;
        }
      }
    }
  }
  Snow.C = SN; Snow.WALLS = SNOW_WALLS; Snow.W = SNW;
  Snow.inWall = snowInWall; Snow.blocked = snowBlocked; Snow.collide = snowCollide; Snow.move = snowMove; Snow.solve = snowSolve; Snow.plan = snowPlan; Snow.lockOn = snowLock; Snow.hit = snowHit; Snow.ballAt = snowBallAt; Snow.ballDead = snowBallDead; Snow.walkClear = snowWalkClear; Snow.pathStep = snowStep; Snow.fly = snowFly; Snow.zone = snowZone; Snow.out = snowOut; Snow.base = snowBase;
  /* 폰이 받은 줄인 상태 풀기. p[id] = [x, z, yaw, 상태 비트(Snow.flags), 체력, 눈 개수, 팀, 커진 단계, 쓴 부활 수]
     Q[id] = 퀴즈 { i 문제 번호, k 몇 번째, n 맞힌 수, w 쉬는 초 } · G[유령 id] = { v 붙은 친구, k 게이지 0~1 } · K[유령 id][친구 id] = 쿨타임이 끝나는 판정 시각 · O[id] = 눈보라 속에서 남은 초 */
  function unpackSnow(v, prev) {
    if (!v || typeof v !== 'object' || typeof v.pp !== 'string') return v;
    const same = prev && prev.iv === v.iv, ix = v.ix ? v.ix.split(',') : same ? prev.ixA : null, tm = v.tm || (same ? prev.tm : null);
    if (!ix || !tm) return Object.assign({}, v, { p: {}, ixA: null, wait: 1 });
    const p = {}, P1 = (s, o) => parseInt(s[o], 36), P2 = (s, o) => parseInt(s.substr(o, 2), 36), P3 = (s, o) => parseInt(s.substr(o, 3), 36), who = n => (n > 0 ? ix[n - 1] : null), rv = v.rv || '';
    for (let i = 0; i < ix.length; i++) {
      const o = i * 7; if (o + 7 > v.pp.length) break; const hm = P1(v.pp, o + 6), c = P1(v.pp, o + 5);
      p[ix[i]] = [snD(P2(v.pp, o), SN.XR), snD(P2(v.pp, o + 2), SN.ZR), P1(v.pp, o + 4) / 36 * 6.2832, c === 26 ? 34 : c === 24 ? 2 : c === 25 ? 4 : (c & 1) | (c & 2 ? 8 : 0) | (c & 4 ? 16 : 0), (hm / 6) | 0, hm % 6, +tm[i] || 0, c < 24 ? c >> 3 : 0, +rv[i] || 0];
    }
    const B = [], nb = v.nb || '';
    for (let o = 0; o + 22 <= nb.length; o += 22) { const fl = P1(nb, o + 18); B.push({ n: P3(nb, o), own: who(P2(nb, o + 3)), tm: fl & 2 ? 1 : 0, x0: snD(P2(nb, o + 5), SN.XR), y0: 1.62, z0: snD(P2(nb, o + 7), SN.ZR), vx: snD(P2(nb, o + 9), SN.VR), vy: snD(P2(nb, o + 11), SN.VR), vz: snD(P2(nb, o + 13), SN.VR), t0: P3(nb, o + 15) / 50, big: !!(fl & 1), r: fl & 1 ? SN.BIG_R : SN.BALL_R, sq: P2(nb, o + 19) }); }
    const al = {}, as = v.al || ''; for (let o = 0; o + 3 <= as.length; o += 3) al[P3(as, o)] = 1;
    const Q = {}, G = {}, O = {}, qz = v.qz || '', gh = v.gh || '', oz = v.oz || ''; let K = (same && prev.K) || {};
    for (let o = 0; o + 8 <= qz.length; o += 8) Q[who(P2(qz, o))] = { i: P2(qz, o + 2), k: P2(qz, o + 4), n: P1(qz, o + 6), w: P1(qz, o + 7) / 10 };
    for (let o = 0; o + 5 <= gh.length; o += 5) G[who(P2(gh, o))] = { v: who(P2(gh, o + 2)), k: P1(gh, o + 4) / 35 };
    for (let o = 0; o + 3 <= oz.length; o += 3) O[who(P2(oz, o))] = P1(oz, o + 2) / 7;
    if (v.gc) { K = {}; if (v.gc !== '-') for (let o = 0; o + 5 <= v.gc.length; o += 5) { const g = who(P2(v.gc, o)); (K[g] = K[g] || {})[who(P2(v.gc, o + 2))] = (v.t || 0) + P1(v.gc, o + 4); } }
    const E = [], es = v.e || '';
    for (let o = 0; o + 12 <= es.length; o += 12) { const k = es[o + 3], a = P2(es, o + 4), b = P2(es, o + 6), e = { q: P3(es, o), k, a: 'hkmsgu'.indexOf(k) >= 0 ? who(a) : a, b: 'hkmu'.indexOf(k) >= 0 ? who(b) : b, c: P1(es, o + 8), n: P3(es, o + 9) }; E.push(e); if (k === 'u') { const c = K[e.b] = K[e.b] || {}; if (!(c[e.a] > (v.t || 0) + 2)) c[e.a] = (v.t || 0) + SN.G_CD; } }   // 방금 키움 → 쿨타임을 바로 시작(2초마다 오는 목록을 기다리지 않게)
    const dur = v.dur || (prev && prev.dur) || SN.DUR;
    return { p, ixA: ix, tm, iv: v.iv, B, al, E, Q, G, K, O, es: v.es || 0, t: v.t || 0, ts: v.ts, sc: v.sc || [0, 0], hits: v.hits || (prev && prev.hits) || [0, 0], ph: v.ph, dur, left: Math.max(0, dur - (v.t || 0)), it: [v.it && v.it[0] === '1' ? 1 : 0, v.it && v.it[1] === '1' ? 1 : 0] };
  }

  return { Snow, unpackSnow, Bomb, unpackBomb, Bumper, unpackBumper: (v, prev) => unpackIx(v, prev, 3), Boss, unpackBoss, Rock, unpackRock, Wind, unpackWind: (v, prev) => unpackIx(v, prev, 3), Run, unpackRun, runCourse, flagCmd, flagJudge, btnRound, unpackIx, packPos, unpackPos };
});
