/* 대전 방의 심판. 방을 만든 사람(0번, 왼쪽)의 기기에서 돈다. 화면도 통신도 모른다.
   send(i, 메시지)로 두 사람에게 알리고, 누른 명령만 전한다. 두 화면은 같은 규칙으로 따라 계산한다. */
const Room = (() => {
  const C = typeof module !== 'undefined' ? require('./core.js') : Core, LEAVE = 20e3, BATCH = 3, READY = 3500, PICK = 10e3, WAIT = 60e3; // WAIT: 협동에서 끊긴 친구를 멈춰서 기다리는 시간
  return function make({ mode = 'vs', send, saved = null, speed = 1, now = Date.now }) {
    const rand = () => 1 + Math.floor(Math.random() * 2147483646), player = d => ({ deck: d || null, play: null, up: false, gone: now(), again: false, set: false, q: [], win: 0, left: false });
    const r = { state: 'wait', p: [player(), player()], s: null, seed: 0, log: [], buf: [], end: null, at: 0, until: 0 }; let last = now();
    const co = mode === 'co', fresh = () => (co ? C.newCoop : C.newVersus)(r.p[0].play, r.p[1].play, r.seed), side = i => i ? co ? 2 : -1 : 1, other = i => co ? 'lose' : i ? 'a' : 'e'; // other: i번이 떠났을 때의 결과
    const both = m => { send(0, m); send(1, m); };
    function hello(i) {
      const m = { m: 'hello', mode, me: i, state: r.state, win: r.p.map(p => p.win) };
      if (r.state === 'pick') Object.assign(m, { left: Math.max(0, r.until - now()), set: r.p.map(p => p.set) }); else if (r.s) Object.assign(m, { seed: r.seed, decks: r.p.map(p => p.play), t: r.s.tick, log: r.log, wait: Math.max(0, r.at - now()), end: r.end }); send(i, m);
    }
    /* 싸우기 전 편성 시간. 둘 다 준비를 마치면 바로, 아니면 시간이 다 됐을 때 시작한다 */
    function choose() { r.state = 'pick'; r.until = now() + PICK; for (const p of r.p) { p.set = p.again = false; } hello(0); hello(1); }
    const put = (p, d) => { if (C.okDeck(d)) p.deck = { deck: d.deck.slice(), tool: d.tool }; };
    function begin() {
      r.seed = rand(); for (const p of r.p) { p.play = p.deck; p.again = false; p.q = []; }
      r.s = fresh(); r.log = []; r.buf = []; r.end = null; r.at = now() + READY; r.state = 'play'; hello(0); hello(1);
    }
    function finish(over, why) { r.state = 'over'; r.end = { t: r.s.tick, over, why }; if (!co && over !== 'draw') r.p[over === 'a' ? 0 : 1].win++; both({ m: 'f', t: r.s.tick, c: r.buf }); r.buf = []; both({ m: 'end', ...r.end, win: r.p.map(p => p.win) }); }
    if (saved) { // 방장이 새로고침했을 때: 저장해 둔 명령을 되짚어 그 자리에서 잇는다
      r.p.forEach((p, i) => { p.deck = saved.decks[i]; p.play = saved.plays[i]; p.win = saved.win[i]; });
      if (saved.seed) { r.seed = saved.seed; r.log = saved.log; r.end = saved.end; r.state = saved.state === 'pick' ? 'wait' : saved.state; r.s = fresh(); let k = 0; while (r.s.tick < saved.t && !r.s.over) { while (r.log[k]?.[0] === r.s.tick) { C.command(r.s, r.log[k][1], r.log[k][2]); k++; } C.step(r.s); r.s.ev.length = 0; } r.at = saved.t ? now() - r.s.tick * C.DT * 1000 / speed : now() + READY; last = saved.now; }
    }
    return {
      get state() { return r.state; }, get both() { return r.p.every(p => p.up); },
      up(i, deck) { const p = r.p[i]; if (deck && r.state !== 'play') { if (!C.okDeck(deck)) return false; p.deck = { deck: deck.deck.slice(), tool: deck.tool }; } if (!p.deck) return false; p.up = true; p.left = false; hello(i); if (r.state === 'play') send(1 - i, { m: 'on' }); return true; },
      down(i) { const p = r.p[i]; if (!p.up) return; p.up = false; p.gone = now(); if (r.state === 'play') send(1 - i, { m: 'off' }); },
      start() { if (r.state === 'wait' && r.p.every(p => p.up)) choose(); },
      deck(i, d, set) { if (r.state !== 'pick') return; const p = r.p[i]; put(p, d); if (!set || p.set) return; p.set = true; if (r.p.every(p => p.set && p.up)) begin(); else send(1 - i, { m: 'set' }); },
      cmd(i, c) { if (r.state === 'play' && Number.isInteger(c) && c >= 0 && c <= (co ? 20 : 6) && r.p[i].q.length < (co ? 8 : 4)) r.p[i].q.push(c); },
      again(i) { if (r.state !== 'over') return; if (r.p[1 - i].left) return send(i, { m: 'gone' }); r.p[i].again = true; if (r.p.every(p => p.again)) choose(); else send(1 - i, { m: 'again' }); },
      leave(i) { if (r.state === 'play') finish(other(i), 'quit'); r.p[i].left = true; send(1 - i, { m: 'gone' }); },
      tick() {
        const t = now(), slept = t - last; last = t;
        if (r.state === 'pick' && t >= r.until) { if (r.p.every(p => p.up)) begin(); else { r.state = 'wait'; hello(0); hello(1); } return; } // 그새 끊겼으면 다시 기다린다
        if (r.state !== 'play') return;
        if (co) { // 한 명이라도 없으면 함께 멈춘다. 방장 기기가 잠들었던 시간도 건너뛴다
          const away = r.p.findIndex(p => !p.up); if (away >= 0) { r.at += slept; if (t - r.p[away].gone > WAIT) finish('lose', 'left'); return; } if (slept > 1500) r.at += slept;
        } else if (slept > LEAVE) return finish('e', 'left'); // 방장 기기가 오래 잠들었다
        const want = Math.min(r.s.tick + 90, Math.floor((t - r.at) * speed / 1000 / C.DT));
        while (r.s.tick < want && !r.s.over) {
          for (const i of [r.s.tick & 1, 1 - (r.s.tick & 1)]) for (const c of r.p[i].q.splice(0)) { const e = [r.s.tick, side(i), c]; if (C.command(r.s, e[1], c)) { r.log.push(e); r.buf.push(e); } }
          C.step(r.s); r.s.ev.length = 0; if (r.s.tick % BATCH === 0) { both({ m: 'f', t: r.s.tick, c: r.buf, h: r.s.tick % 90 === 0 ? C.digest(r.s) : undefined }); r.buf = []; }
        }
        if (!r.s.over && (t - r.at) * speed / 1000 / C.DT - r.s.tick > 90) r.at = t - r.s.tick * C.DT * 1000 / speed;
        if (r.s.over) return finish(r.s.over, r.s.a.hp > 0 && r.s.e.hp > 0 ? 'time' : 'base');
        if (co) return; const off = r.p.map(p => !p.up && t - p.gone > LEAVE); if (off[0] || off[1]) finish(off[0] ? 'e' : 'a', 'left');
      },
      dump: () => ({ mode, state: r.state, seed: r.s ? r.seed : 0, t: r.s?.tick || 0, log: r.log, end: r.end, decks: r.p.map(p => p.deck), plays: r.p.map(p => p.play), win: r.p.map(p => p.win), now: now() }),
    };
  };
})();
if (typeof module !== 'undefined') module.exports = Room;
