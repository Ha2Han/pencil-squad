/* 1:1 대전 연습 상대. 화면을 모르며 균형 측정(tools/versus-sim.js)과 함께 쓴다.
   think()는 지금 누를 명령(0~6)이나 -1을 돌려준다. R은 0~1 난수 함수, slip은 엉뚱하게 누를 확률. */
const Bot = (() => {
  const C = typeof module !== 'undefined' ? require('./core.js') : Core, FRONT = ['man', 'ssak', 'ja', 'mal', 'mong', 'pin'];
  function deck(R) { // 앞줄 셋, 뒷줄 둘
    const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return { deck: [...mix(FRONT).slice(0, 3), ...mix(Object.keys(C.UNITS).filter(k => !FRONT.includes(k))).slice(0, 2)], tool: Object.keys(C.TOOLS)[R() * 3 | 0] };
  }
  function think(s, side, R, slip = 0) {
    const p = C.own(s, side), mine = side > 0 ? s.A : s.F, foes = side > 0 ? s.F : s.A, can = p.deck.map((_, i) => i).filter(i => C.canSummon(s, i, side));
    if (R() < slip) return can.length && R() < .5 ? can[R() * can.length | 0] : -1;
    const near = foes.reduce((m, u) => Math.min(m, side > 0 ? u.x : s.L - u.x), Infinity), danger = near < s.L * .3, sum = a => a.reduce((n, u) => n + u.d.cost, 0);
    if (p.tc >= 1 && (danger || foes.length >= 4) && (p.tool !== 'line' || mine.length >= 4)) return 6;
    if (!danger && p.wl < 6 && C.canWallet(s, side) && mine.length >= p.wl && sum(mine) >= sum(foes) * .8) return 5;
    const front = mine.filter(u => FRONT.includes(u.id)).length, want = front <= mine.length - front + 1, cost = i => C.UNITS[p.deck[i].id].cost;
    if (front >= 2 && !danger) { // 비싼 친구를 위해 잠깐 모은다
      const best = p.deck.map((_, i) => i).filter(i => p.deck[i].cd <= 0 && !C.full(s, i, side) && cost(i) <= C.cap(p.wl)).sort((a, b) => cost(b) - cost(a))[0];
      if (best != null && p.clips < cost(best) && cost(best) < 260 + p.wl * 70) return -1;
    }
    const list = can.filter(i => p.deck[i].id !== 'dol' || mine.length > 3 && mine.filter(u => u.id === 'dol').length < 2).sort((a, b) => cost(b) - cost(a));
    return list.find(i => FRONT.includes(p.deck[i].id) === want) ?? list[0] ?? -1;
  }
  /* 무한 협동의 강화 시간: 자주 쓰는 친구와 클립 자석을 섞어 올린다 */
  function grow(s, side, R) { const p = C.own(s, side); if (p.ok || s.rest > C.CO.rest) return -1; if (p.pts < 1) return 20; const r = R(); return r < .22 ? 15 : r < .34 ? 16 : r < .42 ? 17 : 10 + (R() * C.DECK | 0); }
  return { deck, think, grow };
})();
if (typeof module !== 'undefined') module.exports = Bot;
