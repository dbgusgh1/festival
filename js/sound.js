/* 소리 모음 (v3.6): 교실 화면(전광판)에서만 소리를 낸다.
   - 하나의 AudioContext를 효과음·배경음악·목소리가 같이 쓴다.
   - 브라우저 규칙: 화면을 한 번 누르거나 키를 누른 뒤에만 소리가 난다 → 잠겨 있으면 SND.locked()가 true.
   - 배경음악(sounds/bgm/*.mp3)은 직접 합성한 곡(저작권 없음). 같은 곡을 이음매 없이 반복하고, 곡이 바뀔 때는 부드럽게 넘어간다.
   - 파일을 못 불러오면(앱스 스크립트 한 파일 버전 등) 조용히 건너뛴다. */
const SND = (function () {
  let ac = null, out = null, sfx = null, music = null, voice = null, dk = null;
  const buf = {}, wait = {};
  // 반복 길이(초): 곡 끝의 울림이 맨 앞에 이미 들어 있어 이 길이로 딱 맞춰 돌리면 이음매가 없다
  const BGM = {
    lobby: { src: 'sounds/bgm/lobby.mp3', loop: 17.142857, vol: 0.55 },
    action: { src: 'sounds/bgm/action.mp3', loop: 13.714286, vol: 0.5 },
    quiz: { src: 'sounds/bgm/quiz.mp3', loop: 16.551724, vol: 0.5 },
    red: { src: 'sounds/bgm/red.mp3', loop: 16, vol: 0.42 },   // v4.9.2 무궁화: 장승 목소리가 잘 들리게 조금 작게
    finale: { src: 'sounds/bgm/finale.mp3', loop: 19.2, vol: 0.6 },
    fanfare: { src: 'sounds/bgm/fanfare.mp3', loop: 0, vol: 0.75 }
  };
  let cur = null, curName = null, want = null, on = true, vol = 0.7;
  try { const v = JSON.parse(localStorage.getItem('fest_bgm') || 'null'); if (v) { on = v.on !== false; vol = Math.max(0, Math.min(1, +v.vol || 0.7)); } } catch (e) { }

  function ctx() {
    if (ac) return ac;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 4; out.connect(ac.destination);   // 여러 소리가 겹쳐도 찢어지지 않게
      sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(out);
      voice = ac.createGain(); voice.gain.value = 1.4; voice.connect(out);
      music = ac.createGain(); music.gain.value = on ? vol : 0; dk = ac.createGain(); music.connect(dk); dk.connect(out);
    } catch (e) { ac = null; }
    return ac;
  }
  const unlock = () => { try { if (!ctx()) return; if (ac.state === 'suspended') ac.resume().then(() => want !== curName && bgm(want)); } catch (e) { } };
  addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true);

  function load(src) {
    if (buf[src] !== undefined) return Promise.resolve(buf[src]);
    if (wait[src]) return wait[src];
    if (!ctx()) return Promise.resolve(null);
    return (wait[src] = fetch(src).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then(a => new Promise((res, rej) => ac.decodeAudioData(a, res, rej)))
      .then(b => (buf[src] = b), e => { console.warn('소리 파일을 못 불러왔어요', src, e && e.message); return (buf[src] = null); }));
  }
  // mp3 앞에 붙는 무음(인코더 지연)을 건너뛰고 반복 시작점을 찾는다
  function lead(b) {
    const d = b.getChannelData(0), n = Math.min(d.length, Math.round(b.sampleRate * 0.08));
    for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.0015) return i / b.sampleRate;
    return 0;
  }
  function stopNode(node, fade) {
    if (!node) return; const t = ac.currentTime;
    try { node.g.gain.cancelScheduledValues(t); node.g.gain.setValueAtTime(node.g.gain.value, t); node.g.gain.linearRampToValueAtTime(0, t + fade); node.s.stop(t + fade + 0.05); } catch (e) { }
  }
  /* 배경음악 바꾸기: name=null 이면 조용히. 같은 곡이면 그대로 둔다 */
  function bgm(name) {
    want = name || null;
    if (!ac || ac.state !== 'running') return;
    if (want === curName) return;
    stopNode(cur, 1.2); cur = null; curName = want;
    if (!want || !BGM[want]) return;
    const B = BGM[want], my = want;
    load(B.src).then(b => {
      if (!b || curName !== my) return;
      const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, off = lead(b);
      s.buffer = b;
      if (B.loop) { s.loop = true; s.loopStart = off; s.loopEnd = Math.min(b.duration, off + B.loop); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(B.vol, t + 1.0);
      s.connect(g); g.connect(music); s.start(t, off);
      cur = { s, g };
      if (!B.loop) s.onended = () => { if (cur && cur.s === s) { cur = null; curName = null; } };
    });
  }
  // 한 번만 울리는 곡(결과 발표 팡파레). 배경음악은 잠깐 줄였다가 다시 올린다
  function sting(name, then) {
    if (!ac || ac.state !== 'running' || !on) return;
    const B = BGM[name]; if (!B) return;
    load(B.src).then(b => {
      if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
      s.buffer = b; g.gain.value = B.vol; s.connect(g); g.connect(music); s.start(t, lead(b));
      if (cur) { cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0.06, t + 0.3); cur.g.gain.setValueAtTime(0.06, t + b.duration - 1.2); cur.g.gain.linearRampToValueAtTime(BGM[curName] ? BGM[curName].vol : 0.5, t + b.duration + 0.5); }
      if (then) s.onended = then;
    });
  }
  /* 목소리 조각 재생: when = 몇 초 뒤, rate = 빠르기. 돌려준 값으로 멈출 수 있다 */
  const clips = new Set();
  function clip(src, when, rate) {
    const b = buf[src]; if (!b || !ac || ac.state !== 'running') return null;
    const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate || 1; s.connect(voice);
    s.start(ac.currentTime + (when || 0)); clips.add(s); s.onended = () => clips.delete(s); return s;
  }
  function hush() { clips.forEach(s => { try { s.stop(); } catch (e) { } }); clips.clear(); }
  // 배경음악만 잠깐 끊기/다시 켜기(무궁화: 장승이 돌아보면 뚝, 등을 돌리면 다시). 곡은 뒤에서 계속 흘러 박자가 어긋나지 않는다
  function duck(v) { if (dk) dk.gain.setTargetAtTime(v, ac.currentTime, v ? 0.05 : 0.015); }
  function save() { try { localStorage.setItem('fest_bgm', JSON.stringify({ on, vol })); } catch (e) { } }
  function setOn(v) { on = !!v; save(); if (music) music.gain.setTargetAtTime(on ? vol : 0, ac.currentTime, 0.2); }
  function setVol(v) { vol = Math.max(0, Math.min(1, v)); save(); if (music && on) music.gain.setTargetAtTime(vol, ac.currentTime, 0.1); }
  return {
    ctx, sfx: () => (ctx(), sfx), load, bgm, sting, clip, hush, unlock, duck,
    has: src => !!buf[src],
    dur: src => (buf[src] ? buf[src].duration : 0),
    locked: () => !ac || ac.state !== 'running',
    get on() { return on; }, get vol() { return vol; }, setOn, setVol,
    preload: names => names.forEach(n => BGM[n] && load(BGM[n].src))
  };
})();
