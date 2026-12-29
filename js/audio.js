/* 합성 효과음과 짧은 배경 가락. 음원 파일이 없다. */
const Sfx = (() => {
  let ac, out, on = true, music = true, vib = true, timer = 0, beat = 0, mood = 0; const last = {};
  const wake = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); } catch { } };
  function tone(f, d = .1, type = 'triangle', v = .12, to = f, at = 0) {
    if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d);
  }
  function noise(d = .1, v = .15, fq = 1200, at = 0, type = 'bandpass') {
    if (!ac) return; const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.frequency.value = fq; g.gain.value = v; s.connect(f).connect(g).connect(out); s.start(ac.currentTime + at);
  }
  const buzz = p => { if (vib) try { navigator.vibrate?.(p); } catch { } };
  const S = { // 연필 긁는 소리와 종이 소리 위주
    tap: () => noise(.05, .3, 2600), page: () => { noise(.22, .3, 1800); noise(.12, .2, 3200, .08); }, no: () => tone(190, .1, 'square', .05, 150),
    summon: () => { noise(.07, .3, 3000); tone(520, .09, 'triangle', .1, 760, .03); }, wallet: () => { tone(1200, .07, 'triangle', .1); tone(1600, .12, 'triangle', .1, 1600, .07); },
    hit: () => noise(.05, .16, 1500), shot: () => { noise(.03, .2, 4200); tone(900, .04, 'square', .03, 500); }, beam: () => tone(1400, .2, 'sine', .07, 700),
    splat: () => { noise(.16, .22, 480, 0, 'lowpass'); tone(260, .1, 'sine', .08, 90); }, snap: () => { noise(.06, .22, 2400); tone(420, .08, 'triangle', .06, 210); },
    base: () => { noise(.12, .3, 420, 0, 'lowpass'); tone(130, .12, 'triangle', .14, 80); }, alarm: () => { tone(330, .12, 'square', .05); tone(330, .12, 'square', .05, 330, .18); buzz(60); },
    boss: () => { tone(98, .7, 'sawtooth', .12, 62); tone(147, .6, 'sawtooth', .07, 92, .12); noise(.6, .2, 300, 0, 'lowpass'); buzz([60, 50, 90]); },
    rain: () => { for (let i = 0; i < 9; i++) noise(.09, .26, 900 + i * 190, i * .06); tone(110, .5, 'triangle', .2, 50, .15); buzz(80); },
    bell: () => { for (let i = 0; i < 7; i++) { tone(1568, .16, 'sine', .1, 1568, i * .085); tone(2093, .12, 'sine', .06, 2093, i * .085 + .04); } }, line: () => { noise(.4, .3, 2200); [523, 659, 784].forEach((f, i) => tone(f, .18, 'triangle', .1, f, i * .07)); },
    seal: () => { noise(.3, .3, 380, 0, 'lowpass'); tone(160, .3, 'sine', .12, 70); }, star: () => { tone(880, .16, 'triangle', .14); tone(1320, .22, 'triangle', .1, 1320, .06); buzz(20); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .28, 'triangle', .14, f, i * .1)), lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, .4, 'triangle', .13, f, i * .2)),
    up: () => { noise(.12, .25, 2600); [660, 880, 1100].forEach((f, i) => tone(f, .14, 'triangle', .12, f, i * .06)); },
  };
  // 배경: 책상 두드리기와 퉁기는 가락. mood 0=평소 1=보스
  const M = [[0, 4, 7, 4, 9, 7, 4, 2], [0, 4, 7, 11, 9, 7, 4, 7], [5, 9, 12, 9, 7, 4, 2, 4], [7, 5, 4, 2, 0, 2, 4, -1]], B = [0, 9, 5, 7];
  function pulse() {
    if (!ac || !music || ac.state !== 'running') return; const bar = (beat / 8 | 0) % 4, i = beat % 8, k = mood ? 196 : 262, n = M[bar][i];
    if (mood ? i % 2 === 0 : n >= 0 && (beat * 7 % 5) !== 3) tone(k * 2 ** ((n - (mood && n % 12 === 4 ? 1 : 0)) / 12), .2, 'triangle', .035);
    if (i % 4 === 0) tone(k / 2 * 2 ** ((B[bar] - (mood ? 12 : 0)) / 12), .3, 'sine', .07); if (i % 4 === 2) noise(.03, .05, 3500); if (i % 4 === 0) noise(.04, .07, 700); beat++;
  }
  const song = m => { clearInterval(timer); timer = 0; if (m != null) { mood = m; timer = setInterval(pulse, m ? 170 : 215); } };
  return { wake, song, buzz, play: n => { if (!on || !ac) return; const t = performance.now(); if (t - (last[n] || 0) < 45) return; last[n] = t; S[n]?.(); }, set: (s, m, v) => { on = s; music = m; vib = v; } };
})();
