/* 우리 반 게임 페스티벌 — 새 조이스틱 게임 판정(v4.0~). sim.js와 같은 방식: 그리기·통신 없이 계산만 → Node로 자동 시험
   지금 들어 있는 게임: 16 폭탄 돌리기(Bomb) · 17 범퍼카 밀어내기(Bumper) · 18 반 전체 보스전(Boss)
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
      this.p[id] = { x, y, vx: 0, vy: 0, b: 0, cd: 0, nb: null, nbT: 0, boom: 0, hold: 0, stun: 0, pass: 0 };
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
        left: Math.max(0, +this.left.toFixed(1)), fz: +clamp(1 - this.left / this.max, 0, 1).toFixed(2), round: this.round, rounds: this.rounds, sub: this.sub, nb: this.holders(), ph: this.ph, iv: this.ixV };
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
      this.p[id] = { x, y, vx: 0, vy: 0, orb: 0, stun: 0, hits: 0, throws: 0, lives: 3, out: 0, la: this.la0(id) | 0 };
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
      const o = Object.assign({ pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, this.flags(q), Math.min(35, q.hits), q.lives]; }, 3), iv: this.ixV }, this.common());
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
      this.p[id] = { x, y, hp: 3, ghost: 0, stun: 0, inv: this.ph === 'play' ? 2 : 0, pts: 0, hits: 0, stars: 0 };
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
        else { const i = inp(inputs[id]), sp = this.speed * (p.ghost ? 1.1 : 1); p.x += i.x * sp * dt; p.y += i.y * sp * dt; }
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
      const o = Object.assign({ pp: packPos(this.pids, id => { const q = this.p[id]; return [q.x, q.y, this.flags(q), q.hp, clamp(this.score(q) + 10, 0, 35)]; }, 3), iv: this.ixV }, this.common());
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

  return { Bomb, unpackBomb, Bumper, unpackBumper: (v, prev) => unpackIx(v, prev, 3), Boss, unpackBoss, Rock, unpackRock, Wind, unpackWind: (v, prev) => unpackIx(v, prev, 3), Run, unpackRun, runCourse, flagCmd, flagJudge, btnRound, unpackIx, packPos, unpackPos };
});
