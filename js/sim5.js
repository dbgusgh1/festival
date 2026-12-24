/* v4.7 혼자 하는 게임 2종의 규칙(판정). 화면 코드 없이 Node에서도 돈다(test/sim5.test.js).
   ─ 27 지뢰 찾기(Sim5.Mine): 고전 규칙 그대로. 첫 칸과 그 둘레에는 지뢰가 없다. 빈 칸은 한꺼번에 열림. 지뢰를 열면 그 판 끝.
   ─ 28 붕어빵 타이쿤(Sim5.Bung): 반죽 → 팥 → 굽기 → 뒤집기 → 꺼내기 → 손님에게 팔기. 불 세기를 맞춰야 잘 익는다.
   두 게임 모두 폰이 혼자 계산하고(실시간 대결 아님), 교실 화면에는 점수만 보낸다. 규칙 숫자는 MINE_LV · BUNG_LV · BUNG 에 모여 있다. */
(function (root, f) {
  if (typeof module !== 'undefined' && module.exports) module.exports = f();
  else root.Sim5 = f();
})(typeof self !== 'undefined' ? self : this, function () {
  function rng(seed) { let a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ═════ 지뢰 찾기 ═════ */
  const MINE_LV = [null, { w: 8, h: 9, m: 9 }, { w: 9, h: 11, m: 16 }, { w: 10, h: 13, m: 26 }];   // 하·중·상: 가로 × 세로, 지뢰 수
  /* 점수: 연 칸 × 10 + (다 열면) 300 + 빠른 만큼(300 - 걸린 초 × 2, 0보다 작아지지 않음) */
  function mineScore(opened, clear, sec) { return opened * 10 + (clear ? 300 + Math.max(0, Math.round(300 - 2 * sec)) : 0); }
  function mineMax(lv) { const c = MINE_LV[lv] || MINE_LV[2]; return (c.w * c.h - c.m) * 10 + 600; }
  class Mine {
    constructor(lv, seed, dims) {   // dims: 교실 화면 구경용 큰 판처럼 크기를 따로 줄 때
      const c = dims || MINE_LV[lv] || MINE_LV[2];
      this.lv = lv; this.w = c.w; this.h = c.h; this.m = c.m; this.n = c.w * c.h; this.seed = seed || 1;
      this.mine = null;                       // 첫 칸을 열 때 지뢰를 놓는다
      this.open = new Array(this.n).fill(0); this.flag = new Array(this.n).fill(0); this.num = new Array(this.n).fill(0);
      this.st = 'play'; this.opened = 0; this.flags = 0; this.boomAt = -1; this.sec = 0;
    }
    nb(i) { const x = i % this.w, y = (i / this.w) | 0, out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) out.push(Y * this.w + X); } return out; }
    place(first) {
      const r = rng(this.seed * 7919 + first * 31 + 17), ban = {}; ban[first] = 1; this.nb(first).forEach(k => (ban[k] = 1));
      const pool = []; for (let i = 0; i < this.n; i++) if (!ban[i]) pool.push(i);
      for (let k = pool.length - 1; k > 0; k--) { const j = (r() * (k + 1)) | 0, t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
      this.mine = new Array(this.n).fill(0); pool.slice(0, this.m).forEach(i => (this.mine[i] = 1));
      for (let i = 0; i < this.n; i++) this.num[i] = this.nb(i).reduce((s, k) => s + this.mine[k], 0);
    }
    /* 칸 열기. 돌려주는 값: 새로 열린 칸 번호들(지뢰면 [그 칸]) */
    dig(i) {
      if (this.st !== 'play' || i < 0 || i >= this.n || this.open[i] || this.flag[i]) return [];
      if (!this.mine) this.place(i);
      if (this.mine[i]) { this.st = 'boom'; this.boomAt = i; this.open[i] = 1; return [i]; }
      const out = [], q = [i]; this.open[i] = 1;
      while (q.length) {
        const k = q.pop(); out.push(k); this.opened++;
        if (this.num[k] === 0) this.nb(k).forEach(j => { if (!this.open[j] && !this.flag[j] && !this.mine[j]) { this.open[j] = 1; q.push(j); } });
      }
      if (this.opened === this.n - this.m) { this.st = 'clear'; for (let k = 0; k < this.n; k++) if (this.mine[k] && !this.flag[k]) { this.flag[k] = 1; this.flags++; } }
      return out;
    }
    mark(i) { if (this.st !== 'play' || i < 0 || i >= this.n || this.open[i]) return false; this.flag[i] = this.flag[i] ? 0 : 1; this.flags += this.flag[i] ? 1 : -1; return true; }
    /* 숫자 칸을 누르면: 둘레 깃발 수가 숫자와 같을 때 나머지 칸을 한꺼번에 연다(고전 규칙의 양쪽 단추) */
    chord(i) {
      if (this.st !== 'play' || !this.open[i] || !this.num[i]) return [];
      const nb = this.nb(i); if (nb.reduce((s, k) => s + this.flag[k], 0) !== this.num[i]) return [];
      let out = []; nb.forEach(k => { if (this.st === 'play' && !this.open[k] && !this.flag[k]) out = out.concat(this.dig(k)); });
      return out;
    }
    score() { return mineScore(this.opened, this.st === 'clear', this.sec); }
  }

  /* ═════ 붕어빵 타이쿤 ═════ */
  const BUNG = { T: 180, hearts: 5, money: 150, batter: 5, price: 30, gold: 50, tip: 10, molds: 15, lo: 15, hi: 80, stoke: 14, side: 5, flipWin: 5, doneWin: 6, goldWin: 2, loan: 30, calm: 12 };
  const BUNG_LV = [null,
    { goal: 1500, decay: 5, gap: [2.4, 3.8], pat: 52, ord: 2, cust: 5 },
    { goal: 2200, decay: 7, gap: [2, 3.2], pat: 44, ord: 3, cust: 6 },
    { goal: 2600, decay: 9, gap: [1.8, 3], pat: 42, ord: 4, cust: 6 }];
  /* 틀 상태 s: 0 빈 틀 · 1 반죽(팥 기다림) · 2 앞면 굽는 중 · 3 뒤집을 때 · 4 뒷면 굽는 중 · 5 다 익음 · 6 탐 */
  class Bung {
    constructor(lv, seed, left) {
      this.lv = lv; this.cf = BUNG_LV[lv] || BUNG_LV[2]; this.r = rng(seed || 1);
      this.left = left == null ? BUNG.T : left; this.t = 0;
      this.money = BUNG.money; this.earned = 0; this.sold = 0; this.soldGold = 0; this.hearts = BUNG.hearts; this.fire = 60;
      this.molds = []; for (let i = 0; i < BUNG.molds; i++) this.molds.push({ s: 0, p: 0, o: 0, good: 1 });
      this.stock = 0; this.gold = 0; this.cust = []; this.cid = 0; this.next = 0.6; this.over = null; this.ev = [];
    }
    zone() { return this.fire < BUNG.lo ? -1 : this.fire > BUNG.hi ? 1 : 0; }
    step(dt) {
      if (this.over) return;
      this.t += dt; this.left -= dt;
      this.fire = Math.max(0, this.fire - this.cf.decay * dt);
      const z = this.zone(), cook = z < 0 ? 0.04 : z > 0 ? 1 / 3 : 1 / BUNG.side, burn = z < 0 ? 0 : z > 0 ? 2.5 : 1;
      this.molds.forEach((m, i) => {
        if (m.s === 2 || m.s === 4) { m.p += cook * dt; if (m.p >= 1) { m.p = 0; m.o = 0; m.s++; } }
        else if (m.s === 3 || m.s === 5) { m.o += burn * dt; if (m.o >= (m.s === 3 ? BUNG.flipWin : BUNG.doneWin)) { m.s = 6; this.ev.push({ t: 'burn', i }); } }
      });
      // v5.0.1 손님이 끊이지 않게: 줄이 비면 3배 빨리 오고, 줄이 길어질수록 조금씩 천천히 온다(손이 느린 친구 가게가 금방 닫히지 않게)
      const line = this.cust.length; this.next -= dt * (line === 0 ? 3 : line <= 2 ? 1 : 2 / line);
      if (this.next <= 0) {
        if (line < this.cf.cust) { const n = 1 + ((this.r() * this.cf.ord) | 0); this.cust.push({ id: ++this.cid, f: (this.r() * 8) | 0, n, t: this.cf.pat, T: this.cf.pat }); this.ev.push({ t: 'come', n }); }
        this.next = this.cf.gap[0] + this.r() * (this.cf.gap[1] - this.cf.gap[0]);
      }
      for (let k = this.cust.length - 1; k >= 0; k--) {
        const c = this.cust[k]; c.t -= dt;
        if (c.t <= 0) { this.cust.splice(k, 1); this.hearts--; this.ev.push({ t: 'leave' }); if (this.hearts <= 0) { this.hearts = 0; this.over = 'closed'; return; }
          this.cust.forEach(o => (o.t = Math.min(o.T, o.t + BUNG.calm))); this.next = Math.max(this.next, 3); }   // 한 명이 가 버리면 남은 손님은 조금 더 기다려 준다(하트가 연달아 깎이지 않게)
      }
      // 돈도 붕어빵도 없으면 더 할 수 있는 일이 없다 → 이웃 가게가 조금 빌려준다
      if (this.money < BUNG.batter && !this.stock && !this.gold && !this.molds.some(m => m.s >= 1 && m.s <= 5)) { this.money += BUNG.loan; this.ev.push({ t: 'loan', v: BUNG.loan }); }
      if (this.left <= 0) { this.left = 0; this.over = 'time'; }
    }
    /* 틀 누르기 → 무슨 일이 일어났는지: batter·bean·flip·take·gold·trash·poor·wait */
    tap(i) {
      const m = this.molds[i]; if (this.over || !m) return null;
      if (m.s === 0) { if (this.money < BUNG.batter) return 'poor'; this.money -= BUNG.batter; m.s = 1; m.p = 0; m.o = 0; m.good = 1; return 'batter'; }
      if (m.s === 1) { m.s = 2; m.p = 0; return 'bean'; }
      if (m.s === 3) { if (m.o > BUNG.goldWin) m.good = 0; m.s = 4; m.p = 0; m.o = 0; return 'flip'; }
      if (m.s === 5) { const g = m.good && m.o <= BUNG.goldWin; if (g) this.gold++; else this.stock++; m.s = 0; m.p = 0; m.o = 0; return g ? 'gold' : 'take'; }
      if (m.s === 6) { m.s = 0; m.p = 0; m.o = 0; return 'trash'; }
      return 'wait';
    }
    stoke() { if (this.over) return; this.fire = Math.min(100, this.fire + BUNG.stoke); }
    canServe() { const have = this.stock + this.gold; return this.cust.some(c => c.n - (c.got || 0) <= have); }
    /* v5.0.5 손님 화면에서 한 명에게 한 개 건네기(황금부터). 건넬 때마다 돈을 받고, 주문을 다 채우면 손님이 간다(빠르면 팁).
       돌려주는 값: null(그 손님이 없음) · 'none'(붕어빵 없음) · { v 받은 돈, g 황금인지, done 다 채움, tip } */
    give(id) {
      if (this.over) return null; const k = this.cust.findIndex(c => c.id === id); if (k < 0) return null;
      if (!this.stock && !this.gold) return 'none';
      const c = this.cust[k], g = this.gold > 0; if (g) { this.gold--; this.soldGold++; } else this.stock--;
      c.got = (c.got || 0) + 1; this.sold++; const done = c.got >= c.n, tip = done && c.t > c.T / 2 ? BUNG.tip : 0, v = (g ? BUNG.gold : BUNG.price) + tip;
      this.money += v; this.earned += v; if (done) this.cust.splice(k, 1); else c.t = Math.min(c.T, c.t + 2);   // 받기 시작한 손님은 조금 더 기다려 준다
      return { v, g, done, tip };
    }
    /* 가장 오래 기다린 손님부터, 주문만큼 있으면 판다(황금부터). 돌려주는 값: 번 돈(0이면 모자람) */
    serve() {
      if (this.over) return 0;
      const have = this.stock + this.gold, k = this.cust.findIndex(c => c.n - (c.got || 0) <= have); if (k < 0) return 0;
      const c = this.cust[k], need = c.n - (c.got || 0), g = Math.min(this.gold, need), n = need - g, tip = c.t > c.T / 2 ? BUNG.tip : 0, v = g * BUNG.gold + n * BUNG.price + tip;
      this.gold -= g; this.stock -= n; this.cust.splice(k, 1); this.money += v; this.earned += v; this.sold += need; this.soldGold += g;
      this.ev.push({ t: 'sell', v, n: need, g, tip });
      return v;
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
  }
  function bungMax(dur) { return Math.round((dur || BUNG.T) * 45); }   // 폰이 보낸 점수가 말이 되는지 보는 넉넉한 위쪽 끝
  /* 가상 참가자·시험용 손: 한 번 부를 때 한 가지 일을 한다. skill 0~1 (낮으면 자주 멍하니 있음) */
  function bungAI(s, skill, r) {
    r = r || Math.random; if (s.over || r() > skill) return;
    const M = s.molds, find = st => M.findIndex(m => m.s === st);
    let i;
    if (s.fire < BUNG.lo + 18) return s.stoke();
    if ((i = find(6)) >= 0) return s.tap(i);
    if ((i = find(5)) >= 0) return s.tap(i);
    if ((i = find(3)) >= 0) return s.tap(i);
    if (s.canServe()) return s.serve();
    if ((i = find(1)) >= 0) return s.tap(i);
    const want = s.cust.reduce((a, c) => a + c.n, 0) + 3, making = M.filter(m => m.s >= 1 && m.s <= 5).length + s.stock + s.gold;
    if (making < want && (i = find(0)) >= 0) return s.tap(i);
  }
  /* 가상 참가자·시험용 지뢰 찾기 손: 지뢰가 어디 있는지 알고, 가끔 일부러 밟는다 */
  function mineAI(s, slip, r) {
    r = r || Math.random; if (s.st !== 'play') return;
    if (!s.mine) return s.dig((r() * s.n) | 0);
    const safe = [], bad = [];
    for (let i = 0; i < s.n; i++) if (!s.open[i] && s.nb(i).some(k => s.open[k])) (s.mine[i] ? bad : safe).push(i);
    if (bad.length && r() < slip) return s.dig(bad[(r() * bad.length) | 0]);
    if (safe.length) return s.dig(safe[(r() * safe.length) | 0]);
    for (let i = 0; i < s.n; i++) if (!s.open[i] && !s.mine[i]) return s.dig(i);
  }
  /* 축제 점수: 등수대로(1등 30 · 2등 25 · 3등 20 · 위쪽 절반 10 · 점수를 낸 나머지 5) */
  function festPts(rank, n, v) { if (!(v > 0)) return 0; return rank === 1 ? 30 : rank === 2 ? 25 : rank === 3 ? 20 : rank <= Math.ceil(n / 2) ? 10 : 5; }
  return { rng, Mine, MINE_LV, mineScore, mineMax, mineAI, Bung, BUNG, BUNG_LV, bungMax, bungAI, festPts };
});
