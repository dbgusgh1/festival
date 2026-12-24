/* v5.0.5 ── 28 붕어빵 타이쿤의 3D 손님 화면(학생 폰). 가게 안에서 바깥을 보는 시점: 손님이 눈길을 걸어와 줄을 서고, 두 손을 내밀어 붕어빵을 받아 가져간다.
   캐릭터: 선생님의 「체육친구들 3D 캐릭터 100」 가운데 12명을 가볍게 줄여(한 명 4~8천 면) img/guests.bin 하나로 묶음.
   파일 모양: [머리 길이 4바이트][JSON: 캐릭터마다 뼈 6개(body·head·armL·armR·legL·legR)의 자리·크기·시작 위치][자리 Int16 · 법선 Int8 · 색 Uint8 · 순서 Uint16]
   규칙은 없다(그리기만). js/bung.js가 frame()으로 손님 목록을 주고, give()로 건넨 일을 알려 준다. 3D를 못 쓰는 폰은 bung.js의 그림 카드로 한다. */
const BUNG3D = (function () {
  const URL3 = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js', PI = Math.PI;
  const SPOT = [[0, 0], [-1.02, 0], [1.02, 0], [-0.56, -1.45], [0.6, -1.45], [0.02, -2.7]];   // 앞줄 3 · 뒷줄 3
  let loading = null, W = null, failed = false;
  function load() {
    if (!loading) loading = Promise.all([import(URL3), fetch('img/guests.bin?v=1').then(r => { if (!r.ok) throw new Error('guests ' + r.status); return r.arrayBuffer(); })])
      .then(([T, buf]) => (W = build(T, buf))).catch(e => { failed = true; console.warn('3D 손님을 못 불러와 그림 카드로 해요', e); return null; });
    return loading;
  }
  const ease = k => k * k * (3 - 2 * k);
  function build(T, buf) {
    const cv = document.createElement('canvas'); cv.className = 'g3cv';
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.SRGBColorSpace;
    let lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { lost = false; });
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 0.1, 60); scene.fog = new T.Fog(0x24305c, 7, 17); scene.background = new T.Color(0x24305c);
    scene.add(new T.HemisphereLight(0xfff1dc, 0x6a74a8, 2.1)); const sun = new T.DirectionalLight(0xffd9a0, 2.2); sun.position.set(0.6, 3.2, 4); scene.add(sun);
    const L = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o)), mesh = (g, m, x, y, z, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); (p || scene).add(o); return o; };
    const tex = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d'), w, h); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t; };
    // 뒤 배경: 겨울밤 골목(건물 불빛·나무)
    mesh(new T.PlaneGeometry(30, 11), new T.MeshBasicMaterial({ fog: false, map: tex(1024, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#101a3e'); g.addColorStop(0.7, '#33437f'); g.addColorStop(1, '#6677b4'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + (i % 5) * 0.12; c.fillRect((i * 137) % w, (i * 71) % 220, 2, 2); } c.globalAlpha = 1; c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(720, 90, 30, 0, 7); c.fill();
      const col = ['#5a3d5c', '#3f4a7a', '#6b4a4a', '#46507f', '#59466b', '#3d567a']; for (let i = 0; i < 9; i++) { const x = i * 120 - 20, bh = 150 + (i * 53) % 110; c.fillStyle = col[i % 6]; c.fillRect(x, h - bh - 60, 112, bh + 60); c.fillStyle = '#eef3ff'; c.fillRect(x - 4, h - bh - 66, 120, 10); for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) { c.fillStyle = (i + a * 2 + b) % 3 ? '#ffd98a' : '#2c3560'; c.fillRect(x + 14 + a * 32, h - bh - 40 + b * 40, 20, 24); } }
      for (let i = 0; i < 5; i++) { const x = 60 + i * 225; c.fillStyle = '#23573f'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x, h - 190 + k * 36); c.lineTo(x - 26 - k * 12, h - 130 + k * 36); c.lineTo(x + 26 + k * 12, h - 130 + k * 36); c.fill(); } ['#ff5a5f', '#ffd400', '#5ecbff'].forEach((q, k) => { c.fillStyle = q; c.beginPath(); c.arc(x - 14 + k * 14, h - 110 + (k % 2) * 26, 5, 0, 7); c.fill(); }); }
    }) }), 0, 3.4, -8);
    const snowG = mesh(new T.PlaneGeometry(40, 14), L(0xe9effc), 0, 0, -5.8); snowG.rotation.x = -PI / 2;
    [[-3.4, -4.6, 1.1], [3.6, -5, 1.3], [-2.6, -6, 0.9]].forEach(([x, z, r]) => { const o = mesh(new T.SphereGeometry(r, 14, 8), L(0xf6f9ff), x, -0.25, z); o.scale.y = 0.5; });
    // 가게: 나무 판매대 + 천막 + 전구
    const wood = tex(256, 64, (c, w, h) => { c.fillStyle = '#a9693a'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,40,15,.35)'; for (let i = 0; i < 9; i++) { c.lineWidth = 1 + i % 3; c.beginPath(); c.moveTo(0, 5 + i * 7); c.bezierCurveTo(80, i * 7, 170, 11 + i * 7, w, 5 + i * 7); c.stroke(); } });
    const shop = new T.Group(); scene.add(shop);
    mesh(new T.BoxGeometry(12, 0.08, 0.74), new T.MeshLambertMaterial({ map: wood }), 0, 0.3, 1.0, shop); mesh(new T.BoxGeometry(12, 3, 0.06), new T.MeshLambertMaterial({ map: wood, color: 0xb98a68 }), 0, -1.22, 1.33, shop); mesh(new T.BoxGeometry(12, 0.07, 0.09), L(0xf0c79a), 0, 0.3, 1.38, shop);
    const awn = new T.Group(); scene.add(awn); for (let i = 0; i < 12; i++) { const o = mesh(new T.CylinderGeometry(0.16, 0.16, 0.34, 10, 1, false, 0, PI), L(i % 2 ? 0xffffff : 0xe63946, { side: T.DoubleSide }), -1.76 + i * 0.32, 0, 0, awn); o.rotation.set(PI / 2, PI / 2, 0); }
    const bulbs = []; for (let i = 0; i < 9; i++) bulbs.push(mesh(new T.SphereGeometry(0.045, 8, 6), new T.MeshBasicMaterial({ color: [0xffe28a, 0xff9a8a, 0x9fe0ff][i % 3], fog: false }), -1.8 + i * 0.45, 0, 0, awn));
    // 눈
    const SN = 130, sp = new Float32Array(SN * 3); for (let i = 0; i < SN; i++) { sp[i * 3] = (Math.random() - 0.5) * 9; sp[i * 3 + 1] = Math.random() * 5; sp[i * 3 + 2] = -6 + Math.random() * 6; }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.85 })));
    // 붕어빵: 도톰한 물고기
    const fs = new T.Shape(); fs.moveTo(-0.5, 0); fs.bezierCurveTo(-0.45, 0.3, 0.02, 0.36, 0.24, 0.08); fs.lineTo(0.5, 0.27); fs.quadraticCurveTo(0.4, 0, 0.5, -0.27); fs.lineTo(0.24, -0.08); fs.bezierCurveTo(0.02, -0.36, -0.45, -0.3, -0.5, 0);
    const fishG = new T.ExtrudeGeometry(fs, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 7 }); fishG.translate(0, 0, -0.06); fishG.scale(0.34, 0.34, 0.34);
    const eyeG = new T.SphereGeometry(0.018, 8, 6), scaleG = new T.TorusGeometry(0.035, 0.007, 5, 10, PI), mBrown = L(0xc27a35), mGold = L(0xffc62e, { emissive: 0x6a4300 }), mDark = L(0x4a2a12), mLine = L(0x8a4f1e);
    const makeFish = gold => { const g = new T.Group(); g.add(new T.Mesh(fishG, gold ? mGold : mBrown)); for (const z of [0.045, -0.045]) { const e = new T.Mesh(eyeG, mDark); e.position.set(-0.1, 0.022, z); g.add(e); for (let k = 0; k < 3; k++) { const s = new T.Mesh(scaleG, mLine); s.position.set(-0.03 + k * 0.045, k % 2 ? -0.02 : 0.015, z); s.rotation.z = -PI / 2; g.add(s); } } return g; };
    // 판매대 쟁반
    mesh(new T.BoxGeometry(2.05, 0.03, 0.5), L(0xd9dee6), 0, 0.355, 1.08, shop); const tray = []; for (let k = 0; k < 10; k++) { const f = makeFish(false); f.position.set(-0.8 + (k % 5) * 0.4, 0.4 + ((k / 5) | 0) * 0.075, 1.08 + (k > 4 ? 0.04 : 0)); f.rotation.set(-PI / 2 + 0.35, 0, 0.25); f.scale.setScalar(1.2); f.visible = false; shop.add(f); tray.push(f); }
    // 캐릭터 풀기
    const dv = new DataView(buf), hl = dv.getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o0 = 4 + hl, skin = new T.MeshLambertMaterial({ vertexColors: true }), lin = new Float32Array(256); { const c = new T.Color(); for (let i = 0; i < 256; i++) lin[i] = c.setRGB(i / 255, 0, 0, T.SRGBColorSpace).r; }
    meta.forEach(m => { for (const k in m.b) { const b = m.b[k], g = new T.BufferGeometry(), src = new Uint8Array(buf, o0 + b.c, b.nv * 3), col = new Uint8Array(b.nv * 3); for (let i = 0; i < src.length; i++) col[i] = Math.round(lin[src[i]] * 255);
      g.setAttribute('position', new T.BufferAttribute(new Int16Array(buf, o0 + b.p, b.nv * 3), 3, true)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, o0 + b.n, b.nv * 3), 3, true)); g.setAttribute('color', new T.BufferAttribute(col, 3, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, o0 + b.i, b.ni), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1.8); b.g = g; } });
    const shT = tex(64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(30,40,90,.5)'); g.addColorStop(1, 'rgba(30,40,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }), shM = new T.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false }), shG = new T.PlaneGeometry(0.95, 0.95);
    function makeRig(ci) {
      const m = meta[ci], root = new T.Group(), rig = new T.Group(), B = {}; root.add(rig); const s = new T.Mesh(shG, shM); s.rotation.x = -PI / 2; s.position.y = 0.012; root.add(s);
      for (const k of ['body', 'legL', 'legR', 'head', 'armL', 'armR']) { const b = m.b[k], j = B[k] = new T.Group(), g = new T.Mesh(b.g, skin); j.position.fromArray(b.at); g.scale.setScalar(b.s); j.add(g); (k === 'body' || k[0] === 'l' ? rig : B.body).add(j); }
      const hold = new T.Group(); hold.position.set(0, 0.36, 0.46); hold.scale.setScalar(1.15); B.body.add(hold); return { ci, root, rig, B, hold };
    }
    const hM = new T.SpriteMaterial({ fog: false, map: tex(64, 64, c => { c.font = '46px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('💛', 32, 36); }), transparent: true });
    const pool = {}, A = {}, fly = [], hearts = []; let t = 0, last = 0, held = null, q3 = 1.5, slowN = 0, slowT = 0, size = [0, 0]; const V3 = new T.Vector3(), V4 = new T.Vector3(), ray = new T.Raycaster();
    const take = id => { const used = Object.values(A).map(a => a.ci); let c = (id * 5) % meta.length; for (let k = 0; k < meta.length && used.includes(c); k++) c = (c + 1) % meta.length; const r = (pool[c] && pool[c].pop()) || makeRig(c); r.hold.clear(); scene.add(r.root); return r; };
    const drop = id => { const a = A[id]; scene.remove(a.root); (pool[a.ci] = pool[a.ci] || []).push({ ci: a.ci, root: a.root, rig: a.rig, B: a.B, hold: a.hold }); delete A[id]; };
    const heart = (x, y, z) => { const s = new T.Sprite(hM); s.position.set(x, y, z); s.scale.setScalar(0.2); s.userData = { t: 0, vx: (Math.random() - 0.5) * 0.5 }; scene.add(s); hearts.push(s); };
    function fit() {
      const p = cv.parentElement; if (!p) return false; const w = p.clientWidth, h = p.clientHeight; if (w < 20 || h < 20) return false; if (w === size[0] && h === size[1]) return true; size = [w, h];
      R.setPixelRatio(Math.min(q3, devicePixelRatio || 1)); R.setSize(w, h, false); const as = w / h; cam.aspect = as; const hh = Math.tan(cam.fov * PI / 360), d = Math.max(4.1, 1.62 / hh / as);   // 앞줄 세 명이 늘 다 보이게 물러난다
      cam.position.set(0, 1.2 + d * 0.27, d); cam.lookAt(0, as > 1.2 ? 0.8 : 1.0 - Math.max(0, as - 0.7) * 0.4, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      V3.set(0, 1 - 0.045, 0.5).unproject(cam).sub(cam.position).normalize(); awn.position.copy(cam.position).addScaledVector(V3, (1.0 - cam.position.z) / V3.z); const ww = 2 * hh * as * (cam.position.z - 1.0); awn.scale.set(Math.max(1, ww / 3.7), 1, 1); bulbs.forEach((b, i) => { b.userData.w = 1 / awn.scale.x; b.position.set(-1.8 + i * 0.45, -0.24 - (i % 2) * 0.04, 0.05); }); return true;
    }
    /* o = { cust: [{id, n, got, t, T}], stock, gold, paused } → 말풍선 자리 { id: [x, y, 앞줄인지] } */
    function frame(o) {
      const now = performance.now(), gap = now - last; if (gap < 200) { slowN++; slowT += gap; if (slowN >= 50) { if (slowT / slowN > 30 && q3 > 0.9) { q3 = q3 > 1.2 ? 1.1 : 0.85; size = [0, 0]; } slowN = slowT = 0; } }   // 느린 폰은 화질을 한 단계씩 낮춘다
      const dt = o.paused ? 0 : Math.min(0.05, gap / 1000 || 0); last = now; t += dt; if (lost || !fit()) return null;
      const ids = o.cust.map(q => q.id);
      ids.forEach(id => { if (!A[id]) A[id] = Object.assign(take(id), { id, x: (id % 2 ? 1 : -1) * 3.4, z: -1.9 - (id % 3) * 0.5, ph: id * 1.7, rec: 0, hop: 0, st: 'in', walk: 1, yaw: 0, spot: -1, reach: 0 }); });
      for (const id in A) if (A[id].st !== 'bye' && ids.indexOf(+id) < 0) { const a = A[id]; a.st = 'bye'; a.bt = 0; a.happy = !!a.done; a.side = a.x >= 0.01 ? 1 : a.x <= -0.01 ? -1 : (a.id % 2 ? 1 : -1); a.spot = -1; }
      // 자리: 먼저 온 손님부터 앞줄. 이미 앞줄이면 그 자리 그대로(누르려는데 바뀌지 않게)
      const used = {}; ids.forEach(id => { const s = A[id].spot; if (s >= 0) used[s] = 1; });
      for (let s = 0; s < 6; s++) if (!used[s]) { const w = ids.filter(id => A[id].spot < 0 || (A[id].spot > 2 && s < 3) || (A[id].spot === 5 && s < 5)); if (!w.length) break; const c = w.filter(id => A[id].spot >= 0)[0] || w[0], old = A[c].spot; A[c].spot = s; used[s] = 1; if (old >= 0) used[old] = 0; }
      const out = {};
      for (const id in A) {
        const a = A[id], q = o.cust.find(k => k.id === +id); let tx, tz, sp2 = 2.1;
        if (a.st === 'bye') { a.bt += dt; if (a.bt < (a.happy ? 0.75 : 0.35)) { tx = a.x; tz = a.z; } else { tx = a.side * 4.2; tz = Math.min(a.z, -0.55); sp2 = a.happy ? 2.3 : 1.5; } if (Math.abs(a.x) > 3.9) { drop(id); continue; } }
        else [tx, tz] = SPOT[a.spot < 0 ? 5 : a.spot];
        const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), mv = d > 0.03 && dt > 0; if (mv) { const k = Math.min(1, sp2 * dt / d); a.x += dx * k; a.z += dz * k; }
        const want = mv && d > 0.12 ? Math.atan2(dx, dz) : 0; let dy = want - a.yaw; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI; a.yaw += dy * Math.min(1, dt * 9); a.walk += ((mv ? 1 : 0) - a.walk) * Math.min(1, dt * 10);
        a.rec = Math.max(0, a.rec - dt); a.hop = Math.max(0, a.hop - dt); const has = a.hold.children.length > 0, near = q && a.spot < 3 && !mv && (o.stock + o.gold > 0), late = q && q.t / q.T < 0.25;
        const w = Math.sin(t * 11 + a.ph) * a.walk, br = Math.sin(t * 2.4 + a.ph), B = a.B, reach = a.rec > 0 ? 1.45 : has ? 1.2 : near ? 1.0 + br * 0.08 : 0; a.reach += (reach - a.reach) * Math.min(1, dt * 12);
        a.root.position.set(a.x, 0, a.z); a.root.rotation.y = a.yaw; a.rig.position.y = (a.hop > 0 ? Math.abs(Math.sin(a.hop * 9)) * 0.16 : 0) + Math.abs(w) * 0.035; a.rig.rotation.z = w * 0.05 + (late && !mv ? Math.sin(t * 22) * 0.03 : 0);
        const free = 1 - Math.min(1, a.reach), inn = Math.min(1, a.reach) * 0.42; B.legL.rotation.x = w * 0.7; B.legR.rotation.x = -w * 0.7; B.armL.rotation.set(-a.reach - w * 0.6 * free, 0, -inn); B.armR.rotation.set(-a.reach + w * 0.6 * free, 0, inn); B.body.scale.y = 1 + br * 0.012;
        const sad = a.st === 'bye' && !a.happy; B.head.rotation.x = sad ? 0.4 : a.rec > 0 ? 0.28 : has && a.st === 'bye' ? 0.15 + Math.sin(t * 14) * 0.1 : br * 0.03; B.head.rotation.z = near ? Math.sin(t * 1.6 + a.ph) * 0.09 : 0;
        if (q) { V3.set(a.x, 1.62, a.z).project(cam); out[id] = [(V3.x + 1) / 2 * size[0], (1 - V3.y) / 2 * size[1], a.spot < 3 ? 1 : 0]; }
      }
      for (let k = fly.length - 1; k >= 0; k--) { const f = fly[k], a = A[f.id]; f.t += dt / 0.36; if (!a) { scene.remove(f.o); fly.splice(k, 1); continue; } const e = ease(Math.min(1, f.t)); V3.set(0, 0.66 + f.k * 0.05, 0.46).applyAxisAngle(V4.set(0, 1, 0), a.yaw).add(a.root.position); f.o.position.lerpVectors(f.from, V3, e); f.o.position.y += Math.sin(e * PI) * 0.45; f.o.rotation.set(-0.5 * e, e * PI * 2, 0.2);
        if (f.t >= 1) { scene.remove(f.o); fly.splice(k, 1); f.o.position.set((f.k % 2 ? 0.05 : -0.04), f.k * 0.075, f.k * 0.012); f.o.rotation.set(-0.35, 0, f.k % 2 ? 0.3 : -0.15); a.hold.add(f.o); a.rec = 0.35; heart(a.x + 0.25, 1.35, a.z + 0.2); if (f.done) { a.hop = 0.7; for (let h = 0; h < 4; h++) heart(a.x - 0.4 + h * 0.27, 1.3 + (h % 2) * 0.15, a.z + 0.2); } } }
      for (let k = hearts.length - 1; k >= 0; k--) { const s = hearts[k]; s.userData.t += dt; s.position.y += dt * 0.7; s.position.x += s.userData.vx * dt; s.scale.setScalar(0.2 * Math.max(0.01, Math.min(1, (1 - s.userData.t) * 3))); if (s.userData.t >= 1) { scene.remove(s); hearts.splice(k, 1); } }
      const n = Math.min(10, o.stock + o.gold), hn = held ? 1 : 0; tray.forEach((f, k) => { f.visible = k < n - hn; const m = k < o.gold ? mGold : mBrown; if (f.children[0].material !== m) f.children[0].material = m; });
      for (let i = 0; i < SN; i++) { sp[i * 3 + 1] -= dt * (0.4 + i % 5 * 0.09); sp[i * 3] += Math.sin(t + i) * dt * 0.1; if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] = 5; } sg.attributes.position.needsUpdate = true; bulbs.forEach((b, i) => { const k = 1 + Math.sin(t * 3 + i * 1.3) * 0.18; b.scale.set(k * (b.userData.w || 1), k, k); });
      R.render(scene, cam); return out;
    }
    const plane = new T.Plane(new T.Vector3(0, 0, 1), -0.95), at = (x, y) => { ray.setFromCamera({ x: x / size[0] * 2 - 1, y: 1 - y / size[1] * 2 }, cam); return ray.ray.intersectPlane(plane, new T.Vector3()); };
    return {
      cv, frame,
      give(id, r, k) { const a = A[id]; if (!a) return; const o = held ? held.o : makeFish(r.g); if (held) { o.children[0].material = r.g ? mGold : mBrown; held = null; } else { o.position.set(-0.3 + Math.random() * 0.6, 0.5, 1.08); scene.add(o); } fly.push({ o, id, t: 0, from: o.position.clone(), k, done: r.done }); a.rec = 0.7; if (r.done) a.done = true; },
      hit(x, y) { let best = null, bd = 1e9; for (const id in A) { const a = A[id]; if (a.st === 'bye') continue; V3.set(a.x, 0.75, a.z).project(cam); const px = (V3.x + 1) / 2 * size[0], py = (1 - V3.y) / 2 * size[1]; V4.set(a.x + 0.5, 1.75, a.z).project(cam); const ex = Math.abs(x - px) / Math.abs((V4.x + 1) / 2 * size[0] - px), ey = Math.abs(y - py) / Math.abs((1 - V4.y) / 2 * size[1] - py); if (ex <= 1 && ey <= 1.15) { const d = ex + ey * 0.4 - (a.z > -0.5 ? 0.35 : 0); if (d < bd) { bd = d; best = +id; } } } return best; },
      onTray(x, y) { const p = V3.set(0, 0.42, 0.86).project(cam); return y > (1 - p.y) / 2 * size[1]; },
      grab(x, y, gold) { const o = makeFish(gold); scene.add(o); held = { o }; this.move(x, y); },
      move(x, y) { if (!held) return; const p = at(x, y); if (p) { held.o.position.copy(p); held.o.rotation.set(-0.3, 0, Math.sin(performance.now() / 120) * 0.15); } },
      release() { if (held) { scene.remove(held.o); held = null; } }, get held() { return !!held; },
      clear() { for (const id in A) drop(id); fly.splice(0).forEach(f => scene.remove(f.o)); hearts.splice(0).forEach(s => scene.remove(s)); this.release(); },
      warm() { size = [0, 0]; R.setSize(8, 8, false); const L2 = meta.map((m, i) => makeRig(i)); L2.forEach((r, i) => { scene.add(r.root); (pool[i] = pool[i] || []).push(r); }); R.render(scene, cam); L2.forEach(r => scene.remove(r.root)); }, get lost() { return lost; }
    };
  }
  return { load, get W() { return W; }, get ok() { return !!W && !W.lost; }, get failed() { return failed; } };
})();
