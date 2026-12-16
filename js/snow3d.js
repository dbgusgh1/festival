/* 25 ⛄ 눈싸움 깃발 빼앗기 (겨울 운동장) — v4.4
   학교탈출 「3인칭 눈싸움」(ref/snow-zone, Three.js r128)의 겨울 운동장·눈 벽·눈사람·조작을 30명 15:15 깃발 빼앗기로 옮긴 화면.
   · 판정은 js/sim3.js 의 Sim3.Snow (교실 화면 한 곳). 이 파일은 그리기와 폰 조작만 한다.
   · 교실 TV: 플레이어를 10초씩 돌아가며 그 학생 등 뒤 3인칭 + 점수판.  학생 폰: 내 눈사람 등 뒤 3인칭(내 입력으로 바로 움직이고 교실 화면 값으로 살짝 보정).
   · Three.js 는 ox3d.js 와 같은 주소(jsdelivr three@0.160.0)에서 불러온다. 못 불러오면 위에서 보는 2D 화면으로 그린다(조작은 같음).
   · 30명이라 가볍게: 눈사람은 가까운 몇 명만 관절이 움직이는 자세한 모양(그리기 6번), 나머지는 한 덩어리(1번·삼각형 약 300개),
     이름표·둥근 그림자·눈덩이는 각각 한 번에 모아 그린다. fps 가 떨어지면 화질을 스스로 낮춘다(눈 내림 → 먼 배경·그림자 → 해상도).
   · 맨 아래에서 JOYDEF.snow 로 등록한다(host.js·player.js 가 부름). */
