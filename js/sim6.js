/* v4.8 ── 29 🏰 모둠 벽돌 깨기 규칙(판정). 화면 코드 없이 Node에서도 돈다(test/sim6.test.js).
   모둠마다 판이 하나. 판 아래를 모둠 인원수만큼 똑같이 나눈 「구역」마다 그 학생의 막대가 하나씩 있다. v5.0.4: 구역은 막대 크기와 처음 자리만 정하고, 막대는 누구나 판 왼쪽 끝부터 오른쪽 끝까지 움직인다(선생님 요청, 막대 크기는 그대로).
   공 여러 개가 동시에 돈다. 공을 놓치면 감점되고 3초 뒤 다시 나온다. 벽돌이 6개 아래로 남으면 보너스 + 새 벽돌(조금 빨라짐).
   판 좌표: 가로 0~W(240), 세로 0~H(540), 위가 0. 규칙 숫자는 BRICK · BRICK_LV 에 모여 있다. */
(function (root, f) {
  if (typeof module !== 'undefined' && module.exports) module.exports = f();
  else root.Sim6 = f();
})(typeof self !== 'undefined' ? self : this, function () {
  function rng(seed) { let a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const BRICK = { W: 240, H: 540, cols: 8, rows: 6, bw: 26, bh: 16, gx: 3, gy: 6, top: 40, padY: 505, padH: 9, r: 5, padFrac: 0.52, padMax: 70, tol: 3, hit: 10, miss: 10, clear: 100, respawn: 3, refill: 6, speedUp: 1.05, maxLanes: 10 };
  const BRICK_LV = [null, { balls: 2, speed: 170 }, { balls: 3, speed: 200 }, { balls: 3, speed: 240 }];
  const bx = c => (BRICK.W - (BRICK.cols * BRICK.bw + (BRICK.cols - 1) * BRICK.gx)) / 2 + c * (BRICK.bw + BRICK.gx);
  const by = r => BRICK.top + r * (BRICK.bh + BRICK.gy);
  /* 판 하나(모둠 하나). n = 구역 수(모둠 인원) */
  class Board {
    constructor(n, lv, seed) {
      this.n = Math.max(1, Math.min(BRICK.maxLanes, n | 0)); this.lv = lv; this.cf = BRICK_LV[lv] || BRICK_LV[2]; this.r = rng(seed || 1);
      this.lane = BRICK.W / this.n; this.pw = Math.min(BRICK.padMax, this.lane * BRICK.padFrac);
      this.pads = []; for (let i = 0; i < this.n; i++) this.pads.push((i + 0.5) * this.lane);   // 막대 가운데 x
      this.score = 0; this.wave = 1; this.broken = 0; this.missed = 0; this.speed = this.cf.speed; this.t = 0; this.ev = [];
      this.bricks = new Array(BRICK.cols * BRICK.rows).fill(1); this.left = this.bricks.length;
      this.balls = []; for (let k = 0; k < this.cf.balls; k++) { this.balls.push({ x: 0, y: 0, vx: 0, vy: 0, on: 0, wait: 0.6 + k * 0.9 }); }
    }
    /* 막대 i를 판 전체의 0(왼쪽 끝)~1(오른쪽 끝) 자리로 옮긴다 */
    setPad(i, u) { if (i < 0 || i >= this.n) return; u = Math.max(0, Math.min(1, +u || 0)); const lo = this.pw / 2, hi = BRICK.W - this.pw / 2; this.pads[i] = lo + (hi - lo) * u; }
    padU(i) { const lo = this.pw / 2, hi = BRICK.W - this.pw / 2; return hi > lo ? (this.pads[i] - lo) / (hi - lo) : 0.5; }
    launch(b) { const a = (this.r() - 0.5) * 1.2; b.x = BRICK.W * (0.25 + this.r() * 0.5); b.y = BRICK.padY - 130; b.vx = Math.sin(a) * this.speed; b.vy = -Math.cos(a) * this.speed; b.on = 1; }
    step(dt) {
      this.t += dt;
      for (const b of this.balls) {
        if (!b.on) { b.wait -= dt; if (b.wait <= 0) { this.launch(b); this.ev.push({ t: 'go' }); } continue; }
        let rem = dt; const sp = Math.hypot(b.vx, b.vy) || 1;
        while (rem > 0 && b.on) { const h = Math.min(rem, 3 / sp); rem -= h; this.move(b, h); }
      }
    }
    move(b, h) {
      const R = BRICK.r; b.x += b.vx * h; b.y += b.vy * h;
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); } else if (b.x > BRICK.W - R) { b.x = BRICK.W - R; b.vx = -Math.abs(b.vx); }
      if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
      // 벽돌
      if (b.y - R < by(BRICK.rows) && b.y + R > BRICK.top) {
        for (let i = 0; i < this.bricks.length; i++) {
          if (!this.bricks[i]) continue;
          const x0 = bx(i % BRICK.cols), y0 = by((i / BRICK.cols) | 0), cx = Math.max(x0, Math.min(b.x, x0 + BRICK.bw)), cy = Math.max(y0, Math.min(b.y, y0 + BRICK.bh)), dx = b.x - cx, dy = b.y - cy;
          if (dx * dx + dy * dy > R * R) continue;
          this.bricks[i] = 0; this.left--; this.broken++; this.score += BRICK.hit; this.ev.push({ t: 'hit', i });
          const ox = Math.min(b.x + R - x0, x0 + BRICK.bw - (b.x - R)), oy = Math.min(b.y + R - y0, y0 + BRICK.bh - (b.y - R));
          if (ox < oy) b.vx = b.x < x0 + BRICK.bw / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); else b.vy = b.y < y0 + BRICK.bh / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
          if (this.left <= BRICK.refill) this.nextWave();   // 몇 개 안 남으면 새 벽돌(남은 한두 개를 오래 쫓지 않게)
          break;
        }
      }
      // 막대: 공이 내려오다가 막대 높이를 지날 때, 그 구역 막대에 닿았으면 튕긴다(가운데에서 먼 쪽일수록 비스듬히)
      if (b.vy > 0 && b.y + R >= BRICK.padY && b.y + R <= BRICK.padY + BRICK.padH + 6) {
        let near = -1; for (let k = 0; k < this.n; k++) if (near < 0 || Math.abs(b.x - this.pads[k]) < Math.abs(b.x - this.pads[near])) near = k;   // 가장 가까운 막대가 받는다(막대가 겹칠 수 있다)
        for (const k of [near]) {
          const off = b.x - this.pads[k], half = this.pw / 2 + BRICK.tol;
          if (Math.abs(off) > half) continue;
          let a = Math.max(-1, Math.min(1, off / half)) * 0.95 + (this.r() - 0.5) * 0.3; if (Math.abs(a) < 0.14) a = a < 0 ? -0.14 : 0.14;   // 살짝 흔들어서 같은 줄만 오르내리지 않게
          const sp = this.speed; b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; b.y = BRICK.padY - R; this.ev.push({ t: 'pad', k }); break;
        }
      }
      if (b.y - R > BRICK.H) { b.on = 0; b.wait = BRICK.respawn; this.missed++; this.score = Math.max(0, this.score - BRICK.miss); this.ev.push({ t: 'miss', lane: Math.max(0, Math.min(this.n - 1, Math.floor(b.x / this.lane))) }); }
    }
    nextWave() { this.wave++; this.score += BRICK.clear; this.speed *= BRICK.speedUp; this.bricks.fill(1); this.left = this.bricks.length; this.ev.push({ t: 'wave' }); for (const b of this.balls) if (b.on) { const sp = Math.hypot(b.vx, b.vy) || 1; b.vx *= this.speed / sp; b.vy *= this.speed / sp; if (b.y < by(BRICK.rows) + 20) { b.y = by(BRICK.rows) + 20; b.vy = Math.abs(b.vy); } } }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    /* 자리를 비운 학생·가상 참가자의 막대: 자기 처음 자리 둘레로 떨어지는 공을 조금 늦게 따라간다. skill 0~1 */
    auto(i, dt, skill) {
      let best = null; const lo = i * this.lane, hi = lo + this.lane;
      for (const b of this.balls) if (b.on && b.vy > 0 && b.x > lo - 12 && b.x < hi + 12 && (!best || b.y > best.y)) best = b;
      const lo2 = lo + this.pw / 2, hi2 = hi - this.pw / 2, want = best ? Math.max(lo2, Math.min(hi2, best.x)) : (lo + hi) / 2, d = want - this.pads[i], v = (60 + 240 * skill) * dt;
      this.pads[i] += Math.abs(d) <= v ? d : Math.sign(d) * v; this.pads[i] = Math.max(lo2, Math.min(hi2, this.pads[i]));
    }
    /* 폰으로 보내는 줄인 상태: [점수, 판 번호, 벽돌 6줄(줄마다 0~255), 막대들(0~255), 공들(x,y,vx,vy,켜짐)…] */
    pack() {
      const rows = []; for (let r = 0; r < BRICK.rows; r++) { let m = 0; for (let c = 0; c < BRICK.cols; c++) if (this.bricks[r * BRICK.cols + c]) m |= 1 << c; rows.push(m); }
      const pads = this.pads.map((p, i) => Math.round(this.padU(i) * 255)), balls = [];
      for (const b of this.balls) balls.push(Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), b.on);
      return [this.score, this.wave, rows, pads, balls];
    }
  }
  function unpack(v) {
    if (!v) return null;
    const bricks = []; for (let r = 0; r < BRICK.rows; r++) for (let c = 0; c < BRICK.cols; c++) bricks.push(((v[2] || [])[r] >> c) & 1);
    const balls = [], q = v[4] || []; for (let k = 0; k + 4 < q.length; k += 5) balls.push({ x: q[k], y: q[k + 1], vx: q[k + 2], vy: q[k + 3], on: q[k + 4] });
    return { score: v[0] || 0, wave: v[1] || 1, bricks, pads: v[3] || [], balls };
  }
  /* 모둠 등수대로 축제 점수(모둠원 모두에게): 1등 30 · 2등 25 · 3등 20 · 4등 15 · 그 아래 10 */
  function teamPts(rank) { return rank === 1 ? 30 : rank === 2 ? 25 : rank === 3 ? 20 : rank === 4 ? 15 : 10; }
  /* ═════ 30 줄다리기(여러 모둠이 한 매듭을 동시에 당김) ═════
     모둠 i는 방향 d_i로 당긴다(2모둠이면 왼쪽·오른쪽, 3모둠부터는 별 모양으로 둘러섬). 힘 = 모둠원 1명당 1초에 누른 횟수(인원이 달라도 공평).
     매듭이 어느 모둠 쪽으로 goal만큼 끌려가면 그 모둠이 그 판 승리 → 잠깐 쉬고 가운데에서 다시. */
  const TUG = { goal: 100, k: 6, rest: 3.5, beat: 1500, win: 450, cap: 26 };   // beat: 「영차!」 박자(ms), win: 그 안에서 두 배로 치는 시간(ms), cap: 한 명이 1초에 인정받는 최대 횟수
  class Tug {
    constructor(sizes) {
      this.n = sizes.length; this.size = sizes.map(v => Math.max(1, v));
      this.dir = sizes.map((_, i) => { if (this.n === 2) return [i ? 1 : -1, 0]; const a = -Math.PI / 2 + i * 2 * Math.PI / this.n; return [Math.cos(a), Math.sin(a)]; });
      this.x = 0; this.y = 0; this.rate = sizes.map(() => 0); this.pend = sizes.map(() => 0); this.wins = sizes.map(() => 0); this.round = 1; this.rest = 0; this.rt = 0; this.last = -1; this.ev = [];
    }
    add(i, taps) { if (i >= 0 && i < this.n && taps > 0 && this.rest <= 0) this.pend[i] += taps; }
    proj(i) { return this.x * this.dir[i][0] + this.y * this.dir[i][1]; }
    step(dt) {
      if (this.rest > 0) { this.rest -= dt; this.pend.fill(0); if (this.rest <= 0) { this.x = 0; this.y = 0; this.rate.fill(0); this.rt = 0; this.round++; this.ev.push({ t: 'go' }); } return; }
      let fx = 0, fy = 0;
      for (let i = 0; i < this.n; i++) { const inst = this.pend[i] / this.size[i] / dt; this.pend[i] = 0; this.rate[i] += (inst - this.rate[i]) * Math.min(1, dt * 4); fx += this.rate[i] * this.dir[i][0]; fy += this.rate[i] * this.dir[i][1]; }
      this.rt += dt; const k = TUG.k * (1 + this.rt / 15);   // 오래 버틸수록 작은 차이도 크게 움직인다(비긴 채 끝나지 않게)
      this.x += k * fx * dt; this.y += k * fy * dt;
      for (let i = 0; i < this.n; i++) if (this.proj(i) >= TUG.goal) { this.wins[i]++; this.last = i; this.rest = TUG.rest; this.ev.push({ t: 'win', i }); break; }
    }
    lead() { let b = 0; for (let i = 1; i < this.n; i++) if (this.proj(i) > this.proj(b)) b = i; return b; }
    /* 순위용 점수: 이긴 판 × 100 + 지금 판에서 끌어온 만큼(0~99) */
    value(i) { return this.wins[i] * 100 + (this.rest > 0 ? 0 : Math.max(0, Math.min(99, Math.round(this.proj(i))))); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
  }
  /* 모둠 순위용 메달: 결과에서 1·2·3등만 뽑는다. 개인전 → {id, rank}, 모둠전 → {tm, rank}.
     0점·도착 못 함은 빼고, 모두가 똑같은 등수면(가려진 게 없으면) 아무도 적지 않는다. 반 전체 기록·추첨은 없음 */
  function medalsOf(res) {
    if (!res || res.practice || res.type === 'class' || res.type === 'lottery') return [];
    if (res.type === 'snow') return ((res.kills || []).length ? res.kills : res.top || []).slice(0, 3).map((r, k) => ({ id: r.id, rank: k + 1 }));
    const all = res.rows || [], rows = all.filter(r => r.rank >= 1 && r.rank <= 3 && r.v !== 0 && r.v !== '0개' && r.v !== '도착 못 함');
    if (all.length > 1 && all.every(r => r.rank === all[0].rank)) return [];
    return rows.map(r => (res.type === 'team' ? { tm: r.tm, rank: r.rank } : { id: r.id, rank: r.rank }));
  }
  return { medalsOf, rng, BRICK, BRICK_LV, Board, unpack, teamPts, bx, by, TUG, Tug };
});
