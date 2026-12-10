/* 터치·퀴즈·그림 게임 판정 로직과 구슬 경주 물리. 화면과 분리되어 Node로 시험할 수 있다. */
(function (root, f) {
  if (typeof module !== 'undefined' && module.exports) module.exports = f(require('./sim.js'));
  else root.Sim2 = f(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  const rankBy = Sim.rankBy;

  // 답 비교용: 띄어쓰기·문장부호를 지우고 소문자로
  const norm = s => String(s == null ? '' : s).replace(/[\s.,!?~'"·]/g, '').toLowerCase();

  /* 두더지: 등장 시각 이후, 내려가기 전에 서버에 도착한 터치 중 가장 이른 것 하나 */
  function moleWinner(taps, upAt, downAt, early) {
    let best = null;
    for (const t of taps) {
      if (early && early[t.id]) continue;
      if (t.at < upAt || t.at > downAt) continue;
      if (!best || t.at < best.at || (t.at === best.at && t.n < best.n)) best = t;
    }
    return best ? best.id : null;
  }

  /* 박자: 누른 순간 바늘 위치가 목표 구간 안인가 */
  const beatPos = (t0, dur, ct) => (ct - t0) / dur;
  const beatHit = (t0, dur, zone, ct) => { const p = beatPos(t0, dur, ct); return p >= zone[0] && p <= zone[1]; };

  /* 초 세기: 0.01초 단위 기록, 목표 초(기본 10초)와의 차이로 순위(같으면 공동) */
  function tenGrade(t0, presses, sec) {
    const rows = [], goal = (sec || 10) * 100;
    for (const id in presses) {
      const ms = presses[id] - t0;
      if (ms < 0) continue;
      const rec = Math.round(ms / 10);              // 0.01초 단위 정수
      rows.push({ id, rec, diff: Math.abs(rec - goal) });
    }
    return rankBy(rows, r => r.diff, false);
  }
  const fmt2 = h => (h / 100).toFixed(2);

  /* 공통 취향: 많이 고른 쪽 전원 +10, 동점이면 투표자 전원 +10 */
  function tasteScore(votes) {
    const n = [0, 0];
    for (const id in votes) if (votes[id] === 0 || votes[id] === 1) n[votes[id]]++;
    const win = n[0] === n[1] ? [0, 1] : n[0] > n[1] ? [0] : [1];
    const winners = Object.keys(votes).filter(id => win.includes(votes[id]) && (n[0] + n[1] > 0));
    return { n, win, winners };
  }

  /* 답이 겹치면 0점: 띄어쓰기만 다른 답은 자동으로 묶고, 진행자가 묶기·제외·가리기를 할 수 있다 */
  class Solo {
    constructor(answers) {
      this.g = {};
      for (const id in answers) {
        const raw = String(answers[id] || '').trim(); if (!raw) continue;
        const k = norm(raw) || raw;
        (this.g[k] = this.g[k] || { k, label: raw, ids: [], out: false, hide: false }).ids.push(id);
      }
    }
    merge(from, into) {
      if (from === into || !this.g[from] || !this.g[into]) return false;
      this.g[into].ids.push(...this.g[from].ids); this.g[into].out = this.g[into].out || this.g[from].out;
      delete this.g[from]; return true;
    }
    toggle(k, field) { if (this.g[k]) this.g[k][field] = !this.g[k][field]; }
    list() { return Object.values(this.g).sort((a, b) => b.ids.length - a.ids.length || a.label.localeCompare(b.label)); }
    score() {
      const plus = [];
      for (const gr of Object.values(this.g)) if (!gr.out && gr.ids.length === 1) plus.push(gr.ids[0]);
      return plus;
    }
  }

  /* 틀린 그림: 터치가 어느 틀린 곳에 들었는가 */
  function diffHit(spots, x, y, pad) {
    pad = pad || 0;
    let best = -1, bd = 1e9;
    spots.forEach((s, i) => { const d = Math.hypot(s.x - x, s.y - y); if (d <= s.r + pad && d < bd) { bd = d; best = i; } });
    return best;
  }
  // 연타 잠금: 최근 window ms 안에 틀린 터치가 limit번 이상이면 잠금
  function spamLock(misses, now, limit, windowMs) {
    const recent = misses.filter(t => now - t < windowMs);
    return { recent, lock: recent.length >= limit };
  }

  /* ───────── 15. 구슬 경주 물리 ─────────
     코스는 여러 구간을 위에서 아래로 이어 붙인다. 난이도마다 기본 구간 묶음을 4번(4바퀴) 반복하면서 새 장치를 섞는다.
     장치: zig 비탈길, pegs 핀, mill 바람개비, bump 범퍼, funnel 깔때기,
           lift 엘리베이터(올라타면 위로 끌어올렸다가 옆으로 내보냄), kick 병목 발사대(깔때기 목에 2개 이상 몰리면 위로 쏘아 올림),
           conv 컨베이어(옆으로 밀기), gate 열렸다 닫히는 문, slide 좌우로 움직이는 막대, pend 흔들리는 진자, warp 되돌이 파이프(빠지면 위 구간으로 순간 이동) */
  const CW = 1000, CH = 7200, BR = 13, FIN = CH - 160, BK = 300;
  const SECTIONS = [null, ['zig', 'pegs', 'bump', 'zig', 'funnel'], ['zig', 'pegs', 'mill', 'bump', 'zig', 'mill', 'bump', 'funnel'],
    ['zig', 'pegs', 'mill', 'bump', 'zig', 'mill', 'pegs', 'bump', 'mill', 'zig', 'funnel']];
  const EXTRA = [null, ['lift', 'conv', 'gate', 'warp'], ['lift', 'conv', 'gate', 'slide', 'pend', 'warp'], ['lift', 'conv', 'gate', 'slide', 'pend', 'warp', 'lift']];
  function buildCourse(seed, lv, laps) {
    laps = laps || 2;   // v4.1: 4바퀴 → 2바퀴(코스 절반, 2분 안에 끝나게)
    lv = lv === 1 || lv === 3 ? lv : 2;
    const r = Sim.rng(seed), segs = [], bumps = [], mills = [], zones = [], movers = [];
    const seg = (x1, y1, x2, y2, k, o) => { const s = Object.assign({ x1, y1, x2, y2, k: k || 'board' }, o || {}); segs.push(s); return s; };
    let y = 700;
    // 4바퀴: 기본 묶음 + 바퀴마다 새 장치 2~3개를 끼워 넣고, 깔때기는 병목 발사대가 달린 깔때기로
    const plan = [];
    for (let lap = 0; lap < laps; lap++) {
      const base = SECTIONS[lv].slice(0, -1), ex = EXTRA[lv].slice();
      for (let k = ex.length - 1; k > 0; k--) { const j = (r() * (k + 1)) | 0; [ex[k], ex[j]] = [ex[j], ex[k]]; }
      const add = ex.slice(0, lv === 1 ? 2 : 3);
      add.forEach((kind, n) => base.splice(1 + ((n * 3 + lap) % base.length), 0, kind));
      plan.push(...base, lap < laps - 1 ? 'kickfunnel' : 'funnel');
    }
    const lastTop = [];   // 되돌이 파이프가 보낼 곳(지나온 구간의 꼭대기)
    plan.forEach((kind, si) => {
      lastTop.push(y);
      if (kind === 'zig') {
        for (let k = 0; k < 4; k++) { const left = (k + si) % 2 === 0; if (left) seg(0, y, CW * 0.72, y + 120); else seg(CW, y, CW * 0.28, y + 120); y += 190; }
        y += 60;
      } else if (kind === 'pegs') {
        for (let row = 0; row < 7; row++) { const off = row % 2 ? 0 : 55; for (let x = 55 + off; x < CW - 30; x += 110) bumps.push({ x, y, r: 11, e: 0.55, k: 'peg' }); y += 85; }
        y += 60;
      } else if (kind === 'mill') {
        for (let k = 0; k < 3; k++) mills.push({ x: (k + 0.5) * CW / 3 + (r() - 0.5) * 60, y: y + 90 + (k % 2) * 120, L: 120, w: (k % 2 ? -1 : 1) * (1.6 + r()), a: r() * 6.28 });
        seg(0, y + 330, 120, y + 380); seg(CW, y + 330, CW - 120, y + 380);
        y += 480;
      } else if (kind === 'bump') {
        for (let k = 0; k < 9; k++) bumps.push({ x: 90 + r() * (CW - 180), y: y + (k % 3) * 150 + r() * 60, r: 30 + r() * 18, e: 1.05, k: 'bumper' });
        y += 520;
      } else if (kind === 'funnel' || kind === 'kickfunnel') {
        seg(0, y, CW * 0.42, y + 260); seg(CW, y, CW * 0.58, y + 260);
        if (kind === 'kickfunnel') zones.push({ k: 'kick', x0: CW * 0.36, x1: CW * 0.64, y0: y + 170, y1: y + 300, cd: 1.5, fire: 0 });   // 병목 발사대
        y += 320;
      } else if (kind === 'lift') {
        // 엘리베이터: 비탈이 한쪽 벽 아래로 모아 주고, 그 옆 기둥(엘리베이터)이 위로 끌어올렸다가 반대쪽으로 던져 낸다
        const right = r() < 0.5, sx0 = right ? CW - 150 : 0, sx1 = right ? CW : 150, dir = right ? -1 : 1;
        seg(right ? 0 : CW, y + 120, right ? CW - 170 : 170, y + 360);
        zones.push({ k: 'lift', x0: sx0, x1: sx1, y0: y - 120, y1: y + 420, out: dir, on: 0, per: 5, act: 3.2, ph: r() * 5 });
        y += 520;
      } else if (kind === 'conv') {
        for (let k = 0; k < 3; k++) { const dir = k % 2 ? -1 : 1, yy = y + k * 170; seg(dir > 0 ? 0 : 150, yy + (dir > 0 ? 0 : 30), dir > 0 ? CW - 150 : CW, yy + (dir > 0 ? 30 : 0), 'belt'); zones.push({ k: 'conv', x0: dir > 0 ? 0 : 150, x1: dir > 0 ? CW - 150 : CW, y0: yy - 34, y1: yy + 34, dir }); }
        y += 560;
      } else if (kind === 'gate') {
        // 열렸다 닫히는 문: 가운데 구멍이 주기적으로 막힌다. 양옆으로 흘러가는 길은 항상 열려 있다
        seg(80, y + 100, CW * 0.44, y + 160); seg(CW - 80, y + 100, CW * 0.56, y + 160);
        seg(CW * 0.44, y + 160, CW * 0.56, y + 160, 'gate', { per: 2.6 + r() * 1.4, ph: r() * 3, open: 1 });
        y += 300;
      } else if (kind === 'slide') {
        for (let k = 0; k < 2; k++) movers.push(seg(0, 0, 0, 0, 'slide', { cx: CW / 2, cy: y + 90 + k * 200, half: 170, amp: 300, w: 1.1 + r() * 0.8, ph: r() * 6, vx: 0 }));
        y += 460;
      } else if (kind === 'pend') {
        for (let k = 0; k < 2; k++) mills.push({ x: CW * (k ? 0.68 : 0.32), y: y + 20, L: 260, osc: true, a0: Math.PI / 2, amp: 1.0, w0: 1.6 + r() * 0.6, ph: r() * 6, a: Math.PI / 2, wn: 0 });
        y += 380;
      } else if (kind === 'warp') {
        // 되돌이 파이프: 넓은 바닥의 구멍 두 개 중 하나(무작위)에 빠지면 지나온 구간 꼭대기로 다시 올라간다
        seg(0, y + 60, CW * 0.5 - 40, y + 140); seg(CW, y + 60, CW * 0.5 + 40, y + 140);
        const to = lastTop[Math.max(0, lastTop.length - 3)] + 40, wx = r() < 0.5 ? CW * 0.25 : CW * 0.75;
        zones.push({ k: 'warp', id: si, x: wx, y: y + 60 + (wx < CW / 2 ? 0.5 : 0.5) * 80, r: 32, tx: wx < CW / 2 ? CW * 0.15 : CW * 0.85, ty: to });
        y += 260;
      }
    });
    const C = { segs, bumps, mills, zones, movers, len: y + 360 };
    // 구간 칸 나누기: 구슬마다 자기 높이 근처의 장치만 검사한다(코스가 길어도 빠르게)
    C.bk = [];
    const put = (y0, y1, key, o) => { for (let b = Math.max(0, Math.floor(y0 / BK)); b <= Math.floor(y1 / BK); b++) { const B = C.bk[b] || (C.bk[b] = { segs: [], bumps: [], zones: [] }); B[key].push(o); } };
    segs.forEach(s => { if (s.k !== 'slide') put(Math.min(s.y1, s.y2) - BR, Math.max(s.y1, s.y2) + BR, 'segs', s); });
    bumps.forEach(o => put(o.y - o.r - BR, o.y + o.r + BR, 'bumps', o));
    zones.forEach(z => put(z.k === 'warp' ? z.y - z.r : z.y0, z.k === 'warp' ? z.y + z.r : z.y1, 'zones', z));
    return C;
  }
  class Marble {
    constructor(pids, opts) {
      opts = opts || {};
      this.seed = opts.seed || 1; this.dur = opts.dur || 300; this.spd = opts.spd || 1;   // spd: 구슬이 떨어지는 빠르기(시계는 그대로)
      this.course = buildCourse(this.seed, opts.lv, opts.laps);
      this.CH = this.course.len; this.FIN = this.CH - 160;
      this.r = Sim.rng(this.seed * 7 + 3);
      this.b = []; this.idx = {}; this.order = []; this.left = this.dur; this.ph = 'idle'; this.t = 0; this.ev = [];
      const ids = pids.slice();
      for (let k = ids.length - 1; k > 0; k--) { const j = (this.r() * (k + 1)) | 0; [ids[k], ids[j]] = [ids[j], ids[k]]; }  // 출발 위치 섞기
      const perRow = 30;
      ids.forEach((id, k) => {
        const row = (k / perRow) | 0, col = k % perRow;
        const x = 40 + col * ((CW - 80) / (perRow - 1)) + (row % 2) * 12 + (this.r() - 0.5) * 6;
        this.idx[id] = this.b.length;
        this.b.push({ id, x, y: 560 - row * 30, vx: 0, vy: 0, fin: 0, best: 0, stuck: 0, wcd: 0 });
      });
      this.updMovers(0);
    }
    start() { this.ph = 'play'; }
    millSegs(m) {
      const out = [];
      if (m.osc) { out.push({ x1: m.x, y1: m.y, x2: m.x + Math.cos(m.a) * m.L, y2: m.y + Math.sin(m.a) * m.L, k: 'pend', m }); return out; }   // 진자: 축에서 아래로 한 팔
      for (let k = 0; k < 2; k++) {
        const a = m.a + k * Math.PI / 2, cx = Math.cos(a) * m.L, cy = Math.sin(a) * m.L;
        out.push({ x1: m.x - cx, y1: m.y - cy, x2: m.x + cx, y2: m.y + cy, k: 'mill', m });
      }
      return out;
    }
    updMovers(t) {
      for (const s of this.course.movers) { const x = s.cx + Math.sin(t * s.w + s.ph) * s.amp; s.vx = Math.cos(t * s.w + s.ph) * s.amp * s.w; s.x1 = x - s.half; s.x2 = x + s.half; s.y1 = s.y2 = s.cy; }
      for (const s of this.course.segs) if (s.k === 'gate') s.open = ((t + s.ph) % s.per) < s.per * 0.5 ? 1 : 0;
      for (const z of this.course.zones) if (z.k === 'lift') z.on = ((t + z.ph) % z.per) < z.act ? 1 : 0;
    }
    collideSeg(b, s, e) {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy; if (!L2) return;
      let t = ((b.x - s.x1) * dx + (b.y - s.y1) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.x1 + dx * t, py = s.y1 + dy * t; let nx = b.x - px, ny = b.y - py; const d = Math.hypot(nx, ny);
      if (d >= BR || d === 0) return;
      nx /= d; ny /= d; b.x = px + nx * BR; b.y = py + ny * BR;
      let svx = s.vx || 0, svy = 0;
      if (s.m) { svx = -s.m.wn * (py - s.m.y); svy = s.m.wn * (px - s.m.x); }   // 돌고 있는 날개·진자의 속도
      const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
      if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.vx = b.vx * 0.995 + svx * 0.02; b.vy = b.vy * 0.995 + svy * 0.02; }
    }
    collideBall(b, o) {
      let nx = b.x - o.x, ny = b.y - o.y; const d = Math.hypot(nx, ny), rr = BR + o.r;
      if (d >= rr || d === 0) return;
      nx /= d; ny /= d; b.x = o.x + nx * rr; b.y = o.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { const e = o.e; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (o.k === 'bumper') { b.vx += nx * 160; b.vy += ny * 160; } }
    }
    zone(b, z, h) {
      if (z.k === 'warp') {
        if (b.wcd > 0 || (b.wz && b.wz[z.id]) || Math.hypot(b.x - z.x, b.y - z.y) > z.r) return;   // 같은 파이프에는 한 번만 빠진다
        (b.wz = b.wz || {})[z.id] = 1; b.x = z.tx + (this.r() - 0.5) * 40; b.y = z.ty; b.vx = (this.r() - 0.5) * 200; b.vy = 0; b.wcd = 3; b.best = b.y; this.ev.push({ t: 'warp', id: b.id, x: z.x | 0, y: z.y | 0 });
        return;
      }
      if (b.x < z.x0 || b.x > z.x1 || b.y < z.y0 || b.y > z.y1) return;
      if (z.k === 'conv') b.vx += z.dir * 900 * h;
      else if (z.k === 'lift' && z.on) {
        b.vy = Math.min(b.vy, -300); b.vx *= 0.9;
        if (b.y < z.y0 + 60) { b.vx = z.out * 520; b.vy = -120; if (!b.lifted) { b.lifted = 1; this.ev.push({ t: 'lift', id: b.id }); } }
      } else if (z.k === 'kick' && z.fireNow) { b.vy = -950 - this.r() * 450; b.vx = (this.r() - 0.5) * 700; b.kicked = 1; }
    }
    step(dt) {
      if (this.ph !== 'play') return;
      this.left -= dt; dt *= this.spd;
      const C = this.course, sub = Math.max(1, Math.ceil(dt * 240)), h = dt / sub;
      // 병목 발사대: 깔때기 목에 구슬이 2개 이상 몰려 있고 준비가 됐으면 한꺼번에 위로 쏘아 올린다
      for (const z of C.zones) if (z.k === 'kick') {
        z.cd -= dt; z.fire = Math.max(0, z.fire - dt); z.fireNow = false;
        if (z.cd <= 0) { let n = 0; for (const b of this.b) if (!b.fin && b.x > z.x0 && b.x < z.x1 && b.y > z.y0 && b.y < z.y1) n++; if (n >= 2) { z.fireNow = true; z.fire = 0.45; z.cd = 1.8 + this.r() * 1.4; this.ev.push({ t: 'kick', x: (z.x0 + z.x1) / 2 | 0, y: z.y1 | 0, n }); } }
      }
      for (let s = 0; s < sub; s++) {
        this.t += h; this.updMovers(this.t);
        for (const m of C.mills) { if (m.osc) { const q = this.t * m.w0 + m.ph; m.a = m.a0 + m.amp * Math.sin(q); m.wn = m.amp * m.w0 * Math.cos(q); } else { m.a += m.w * h; m.wn = m.w; } }
        const msegs = []; C.mills.forEach(m => msegs.push(...this.millSegs(m)));
        const grid = new Map();
        for (const b of this.b) { if (b.fin) continue; const key = ((b.x / 32) | 0) + ',' + ((b.y / 32) | 0); (grid.get(key) || grid.set(key, []).get(key)).push(b); }
        for (const b of this.b) {
          if (b.fin) continue;
          if (b.wcd > 0) b.wcd -= h;
          b.vy += 900 * h;
          const sp = Math.hypot(b.vx, b.vy); if (sp > 1500) { b.vx *= 1500 / sp; b.vy *= 1500 / sp; }
          b.x += b.vx * h; b.y += b.vy * h;
          if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.5; } if (b.x > CW - BR) { b.x = CW - BR; b.vx = -Math.abs(b.vx) * 0.5; }
          if (b.y < 20) { b.y = 20; b.vy = Math.abs(b.vy) * 0.3; }
          const B = C.bk[Math.max(0, Math.floor(b.y / BK))];
          if (B) {
            for (const sg of B.segs) { if (sg.k === 'gate' && sg.open) continue; if (Math.max(sg.y1, sg.y2) + BR < b.y || Math.min(sg.y1, sg.y2) - BR > b.y) continue; this.collideSeg(b, sg, sg.k === 'belt' ? 0.1 : 0.35); }
            for (const o of B.bumps) { if (Math.abs(o.y - b.y) > o.r + BR) continue; this.collideBall(b, o); }
            for (const z of B.zones) this.zone(b, z, h);
          }
          for (const sg of C.movers) { if (Math.abs(sg.y1 - b.y) > BR + 2) continue; this.collideSeg(b, sg, 0.6); }
          for (const sg of msegs) { if (Math.abs(sg.m.y - b.y) > sg.m.L + BR) continue; this.collideSeg(b, sg, 0.5); }
          const gx = (b.x / 32) | 0, gy = (b.y / 32) | 0;
          for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iy = gy - 1; iy <= gy + 1; iy++) {
            const cell = grid.get(ix + ',' + iy); if (!cell) continue;
            for (const o of cell) {
              if (o === b || o.fin) continue;
              let nx = b.x - o.x, ny = b.y - o.y; const d = Math.hypot(nx, ny);
              if (d >= BR * 2 || d === 0) continue;
              nx /= d; ny /= d; const push = (BR * 2 - d) / 2; b.x += nx * push; b.y += ny * push; o.x -= nx * push; o.y -= ny * push;
              const vn = (b.vx - o.vx) * nx + (b.vy - o.vy) * ny;
              if (vn < 0) { const j = -(1 + 0.6) * vn / 2; b.vx += j * nx; b.vy += j * ny; o.vx -= j * nx; o.vy -= j * ny; }
            }
          }
          if (b.y >= this.FIN) { b.fin = this.order.length + 1; b.time = +this.t.toFixed(2); this.order.push(b.id); this.ev.push({ t: 'fin', id: b.id, rank: b.fin }); }
        }
      }
      for (const z of C.zones) if (z.k === 'kick') z.fireNow = false;
      for (const b of this.b) { if (b.lifted && b.y > b.best + 200) b.lifted = 0; }
      // 오래 갇힌 구슬은 살짝 흔들어 준다(엘리베이터에 탄 동안은 빼고)
      for (const b of this.b) {
        if (b.fin) continue;
        if (b.y > b.best + 25) { b.best = b.y; b.stuck = 0; } else if ((b.stuck += dt) > 4) { b.stuck = 0; b.best = b.y; b.vx = (this.r() - 0.5) * 500; b.vy = -150; }
      }
      if (this.left <= 0 || this.order.length === this.b.length) { this.left = Math.max(0, this.left); this.ph = 'done'; }
    }
    ranking() {
      const fin = this.order.map((id, k) => ({ id, rank: k + 1, done: true }));
      const rest = this.b.filter(b => !b.fin).sort((a, b) => b.y - a.y).map((b, k) => ({ id: b.id, rank: fin.length + k + 1, done: false }));
      return fin.concat(rest);
    }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    snap() {
      const p = []; for (const b of this.b) p.push(b.x | 0, b.y | 0);
      return { p, ids: this.b.map(b => b.id), ord: this.order.slice(), mills: this.course.mills.map(m => +m.a.toFixed(2)), left: Math.max(0, +this.left.toFixed(1)), ph: this.ph };
    }
  }
  Marble.CW = CW; Marble.CH = CH; Marble.BR = BR; Marble.FIN = FIN;

  return { norm, moleWinner, beatPos, beatHit, tenGrade, fmt2, tasteScore, Solo, diffHit, spamLock, buildCourse, Marble };
});