const SNOW3D = (function () {
  const URL3 = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';   // ox3d.js 와 같은 주소(새 CDN 없음)
  const SNOW = Sim3.Snow, C = SNOW.C, PI = Math.PI;
  const TEAMC = [{ name: '빨강', hex: '#ff5a5f', dark: '#b8323a', scarf: '#e0423a', hat: '#e0423a', hat2: '#a92c27' }, { name: '파랑', hex: '#3d8bff', dark: '#1c56b8', scarf: '#2f6fe0', hat: '#2f6fe0', hat2: '#1f4ea8' }];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
  const angd = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
  const isPhone = () => document.body.classList.contains('phone');
  let loading = null, W = null, failed = false, loadT0 = 0;
  function load() {
    if (loading) return loading; loadT0 = performance.now();
    let imp; try { imp = new Function('u', 'return import(u)'); } catch (e) { imp = null; }   // 아주 오래된 브라우저에서 이 파일 전체가 멈추지 않게
    loading = (imp ? imp(URL3) : Promise.reject(new Error('import 없음'))).then(T => { W = build(T); failed = false; }).catch(e => { failed = true; console.warn('눈싸움 3D를 불러오지 못해 2D 화면으로 그려요:', e && e.message || e); });
    return loading;
  }
  const slow = () => !W && !failed && loadT0 && performance.now() - loadT0 > 9000;   // 9초 넘게 못 받으면 일단 2D로(나중에 받아지면 3D로 바뀜)
  function n3(x, y, z) { return Math.sin(x * 1.9 + y * 2.7 + Math.sin(z * 1.3)) * 0.5 + Math.sin(z * 3.7 - x * 2.3 + y * 1.1) * 0.3 + Math.sin(x * 6.1 + z * 5.3 - y * 4.7) * 0.15; }

  /* ═══════════ 3D 세계 만들기 ═══════════ */
  function build(THREE) {
    const PHONE = isPhone();
    const canvas = document.createElement('canvas'); canvas.id = 'snow3d';
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, powerPreference: 'high-performance', stencil: false });
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.15, 420);
    scene.fog = new THREE.Fog(0xe6edf5, 48, 175);
    (function sky() { const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#4f86cf'); gr.addColorStop(0.5, '#9fc1ea'); gr.addColorStop(0.78, '#e6edf5'); gr.addColorStop(1, '#e6edf5'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; })();
    scene.add(new THREE.HemisphereLight(0xe4edff, 0x9aabc8, 2.35));
    const sun = new THREE.DirectionalLight(0xfff0dc, 1.55); sun.position.set(-0.45, 0.62, 0.55).multiplyScalar(60); scene.add(sun);
    const VC = new THREE.MeshLambertMaterial({ vertexColors: true });   // 눈·눈사람·배경이 모두 이 재질 하나(꼭짓점 색)
    const col = h => new THREE.Color(h);
    /* 여러 도형을 하나로 합쳐 그리기 호출을 줄인다 */
    function GB() { this.p = []; this.n = []; this.c = []; this.i = []; this.nv = 0; }
    const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3(), _c = new THREE.Color();
    GB.prototype.add = function (geo, m, color) {   // color: THREE.Color 또는 (x, y, z, ny) => THREE.Color
      const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, base = this.nv, fn = typeof color === 'function';
      if (m) _m3.getNormalMatrix(m);
      for (let k = 0; k < P.count; k++) {
        _v.fromBufferAttribute(P, k); _n.fromBufferAttribute(N, k); if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_m3).normalize(); }
        this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); const c = fn ? color(_v.x, _v.y, _v.z, _n.y) : color; this.c.push(c.r, c.g, c.b);
      }
      if (I) for (let k = 0; k < I.count; k++) this.i.push(base + I.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
      this.nv += P.count; return this;
    };
    GB.prototype.build = function () { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; };
    const M4 = (x, y, z, sx, sy, sz, rx, ry, rz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));
    const ICO1 = new THREE.IcosahedronGeometry(1, 1), ICO0 = new THREE.IcosahedronGeometry(1, 0), OCT = new THREE.OctahedronGeometry(1, 0), BOX = new THREE.BoxGeometry(1, 1, 1);
    const cHi = col('#fbfdff'), cMid = col('#e2ebf7'), cLo = col('#9db3d6');
    /* 눈 덩어리 하나(울퉁불퉁한 공): 아래는 푸르스름, 위는 하얗게 */
    function lump(gb, cx, cy, cz, rx, ry, rz, hRef, seed, geo) {
      const P = (geo || ICO1).attributes.position, base = gb.nv;
      for (let k = 0; k < P.count; k++) {
        const ux = P.getX(k), uy = P.getY(k), uz = P.getZ(k); let px = cx + ux * rx, py = cy + uy * ry, pz = cz + uz * rz;
        const d = 1 + n3(px * 1.2 + seed, py * 1.2, pz * 1.2) * 0.2 + n3(px * 3.1, py * 3.1 + seed, pz * 3.1) * 0.09;
        px = cx + ux * rx * d; py = Math.max(-0.05, cy + uy * ry * d); pz = cz + uz * rz * d;
        let nx = ux / rx, ny = uy / ry, nz = uz / rz; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        let a = clamp(py / (hRef || 1), 0, 1); a = a * a * (3 - 2 * a); _c.copy(cLo).lerp(cMid, a).lerp(cHi, Math.max(0, ny) * a * 0.9); if (ny < 0) _c.multiplyScalar(1 + ny * 0.18);
        gb.p.push(px, py, pz); gb.n.push(nx, ny, nz); gb.c.push(_c.r, _c.g, _c.b); gb.i.push(base + k);
      }
      gb.nv += P.count;
    }
    let ws = 20261216; const wr = () => { ws = (ws * 1664525 + 1013904223) >>> 0; return ws / 4294967296; };

    /* ---------- 땅: 눈밭 그림 한 장(벽 그늘·진지 색·가운데 선을 그려 넣음) ---------- */
    (function ground() {
      const GW = 58, GH = 90, k = PHONE ? 9 : 16, cv = document.createElement('canvas'); cv.width = GW * k; cv.height = GH * k; const g = cv.getContext('2d');
      const X = x => (x + GW / 2) * k, Z = z => (z + GH / 2) * k;
      g.fillStyle = '#f1f5fb'; g.fillRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < (PHONE ? 900 : 2600); i++) { const v = 222 + Math.random() * 30 | 0; g.fillStyle = `rgba(${v - 10},${v - 4},${v + 3},${0.2 + Math.random() * 0.3})`; g.beginPath(); g.arc(Math.random() * cv.width, Math.random() * cv.height, (0.1 + Math.random() * 0.35) * k, 0, 7); g.fill(); }
      for (let i = 0; i < 60; i++) { const x = Math.random() * cv.width, y = Math.random() * cv.height, r = (1 + Math.random() * 3) * k, gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(200,216,238,.35)'); gr.addColorStop(1, 'rgba(200,216,238,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      // 진지: 팀 색 바닥 + 깃발 받침 둘레(여기까지 가져오면 +1)
      [0, 1].forEach(tm => { const z = C.FZ * (tm ? -1 : 1), T = TEAMC[tm], gr = g.createRadialGradient(X(0), Z(z), k, X(0), Z(z), C.BASE_R * k); gr.addColorStop(0, T.hex + '66'); gr.addColorStop(0.75, T.hex + '2e'); gr.addColorStop(1, T.hex + '00'); g.fillStyle = gr; g.beginPath(); g.arc(X(0), Z(z), C.BASE_R * k, 0, 7); g.fill();
        g.setLineDash([0.7 * k, 0.5 * k]); g.lineWidth = 0.22 * k; g.strokeStyle = T.hex; g.beginPath(); g.arc(X(0), Z(z), C.CAP_R * k, 0, 7); g.stroke(); g.setLineDash([]);
        const s = tm ? -1 : 1; g.fillStyle = 'rgba(255,205,60,.55)'; g.beginPath(); g.arc(X(C.ITEM[0] * s), Z(C.ITEM[1] * s), 0.9 * k, 0, 7); g.fill(); });
      g.setLineDash([1.2 * k, 0.9 * k]); g.lineWidth = 0.18 * k; g.strokeStyle = 'rgba(140,165,205,.7)'; g.beginPath(); g.moveTo(X(-C.AX), Z(0)); g.lineTo(X(C.AX), Z(0)); g.stroke(); g.setLineDash([]);
      // 눈 벽·둑 아래 그늘(굵기를 줄여 가며 여러 번 겹쳐 부드럽게)
      g.lineCap = 'round';
      for (let pass = 0; pass < 4; pass++) { g.strokeStyle = 'rgba(120,150,200,.16)'; g.lineWidth = (C.WR * 2 + 1.9 - pass * 0.5) * k; SNOW.WALLS.forEach(a => { g.beginPath(); g.moveTo(X(a[0] - 0.25), Z(a[1] - 0.2)); g.lineTo(X(a[2] - 0.25), Z(a[3] - 0.2)); g.stroke(); }); g.lineWidth = (3.4 - pass * 0.7) * k; g.strokeRect(X(-C.AX - 1.2), Z(-C.AZ - 1.2), (C.AX * 2 + 2.4) * k, (C.AZ * 2 + 2.4) * k); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = PHONE ? 2 : 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), new THREE.MeshLambertMaterial({ map: t })); m.rotation.x = -PI / 2; scene.add(m);
      const o = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ color: 0xf1f5fb })); o.rotation.x = -PI / 2; o.position.y = -0.03; scene.add(o);
    })();

    /* ---------- 눈 벽(판정과 같은 자리) + 바깥 눈 둑: 구역(12곳)별로 합쳐서 화면 밖은 안 그리고, 먼 구역은 각이 적은 모양으로 바꿔 그린다 ---------- */
    const wallCh = [];
    (function walls() {
      const ch = {}; const gbOf = (x, z) => { const k = (x < 0 ? 0 : 1) + ',' + Math.floor((z + 40.01) / 13.4); return ch[k] || (ch[k] = { hi: new GB(), lo: new GB() }); };
      const both = (g, cx, cy, cz, rx, ry, rz, h, sd, small) => { lump(g.hi, cx, cy, cz, rx, ry, rz, h, sd, small ? ICO0 : ICO1); lump(g.lo, cx, cy, cz, rx, ry, rz, h, sd, ICO0); };
      SNOW.WALLS.forEach(a => {
        const ax = a[0], az = a[1], dx = a[2] - ax, dz = a[3] - az, h = a[4], len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len, n = Math.max(2, Math.round(len / 1.2)) + 1, g = gbOf(ax + dx / 2, az + dz / 2);
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), e = i === 0 || i === n - 1 ? 0.9 : 1, cx = ax + dx * t + (wr() - 0.5) * 0.15, cz = az + dz * t + (wr() - 0.5) * 0.15;
          both(g, cx + nx * (wr() - 0.5) * 0.2, h * 0.4, cz + nz * (wr() - 0.5) * 0.2, (0.82 + wr() * 0.12) * e, h * (0.6 + wr() * 0.06), (0.82 + wr() * 0.12) * e, h, wr() * 20, false);
          const r = (0.36 + wr() * 0.16) * e, sd = wr() < 0.5 ? -1 : 1; both(g, cx + nx * sd * 0.22, h - r * 0.62, cz + nz * sd * 0.22, r * 1.15, r * 0.85, r * 1.15, h, wr() * 20, true);
          if (wr() < 0.4) { const r2 = 0.2 + wr() * 0.16, s2 = wr() < 0.5 ? -1 : 1; lump(g.hi, cx + nx * s2 * (0.85 + wr() * 0.25), r2 * 0.4, cz + nz * s2 * (0.85 + wr() * 0.25), r2 * 1.2, r2 * 0.8, r2 * 1.2, h, wr() * 20, ICO0); }
        }
      });
      const X = C.AX + 1.5, Z = C.AZ + 1.5;
      [[-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z], [-X, Z, -X, -Z]].forEach(s => {
        const dx = s[2] - s[0], dz = s[3] - s[1], len = Math.hypot(dx, dz), n = Math.round(len / 2.4), ox = Math.abs(dx) < 0.01 ? Math.sign(s[0]) : 0, oz = Math.abs(dz) < 0.01 ? Math.sign(s[1]) : 0;
        for (let i = 0; i <= n; i++) { const t = i / n, cx = s[0] + dx * t, cz = s[1] + dz * t, r = 1.3 + wr() * 0.4, g = gbOf(clamp(cx, -C.AX, C.AX), clamp(cz, -C.AZ, C.AZ)); both(g, cx + ox * 0.5 + (wr() - 0.5) * 0.4, r * 0.5, cz + oz * 0.5 + (wr() - 0.5) * 0.4, r * 1.25, r, r * 1.25, 2.2, wr() * 20, false); if (wr() < 0.5) { const r2 = 0.7 + wr() * 0.3; lump(g.hi, cx + ox * 1.3 + (wr() - 0.5), 1.5 + wr() * 0.3, cz + oz * 1.3 + (wr() - 0.5), r2 * 1.2, r2 * 0.8, r2 * 1.2, 2.2, wr() * 20, ICO0); } }
      });
      for (const k in ch) { const hi = new THREE.Mesh(ch[k].hi.build(), VC), lo = new THREE.Mesh(ch[k].lo.build(), VC), c = hi.geometry.boundingSphere.center; lo.visible = false; scene.add(hi, lo); wallCh.push({ hi, lo, x: c.x, z: c.z }); }
    })();

    /* ---------- 먼 배경(화질을 낮추면 끔): 학교 건물·체육관·소나무·산 ---------- */
    const backdrop = new THREE.Group(); scene.add(backdrop);
    (function far() {
      const N = new GB(), S = new GB(), gb = z => (z < 0 ? N : S), cone = new THREE.ConeGeometry(1, 1, 7), cyl = new THREE.CylinderGeometry(1, 1, 1, 6);
      const cm0 = col('#aebfd8'), cm1 = col('#f6f9fd'), cg0 = col('#2f6b46'), cg1 = col('#eef5f0'), tmp = new THREE.Color();
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2 + 0.2, R = 150 + wr() * 50, h = 30 + wr() * 30, r = 42 + wr() * 22, z = -Math.cos(a) * R; gb(z).add(cone, M4(Math.sin(a) * R, h / 2 - 2, z, r, h, r, 0, wr() * 3, 0), (x, y) => tmp.copy(cm0).lerp(cm1, clamp((y - h * 0.25) / (h * 0.5), 0, 1))); }
      const pine = (x, z, s) => { const G = gb(z); G.add(cyl, M4(x, 0.7 * s, z, 0.2 * s, 1.4 * s, 0.2 * s), col('#6b4a2e')); for (let k = 0; k < 3; k++) { const y0 = (1.2 + k * 1.15) * s, hh = (2.0 - k * 0.3) * s, rr = (1.5 - k * 0.38) * s; G.add(cone, M4(x, y0 + hh / 2, z, rr, hh, rr, 0, k, 0), (px, py) => tmp.copy(cg0).lerp(cg1, clamp((py - y0) / hh * 1.1 - 0.25, 0, 1))); } };
      for (let i = 0; i < 12; i++) { const z = -44 + i * 8 + wr() * 3; pine(-(C.AX + 6 + wr() * 5), z, 1.3 + wr() * 0.7); pine(C.AX + 6 + wr() * 5, z + 3, 1.3 + wr() * 0.7); }
      for (let i = 0; i < 7; i++) { pine(-30 + i * 10 + wr() * 3, 56 + wr() * 8, 1.5 + wr() * 0.8); if (Math.abs(-30 + i * 10) > 34) pine(-30 + i * 10, -(52 + wr() * 4), 1.5 + wr() * 0.6); }
      // 학교 건물(파랑 진지 뒤): 3층, 창문, 현관, 시계탑
      const bx = (G, w, h, d, c, x, y, z) => G.add(BOX, M4(x, y, z, w, h, d), col(c));
      const bz = -(C.AZ + 16);
      bx(N, 62, 12, 9, '#e9dcc0', 0, 6, bz); bx(N, 64, 0.8, 10.4, '#9c5b43', 0, 12.4, bz); bx(N, 62, 1.2, 9.6, '#f4f7fb', 0, 13.2, bz);
      for (let r = 0; r < 3; r++) for (let c2 = -11; c2 <= 11; c2++) { if (Math.abs(c2) <= 1 && r === 0) continue; bx(N, 1.9, 1.9, 0.2, r === 1 && c2 % 4 === 0 ? '#ffe9a8' : '#8fb9de', c2 * 2.6, 2.4 + r * 3.6, bz + 4.55); }
      bx(N, 6, 3.6, 0.3, '#5f7682', 0, 1.8, bz + 4.6); bx(N, 9, 0.5, 3.4, '#f4f7fb', 0, 4.1, bz + 6);
      bx(N, 6, 6, 6, '#e3d3ae', 0, 16.5, bz); bx(N, 6.8, 0.7, 6.8, '#9c5b43', 0, 19.8, bz); bx(N, 6.4, 0.8, 6.4, '#f4f7fb', 0, 20.5, bz); N.add(cyl, M4(0, 16.5, bz + 3.05, 2.1, 0.2, 2.1, PI / 2), col('#ffffff')); bx(N, 0.18, 1.4, 0.1, '#1d2433', 0, 17.1, bz + 3.2); bx(N, 1.1, 0.14, 0.1, '#ef4b4b', 0.5, 16.5, bz + 3.2);
      // 체육관(빨강 진지 뒤)
      const gz = C.AZ + 17; bx(S, 30, 8, 14, '#e6ecf2', 0, 4, gz); S.add(new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, 0, PI), M4(0, 8, gz, 15.6, 30.6, 6, PI / 2, 0, PI / 2), col('#2f6bdf')); bx(S, 30.4, 0.6, 14.4, '#f4f7fb', 0, 8.1, gz); bx(S, 5, 3.4, 0.3, '#5f7682', 0, 1.7, gz - 7.1);
      for (let c2 = -4; c2 <= 4; c2++) if (c2) bx(S, 2, 1.6, 0.2, '#8fb9de', c2 * 3.2, 5.6, gz - 7.05);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const x = sx * (C.AX + 4.5), z = sz * (C.AZ + 4.5), G = gb(z); G.add(cyl, M4(x, 5, z, 0.14, 10, 0.14), col('#8a96a8')); bx(G, 1.6, 0.35, 0.9, '#fff7d6', x - sx * 0.5, 10.1, z - sz * 0.3); });
      backdrop.add(new THREE.Mesh(N.build(), VC), new THREE.Mesh(S.build(), VC));
    })();

    /* ---------- 눈사람: 원본 makeSnowman()의 생김새(눈덩이 3단·숯 눈과 입·단추·당근 코·목도리·비니·나뭇가지 팔), 모자·목도리만 팀 색 ---------- */
    const coal = col('#1c1b20'), orange = col('#f07c1d'), bark = col('#5b3a22'), white = col('#ffffff'), sLo = col('#a9bedd'), sHi = col('#fbfdff');
    const snowCol = (y0, y1) => (x, y, z, ny) => _c.copy(sLo).lerp(sHi, clamp((y - y0) / (y1 - y0) * 0.75 + Math.max(0, ny) * 0.45, 0, 1));
    const twigTo = (gb, m, len, r0, r1, sides) => gb.add(new THREE.CylinderGeometry(r1, r0, len, sides, 1), m.clone().multiply(M4(0, -len / 2, 0, 1, 1, 1, PI)), bark);   // 굵은 쪽이 위(어깨), 가는 쪽이 아래로
    function snowmanGeo(tm, near) {
      const T = TEAMC[tm], sc = col(T.scarf), hat = col(T.hat), hat2 = col(T.hat2), S = (r, w, h) => new THREE.SphereGeometry(r, w, h);
      if (!near) {   // 멀리 있는 눈사람: 한 덩어리
        const g = new GB();
        g.add(S(0.4, 8, 6), M4(0, 0.38, 0, 1, 0.96, 1), snowCol(0, 0.8)); g.add(S(0.3, 8, 5), M4(0, 0.93, 0), snowCol(0.6, 1.25)); g.add(S(0.25, 8, 5), M4(0, 1.43, 0), snowCol(1.15, 1.7));
        g.add(new THREE.SphereGeometry(1, 8, 3, 0, PI * 2, 0, 1.2), M4(0, 1.43, 0, 0.27, 0.26, 0.27, 0.18, 0, -0.1), hat); g.add(new THREE.TorusGeometry(0.235, 0.04, 3, 8), M4(0, 1.525, 0.02, 1, 1, 1, PI / 2 + 0.18), hat2); g.add(ICO0, M4(-0.05, 1.73, 0.06, 0.07), white);
        g.add(new THREE.TorusGeometry(0.2, 0.055, 3, 8), M4(0, 1.24, 0, 1, 1, 1, PI / 2), sc); g.add(BOX, M4(0.1, 1.06, -0.26, 0.1, 0.24, 0.04, 0.5), sc);
        g.add(new THREE.ConeGeometry(0.04, 0.24, 4), M4(0, 1.43, -0.355, 1, 1, 1, -PI / 2 - 0.12), orange); [-1, 1].forEach(sx => { g.add(OCT, M4(sx * 0.085, 1.495, -0.222, 0.04), coal); twigTo(g, M4(sx * 0.24, 1.01, 0, 1, 1, 1, 0, 0, sx * (PI / 2 - 0.45)), 0.52, 0.024, 0.012, 3); });
        return { far: g.build() };
      }
      const base = new GB().add(S(0.4, 14, 10), M4(0, 0.38, 0, 1, 0.96, 1), snowCol(0, 0.8)).build();
      const mid = new GB(); mid.add(S(0.3, 12, 9), M4(0, 0.25, 0), snowCol(-0.05, 0.55)); [0.36, 0.24, 0.12].forEach(y => mid.add(ICO0, M4(0, y, -Math.sqrt(Math.max(0, 0.09 - (y - 0.25) * (y - 0.25))) - 0.005, 0.03), coal));
      mid.add(new THREE.TorusGeometry(0.19, 0.05, 5, 12), M4(0, 0.56, 0, 1, 1, 0.85, PI / 2), sc);
      const tail = new GB(); for (let i = 0; i < 4; i++) tail.add(BOX, M4(0, -0.06 - i * 0.06, 0, 0.1, 0.06, 0.035), i % 2 ? white : sc);
      const head = new GB(); head.add(S(0.25, 12, 9), M4(0, 0.15, 0), snowCol(-0.1, 0.4));
      [-1, 1].forEach(sx => head.add(ICO0, M4(sx * 0.085, 0.215, -0.222, 0.036, 0.04, 0.028, 0, -sx * 0.38, 0), coal));
      for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3, mx = Math.sin(a) * 0.095, my = 0.1 - Math.cos(a) * 0.035 + 0.035; head.add(OCT, M4(mx, my, -Math.sqrt(Math.max(0, 0.0625 - (my - 0.15) * (my - 0.15) - mx * mx)) + 0.004, 0.018), coal); }
      head.add(new THREE.ConeGeometry(0.04, 0.24, 6), M4(0, 0.15, -0.355, 1, 1, 1, -PI / 2 - 0.12, 0, 0.05), orange);
      head.add(new THREE.SphereGeometry(1, 12, 4, 0, PI * 2, 0, 1.2), M4(0, 0.15, 0, 0.262, 0.25, 0.265, 0.18, 0, -0.1), hat); head.add(new THREE.TorusGeometry(0.232, 0.036, 4, 12), M4(0, 0.245, 0.02, 1, 1, 1, PI / 2 + 0.18, 0.1, 0), hat2); head.add(ICO0, M4(-0.05, 0.45, 0.06, 0.075), white);
      const arms = [-1, 1].map(sx => { const g = new GB(), m = M4(0, 0, 0, 1, 1, 1, 0, 0, sx * (PI / 2 - 0.45)); twigTo(g, m, 0.3, 0.022, 0.016, 5); const e = m.clone().multiply(M4(0, -0.3, 0)); twigTo(g, e, 0.24, 0.016, 0.008, 5); twigTo(g, e.clone().multiply(M4(0, -0.2, 0, 1, 1, 1, 0, 0, 0.6)), 0.1, 0.009, 0.004, 3); twigTo(g, e.clone().multiply(M4(0, -0.2, 0, 1, 1, 1, 0, 0, -0.5)), 0.09, 0.008, 0.004, 3); return g.build(); });
      return { base, mid: mid.build(), tail: tail.build(), head: head.build(), arms };
    }
    const GEO = { near: [snowmanGeo(0, true), snowmanGeo(1, true)], far: [snowmanGeo(0, false).far, snowmanGeo(1, false).far], hand: new THREE.SphereGeometry(0.07, 6, 5) };
    const whiteM = new THREE.MeshLambertMaterial({ color: 0xf6f9fd });
    /* 멀리 있는 눈사람은 팀마다 한 번에 모아 그린다(그리기 2번으로 26명) */
    const farI = [0, 1].map(tm => { const m = new THREE.InstancedMesh(GEO.far[tm], VC, 64); m.frustumCulled = false; m.count = 0; scene.add(m); return m; }), farN = [0, 0], _e = new THREE.Euler(0, 0, 0, 'YXZ');
    /* 자세한 눈사람(가까운 친구용): 원본과 같은 마디(아래 → 가운데 → 머리, 어깨)를 가진다 */
    function makeRig() {
      const R = { body: new THREE.Group(), ph: Math.random() * 6, arm: 'idle', armT: 0, flinch: 0, down: -1, crouch: 0, spd: 0, scoop: 0, tm: -1 }, add = (par, geo) => { const m = new THREE.Mesh(geo, VC); par.add(m); return m; };
      R.base = new THREE.Group(); R.body.add(R.base); add(R.base, GEO.near[0].base);
      R.mid = new THREE.Group(); R.mid.position.y = 0.68; R.base.add(R.mid); R.midM = add(R.mid, GEO.near[0].mid);
      R.tail = new THREE.Group(); R.tail.position.set(0.1, 0.52, -0.2); R.tail.rotation.set(0.6, 0, 0.15); R.mid.add(R.tail); R.tailM = add(R.tail, GEO.near[0].tail);
      R.head = new THREE.Group(); R.head.position.y = 0.6; R.mid.add(R.head); R.headM = add(R.head, GEO.near[0].head);
      R.arms = [-1, 1].map((sx, k) => { const A = new THREE.Group(); A.position.set(sx * 0.24, 0.33, 0); R.mid.add(A); add(A, GEO.near[0].arms[k]); return A; });
      R.handBall = new THREE.Mesh(GEO.hand, whiteM); R.handBall.position.set(Math.sin(PI / 2 - 0.45) * 0.57, -Math.cos(PI / 2 - 0.45) * 0.57, 0); R.handBall.visible = false; R.arms[1].add(R.handBall);
      return R;
    }
    function rigTeam(R, tm) { if (R.tm === tm) return; R.tm = tm; const G = GEO.near[tm]; R.midM.geometry = G.mid; R.tailM.geometry = G.tail; R.headM.geometry = G.head; }
    /* 원본 animSnow(): 통통 튀며 걷기 · 쪼그리면 납작 · 눈 뭉치기 · 나뭇가지 팔로 와인드업·던지기 · 맞으면 움찔 · 녹으면 머리가 굴러떨어지고 무너짐 */
    function animRig(R, dt, st, t) {
      const k = Math.min(1, dt * 10); R.crouch = lerp(R.crouch, st.crouch ? 1 : 0, Math.min(1, dt * 9)); R.spd = lerp(R.spd, st.spd, k); const run = Math.min(1, R.spd / 4.5), c = R.crouch;
      if (R.down >= 0) { R.down += dt; const d = Math.min(1, R.down / 0.8), e = 1 - Math.pow(1 - d, 3); R.head.position.set(0.85 * e, 0.6 - 0.55 * e, -0.45 * e); R.head.rotation.set(-1.2 * e, 0, 1.6 * e); R.mid.position.set(-0.1 * e, 0.68 - 0.35 * e, 0.05 * e); R.mid.rotation.z = -0.5 * e; R.base.scale.set(1 + 0.25 * e, 1 - 0.35 * e, 1 + 0.25 * e); R.arms[0].rotation.z = -0.9 * e; R.arms[1].rotation.z = 0.9 * e; R.handBall.visible = false; return; }
      R.head.position.set(0, 0.6, 0); R.mid.position.set(0, 0.68, 0); R.mid.rotation.z = 0;
      R.ph += dt * (4 + R.spd * 2.2); const hop = Math.abs(Math.sin(R.ph)) * run * (1 - c), land = Math.max(0, 1 - Math.abs(Math.sin(R.ph)) * 4) * run;
      R.body.position.y = hop * 0.14; const sq = c * 0.36 + land * 0.08; R.base.scale.set(1 + sq * 0.35, 1 - sq * 0.5, 1 + sq * 0.35);
      R.mid.position.y = 0.68 * (1 - sq * 0.5); R.body.rotation.z = Math.sin(R.ph) * 0.1 * run; R.body.rotation.x = -0.12 * run;
      R.flinch = Math.max(0, R.flinch - dt * 3); R.mid.rotation.x = R.flinch * 0.4 - 0.05 * run + c * 0.12; R.head.rotation.x = R.flinch * 0.35 + Math.sin(t * 1.7) * 0.03; R.head.rotation.z = Math.sin(t * 1.3 + R.ph * 0.5) * 0.05 + Math.sin(R.ph) * 0.08 * run;
      let aL = Math.sin(R.ph) * 0.5 * run, aR = -Math.sin(R.ph) * 0.5 * run, zL = 0, zR = 0, tw = 0;
      if (st.scoop && c > 0.6) { const sp = Math.sin(t * 12); aR = 0.9 + sp * 0.25; zR = -0.7; aL = 0.6 - sp * 0.2; zL = 0.6; }
      if (R.arm === 'wind') { const w = Math.min(1, R.armT); aR = lerp(aR, -2.0, w); zR = lerp(zR, -0.6, w); tw = -0.5 * w; aL = 0.6 * w; }
      else if (R.arm === 'throw') { R.armT += dt; const q = R.armT; if (q < 0.12) { const f = q / 0.12; aR = lerp(-2.0, 1.3, f); zR = lerp(-0.6, 0.1, f); tw = lerp(-0.5, 0.45, f); } else if (q < 0.45) { const f = (q - 0.12) / 0.33; aR = lerp(1.3, aR, f); tw = lerp(0.45, 0, f); } else R.arm = 'idle'; }
      const sk = Math.min(1, dt * (R.arm === 'throw' ? 32 : 12)), A = R.arms; A[0].rotation.x = lerp(A[0].rotation.x, aL, sk); A[1].rotation.x = lerp(A[1].rotation.x, aR, sk); A[0].rotation.z = lerp(A[0].rotation.z, zL, sk); A[1].rotation.z = lerp(A[1].rotation.z, zR, sk);
      R.mid.rotation.y = lerp(R.mid.rotation.y, tw, sk); R.head.rotation.y = -R.mid.rotation.y * 0.5;
      R.handBall.visible = R.arm === 'wind' || (R.arm === 'throw' && R.armT < 0.1) || !!st.big; R.handBall.scale.setScalar(st.big ? 2.2 : 1);
      R.tail.rotation.x = 0.6 - run * 0.35 - Math.sin(R.ph * 2) * 0.12 * run; R.tail.rotation.z = 0.15 + Math.sin(t * 2) * 0.05;
    }

    /* ---------- 입자(눈 터짐·눈가루): 원본 makeParticles() ---------- */
    const dotTex = (function () { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); })();
    const PT = (function (N) {
      const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), colA = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('pcol', new THREE.BufferAttribute(colA, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
      const m = new THREE.ShaderMaterial({ uniforms: { scale: { value: 600 }, map: { value: dotTex } }, transparent: true, depthWrite: false,
        vertexShader: 'attribute float size;attribute float alpha;attribute vec3 pcol;varying float vA;varying vec3 vC;uniform float scale;void main(){vA=alpha;vC=pcol;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*scale/max(0.1,-mv.z);gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'uniform sampler2D map;varying float vA;varying vec3 vC;void main(){vec4 t=texture2D(map,gl_PointCoord);if(vA<=0.003)discard;gl_FragColor=vec4(vC,t.a*vA);}' });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
      const P = { pts, N, i: 0, live: 0, k: 1, v: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), s0: new Float32Array(N), s1: new Float32Array(N), a0: new Float32Array(N), gr: new Float32Array(N), dr: new Float32Array(N) };
      P.emit = function (x, y, z, vx, vy, vz, s0, s1, life, a0, c, gr, dr) { const i = P.i; P.i = (P.i + 1) % N; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; P.v[i * 3] = vx; P.v[i * 3 + 1] = vy; P.v[i * 3 + 2] = vz; P.life[i] = life; P.max[i] = life; P.s0[i] = s0; P.s1[i] = s1; P.a0[i] = a0; P.gr[i] = gr || 0; P.dr[i] = dr || 0; colA[i * 3] = c[0]; colA[i * 3 + 1] = c[1]; colA[i * 3 + 2] = c[2]; P.live = 2; };
      P.step = function (dt) {
        if (!P.live) { pts.visible = false; return; } pts.visible = true; let any = false;
        for (let i = 0; i < N; i++) { if (P.life[i] <= 0) { if (al[i] > 0) al[i] = 0; continue; } any = true; P.life[i] -= dt; const k = 1 - P.life[i] / P.max[i], dr = Math.max(0, 1 - P.dr[i] * dt); P.v[i * 3] *= dr; P.v[i * 3 + 2] *= dr; P.v[i * 3 + 1] = P.v[i * 3 + 1] * dr - P.gr[i] * dt;
          pos[i * 3] += P.v[i * 3] * dt; pos[i * 3 + 1] += P.v[i * 3 + 1] * dt; pos[i * 3 + 2] += P.v[i * 3 + 2] * dt; if (pos[i * 3 + 1] < 0.03) { pos[i * 3 + 1] = 0.03; P.v[i * 3 + 1] *= -0.15; P.v[i * 3] *= 0.6; P.v[i * 3 + 2] *= 0.6; }
          sz[i] = P.s0[i] + (P.s1[i] - P.s0[i]) * k; al[i] = P.life[i] <= 0 ? 0 : P.a0[i] * (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9); }
        if (!any) P.live--; g.attributes.position.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.pcol.needsUpdate = true;
      };
      return P;
    })(PHONE ? 260 : 600);
    const WHITE = [1, 1, 1], ICE = [0.74, 0.84, 0.98], GOLD = [1, 0.85, 0.4], RINGS = [];
    function ring(x, y, z, r) {
      let m = null; for (let i = 0; i < RINGS.length; i++) if (!RINGS[i].visible) { m = RINGS[i]; break; }
      if (!m) { if (RINGS.length >= 6) return; m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 4; scene.add(m); RINGS.push(m); }
      m.visible = true; m.position.set(x, y, z); m.userData.t = 0; m.userData.r = r; m.scale.setScalar(0.05);
    }
    function burst(x, y, z, n, sp, big, noRing) {   // 눈 터짐(원본 burst)
      n = Math.ceil(n * PT.k);
      for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, u = Math.random() * 2 - 1, s = sp * (0.35 + Math.random() * 0.75), c = Math.sqrt(1 - u * u); PT.emit(x, y, z, Math.cos(a) * c * s, Math.abs(u) * s * 0.9 + sp * 0.3, Math.sin(a) * c * s, 0.09 + Math.random() * 0.11, 0.05, 0.5 + Math.random() * 0.5, 1, Math.random() < 0.5 ? ICE : WHITE, 11, 1.2); }
      if (!noRing) ring(x, y, z, big ? 2.4 : 1.1);
      for (let i = 0; i < Math.ceil(n * 0.4); i++) { const a = Math.random() * PI * 2, s = sp * 0.25 * Math.random(); PT.emit(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.3) * 0.3, z + (Math.random() - 0.5) * 0.3, Math.cos(a) * s, 0.4 + Math.random() * 0.8, Math.sin(a) * s, big ? 0.6 : 0.28, big ? 2.2 : 1.0, 0.7 + Math.random() * 0.5, 0.55, WHITE, -0.3, 2.5); }
    }
    /* 내리는 눈: 자리 계산을 그래픽 카드가 한다(폰 CPU를 쓰지 않음) */
    const snowfall = (function () {
      const N = PHONE ? 420 : 1100, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), s = new Float32Array(N); for (let i = 0; i < N; i++) { p[i * 3] = Math.random() * 60; p[i * 3 + 1] = Math.random() * 20; p[i * 3 + 2] = Math.random() * 60; s[i] = Math.random(); }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
      const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uS: { value: 60 } }, transparent: true, depthWrite: false,
        vertexShader: 'uniform float uT;uniform vec3 uC;uniform float uS;attribute float aS;void main(){vec3 p=position;p.y=mod(p.y-uT*(1.1+aS*0.7),20.0);p.x+=sin(uT*0.7+aS*40.0)*0.3;p.xz=mod(p.xz-uC.xz+30.0,60.0)-30.0+uC.xz;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=uS*(0.6+aS*0.6)/max(0.5,-mv.z);gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'void main(){float d=length(gl_PointCoord-0.5);if(d>0.5)discard;gl_FragColor=vec4(1.0,1.0,1.0,(0.5-d)*1.7);}' });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts); return pts;
    })();

    /* ---------- 눈덩이: 한 번에 모아 그린다 ---------- */
    const BALLN = 48, ballM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), BALLN); ballM.frustumCulled = false; ballM.count = 0; scene.add(ballM);
    const _mx = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), cBall = col('#f8fbff'), cBig = col('#ffd76a');
    for (let i = 0; i < BALLN; i++) ballM.setColorAt(i, cBall);
    /* ---------- 깃발 2개 + 큰 눈덩이 ⭐ 2개 ---------- */
    const clothM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const flags = [0, 1].map(tm => {
      const T = TEAMC[tm], g = new THREE.Group(), pole = new GB(); pole.add(new THREE.CylinderGeometry(0.035, 0.045, 2.3, 5), M4(0, 1.15, 0), col('#8a6a4a')); pole.add(ICO0, M4(0, 2.34, 0, 0.08), col('#ffd23f'));
      g.add(new THREE.Mesh(pole.build(), VC)); const cg = new THREE.PlaneGeometry(0.95, 0.6, 4, 1), cc = col(T.hex), ca = new Float32Array(cg.attributes.position.count * 3); for (let i = 0; i < ca.length; i += 3) { ca[i] = cc.r; ca[i + 1] = cc.g; ca[i + 2] = cc.b; } cg.setAttribute('color', new THREE.BufferAttribute(ca, 3));
      const cloth = new THREE.Mesh(cg, clothM); cloth.position.set(0.5, 1.95, 0); g.add(cloth);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 6, 1, true), new THREE.MeshBasicMaterial({ color: T.hex, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 6.5; beam.renderOrder = 2; g.add(beam);
      const stand = new THREE.Mesh(new GB().add(new THREE.CylinderGeometry(0.55, 0.75, 0.3, 8), M4(0, 0.15, 0), snowCol(0, 0.3)).build(), VC); stand.position.set(0, 0, C.FZ * (tm ? -1 : 1)); scene.add(stand);
      scene.add(g); return { g, cloth, beam, x: 0, z: C.FZ * (tm ? -1 : 1), y: 0, sc: 1, tilt: 0 };
    });
    const items = [0, 1].map(tm => { const s = tm ? -1 : 1, g = new THREE.Group(), b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshLambertMaterial({ color: 0xffd76a, emissive: 0x7a5200 })); g.add(b); const r = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 20), new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); r.rotation.x = -PI / 2; r.position.y = 0.06; g.add(r); g.position.set(C.ITEM[0] * s, 0, C.ITEM[1] * s); g.visible = false; scene.add(g); return { g, b, r }; });
    /* ---------- 이름표(30명을 그림 한 장 + 그리기 한 번) · 체력 점 · 둥근 그림자 ---------- */
    const NSLOT = 64, LW = 256, LH = 64, lcv = document.createElement('canvas'); lcv.width = 1024; lcv.height = 1024; const lg = lcv.getContext('2d'), ltex = new THREE.CanvasTexture(lcv); ltex.colorSpace = THREE.SRGBColorSpace;
    lg.fillStyle = '#fff'; lg.beginPath(); lg.arc(3 * LW + 32, 15 * LH + 32, 24, 0, 7); lg.fill();   // 마지막 칸: 체력 점에 쓰는 흰 동그라미
    function drawLabel(slot, name, tm, me) {
      const x = (slot % 4) * LW, y = ((slot / 4) | 0) * LH; lg.clearRect(x, y, LW, LH); lg.font = '900 34px "Noto Sans KR", sans-serif'; const w = Math.min(244, lg.measureText(name).width + 34);
      lg.fillStyle = me ? '#ffd23f' : TEAMC[tm].hex; lg.strokeStyle = me ? '#1d2433' : TEAMC[tm].dark; lg.lineWidth = 5; lg.beginPath(); const r = 24, x0 = x + LW / 2 - w / 2, y0 = y + 7, h = 50; lg.moveTo(x0 + r, y0); lg.arcTo(x0 + w, y0, x0 + w, y0 + h, r); lg.arcTo(x0 + w, y0 + h, x0, y0 + h, r); lg.arcTo(x0, y0 + h, x0, y0, r); lg.arcTo(x0, y0, x0 + w, y0, r); lg.closePath(); lg.fill(); lg.stroke();
      lg.fillStyle = me ? '#1d2433' : '#fff'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(name, x + LW / 2, y + 34, 220); ltex.needsUpdate = true;
    }
    const QN = NSLOT * 4;   // 칸마다 이름표 1 + 체력 점 3
    const labels = (function () {
      const g = new THREE.BufferGeometry(), pos = new Float32Array(QN * 12), uv = new Float32Array(QN * 8), cl = new Float32Array(QN * 12), idx = [];
      for (let q = 0; q < QN; q++) { const s = (q / 4) | 0, pip = q % 4, u0 = pip ? 3 * LW / 1024 : (s % 4) * LW / 1024, v1 = 1 - (pip ? 15 * LH / 1024 : ((s / 4) | 0) * LH / 1024), du = pip ? 64 / 1024 : LW / 1024, dv = LH / 1024; uv.set([u0, v1 - dv, u0 + du, v1 - dv, u0 + du, v1, u0, v1], q * 8); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3); cl.fill(1, q * 12, q * 12 + 12); }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ltex, transparent: true, depthWrite: false, vertexColors: true, fog: false })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
      return { m, pos, cl, g };
    })();
    const SHN = NSLOT + 20, shadows = (function () {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c2 = cv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(40,60,100,.75)'); gr.addColorStop(0.6, 'rgba(40,60,100,.4)'); gr.addColorStop(1, 'rgba(40,60,100,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
      const g = new THREE.BufferGeometry(), pos = new Float32Array(SHN * 12), uv = new Float32Array(SHN * 8), idx = []; for (let q = 0; q < SHN; q++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], q * 8); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3); }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.55 })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
      return { m, pos, g, n: 0 };
    })();
    function shadowAt(x, z, r) { const S = shadows; if (S.n >= SHN) return; const o = S.n++ * 12, p = S.pos; p[o] = x - r; p[o + 1] = 0.035; p[o + 2] = z + r; p[o + 3] = x + r; p[o + 4] = 0.035; p[o + 5] = z + r; p[o + 6] = x + r; p[o + 7] = 0.035; p[o + 8] = z - r; p[o + 9] = x - r; p[o + 10] = 0.035; p[o + 11] = z - r; }
    /* 던지기 궤도 점선 + 떨어질 자리 고리(폰) */
    const arcPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(46 * 3), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, depthTest: false, transparent: true, opacity: 0.95, fog: false })); arcPts.frustumCulled = false; arcPts.visible = false; arcPts.renderOrder = 8; scene.add(arcPts);
    const arcRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide, fog: false })); arcRing.visible = false; arcRing.renderOrder = 8; scene.add(arcRing);

    /* ═══════════ 상태 맞추기: 교실 화면(판정 그대로)·폰(받은 상태)이 같은 함수를 쓴다 ═══════════ */
    const A = {};   // 눈사람들 id → { root, far, rig, slot, buf … }
    const freeSlots = []; for (let i = NSLOT - 2; i >= 0; i--) freeSlots.push(i);
    const rigs = [], rigFree = [];
    const B = {};   // 날아가는 눈덩이 n → {…}
    const Wd = { THREE, canvas, renderer, scene, camera, A, B, PT, burst, ring, q: 0, t: 0, simT: 0, lastT: -1, lastQ: null, clock: null, key: '', pend: [], pred: [], shake: 0, fpsAcc: 0, fpsN: 0, fpsLow: 0, fps: 60, cpu: 0, size: '', info: { calls: 0, tris: 0 }, cam: { yaw: 0, x: 0, z: 0, id: null } };
    function reset() {
      for (const id in A) { scene.remove(A[id].root); if (A[id].rig) { rigFree.push(A[id].rig); A[id].root.remove(A[id].rig.body); } freeSlots.push(A[id].slot); delete A[id]; }
      for (const n in B) delete B[n]; farI[0].count = farI[1].count = 0; Wd.pred.length = 0; Wd.pend.length = 0; Wd.lastT = -1; Wd.lastQ = null; Wd.clock = null; Wd.key = ''; ballM.count = 0; arcPts.visible = arcRing.visible = false;
    }
    /* 화질 단계: 0 좋음 → 1 눈 내림 끔·해상도 1배 → 2 먼 배경·둥근 그림자 끔, 자세한 눈사람·눈 벽 줄임 → 3 해상도 0.62배 → 4 해상도 0.5배 + 60m 까지만 그림
       (4에서도 14fps 가 안 나오면 Wd.flat = 위에서 보는 2D 화면으로 바꾼다) */
    function setQ(q) {
      Wd.q = q = clamp(q, 0, 4); const dpr = window.devicePixelRatio || 1;
      renderer.setPixelRatio(q >= 3 ? Math.min(dpr, 1) * (q >= 4 ? 0.5 : 0.62) : q >= 1 ? Math.min(dpr, 1) : Math.min(dpr, PHONE ? 1.5 : 2));
      snowfall.visible = q < 1; backdrop.visible = q < 2; shadows.m.visible = q < 2; PT.k = q >= 2 ? 0.5 : PHONE ? 0.7 : 1;
      scene.fog.near = q >= 4 ? 30 : q >= 2 ? 40 : 48; scene.fog.far = q >= 4 ? 60 : q >= 2 ? 120 : 175; camera.far = q >= 4 ? 62 : 420; camera.updateProjectionMatrix(); Wd.size = '';
      Wd.nearN = PHONE ? [4, 3, 1, 1, 1][q] : [10, 8, 5, 3, 2][q]; Wd.wallR = PHONE ? [26, 20, 14, 14, 10][q] : [48, 36, 24, 18, 12][q];   // 이 거리 안의 눈 벽만 둥글게(자세히)
    }
    let q0 = PHONE && (navigator.hardwareConcurrency || 4) < 6 ? 1 : 0; try { const s = +sessionStorage.getItem('snow_q'); if (s > q0 && s <= 5) q0 = s; } catch (e) { }
    setQ(q0); Wd.flat = q0 >= 5;
    function actor(id, tm, name, me) {
      let a = A[id];
      if (a && (a.tm !== tm || a.name !== name || a.me !== me)) { scene.remove(a.root); if (a.rig) { a.root.remove(a.rig.body); rigFree.push(a.rig); } freeSlots.push(a.slot); a = null; delete A[id]; }
      if (!a) { if (!freeSlots.length) return null; a = A[id] = { id, tm, name, me, root: new THREE.Group(), rig: null, slot: freeSlots.pop(), buf: [], x: 0, z: 0, yaw: 0, sp: 0, fl: 0, hp: 3, ammo: 5, vx: 0, vz: 0, ph: Math.random() * 6, cr: 0, mk: 0, born: 1, flinch: 0, arm: null, armT: 0, d2: 0, vis: true }; scene.add(a.root); drawLabel(a.slot, name, tm, me); }
      return a;
    }
    function giveRig(a) { if (a.rig) return; const R = rigFree.pop() || (rigs.length < 12 ? (rigs[rigs.length] = makeRig()) : null); if (!R) return; rigTeam(R, a.tm); R.down = a.fl & 2 ? 9 : -1; R.arm = 'idle'; R.flinch = 0; R.crouch = a.cr; a.rig = R; a.root.add(R.body); }
    function takeRig(a) { if (!a.rig) return; a.root.remove(a.rig.body); rigFree.push(a.rig); a.rig = null; }
    const chest = (a, o) => { o.x = a.x; o.y = a.fl & 1 ? 0.75 : 1.15; o.z = a.z; return o; };
    function fx(e, st, v) {   // 일어난 일 → 눈 터짐·움찔 같은 3D 효과(폰의 글자·진동은 폰 쪽에서 따로)
      const a = A[e.a];
      if (e.k === 'h' && a) { a.flinch = 1; if (a.rig) a.rig.flinch = 1; burst(a.x, a.fl & 1 ? 0.8 : 1.25, a.z, e.c >= 10 ? 26 : 14, e.c >= 10 ? 5 : 3.5, e.c >= 10); const s = A[e.b]; if (s && s.id === v.me) Wd.hit = 0.25; }
      else if (e.k === 'k' && a) burst(a.x, 1.2, a.z, 5, 2, false, true);
      else if (e.k === 'm' && a) { a.fl |= 2; if (a.rig) a.rig.down = 0; burst(a.x, 0.9, a.z, 30, 4.5, true); }
      else if (e.k === 's' && a) { a.born = 0; a.mk = 0; }
      else if (e.k === 'c' && a) { for (let i = 0; i < 40 * PT.k; i++) { const an = Math.random() * 6.28; PT.emit(a.x, 1.5, a.z, Math.cos(an) * 3 * Math.random(), 3 + Math.random() * 4, Math.sin(an) * 3 * Math.random(), 0.16, 0.06, 1.2, 1, i % 2 ? GOLD : a.tm ? [0.24, 0.5, 1] : [1, 0.35, 0.37], 7, 0.6); } ring(a.x, 1.2, a.z, 3); }
      else if (e.k === 'g' && a) { for (let i = 0; i < 14 * PT.k; i++) PT.emit(a.x + Math.random() - 0.5, 0.5, a.z + Math.random() - 0.5, 0, 1.5 + Math.random() * 2, 0, 0.12, 0.03, 0.9, 1, GOLD, 0, 0); }
      else if (e.k === 'B') { const b = B[e.n]; if (b) { const o = SNOW.ballAt(b, b.age || 0); burst(o.x, 0.3, o.z, 24, 5, true); } }
    }
    const _o = {}, _o2 = {};
    /* v = { st, players, me(폰), tv, pred(폰: 내 눈사람 {x,z,yaw,vx,vz,crouch,arm,armT,scoop,big}), camFn(Wd, dt), paused, delay } */
    function frame(v) {
      const now = performance.now(), dt = Math.min(0.05, Wd.last ? (now - Wd.last) / 1000 : 0.016); Wd.last = now; Wd.t += dt; const t = Wd.t;
      const cw = canvas.clientWidth || 1, chh = canvas.clientHeight || 1, key = cw + 'x' + chh;
      if (key !== Wd.size) { Wd.size = key; renderer.setSize(cw, chh, false); camera.aspect = cw / chh; camera.updateProjectionMatrix(); PT.pts.material.uniforms.scale.value = chh * renderer.getPixelRatio() * 0.55 / Math.tan(camera.fov * PI / 360); snowfall.material.uniforms.uS.value = chh * renderer.getPixelRatio() * 0.09; Wd.cw = cw; Wd.ch = chh; }
      const st = v.st || {}, ps = st.p || {}, ix = st.ixA || null;
      // ── 판정 시계: 폰은 보낸 시각(ts)으로, 교실 화면은 받은 순간으로 맞춘다. 남의 눈사람·눈덩이는 delay 초 늦춰 부드럽게 잇는다
      if (st.t != null && st.t !== Wd.lastT) {
        if (st.t < Wd.lastT - 1) { const k = Wd.key; reset(); Wd.key = k; }   // 새 판
        Wd.lastT = st.t; Wd.clock = { t: st.t, at: st.ts && v.net ? st.ts : null, perf: now };
        for (const id in ps) { const a = A[id], s = ps[id]; if (a) { a.buf.push({ t: st.t, x: s[0], z: s[1], yaw: s[2] }); if (a.buf.length > 8) a.buf.shift(); } }
        // 눈덩이: 새로 생긴 것 받기, 사라진 것 표시
        const SB = st.B || [], alive = st.full ? {} : (st.al || {});
        for (let i = 0; i < SB.length; i++) { const b = SB[i]; if (st.full) alive[b.n] = 1; if (!B[b.n] && st.t - b.t0 < 6) { B[b.n] = { n: b.n, own: b.own, tm: b.tm, x0: b.x0, y0: b.y0, z0: b.z0, vx: b.vx, vy: b.vy, vz: b.vz, t0: b.t0, big: b.big, r: b.big ? C.BIG_R : C.BALL_R, sq: b.sq, age: 0, end: null, mine: false }; const s = A[b.own]; if (s && b.own !== v.me) { s.arm = 'throw'; s.armAt = b.t0; } } }
        for (const n in B) if (!alive[n] && B[n].end == null) B[n].end = st.t - B[n].t0;
        // 일어난 일
        const E = st.E || []; let mx = Wd.lastQ == null ? -1 : Wd.lastQ;
        for (let i = 0; i < E.length; i++) { const e = E[i]; if (Wd.lastQ != null && e.q > Wd.lastQ) { Wd.pend.push({ at: st.t, e }); } if (e.q > mx) mx = e.q; }
        Wd.lastQ = Math.max(mx, st.es || 0, Wd.lastQ == null ? 0 : Wd.lastQ);
      }
      const ck = Wd.clock, delay = v.delay || 0.08; let simNow = ck ? ck.t + (v.paused || st.ph !== 'play' ? 0 : ck.at != null ? Math.max(0, (Net.now() - ck.at) / 1000) : Math.min(0.3, (now - ck.perf) / 1000)) : 0;
      const tr = simNow - delay; Wd.simT = simNow;
      // ── 눈사람 만들기·지우기
      for (const id in ps) { const pl = v.players[id]; if (!pl) continue; actor(id, ps[id][6] | 0, v.nameOf(pl), id === v.me); }
      for (const id in A) if (!ps[id] || !v.players[id]) { const a = A[id]; scene.remove(a.root); if (a.rig) { a.root.remove(a.rig.body); rigFree.push(a.rig); } freeSlots.push(a.slot); delete A[id]; }
      // ── 자리: 남은 늦춰서 사이를 잇고(보간), 나는 폰이 바로 움직인 값
      for (const id in A) {
        const a = A[id], s = ps[id], bf = a.buf; let x = s[0], z = s[1], yaw = s[2];
        if (id === v.me && v.pred) { x = v.pred.x; z = v.pred.z; yaw = v.pred.yaw; a.sp = Math.hypot(v.pred.vx, v.pred.vz); a.fl = s[3]; if (v.pred.crouch != null) a.fl = (a.fl & ~1) | (v.pred.crouch ? 1 : 0); }
        else {
          if (bf.length >= 2) { let k = bf.length - 1; while (k > 0 && bf[k - 1].t > tr) k--; const p1 = bf[k], p0 = bf[Math.max(0, k - 1)]; const span = p1.t - p0.t, f = span > 1e-4 ? clamp((tr - p0.t) / span, 0, 1.6) : 1; if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 6) { x = p1.x; z = p1.z; yaw = p1.yaw; } else { x = p0.x + (p1.x - p0.x) * f; z = p0.z + (p1.z - p0.z) * f; yaw = p0.yaw + angd(p0.yaw, p1.yaw) * Math.min(1, f); } }
          const mv = Math.hypot(x - a.x, z - a.z), kk = Math.min(1, dt * 8); a.sp = lerp(a.sp, dt > 0 ? Math.min(8, mv / dt) : 0, kk); if (mv > 6 || dt <= 0) { a.sp = 0; a.vx = a.vz = 0; } else { a.vx = lerp(a.vx, clamp((x - a.x) / dt, -8, 8), kk); a.vz = lerp(a.vz, clamp((z - a.z) / dt, -8, 8), kk); } a.fl = s[3];
        }
        a.x = x; a.z = z; a.yaw += angd(a.yaw, yaw) * Math.min(1, dt * 12); a.hp = s[4]; a.ammo = s[5];
        a.d2 = (x - camera.position.x) * (x - camera.position.x) + (z - camera.position.z) * (z - camera.position.z);
      }
      // ── 가까운 몇 명만 자세한 눈사람
      const near = Object.keys(A).filter(id => A[id].d2 < 26 * 26 || id === v.me || id === Wd.cam.id).sort((p, q) => (p === v.me || p === Wd.cam.id ? -1 : q === v.me || q === Wd.cam.id ? 1 : A[p].d2 - A[q].d2)).slice(0, Wd.nearN);
      for (const id in A) if (A[id].rig && near.indexOf(id) < 0) takeRig(A[id]);
      for (let i = 0; i < near.length; i++) giveRig(A[near[i]]);
      // ── 움직임·이름표·그림자
      shadows.n = 0; farN[0] = farN[1] = 0; const LP = labels.pos, LC = labels.cl; camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements, rx = e[0], ry = e[1], rz = e[2], ux = e[4], uy = e[5], uz = e[6];
      for (const id in A) {
        const a = A[id], melt = !!(a.fl & 2), cr = !!(a.fl & 1); a.cr = lerp(a.cr, cr ? 1 : 0, Math.min(1, dt * 9)); a.mk = melt ? Math.min(1, a.mk + dt * 1.3) : 0; a.born = Math.min(1, a.born + dt * 4); a.flinch = Math.max(0, a.flinch - dt * 3);
        a.root.position.set(a.x, 0, a.z); a.root.rotation.y = a.yaw; const run = Math.min(1, a.sp / 4.5); a.ph += dt * (4 + a.sp * 2.2);
        const vis = !(a.fl & 8) || Math.sin(t * 22) > -0.3 || melt; a.vis = vis; a.root.visible = vis && !!a.rig;   // 부활 직후 2초는 깜빡깜빡(안 맞음)
        if (a.rig) {
          const R = a.rig, me = id === v.me && v.pred;
          if (melt && R.down < 0) R.down = 0; if (!melt && R.down >= 0) { R.down = -1; R.arms[0].rotation.z = R.arms[1].rotation.z = 0; R.head.rotation.set(0, 0, 0); }
          if (me) { if (v.pred.arm === 'wind') { R.arm = 'wind'; R.armT = v.pred.armT; } else if (v.pred.arm === 'throw') { R.arm = 'throw'; R.armT = 0; v.pred.arm = null; } else if (R.arm === 'wind') R.arm = 'idle'; }
          else if (a.arm === 'throw' && tr >= a.armAt) { R.arm = 'throw'; R.armT = 0; a.arm = null; }
          animRig(R, dt, { spd: a.sp, crouch: cr, scoop: cr && a.ammo < C.AMMO_MAX, big: !!(a.fl & 16) }, t);
          const s = melt ? 1 - a.mk * 0.25 : 0.4 + 0.6 * a.born; R.body.scale.set(1, s, 1);
        } else if (vis && farN[a.tm] < 64) {
          const hop = Math.abs(Math.sin(a.ph)) * run * (1 - a.cr), sq = a.cr * 0.36 + a.flinch * 0.12;
          if (melt) _s.set(1 + a.mk * 0.6, 1 - a.mk * 0.82, 1 + a.mk * 0.6); else _s.set((1 + sq * 0.3) * a.born, (1 - sq * 0.45) * (0.4 + 0.6 * a.born), (1 + sq * 0.3) * a.born);
          _mx.compose(_p.set(a.x, hop * 0.14, a.z), _q.setFromEuler(_e.set(-0.12 * run + a.flinch * 0.25, a.yaw, Math.sin(a.ph) * 0.1 * run)), _s); farI[a.tm].setMatrixAt(farN[a.tm]++, _mx);
        }
        if (shadows.m.visible) shadowAt(a.x, a.z, melt ? 0.85 : 0.62);
        // 이름표(카메라를 보게) + 체력 점
        const o = a.slot * 48, show = !(id === v.me && v.pred) && !(melt && a.mk >= 1) && vis, d = Math.sqrt(a.d2), sc = show ? clamp(d / 9, 1, 2.8) : 0, hw = 0.78 * sc, hh = 0.195 * sc, cy = (cr ? 1.5 : 2.12) + hh + (melt ? -1 : 0);
        for (let q = 0; q < 4; q++) {
          const oo = o + q * 12; let cx = a.x, yy = cy, cz = a.z, w2 = hw, h2 = hh;
          if (q) { w2 = h2 = show && !melt ? 0.085 * sc : 0; const off = (q - 2) * 0.22 * sc; cx += rx * off; cz += rz * off; yy = cy - hh - 0.11 * sc; const on = a.hp >= q; LC[oo] = LC[oo + 3] = LC[oo + 6] = LC[oo + 9] = on ? 1 : 0.25; LC[oo + 1] = LC[oo + 4] = LC[oo + 7] = LC[oo + 10] = on ? 0.3 : 0.28; LC[oo + 2] = LC[oo + 5] = LC[oo + 8] = LC[oo + 11] = on ? 0.36 : 0.33; }
          LP[oo] = cx - rx * w2 - ux * h2; LP[oo + 1] = yy - ry * w2 - uy * h2; LP[oo + 2] = cz - rz * w2 - uz * h2; LP[oo + 3] = cx + rx * w2 - ux * h2; LP[oo + 4] = yy + ry * w2 - uy * h2; LP[oo + 5] = cz + rz * w2 - uz * h2;
          LP[oo + 6] = cx + rx * w2 + ux * h2; LP[oo + 7] = yy + ry * w2 + uy * h2; LP[oo + 8] = cz + rz * w2 + uz * h2; LP[oo + 9] = cx - rx * w2 + ux * h2; LP[oo + 10] = yy - ry * w2 + uy * h2; LP[oo + 11] = cz - rz * w2 + uz * h2;
        }
      }
      for (let i = 0; i < freeSlots.length; i++) LP.fill(0, freeSlots[i] * 48, freeSlots[i] * 48 + 48);
      labels.g.attributes.position.needsUpdate = true; labels.g.attributes.color.needsUpdate = true;
      for (let tm = 0; tm < 2; tm++) { farI[tm].count = farN[tm]; farI[tm].visible = farN[tm] > 0; if (farN[tm]) farI[tm].instanceMatrix.needsUpdate = true; }
      // ── 때가 된 효과(남의 화면은 delay 만큼 늦게 보이므로 효과도 그때)
      for (let i = 0; i < Wd.pend.length; i++) { const p = Wd.pend[i]; if (tr >= p.at - 0.03 || v.tv) { fx(p.e, st, v); Wd.pend.splice(i--, 1); } }
      // ── 눈덩이
      let bn = 0; _q.identity(); const put = (x, y, z, r, big) => { if (bn >= BALLN) return; _mx.compose(_p.set(x, y, z), _q, _s.set(r, r, r)); ballM.setMatrixAt(bn, _mx); ballM.setColorAt(bn, big ? cBig : cBall); bn++; if (shadows.m.visible) shadowAt(x, z, Math.max(0.2, 1 - y / 8) * (big ? 0.7 : 0.28)); if (Wd.q < 1 && Math.random() < 0.5) PT.emit(x, y, z, 0, 0, 0, big ? 0.3 : 0.12, 0.02, 0.3, 0.45, WHITE, 0, 0); };
      for (const n in B) {
        const b = B[n], age = tr - b.t0; b.age = age;
        if (b.end != null && age >= b.end) { if (!b.mine) { const o = SNOW.ballAt(b, b.end, _o); if (o.y > 0.3) burst(o.x, o.y, o.z, 4, 2, false, true); } delete B[n]; continue; }
        if (age > 6.5) { delete B[n]; continue; } if (age < 0 || b.mine) continue;
        const o = SNOW.ballAt(b, age, _o);
        if (b.end == null && SNOW.ballDead(b, o.x, o.y, o.z)) { burst(o.x, Math.max(0.05, o.y), o.z, b.big ? 22 : 8, b.big ? 5 : 3, b.big, o.y > 0.4); delete B[n]; continue; }
        put(o.x, o.y, o.z, b.r, b.big);
      }
      // 내가 던진 눈덩이(폰): 기다리지 않고 바로 날아간다. 교실 화면이 정한 길이 오면 그 길로 살짝 옮겨 탄다
      for (let i = 0; i < Wd.pred.length; i++) {
        const b = Wd.pred[i], age = (now - b.tL) / 1000;
        if (!b.host) { for (const n in B) if (B[n].own === v.me && B[n].sq === b.sq && !B[n].mine) { b.host = B[n]; B[n].mine = true; break; } }
        if (b.host) { const k = Math.min(1, dt * 8), h = b.host; b.x0 += (h.x0 - b.x0) * k; b.z0 += (h.z0 - b.z0) * k; b.vx += (h.vx - b.vx) * k; b.vy += (h.vy - b.vy) * k; b.vz += (h.vz - b.vz) * k; }
        const o = SNOW.ballAt(b, age, _o); let dead = age > 6 || SNOW.ballDead(b, o.x, o.y, o.z), hit = false;
        if (!dead) for (const id in A) { const a = A[id]; if (a.tm === b.tm || a.fl & 2) continue; if (SNOW.hit(o.x, o.y, o.z, b.r, { x: a.x, z: a.z, crouch: a.fl & 1 })) { dead = hit = true; break; } }
        if (dead) { burst(o.x, Math.max(0.05, o.y), o.z, hit ? 6 : b.big ? 22 : 8, hit ? 2.5 : b.big ? 5 : 3, b.big && !hit, hit || o.y > 0.4); Wd.pred.splice(i--, 1); continue; }
        put(o.x, o.y, o.z, b.r, b.big);
      }
      ballM.count = bn; if (bn) { ballM.instanceMatrix.needsUpdate = true; if (ballM.instanceColor) ballM.instanceColor.needsUpdate = true; }
      // ── 깃발: 진지 / 누가 들고 있음(머리 위) / 바닥에 떨어짐
      const F = st.F || [];
      for (let tm = 0; tm < 2; tm++) {
        const f = F[tm] || { st: 0, x: 0, z: C.FZ * (tm ? -1 : 1) }, G = flags[tm], c = f.st === 1 ? A[f.id] : null; let tx = f.x, tz = f.z, ty = 0, sc = 1, tilt = 0;
        if (f.st === 0) { tx = 0; tz = C.FZ * (tm ? -1 : 1); ty = 0.25; } else if (c) { tx = c.x; tz = c.z; ty = (c.fl & 1 ? 1.25 : 1.75); sc = 0.75; } else if (f.st === 2) tilt = 0.3;
        const k = Math.hypot(tx - G.x, tz - G.z) > 8 ? 1 : Math.min(1, dt * 14); G.x += (tx - G.x) * k; G.z += (tz - G.z) * k; G.y += (ty - G.y) * Math.min(1, dt * 10); G.sc += (sc - G.sc) * Math.min(1, dt * 10); G.tilt += (tilt - G.tilt) * Math.min(1, dt * 6);
        G.g.position.set(G.x, G.y, G.z); G.g.scale.setScalar(G.sc); G.g.rotation.z = G.tilt; G.cloth.rotation.y = Math.sin(t * 3 + tm) * 0.35; G.beam.material.opacity = 0.16 + 0.08 * Math.sin(t * 4 + tm); if (shadows.m.visible && !c) shadowAt(G.x, G.z, 0.4);
        G.st = f.st; G.id = f.id;
        const I = items[tm]; I.g.visible = !!(st.it && st.it[tm]); if (I.g.visible) { I.b.position.y = 0.78 + Math.sin(t * 3 + tm) * 0.1; I.b.rotation.y += dt * 2; I.r.material.opacity = 0.55 + 0.35 * Math.sin(t * 5); if (Math.random() < 0.2 * PT.k) PT.emit(I.g.position.x + Math.random() - 0.5, 0.4, I.g.position.z + Math.random() - 0.5, 0, 1.2 + Math.random(), 0, 0.09, 0.02, 1, 1, GOLD, 0, 0); }
      }
      shadows.pos.fill(0, shadows.n * 12); shadows.g.attributes.position.needsUpdate = true;
      // ── 효과·카메라·그리기
      PT.step(dt); for (let i = 0; i < RINGS.length; i++) { const m = RINGS[i]; if (!m.visible) continue; m.userData.t += dt; const k = m.userData.t / 0.32; if (k >= 1) { m.visible = false; continue; } m.lookAt(camera.position); m.scale.setScalar(Math.max(0.05, (1 - Math.pow(1 - k, 3)) * m.userData.r)); m.material.opacity = 0.9 * (1 - k); }
      if (v.camFn) v.camFn(Wd, dt, tr);
      for (let i = 0; i < wallCh.length; i++) { const w = wallCh[i], hi = Math.hypot(w.x - camera.position.x, w.z - camera.position.z) < Wd.wallR; if (w.hi.visible !== hi) { w.hi.visible = hi; w.lo.visible = !hi; } }
      if (Wd.shake > 0) { Wd.shake = Math.max(0, Wd.shake - dt * 1.6); camera.position.x += (Math.random() * 2 - 1) * Wd.shake * 0.35; camera.position.y += (Math.random() * 2 - 1) * Wd.shake * 0.25; }
      snowfall.material.uniforms.uT.value = t; snowfall.material.uniforms.uC.value.copy(camera.position);
      renderer.render(scene, camera);
      Wd.info.calls = renderer.info.render.calls; Wd.info.tris = renderer.info.render.triangles;
      // ── 화질 자동 낮추기: 2초 평균 fps 가 기준(폰 28.5, 교실 45) 아래로 두 번 연속 떨어지면 한 단계 내린다
      Wd.cpu += (performance.now() - now - Wd.cpu) * 0.05;   // 한 장면을 준비해 그리기 명령을 보내는 데 든 시간(ms, 평균)
      if (!Wd.lockQ && st.ph === 'play' && !v.paused && document.visibilityState === 'visible') { Wd.fpsAcc += now - (Wd.fpsAt || now); Wd.fpsN++; if (Wd.fpsAcc > 2000) { Wd.fps = Wd.fpsN / Wd.fpsAcc * 1000; Wd.fpsAcc = 0; Wd.fpsN = 0; if (Wd.fps < (PHONE ? 28.5 : 45) && Wd.q < 4) { if (++Wd.fpsLow >= 2) { Wd.fpsLow = 0; setQ(Wd.q + 1); Wd.qNote = Wd.q; try { sessionStorage.setItem('snow_q', Wd.q); } catch (er) { } } }
          else if (Wd.fps < 14 && Wd.q >= 4) { if (++Wd.fpsLow >= 2) { Wd.flat = true; try { sessionStorage.setItem('snow_q', 5); } catch (er) { } } }   // 가장 낮은 화질에서도 14fps 가 안 나오면(그래픽 카드를 못 쓰는 기기) 위에서 보는 2D 화면으로 바꾼다
          else Wd.fpsLow = 0; } }
      Wd.fpsAt = now;
    }
    Wd.frame = frame; Wd.reset = reset; Wd.setQ = setQ; Wd.flags = flags; Wd.arcPts = arcPts; Wd.arcRing = arcRing; Wd.PHONE = PHONE;
    Wd.proj = (x, y, z) => { _p.set(x, y, z).project(camera); return [(_p.x + 1) / 2 * (Wd.cw || 1), (1 - _p.y) / 2 * (Wd.ch || 1), _p.z < 1 && _p.z > -1]; };
    return Wd;
  }

  /* ═══════════ 위에서 보는 2D 화면(3D를 못 불러올 때) — 폰은 내가 보는 쪽이 위, 교실은 전체 지도 ═══════════ */
  const B2 = { b: {}, lastT: -1, key: '' };
  function balls2d(st, simT, mine) {   // 3D 없이 눈덩이 따라가기
    if (st.t != null && st.t !== B2.lastT) { if (st.t < B2.lastT - 1) B2.b = {}; B2.lastT = st.t; const SB = st.B || [], al = st.full ? {} : (st.al || {}); SB.forEach(b => { if (st.full) al[b.n] = 1; if (!B2.b[b.n]) B2.b[b.n] = b; }); for (const n in B2.b) if (!al[n]) delete B2.b[n]; }
    const out = [], o = {};
    for (const n in B2.b) { const b = B2.b[n], age = simT - b.t0; if (age < 0 || age > 6) continue; if (mine && b.own === mine.id && mine.has(b.sq)) continue; SNOW.ballAt(b, age, o); if (SNOW.ballDead(b, o.x, o.y, o.z)) { delete B2.b[n]; continue; } out.push([o.x, o.y, o.z, b.big]); }
    return out;
  }
  function draw2d(c, w, h, o) {   // o = { st, players, nameOf, me, cx, cz, rot, sc, oy, t, balls, arc, lock }
    const st = o.st || {}, ps = st.p || {}, S = o.sc, cs = Math.cos(o.rot), sn = Math.sin(o.rot), ox = w / 2, oy = h * (o.oy == null ? 0.5 : o.oy);
    const TX = (x, z) => ox + ((x - o.cx) * cs - (z - o.cz) * sn) * S, TY = (x, z) => oy + ((x - o.cx) * sn + (z - o.cz) * cs) * S;
    const poly = pts => { c.beginPath(); pts.forEach(([x, z], k) => (k ? c.lineTo(TX(x, z), TY(x, z)) : c.moveTo(TX(x, z), TY(x, z)))); c.closePath(); };
    c.fillStyle = '#cfdcee'; c.fillRect(0, 0, w, h);
    poly([[-C.AX, -C.AZ], [C.AX, -C.AZ], [C.AX, C.AZ], [-C.AX, C.AZ]]); c.fillStyle = '#f4f8fd'; c.fill(); c.lineWidth = Math.max(3, S * 1.2); c.strokeStyle = '#a9bedd'; c.lineJoin = 'round'; c.stroke();
    c.setLineDash([S * 1.2, S * 0.9]); c.lineWidth = Math.max(1, S * 0.15); c.strokeStyle = 'rgba(140,165,205,.8)'; c.beginPath(); c.moveTo(TX(-C.AX, 0), TY(-C.AX, 0)); c.lineTo(TX(C.AX, 0), TY(C.AX, 0)); c.stroke(); c.setLineDash([]);
    for (let tm = 0; tm < 2; tm++) { const z = C.FZ * (tm ? -1 : 1), T = TEAMC[tm]; c.fillStyle = T.hex + '33'; c.beginPath(); c.arc(TX(0, z), TY(0, z), C.BASE_R * S, 0, 7); c.fill(); c.setLineDash([S * 0.7, S * 0.5]); c.lineWidth = Math.max(2, S * 0.2); c.strokeStyle = T.hex; c.beginPath(); c.arc(TX(0, z), TY(0, z), C.CAP_R * S, 0, 7); c.stroke(); c.setLineDash([]);
      if (st.it && st.it[tm]) { const s2 = tm ? -1 : 1, x = TX(C.ITEM[0] * s2, C.ITEM[1] * s2), y = TY(C.ITEM[0] * s2, C.ITEM[1] * s2); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, y, Math.max(6, S * 0.7), 0, 7); c.fill(); txt(c, '⭐', x, y, Math.max(12, S * 1.1)); } }
    c.lineCap = 'round';
    for (const pass of [0, 1]) { c.strokeStyle = pass ? '#e6eef9' : '#8fa7cc'; c.lineWidth = (C.WR * 2 + (pass ? -0.25 : 0.1)) * S; SNOW.WALLS.forEach(a => { c.beginPath(); c.moveTo(TX(a[0], a[1]), TY(a[0], a[1])); c.lineTo(TX(a[2], a[3]), TY(a[2], a[3])); c.stroke(); }); }
    // 깃발
    (st.F || []).forEach((f, tm) => { if (!f) return; const T = TEAMC[tm], x = TX(f.x, f.z), y = TY(f.x, f.z), r = Math.max(9, S * 0.9); c.strokeStyle = T.hex; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * (1.5 + 0.3 * Math.sin(o.t * 5)), 0, 7); c.stroke(); c.strokeStyle = '#5b3a22'; c.lineWidth = Math.max(2, r * 0.18); c.beginPath(); c.moveTo(x, y + r * 0.2); c.lineTo(x, y - r * 1.6); c.stroke(); c.fillStyle = T.hex; c.beginPath(); c.moveTo(x, y - r * 1.6); c.lineTo(x + r * 1.2, y - r * 1.2); c.lineTo(x, y - r * 0.8); c.fill(); c.lineWidth = 2; c.strokeStyle = T.dark; c.stroke(); });
    // 눈사람
    const R = Math.max(6, S * 0.5), small = S < 14;
    Object.keys(ps).forEach(id => {
      const a = ps[id], pl = o.players[id]; if (!pl) return; const me = id === o.me, px = me && o.pred ? o.pred.x : a[0], pz = me && o.pred ? o.pred.z : a[1], yaw = me && o.pred ? o.pred.yaw : a[2], T = TEAMC[a[6] | 0], x = TX(px, pz), y = TY(px, pz);
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) return;
      if (a[3] & 2) { c.fillStyle = 'rgba(150,185,230,.6)'; c.beginPath(); c.ellipse(x, y, R * 1.3, R * 0.9, 0, 0, 7); c.fill(); return; }
      if (a[3] & 8 && Math.sin(o.t * 22) < -0.3) return;
      const r = a[3] & 1 ? R * 0.8 : R, fx = -Math.sin(yaw), fz = -Math.cos(yaw), dx = fx * cs - fz * sn, dy = fx * sn + fz * cs;
      if (me) { c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); }
      c.fillStyle = '#fff'; c.strokeStyle = T.dark; c.lineWidth = Math.max(2, r * 0.3); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = T.hex; c.beginPath(); c.arc(x, y, r * 0.62, 0, 7); c.fill();   // 팀 색 모자
      c.strokeStyle = '#f07c1d'; c.lineWidth = Math.max(2, r * 0.28); c.beginPath(); c.moveTo(x + dx * r * 0.5, y + dy * r * 0.5); c.lineTo(x + dx * r * 1.5, y + dy * r * 1.5); c.stroke();   // 당근 코 = 보는 쪽
      if (a[3] & 4) txt(c, '🚩', x + r, y - r * 1.4, Math.max(14, r * 1.6));
      if (a[3] & 16) txt(c, '⭐', x - r, y - r * 1.2, Math.max(10, r * 1.1));
      if (!small || me || o.tvName === id) txt(c, o.nameOf(pl), x, y - r - (small ? 9 : 12), small ? 13 : Math.min(20, R * 1.3), me ? '#1d2433' : T.dark, 'center', '#fff');
      if (!small && !me) for (let k = 0; k < 3; k++) { c.fillStyle = a[4] > k ? '#ff4d5e' : '#c5cedb'; c.beginPath(); c.arc(x + (k - 1) * R * 0.6, y + r + R * 0.55, R * 0.2, 0, 7); c.fill(); }
    });
    (o.balls || []).forEach(b => { const x = TX(b[0], b[2]), y = TY(b[0], b[2]), r = Math.max(2.5, ((b[3] ? 0.4 : 0.16) + b[1] * 0.04) * S); c.fillStyle = 'rgba(60,90,140,.35)'; c.beginPath(); c.arc(x + b[1] * S * 0.12, y + b[1] * S * 0.12, r, 0, 7); c.fill(); c.fillStyle = b[3] ? '#ffd76a' : '#fff'; c.strokeStyle = '#5f7fb0'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); });
    if (o.arc) { c.setLineDash([5, 6]); c.strokeStyle = o.arc.ok ? '#ff5148' : '#5f7fb0'; c.lineWidth = 3; c.beginPath(); c.moveTo(TX(o.arc.x0, o.arc.z0), TY(o.arc.x0, o.arc.z0)); c.lineTo(TX(o.arc.x1, o.arc.z1), TY(o.arc.x1, o.arc.z1)); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(TX(o.arc.x1, o.arc.z1), TY(o.arc.x1, o.arc.z1), 9, 0, 7); c.stroke(); }
    if (o.lock) { const x = TX(o.lock.x, o.lock.z), y = TY(o.lock.x, o.lock.z); c.setLineDash([7, 5]); c.strokeStyle = '#ff5148'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, R + 9 + Math.sin(o.t * 8) * 2, 0, 7); c.stroke(); c.setLineDash([]); }
  }

  /* ═══════════ 학생 폰: 조작(원본과 같음) + 내 눈사람 바로 움직이기 ═══════════ */
  const PH = { u: null, on: false, m: null, n: (Math.random() * 400) | 0, sends: [], sent: '', sentN: -1, sentAt: 0, keys: {}, joy: { id: null, mx: 0, my: 0 }, look: { id: null }, thr: { id: null }, hold: false, key: '', lastQ: null, last: 0, helpT: 0, tipDone: false, pred2: [], uid: null, lag: 0.1 };
  function phoneUI() {
    if (PH.u) return PH.u; const u = PH.u = {};
    u.cv2 = el('canvas', { id: 'snow2d' }); u.touch = el('div', { id: 'sn-touch' });
    u.sc = [el('b', { class: 'r' }), el('b', { class: 'b' })]; u.time = el('i'); u.top = el('div', { id: 'sn-top' }, [u.sc[0], u.time, u.sc[1]]);
    u.hp = el('div', { id: 'sn-hp' }); u.ammo = el('div', { id: 'sn-ammo' }); u.rel = el('div', { id: 'sn-rel', text: '눈 모으는 중…' });
    u.arrows = [0, 1].map(() => el('div', { class: 'sn-arrow' }, [el('i', { text: '▲' }), el('span')]));
    u.banner = el('div', { id: 'sn-banner' }, [el('b'), el('span')]); u.toast = el('div', { id: 'sn-toast' }); u.pop = el('div', { id: 'sn-pop' });
    u.xh = el('div', { id: 'sn-xh' }); u.lock = el('div', { id: 'sn-lock' }, [el('i'), el('b', { text: '조준!' })]);
    u.thr = el('button', { id: 'sn-thr', type: 'button' }, [el('span', {}, ['던지기', el('small', { text: '꾹 = 멀리' })])]);
    u.knob = el('div', { id: 'sn-knob' }); u.joy = el('div', { id: 'sn-joy' }, [u.knob]); u.joyhint = el('div', { id: 'sn-joyhint', text: '여기를\n밀어 이동' });
    u.help = el('div', { id: 'sn-help' }); u.splat = el('div', { id: 'sn-splat' }); u.vig = el('div', { id: 'sn-vig' });
    u.meltS = el('span'); u.melt = el('div', { id: 'sn-melt', class: 'hidden' }, [el('b', { text: '💧 녹았어요!' }), u.meltS]);
    u.waitB = el('b'); u.waitS = el('span'); u.wait = el('div', { id: 'sn-wait', class: 'hidden' }, [u.waitB, u.waitS]);
    u.note = el('div', { id: 'sn-note' });
    u.root = el('div', { id: 'snowui' }, [u.cv2, u.touch, u.splat, u.vig, u.top, u.hp, u.arrows[0], u.arrows[1], u.xh, u.lock, u.banner, u.toast, u.pop, u.help, u.note, u.joyhint, u.joy, u.rel, u.ammo, u.thr, u.melt, u.wait]);
    const J = PH.joy, L = PH.look, T = PH.thr;
    u.touch.addEventListener('pointerdown', e => {
      if (!PH.on) return; e.preventDefault(); const r = u.root.getBoundingClientRect();
      if (e.pointerType !== 'mouse' && e.clientX < r.left + r.width * 0.45 && J.id === null) { J.id = e.pointerId; J.ox = e.clientX; J.oy = e.clientY; u.joy.style.left = e.clientX - r.left + 'px'; u.joy.style.top = e.clientY - r.top + 'px'; u.joy.style.display = 'block'; u.knob.style.transform = ''; u.joyhint.style.display = 'none'; }
      else if (L.id === null) { L.id = e.pointerId; L.x = e.clientX; L.y = e.clientY; }
      try { u.touch.setPointerCapture(e.pointerId); } catch (er) { }
    });
    const turn = (dx, dy) => { const m = PH.m; if (!m) return; const k = innerWidth < innerHeight ? 1.25 : 1; m.yawC -= dx * 0.0056 * k; m.pitchC = clamp(m.pitchC - dy * 0.0042 * k, -0.55, 0.5); };
    const mv = e => {
      if (e.pointerId === J.id) { let dx = e.clientX - J.ox, dy = e.clientY - J.oy; const d = Math.hypot(dx, dy), R = 52; if (d > R) { dx *= R / d; dy *= R / d; } u.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; J.mx = dx / R; J.my = -dy / R; }
      else if (e.pointerId === L.id) { turn(e.clientX - L.x, e.clientY - L.y); L.x = e.clientX; L.y = e.clientY; }
      else if (e.pointerId === T.id) { turn((e.clientX - T.x) * 0.8, (e.clientY - T.y) * 0.8); T.x = e.clientX; T.y = e.clientY; }
    };
    const up = e => { if (e.pointerId === J.id) { J.id = null; J.mx = J.my = 0; u.joy.style.display = 'none'; } if (e.pointerId === L.id) L.id = null; if (e.pointerId === T.id) { T.id = null; PH.hold = false; u.thr.classList.remove('on'); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    u.thr.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!PH.on) return; T.id = e.pointerId; T.x = e.clientX; T.y = e.clientY; PH.hold = true; u.thr.classList.add('on'); try { u.thr.setPointerCapture(e.pointerId); } catch (er) { } });
    u.thr.addEventListener('contextmenu', e => e.preventDefault());
    u.root.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    const K = PH.keys, kk = e => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    addEventListener('keydown', e => { if (!PH.on || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return; const k = kk(e); K[k] = true; if (k === ' ' || k === 'j' || k === 'f') { K.thr = true; e.preventDefault(); } if (k === 'ArrowUp' || k === 'ArrowDown') e.preventDefault(); });
    addEventListener('keyup', e => { const k = kk(e); K[k] = false; if (k === ' ' || k === 'j' || k === 'f') K.thr = false; });
    PH.relAll = () => { for (const k in K) K[k] = false; PH.hold = false; J.id = L.id = T.id = null; J.mx = J.my = 0; u.joy.style.display = 'none'; u.thr.classList.remove('on'); };
    addEventListener('blur', PH.relAll); document.addEventListener('visibilitychange', () => { if (document.hidden) PH.relAll(); });
    return u;
  }
  const setTxt = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  const showEl = (n, on) => { if (n.classList.contains('hidden') === !!on) n.classList.toggle('hidden', !on); };
  function banner(b, s, cls) { const u = PH.u, e = u.banner; e.firstChild.textContent = b; e.lastChild.textContent = s || ''; e.className = ''; void e.offsetWidth; e.className = 'on ' + (cls || ''); clearTimeout(banner.h); banner.h = setTimeout(() => (e.className = ''), 2600); }
  function toast(s) { const e = PH.u.toast; e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(toast.h); toast.h = setTimeout(() => (e.className = ''), 2600); }
  function pop(s, cls) { const e = PH.u.pop; e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on ' + (cls || ''); }
  function splat() { const box = PH.u.splat; for (let i = 0; i < 4; i++) { const e = document.createElement('i'), s = 22 + Math.random() * 30; e.style.cssText = `left:${Math.random() * 80}%;top:${Math.random() * 70}%;width:${s}vmin;height:${s * (0.7 + Math.random() * 0.5)}vmin`; box.append(e); setTimeout(() => e.remove(), 1900); } PH.u.vig.className = ''; void PH.u.vig.offsetWidth; PH.u.vig.className = 'on'; }
  const vib = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } };
  /* 일어난 일 → 폰의 큰 알림·진동 */
  function phoneEvents(o, st, myTm) {
    const E = st.E || [], uid = o.uid, nm = id => (o.S.players[id] ? nameOf(o.S.players[id]) : '친구'); let mx = PH.lastQ == null ? -1 : PH.lastQ;
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.q > mx) mx = e.q; if (PH.lastQ == null || e.q <= PH.lastQ) continue;
      if (e.k === 'h') { if (e.a === uid) { splat(); vib(70); if (W) W.shake = 0.6; } else if (e.b === uid) { const hp = e.c % 10; pop(hp > 0 ? '명중!' : '명중! 녹였다!', 'hit'); vib(25); } }
      else if (e.k === 'k' && e.b === uid) pop('막혔어요', '');
      else if (e.k === 'm') { if (e.a === uid) vib([80, 60, 80]); }
      else if (e.k === 'p') { if (e.a === uid) { banner('🚩 깃발을 들었어요!', '우리 진지로 달려요 · 조금 느려져요', 'good'); vib([40, 40, 80]); } else if (e.b === myTm) banner('⚠ 우리 깃발을 빼앗겼어요!', nm(e.a) + ' 을(를) 맞혀 되찾아요', 'bad'); else toast('🚩 ' + nm(e.a) + ' 이(가) 깃발을 들었어요! 지켜 줘요'); }
      else if (e.k === 'd') { if (e.b === myTm) banner('우리 깃발이 떨어졌어요!', '만지면 바로 진지로 돌아가요', 'good'); else toast('상대 깃발이 떨어졌어요 · 다시 주워요'); }
      else if (e.k === 'r') { if (e.b === myTm) toast('🏠 ' + nm(e.a) + ' 이(가) 우리 깃발을 되찾았어요'); else toast('상대 깃발이 진지로 돌아갔어요'); }
      else if (e.k === 'c') { if (e.b === myTm) { banner('🎉 우리 팀 +1점!', nm(e.a) + ' 깃발 가져오기 성공', 'good'); vib([60, 40, 60, 40, 120]); } else banner('상대 팀 +1점', '우리도 깃발을 가져와요!', 'bad'); }
      else if (e.k === 'w' && e.a === uid) toast('우리 깃발이 진지에 있어야 점수가 돼요! 깃발부터 되찾아요');
      else if (e.k === 'g' && e.a === uid) toast('⭐ 큰 눈덩이! 다음 눈덩이는 2점 + 주변까지');
      else if (e.k === 's' && e.a === uid) toast('다시 시작! 2초 동안은 안 맞아요');
    }
    PH.lastQ = Math.max(mx, st.es || 0, PH.lastQ == null ? 0 : PH.lastQ);
  }
  function phoneOff() {
    if (!PH.on) return; PH.on = false; if (PH.relAll) PH.relAll(); PH.m = null; PH.key = ''; PH.lastQ = null; PH.pred2.length = 0;
    if (PH.u && PH.u.root.isConnected) PH.u.root.remove(); if (W) { W.reset(); if (W.canvas.parentNode) W.canvas.remove(); }
  }
  /* o = { root(#pmid), P(pub), st, S, uid, me, send(q) } — player.js 가 매 장면 부른다 */
  function phoneFrame(o) {
    const u = phoneUI(), P = o.P, st = o.st || {}, uid = o.uid, now = performance.now();
    if (!PH.on) { PH.on = true; PH.last = now; }
    if (!u.root.isConnected) o.root.append(u.root);
    PH.send = o.send; PH.uid = uid; load();
    const dt = Math.min(0.05, (now - PH.last) / 1000); PH.last = now;
    const key = P.gid + ':' + P.seed; if (key !== PH.key) { PH.key = key; PH.m = null; PH.lastQ = null; PH.helpT = 0; PH.pred2.length = 0; B2.b = {}; B2.lastT = -1; if (W) W.reset(); }
    const use3 = !!W && !W.flat; if (use3 && W.canvas.parentNode !== u.root) u.root.prepend(W.canvas);
    if (W) W.canvas.style.display = use3 ? '' : 'none'; u.cv2.style.display = use3 ? 'none' : '';
    const my = st.p && st.p[uid], lv = P.lv || 2, playing = P.ph === 'play' && !P.paused && st.ph !== 'done' && !!my, t = now / 1000;
    setTxt(u.note, use3 ? (W.qNote ? '화면이 느려서 화질을 낮췄어요' : '') : W && W.flat ? '3D가 많이 느려서 위에서 보는 화면으로 바꿨어요' : failed || slow() ? '이 기기는 3D를 불러오지 못해 위에서 보는 화면으로 해요' : '3D 운동장 불러오는 중…'); if (use3 && W.qNote && !PH.qT) PH.qT = setTimeout(() => { if (W) W.qNote = 0; PH.qT = 0; }, 3500);
    if (!my) { showEl(u.wait, true); setTxt(u.waitB, st.wait ? '불러오는 중…' : '곧 들어가요'); setTxt(u.waitS, '잠깐만 기다려요'); showEl(u.melt, false); u.root.classList.remove('play'); if (use3) W.frame({ st, players: o.S.players, nameOf, me: null, net: true, delay: 0.2, camFn: tvCam }); return; }
    const myTm = my[6] | 0, T = TEAMC[myTm], melted = !!(my[3] & 2), carry = !!(my[3] & 4);
    let m = PH.m; if (!m) m = PH.m = { x: my[0], z: my[1], vx: 0, vz: 0, yawC: myTm ? PI : 0, pitchC: -0.08, body: myTm ? PI : 0, still: 0, crouch: false, charging: false, charge: 0, cd: 0, lock: null, lockVis: true, lockOk: false, ammoL: my[5], thrAt: -1e9, c9: 0, e: 0, g: -1, arm: null, armT: 0, crS: 0, dist: 3.6, fovK: 0, wasMelt: melted, holdPrev: false };
    phoneEvents(o, st, myTm);
    // ── 입력
    const K = PH.keys, J = PH.joy; if (K.q) m.yawC += dt * 2.2; if (K.e) m.yawC -= dt * 2.2;
    let jx = J.id !== null ? J.mx : (K.d || K.ArrowRight ? 1 : 0) - (K.a || K.ArrowLeft ? 1 : 0), jy = J.id !== null ? J.my : (K.w || K.ArrowUp ? 1 : 0) - (K.s || K.ArrowDown ? 1 : 0); const jl = Math.hypot(jx, jy); if (jl > 1) { jx /= jl; jy /= jl; } if (jl < 0.12 || !playing || melted) jx = jy = 0;
    const hold = playing && !melted && (PH.hold || !!K.thr);
    const fx = -Math.sin(m.yawC), fz = -Math.cos(m.yawC), rx = Math.cos(m.yawC), rz = -Math.sin(m.yawC), wx = rx * jx + fx * jy, wz = rz * jx + fz * jy;
    // ── 눈 개수: 던지면 바로 줄여 보여 주고, 교실 화면 값이 오면 그 값으로
    if (now - m.thrAt > 700) m.ammoL = my[5]; const ammo = Math.min(my[5], m.ammoL); m.cd = Math.max(0, m.cd - dt);
    // ── 자동 조준 대상(원본 findLock)
    const foes = []; for (const id in st.p) { const a = st.p[id]; if ((a[6] | 0) === myTm || a[3] & 2 || !o.S.players[id]) continue; const A = use3 && W.A[id]; foes.push(A ? { x: A.x, z: A.z, vx: A.vx, vz: A.vz, crouch: !!(a[3] & 1), k: id } : { x: a[0], z: a[1], vx: 0, vz: 0, crouch: !!(a[3] & 1), k: id }); }
    const me0 = { x: m.x, z: m.z, yaw: m.yawC, crouch: m.crouch }, lk = playing && !melted ? SNOW.lockOn(me0, foes, [0, 13, 10, 7.5][lv], m.charging ? m.lock : null) : null;
    m.lock = lk ? lk.k : null; m.lockVis = lk ? lk.vis : true; const tg = lk ? foes.find(f => f.k === lk.k) : null;
    // ── 던지기: 꾹 누르면 세기가 차고(0.7초에 최대), 떼면 바로 날아간다
    if (hold && !m.charging && ammo > 0 && m.cd <= 0) { m.charging = true; m.charge = 0; } else if (hold && !m.holdPrev && ammo <= 0) toast('눈이 다 떨어졌어요! 가만히 있으면 쪼그려 앉아 눈을 모아요');
    m.holdPrev = hold; let plan = null;
    if (m.charging) {
      m.charge = Math.min(1, m.charge + dt / C.CHARGE_T); const c9 = Math.round(m.charge * 9) || 1; plan = SNOW.plan(me0, hold ? m.charge : c9 / 9, m.pitchC, tg, 0.6, [0, 0]); m.lockOk = plan.ok;
      if (!hold) {
        m.charging = false; PH.n = (PH.n + 1) % 100000; m.c9 = c9; m.e = Math.round(m.pitchC * 100); m.g = tg && st.ixA ? st.ixA.indexOf(tg.k) : -1; m.cd = C.THROW_CD; m.ammoL = ammo - 1; m.thrAt = now; m.arm = 'throw'; m.fovK = -0.04;
        const big = !!(my[3] & 16), pb = { x0: plan.sx, y0: plan.sy, z0: plan.sz, vx: plan.vx, vy: plan.vy, vz: plan.vz, tL: now, sq: PH.n & 1023, big, r: big ? C.BIG_R : C.BALL_R, tm: myTm, host: null };
        if (use3) W.pred.push(pb); else PH.pred2.push(pb); vib(15);
      } else m.arm = 'wind';
    } else if (m.arm === 'wind') m.arm = null;
    m.armT = Math.min(1, m.charge * 2 + 0.3);
    // ── 내 눈사람: 내 입력으로 바로 움직이고(판정과 같은 계산), 교실 화면 값 쪽으로 살짝 당긴다
    PH.lag += ((st.ts ? clamp((Net.now() - st.ts) / 1000, 0, 1) : 0.1) - PH.lag) * 0.05;
    if (playing && !melted) {
      SNOW.move(m, wx, wz, (m.charging ? C.P_AIM_SPD : C.P_SPD) * (carry ? [0, 0.9, 0.85, 0.8][lv] : 1), dt);
      const L = clamp(PH.lag + 0.1, 0.1, 0.5), ex = my[0] + m.vx * L - m.x, ez = my[1] + m.vz * L - m.z, ed = Math.hypot(ex, ez);
      if (ed > 4 || m.wasMelt) { m.x = my[0]; m.z = my[1]; m.vx = m.vz = 0; if (m.wasMelt) { m.yawC = myTm ? PI : 0; m.pitchC = -0.08; } }
      else if (ed > 0.25) { const k = 1 - Math.exp(-dt * (ed > 1.5 ? 6 : 2.5)); m.x += ex * k; m.z += ez * k; SNOW.collide(m); }
      if (jx || jy || m.charging || m.cd > 0) { m.still = 0; m.crouch = false; } else { m.still += dt; m.crouch = m.still > C.CROUCH_DELAY; }
    } else { m.vx = m.vz = 0; m.charging = false; m.crouch = !melted && !!(my[3] & 1); if (!playing) { m.x += (my[0] - m.x) * Math.min(1, dt * 6); m.z += (my[1] - m.z) * Math.min(1, dt * 6); } else { m.x = my[0]; m.z = my[1]; } }
    m.wasMelt = melted;
    const ms = Math.hypot(m.vx, m.vz); if (m.charging || m.arm === 'throw' || (m.lock && ms < 0.5)) m.body = m.yawC; else if (ms > 0.4) m.body = Math.atan2(-m.vx, -m.vz);
    // ── 교실 화면으로 보내기: 바뀔 때만, 1초에 10번 이하(던질 때는 바로)
    const q = { x: +wx.toFixed(1) || 0, y: +wz.toFixed(1) || 0, w: Math.round((((m.yawC % (2 * PI)) + 2 * PI) % (2 * PI)) / (2 * PI) * 256) & 255, n: PH.n, c: m.c9, e: m.e, g: m.g }; if (m.charging) q.h = 1; if (o.act) q.a = o.act;   // a: 다른 게임의 행동 단추 번호를 그대로 이어 보낸다(다음 게임에서 저절로 눌리지 않게)
    const rec = JSON.stringify(q);
    if (rec !== PH.sent) { while (PH.sends.length && now - PH.sends[0] > 1000) PH.sends.shift(); const urgent = q.n !== PH.sentN; if (PH.sends.length < 10 && now - PH.sentAt >= (urgent ? 25 : 115)) { PH.sent = rec; PH.sentN = q.n; PH.sentAt = now; PH.sends.push(now); o.send(q); } }
    // ── 그리기
    const pred = { x: m.x, z: m.z, yaw: m.body, vx: m.vx, vz: m.vz, crouch: melted ? null : m.crouch, arm: m.arm, armT: m.armT }; let arc2 = null, lock2 = null;
    const delay = clamp((typeof LERP !== 'undefined' ? LERP.DELAY : 200) / 1000 + 0.07, 0.19, 0.6);
    if (use3) {
      W.frame({ st, players: o.S.players, nameOf, me: uid, pred, net: true, paused: !!P.paused, delay, camFn: phoneCam });
      if (pred.arm === null && m.arm === 'throw') m.arm = null;
      // 궤도 점선과 떨어질 자리
      if (m.charging && plan) {
        const pa = W.arcPts.geometry.attributes.position.array; let x = plan.sx, y = plan.sy, z = plan.sz, vy = plan.vy, n = 0, hitAt = null;
        for (let i = 0; i < 46; i++) { for (let s = 0; s < 2; s++) { x += plan.vx * 0.025; z += plan.vz * 0.025; vy -= C.G * 0.025; y += vy * 0.025; } if (y < 0.05 || SNOW.inWall(x, y, z, 0.05)) { hitAt = [x, Math.max(0.06, y), z]; break; } let hT = false; for (let j = 0; j < foes.length; j++) if (Math.hypot(foes[j].x - x, foes[j].z - z) < 0.45 && y < (foes[j].crouch ? 1 : 1.75)) { hT = true; break; } if (hT) { hitAt = [x, y, z]; break; } if (i >= 2) { pa[n * 3] = x; pa[n * 3 + 1] = y; pa[n * 3 + 2] = z; n++; } }
        W.arcPts.geometry.setDrawRange(0, n); W.arcPts.geometry.attributes.position.needsUpdate = true; W.arcPts.visible = true; W.arcPts.material.color.set(plan.ok ? '#ff6a5e' : '#ffffff');
        if (hitAt) { const R = W.arcRing; R.visible = true; R.position.set(hitAt[0], hitAt[1] < 0.2 ? 0.07 : hitAt[1], hitAt[2]); if (hitAt[1] < 0.2) R.rotation.set(-PI / 2, 0, 0); else R.lookAt(W.camera.position); R.material.color.set(plan.ok ? '#ff5148' : '#ffffff'); } else W.arcRing.visible = false;
      } else { W.arcPts.visible = false; W.arcRing.visible = false; }
    } else {
      const cw = u.cv2.clientWidth || 1, chh = u.cv2.clientHeight || 1, dpr = Math.min(1.5, devicePixelRatio || 1); if (u.cv2.width !== Math.round(cw * dpr) || u.cv2.height !== Math.round(chh * dpr)) { u.cv2.width = Math.round(cw * dpr); u.cv2.height = Math.round(chh * dpr); }
      const c = u.cv2.getContext('2d'), simT = (st.t || 0) + (playing && st.ts ? clamp((Net.now() - st.ts) / 1000, 0, 0.4) : 0);
      const bl = balls2d(st, simT, { id: uid, has: sq => PH.pred2.some(b => b.sq === sq) }), oo = {};
      for (let i = 0; i < PH.pred2.length; i++) { const b = PH.pred2[i], age = (now - b.tL) / 1000; SNOW.ballAt(b, age, oo); let dead = age > 6 || SNOW.ballDead(b, oo.x, oo.y, oo.z); if (!dead) for (let j = 0; j < foes.length; j++) if (SNOW.hit(oo.x, oo.y, oo.z, b.r, foes[j])) { dead = true; break; } if (dead) { PH.pred2.splice(i--, 1); continue; } bl.push([oo.x, oo.y, oo.z, b.big]); }
      if (m.charging && plan) { let x = plan.sx, y = plan.sy, z = plan.sz, vy = plan.vy; for (let i = 0; i < 120; i++) { x += plan.vx * 0.025; z += plan.vz * 0.025; vy -= C.G * 0.025; y += vy * 0.025; if (y < 0.05 || SNOW.inWall(x, y, z, 0.05)) break; } arc2 = { x0: plan.sx, z0: plan.sz, x1: x, z1: z, ok: plan.ok }; }
      if (tg) lock2 = tg;
      c.setTransform(1, 0, 0, 1, 0, 0); draw2d(c, u.cv2.width, u.cv2.height, { st, players: o.S.players, nameOf, me: uid, pred: { x: m.x, z: m.z, yaw: m.yawC }, cx: m.x, cz: m.z, rot: m.yawC, sc: u.cv2.width / 26, oy: 0.62, t, balls: bl, arc: arc2, lock: lock2 });
    }
    // ── 화면 위 글자·단추
    const cw = u.root.clientWidth || 1, chh = u.root.clientHeight || 1, left = st.left != null ? st.left : Math.max(0, (st.dur || 180) - (st.t || 0)), sc = st.sc || [0, 0];
    u.root.classList.toggle('play', playing && !melted); u.root.classList.toggle('flat', !use3);
    setTxt(u.sc[0], '빨강 ' + (sc[0] || 0)); setTxt(u.sc[1], (sc[1] || 0) + ' 파랑'); const s = Math.ceil(left); setTxt(u.time, Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2)); u.time.classList.toggle('warn', s <= 10 && playing);
    const hk = my[4] + ':' + myTm + ':' + (carry ? 1 : 0); if (u.hp.dataset.k !== hk) { u.hp.dataset.k = hk; u.hp.replaceChildren(el('em', { style: 'background:' + T.hex, text: T.name + ' 팀' }), el('span', { text: '❤'.repeat(my[4]) + '♡'.repeat(Math.max(0, C.HP - my[4])) }), carry ? el('em', { class: 'fl', text: '🚩 깃발 운반 중' }) : ''); }
    const big = !!(my[3] & 16), ak = ammo + ':' + big; if (u.ammo.dataset.k !== ak) { u.ammo.dataset.k = ak; u.ammo.replaceChildren(...Array.from({ length: C.AMMO_MAX }, (_, i) => el('i', { class: i < ammo ? (i === 0 && big ? 'big' : '') : 'off' }))); }
    u.thr.classList.toggle('empty', ammo <= 0); u.thr.classList.toggle('lock', !!m.lock);
    const deg = m.charging ? Math.round(360 * m.charge) : 0, bg = 'conic-gradient(' + (m.charging && m.lockOk ? '#ef4b40' : '#3d7fd9') + ' ' + deg + 'deg,#c6d3e6 0deg)'; if (u.thr.dataset.bg !== bg) { u.thr.dataset.bg = bg; u.thr.style.background = bg; }
    const rl = playing && !melted && m.crouch && my[5] < C.AMMO_MAX ? 'block' : 'none'; if (u.rel.dataset.d !== rl) { u.rel.dataset.d = rl; u.rel.style.display = rl; }
    // 자동 조준 고리
    let lp = null; if (use3 && tg && playing) { lp = W.proj(tg.x, tg.crouch ? 0.75 : 1.2, tg.z); if (!lp[2]) lp = null; }
    if (lp) { const d = Math.hypot(tg.x - m.x, tg.z - m.z), sz = clamp(1400 / (d + 6), 40, 90), cls = (m.lockVis ? '' : 'hid ') + (m.charging && m.lockOk ? 'ok' : ''), tx = m.charging ? (m.lockOk ? (m.lockVis ? '명중 각!' : '벽 너머 명중 각!') : '더 꾹!') : (m.lockVis ? '조준!' : '높이 던지기'); const css = `display:block;left:${lp[0].toFixed(0)}px;top:${lp[1].toFixed(0)}px;width:${sz.toFixed(0)}px;height:${sz.toFixed(0)}px`; if (u.lock.dataset.c !== css) { u.lock.dataset.c = css; u.lock.style.cssText = css; } if (u.lock.className !== cls) u.lock.className = cls; setTxt(u.lock.lastChild, tx); } else if (u.lock.dataset.c !== '') { u.lock.dataset.c = ''; u.lock.style.display = 'none'; }
    // 깃발 방향 화살표: 상대 깃발(내가 들었으면 우리 진지) · 우리 깃발
    const F = st.F || [], home = C.FZ * (myTm ? -1 : 1);
    [1 - myTm, myTm].forEach((ftm, k) => {
      const f = F[ftm] || { st: 0, x: 0, z: C.FZ * (ftm ? -1 : 1) }, e = u.arrows[k]; let x = f.x, z = f.z, label, cls = ftm ? 'b' : 'r';
      if (k === 0) { if (carry) { x = 0; z = home; label = '🏁 우리 진지로!'; cls = (myTm ? 'b' : 'r') + ' go'; } else label = f.st === 1 ? '🚩 우리 팀이 운반 중' : '🚩 상대 깃발'; }
      else label = f.st === 0 ? '🏠 우리 깃발' : f.st === 1 ? '⚠ 우리 깃발을 빼앗겼어요' : '⚠ 우리 깃발이 떨어져 있어요';
      if (k === 1 && f.st !== 0) cls += ' warn';
      const d = Math.hypot(x - m.x, z - m.z); let px, py, ang = null;
      const p = use3 ? W.proj(x, 2.6, z) : null;
      if (p && p[2] && p[0] > 60 && p[0] < cw - 60 && p[1] > 90 && p[1] < chh * 0.6) { px = p[0]; py = p[1] - 14; }
      else { ang = Math.atan2(x - m.x, -(z - m.z)) + m.yawC; px = cw / 2 + Math.sin(ang) * cw * 0.36; py = chh * 0.3 - Math.cos(ang) * chh * 0.17; }   // 화면 위쪽 절반 안에서만(조이스틱·던지기 단추를 가리지 않게)
      px = clamp(px, 80, cw - 80); if (k === 1 && Math.abs(py - PH.ay0) < 28 && Math.abs(px - PH.ax0) < 170) py = PH.ay0 + 30; if (k === 0) { PH.ax0 = px; PH.ay0 = py; }
      // 깃발을 들고 갈 때 우리 깃발이 진지에 있으면 화살표는 「우리 진지로」 하나만
      const show = (playing || P.ph === 'count') && !(k === 1 && carry && f.st === 0); const tf = show ? `translate(${px.toFixed(0)}px,${py.toFixed(0)}px) translate(-50%,-50%)` : '', rt = ang == null ? 'rotate(180deg)' : `rotate(${ang.toFixed(1)}rad)`;
      if (e.dataset.t !== tf) { e.dataset.t = tf; e.style.display = show ? 'flex' : 'none'; e.style.transform = tf; } if (e.dataset.r !== rt) { e.dataset.r = rt; e.firstChild.style.transform = rt; }
      const ck = 'sn-arrow ' + cls; if (e.className !== ck) e.className = ck; setTxt(e.lastChild, label + ' ' + Math.round(d) + 'm');
    });
    // 안내·대기·녹음
    if (playing && PH.helpT === 0) { PH.helpT = now; u.help.textContent = 'ontouchstart' in window || navigator.maxTouchPoints > 0 ? '왼쪽 밀기 = 이동 · 오른쪽 밀기 = 둘러보기 · 던지기 꾹 = 멀리' : 'WASD 이동 · 마우스 끌기 = 둘러보기 · 스페이스 꾹 = 던지기'; }
    const hd = playing && PH.helpT && now - PH.helpT < 5000 ? 'block' : 'none'; if (u.help.dataset.d !== hd) { u.help.dataset.d = hd; u.help.style.display = hd; }
    if (playing && PH.helpT && now - PH.helpT > 5200 && !PH.tipDone) { PH.tipDone = true; toast('가만히 있으면 쪼그려 앉아 눈을 주워요 (최대 5개)'); }
    showEl(u.melt, melted && P.ph === 'play'); if (melted) { if (!m.meltAt) m.meltAt = now; setTxt(u.meltS, Math.max(1, Math.ceil(C.MELT - (now - m.meltAt) / 1000)) + '초 뒤 우리 진지에서 다시 시작해요'); } else m.meltAt = 0;
    const waiting = P.ph !== 'play' || P.paused; showEl(u.wait, waiting);
    if (waiting) { if (u.wait.dataset.c !== T.hex) { u.wait.dataset.c = T.hex; u.wait.style.borderColor = T.hex; } setTxt(u.waitB, P.paused ? '잠깐 멈춤' : P.ph === 'count' ? String(Math.max(0, Math.ceil((P.t - Net.now()) / 1000)) || '출발!') : '나는 ' + T.name + ' 팀!'); setTxt(u.waitS, P.paused ? '' : '상대 깃발을 들고 우리 진지로 가져오면 +1점 · 눈덩이 3번 맞으면 녹아요(3초 뒤 부활)'); }
  }
  /* 폰 카메라: 내 눈사람 오른쪽 어깨 뒤(원본 camUpdate). 벽에 박히지 않게 당긴다 */
  function phoneCam(Wd, dt) {
    const m = PH.m, cam = Wd.camera, tall = Wd.ch > Wd.cw; if (!m) return;
    m.crS = lerp(m.crS, m.crouch ? 1 : 0, Math.min(1, dt * 8)); m.dist = lerp(m.dist, (tall ? 4.4 : 3.7) - (m.charging ? 0.55 : 0), Math.min(1, dt * 6));
    const fov = (tall ? 74 : 56) + (m.charging ? -4 : 0) + m.fovK * 60; m.fovK = lerp(m.fovK, 0, Math.min(1, dt * 5)); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 10)); cam.updateProjectionMatrix(); }
    const cy = Math.cos(m.pitchC), fx = -Math.sin(m.yawC) * cy, fy = Math.sin(m.pitchC), fz = -Math.cos(m.yawC) * cy, rx = Math.cos(m.yawC), rz = -Math.sin(m.yawC), sh = tall ? 0.5 : 0.85, px = m.x, pz = m.z, py = lerp(1.5, 1.08, m.crS);
    let cx = px - fx * m.dist + rx * sh, cyy = py - fy * m.dist + 0.5, cz = pz - fz * m.dist + rz * sh, f = 1;
    for (let i = 1; i <= 8; i++) { const q = i / 8, x = px + (cx - px) * q, y = py + (cyy - py) * q, z = pz + (cz - pz) * q; if (SNOW.inWall(x, y, z, 0.22) || Math.abs(x) > C.AX + 0.7 || Math.abs(z) > C.AZ + 0.7) { f = Math.max(0.3, (i - 1) / 8); break; } }
    if (f < 1) { cx = px + (cx - px) * f; cyy = py + (cyy - py) * f + (1 - f) * 0.5; cz = pz + (cz - pz) * f; }
    cam.position.set(cx, Math.max(0.35, cyy), cz); cam.lookAt(px + fx * 20 + rx * sh, py + fy * 20 + 0.5, pz + fz * 20 + rz * sh);
  }

  /* ═══════════ 교실 TV: 플레이어를 10초씩 돌아가며 그 학생 등 뒤에서 보여 준다 ═══════════ */
  const TV = { id: null, at: 0, meltAt: 0, key: '', lastQ: null, feed: [], cap: null, idx: -1 };
  function tvDirector(S) {
    const st = S.st || {}, ps = st.p || {}, now = performance.now(), P = S.pub, key = P.gid + ':' + P.seed;
    if (key !== TV.key) { TV.key = key; TV.id = null; TV.lastQ = null; TV.feed = []; TV.cap = null; TV.idx = -1; if (W) W.reset(); B2.b = {}; B2.lastT = -1; }
    const ids = (st.ix ? st.ix.split(',') : Object.keys(ps)).filter(id => ps[id] && S.players[id]), alive = id => ps[id] && !(ps[id][3] & 2), nm = id => (S.players[id] ? nameOf(S.players[id]) : '친구');
    const E = st.E || []; let mx = TV.lastQ == null ? -1 : TV.lastQ;
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.q > mx) mx = e.q; if (TV.lastQ == null || e.q <= TV.lastQ) continue;
      if (e.k === 'p') { TV.id = e.a; TV.at = now; TV.idx = ids.indexOf(e.a); TV.feed.push({ t: now, s: '🚩 ' + nm(e.a) + ' 깃발을 들었어요!', tm: 1 - e.b }); }   // 깃발을 든 순간에는 그 학생으로 바로
      else if (e.k === 'c') { TV.cap = { t: now, tm: e.b, name: nm(e.a) }; TV.feed.push({ t: now, s: '🎉 ' + nm(e.a) + ' +1점!', tm: e.b }); }
      else if (e.k === 'r') TV.feed.push({ t: now, s: '🏠 ' + nm(e.a) + ' 깃발을 되찾았어요', tm: e.b });
      else if (e.k === 'd') TV.feed.push({ t: now, s: '깃발이 떨어졌어요!', tm: e.b });
      else if (e.k === 'g') TV.feed.push({ t: now, s: '⭐ ' + nm(e.a) + ' 큰 눈덩이!', tm: ps[e.a] ? ps[e.a][6] : 0 });
    }
    TV.lastQ = Math.max(mx, st.es || 0, TV.lastQ == null ? 0 : TV.lastQ); if (TV.feed.length > 4) TV.feed.splice(0, TV.feed.length - 4);
    if (P.ph !== 'play') { TV.id = null; return; }   // 안내·카운트다운 동안은 운동장 전체를 천천히 돈다
    if (TV.id && !alive(TV.id) && !TV.meltAt) TV.meltAt = now; if (TV.id && alive(TV.id)) TV.meltAt = 0;
    if (!TV.id || !ps[TV.id] || now - TV.at > 10000 || (TV.meltAt && now - TV.meltAt > 1400)) {   // 10초마다 다음 학생(녹아 있는 학생은 건너뜀)
      let pick = null; for (let k = 1; k <= ids.length; k++) { const id = ids[(Math.max(-1, TV.idx) + k) % ids.length]; if (alive(id)) { pick = id; TV.idx = ids.indexOf(id); break; } }
      if (pick) { TV.id = pick; TV.at = now; TV.meltAt = 0; }
    }
  }
  function tvCam(Wd, dt) {
    const cam = Wd.camera, a = TV.id && Wd.A[TV.id], c = Wd.cam;
    if (!a) { const t = Wd.t * 0.1; if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); } cam.position.set(Math.sin(t) * 50, 27, Math.cos(t) * 66); cam.lookAt(0, 0, 0); c.id = null; return; }
    if (c.id !== a.id) { c.id = a.id; c.yaw = a.yaw; c.x = a.x; c.z = a.z; }
    if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix(); }
    c.yaw += angd(c.yaw, a.yaw) * Math.min(1, dt * 2.6); c.x += (a.x - c.x) * Math.min(1, dt * 10); c.z += (a.z - c.z) * Math.min(1, dt * 10);
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), px = c.x, pz = c.z, py = 1.5; let cx = px - fx * 5 + rx * 0.9, cy = 3.0, cz = pz - fz * 5 + rz * 0.9, f = 1;
    for (let i = 1; i <= 8; i++) { const q = i / 8, x = px + (cx - px) * q, y = py + (cy - py) * q, z = pz + (cz - pz) * q; if (SNOW.inWall(x, y, z, 0.25) || Math.abs(x) > C.AX + 0.7 || Math.abs(z) > C.AZ + 0.7) { f = Math.max(0.35, (i - 1) / 8); break; } }
    if (f < 1) { cx = px + (cx - px) * f; cz = pz + (cz - pz) * f; cy = py + (cy - py) * f + (1 - f) * 1.2; }
    cam.position.set(cx, cy, cz); cam.lookAt(px + fx * 9 + rx * 0.9, 1.1, pz + fz * 9 + rz * 0.9);
  }
  function tvOff() { if (TV.key) { TV.key = ''; if (W) { W.reset(); if (W.canvas.parentNode && W.canvas.parentNode.id === 'ox3box') W.canvas.style.display = 'none'; } } }
  function tvDraw(c, S) {
    const P = S.pub, st = S.st || {}, box = document.getElementById('ox3box'), t = S.t, now = performance.now(); load(); tvDirector(S);
    if (W && box && !W.flat) { if (W.canvas.parentNode !== box) box.prepend(W.canvas); W.canvas.style.display = ''; c.clearRect(0, 0, 1600, 900); W.frame({ st, players: S.players, nameOf, me: null, tv: true, paused: !!P.paused, delay: 0.07, camFn: tvCam }); }
    else { draw2d(c, 1600, 900, { st, players: S.players, nameOf, me: null, cx: 0, cz: 0, rot: PI / 2, sc: 17.6, t, balls: balls2d(st, st.t || 0), tvName: TV.id }); if (W) W.canvas.style.display = 'none'; pill(c, W && W.flat ? '이 컴퓨터는 3D가 많이 느려서 위에서 보는 화면으로 보여 줘요' : failed || slow() ? '3D를 불러오지 못해 위에서 보는 화면으로 보여 줘요' : '3D 운동장 불러오는 중…', 24, 34, 22, '#fff', '#5a6b86', 'left'); }
    // ── 점수판: 빨강 ○ : ○ 파랑 + 남은 시간
    const sc = st.sc || [0, 0], F = st.F || [], left = st.left != null ? st.left : st.dur || 180, s = Math.ceil(left), nm = id => (S.players[id] ? nameOf(S.players[id]) : '친구');
    [0, 1].forEach(tm => {
      const T = TEAMC[tm], x = tm ? 830 : 470, f = F[tm] || { st: 0 }; rr(c, x, 14, 300, 112, 26, T.hex, INK, 6);
      txt(c, T.name, tm ? x + 222 : x + 78, 52, 40, '#fff', 'center', 'rgba(0,0,0,.35)'); txt(c, String(sc[tm] || 0), tm ? x + 78 : x + 222, 70, 96, '#fff', 'center', INK);
      const fs = f.st === 1 ? '🚩 ' + nm(f.id) + ' 운반 중' : f.st === 2 ? '🚩 바닥에 떨어짐' : '🚩 진지에 있음'; pill(c, fs, tm ? x + 300 : x, 148, 22, f.st ? '#fff36b' : '#fff', '#222', tm ? 'right' : 'left');
      if (P.ph !== 'intro') txt(c, '맞힘 ' + ((st.hits || [0, 0])[tm] || 0), tm ? x + 222 : x + 78, 100, 20, '#fff');
    });
    txt(c, ':', 800, 62, 84, '#fff', 'center', INK);
    if (P.ph === 'play' || P.ph === 'count') { rr(c, 728, 132, 144, 50, 25, s <= 10 ? '#e63946' : '#fff', INK, 5); txt(c, Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2), 800, 158, 34, s <= 10 ? '#fff' : '#222'); }
    // ── 지금 보여 주는 학생(이름 크게)
    const a = TV.id && st.p && st.p[TV.id];
    if (a && P.ph === 'play') {
      const T = TEAMC[a[6] | 0], name = nm(TV.id), k = clamp((now - TV.at) / 300, 0, 1), y = 800 + (1 - easeOut(k)) * 60;
      const sub = '❤'.repeat(a[4]) + '♡'.repeat(Math.max(0, 3 - a[4])) + '   ❄×' + a[5] + (a[3] & 4 ? '   🚩 깃발 운반 중!' : a[3] & 2 ? '   💧 녹음' : '');
      c.font = `22px ${FONT}`; const w2 = c.measureText(sub).width + 150; c.font = `64px ${FONT}`; const w = Math.max(380, c.measureText(name).width + 250, w2); rr(c, 30, y - 52, w, 112, 30, T.hex, INK, 6);
      txt(c, '🎥', 86, y + 4, 52); txt(c, name, 140, y - 4, 64, '#fff', 'left', INK); txt(c, sub, 142, y + 42, 22, '#fff', 'left');
      rr(c, 30, y + 66, w, 10, 5, 'rgba(255,255,255,.5)'); rr(c, 30, y + 66, w * clamp((now - TV.at) / 10000, 0, 1), 10, 5, '#fff');
    }
    TV.feed.forEach((f, k) => { const age = (now - f.t) / 1000; if (age > 5) return; c.save(); c.globalAlpha = clamp(5 - age, 0, 1); pill(c, f.s, 1570, 800 - (TV.feed.length - 1 - k) * 46, 26, TEAMC[f.tm | 0].hex, '#fff', 'right'); c.restore(); });
    if (TV.cap && now - TV.cap.t < 2600) { const k = (now - TV.cap.t) / 2600, T = TEAMC[TV.cap.tm], sc2 = easeBack(Math.min(1, k * 5)); c.save(); c.translate(800, 380); c.scale(sc2, sc2); c.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; rr(c, -430, -90, 860, 180, 40, T.hex, INK, 8); txt(c, `${T.name} 팀 +1점!`, 0, -22, 84, '#fff', 'center', INK); txt(c, `🚩 ${TV.cap.name} 깃발 가져오기 성공`, 0, 50, 36, '#fff'); c.restore(); }
    if (st.ph === 'done' && P.ph === 'play') txt(c, '끝!', 800, 450, 200, '#fff', 'center', INK);
  }
  function resultDraw(c, S, R) {
    if (!R || R.type !== 'snow') return false; const t = S.t, nm = id => (S.players[id] ? nameOf(S.players[id]) : '친구');
    c.fillStyle = 'rgba(20,14,40,.6)'; c.fillRect(0, 0, 1600, 900); card(c, 200, 50, 1200, 800, 40, '#fff', 8, 12);
    rr(c, 440, 24, 720, 76, 38, R.win < 0 ? '#8a94a6' : TEAMC[R.win].hex, INK, 6); txt(c, R.win < 0 ? '무승부! 둘 다 멋졌어요' : `🏆 ${TEAMC[R.win].name} 팀 승리!`, 800, 62, 44, '#fff', 'center', 'rgba(0,0,0,.35)');
    txt(c, R.title, 800, 136, 30, '#666');
    [0, 1].forEach(tm => { const T = TEAMC[tm], x = tm ? 830 : 310, g = easeOut((t - (S.resT || t)) * 1.5 - tm * 0.15); rr(c, x, 170, 460, 200, 30, T.hex, T.dark, 6); txt(c, `${T.name} 팀 · ${(R.n || [0, 0])[tm]}명`, x + 230, 204, 30, '#fff'); txt(c, String(Math.round((R.sc[tm] || 0) * g)), x + 230, 282, 120, '#fff', 'center', INK); txt(c, `맞힌 눈덩이 ${R.hits[tm] || 0}번`, x + 230, 346, 26, '#fff'); if (R.win === tm) txt(c, '👑', x + 40, 176, 64); });
    txt(c, ':', 800, 270, 90, '#444');
    if (R.sc[0] === R.sc[1] && R.win >= 0) pill(c, '점수가 같아서 맞힌 횟수로 승부!', 800, 396, 24, '#fff7c2', '#222');
    const list = (title, rows, x, unit, none) => { rr(c, x, 426, 520, 356, 24, '#f6f7fb', '#dde2ec', 3); txt(c, title, x + 260, 458, 32, '#222'); if (!rows.length) txt(c, none, x + 260, 600, 26, '#888'); rows.forEach((r, k) => { const y = 512 + k * 54, T = TEAMC[r.tm | 0]; c.fillStyle = T.hex; c.beginPath(); c.arc(x + 44, y, 15, 0, 7); c.fill(); txt(c, nm(r.id), x + 72, y, 34, '#222', 'left'); txt(c, r.v + unit, x + 490, y, 30, T.dark, 'right'); }); };
    list('🚩 깃발을 가져온 친구', R.caps || [], 260, '번', '이번 판은 깃발을 지켜 냈어요!'); list('❄ 눈덩이를 많이 맞힌 친구', R.top || [], 820, '번', '아직 없어요');
    txt(c, '녹아도 다시 일어난 우리 반 모두 수고했어요 ⛄', 800, 816, 28, '#3d8bff'); return true;
  }

  /* ═══════════ 페스티벌에 등록 ═══════════ */
  const FXT = { th: 0, h: 0 };
  JOYDEF.snow = {
    own: { frame: phoneFrame, off: phoneOff },   // 폰 화면을 이 파일이 직접 그린다(player.js 가 부름)
    off: tvOff, resultDraw,
    make(ids, o) {   // 조종판 「모둠」이 2모둠이면 그 팀 그대로, 아니면 자동으로 반반(인원 차 1명 이내)
      const tm = {}; if (o.nTeams === 2 && o.teamOf) ids.forEach(id => { const k = o.teamOf(id); if (k === 0 || k === 1) tm[id] = k; });
      return new Sim3.Snow(ids, { seed: o.seed, lv: o.lv, dur: o.practice ? 60 : (+(o.opts || {}).snowdur || 180), teams: tm });
    },
    unpack(v, prev) { const s = Sim3.unpackSnow(v, prev); if (s && s.p && !s.ixA && typeof s.ix === 'string') s.ixA = s.ix.split(','); return s; },
    bot(sim, id, dt) { return sim.botInput(id, dt); },
    tick(sim, H) { for (let i = 0; i < sim.pids.length; i++) if (!H.S.players[sim.pids[i]]) sim.leave(sim.pids[i]); },   // 방에서 나간 친구는 운동장에서 뺀다
    fx(e, H) {
      const now = performance.now();
      if (e.t === 'throw') { if (now - FXT.th > 140) { FXT.th = now; H.sweep(e.big ? 300 : 520, e.big ? 700 : 940, 0.06, 'triangle'); } }
      else if (e.t === 'hit') { H.stat(e.id, 'snowhit'); if (now - FXT.h > 80) { FXT.h = now; H.beep(e.hp > 0 ? 760 : 520, 0.05, 'square'); } }
      else if (e.t === 'melt') { H.stat(e.id, 'snowmelt'); H.sweep(500, 140, 0.22, 'sine'); }
      else if (e.t === 'pick') { H.beep(660, 0.08); setTimeout(() => H.beep(880, 0.1), 90); }
      else if (e.t === 'cap') { H.stat(e.id, 'snowcap'); [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => H.beep(f, 0.14, 'triangle'), k * 110)); H.FX.confetti(90); H.FX.shake(5); }
      else if (e.t === 'ret') { H.stat(e.id, 'snowret'); H.beep(440, 0.1, 'triangle'); }
      else if (e.t === 'end') H.sweep(900, 300, 0.5, 'triangle');
    },
    result(sim, ctx) {
      const w = sim.winner(), rk = sim.ranking();
      const caps = rk.filter(o => o.caps > 0).sort((a, b) => b.caps - a.caps || b.hits - a.hits).slice(0, 5).map(o => ({ id: o.id, tm: o.tm, v: o.caps }));
      const top = rk.filter(o => o.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 5).map(o => ({ id: o.id, tm: o.tm, v: o.hits }));
      if (ctx) rk.forEach(o => { const v = `🚩 깃발 ${o.caps}번 · ❄ 맞힘 ${o.hits}번`; ctx.tell(o.id, w < 0 ? { k: 'msg', b: '무승부! 둘 다 멋졌어요', s: v, c: '' } : { k: 'res', rank: o.tm === w ? 1 : 2, v, unit: '', team: o.tm }); });
      return { type: 'snow', title: '눈싸움 깃발 빼앗기 · 깃발 점수 → 같으면 맞힌 횟수', sc: sim.sc.slice(), hits: sim.hits.slice(), win: w, n: [sim.count(0), sim.count(1)], caps, top, rows: (caps.length ? caps : top).slice(0, 3) };
    },
    draw: tvDraw,
    status() { return ['', '', '']; },
    letter(st) { const L = []; if (st.snowcap) L.push(`눈밭을 가로질러 깃발을 ${st.snowcap}번 가져온 너,`); if (st.snowhit) L.push(`눈덩이를 ${st.snowhit}번 맞힌 명사수 너,`); if (st.snowret) L.push(`우리 깃발을 ${st.snowret}번 되찾아 준 든든한 너,`); if (st.snowmelt) L.push(`${st.snowmelt}번 녹아도 다시 일어나 달린 너,`); return L; }
  };
  return { load, get ready() { return !!W; }, get failed() { return failed; }, get W() { return W; }, PH, TV, draw2d,
    info() { return W ? { flat: !!W.flat, calls: W.info.calls, tris: W.info.tris, fps: Math.round(W.fps), cpu: +W.cpu.toFixed(2), q: W.q, actors: Object.keys(W.A).length, rigs: Object.keys(W.A).filter(id => W.A[id].rig).length, balls: Object.keys(W.B).length } : null; } };
})();
