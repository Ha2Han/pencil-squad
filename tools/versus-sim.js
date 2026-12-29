/* 1:1 대전 균형: node tools/versus-sim.js [판 수=1500]
   무작위 편성끼리 붙여 자리별, 친구별, 도구별 승률과 판 길이를 잰다. 승률은 모두 50%에 가까울수록 좋다. */
const C = require('../js/core.js'), Bot = require('../js/bot.js'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function match(seed, slips = [.08, .08]) {
  const R = rng(seed * 13 + 5), d = [Bot.deck(R), Bot.deck(R)], s = C.newVersus(d[0], d[1], seed); let lead = 0, flips = 0;
  while (!s.over) { for (const k of [0, 1]) if ((s.tick + k * 7) % 14 === 0) { const side = k ? -1 : 1, c = Bot.think(s, side, R, slips[k]); if (c >= 0) C.command(s, side, c); } C.step(s); s.ev.length = 0;
    if (s.tick % 30 === 0) { const a = s.A.length ? C.allyFront(s) : 0, f = s.F.length ? C.foeFront(s) : s.L, m = (a + f) / 2 / s.L, l = m > .6 ? 1 : m < .4 ? -1 : 0; if (l && l !== lead) { if (lead) flips++; lead = l; } } }
  return { d, over: s.over, t: s.t, flips, a: s.a.hp / s.a.max, e: s.e.hp / s.e.max };
}
module.exports = { match, rng };
if (!isMainThread && require.main === module) { const o = []; for (let i = workerData.a; i < workerData.b; i++) o.push(match(i + 1, workerData.slips)); parentPort.postMessage(o); }
else if (require.main === module) (async () => {
  const N = +process.argv[2] || 1500, W = Math.max(2, require('os').cpus().length - 2), t0 = Date.now(), pct = x => (x * 100).toFixed(1) + '%', avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const all = async (n, slips) => (await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok, no) => new Worker(__filename, { workerData: { a: i * n / W | 0, b: (i + 1) * n / W | 0, slips } }).on('message', ok).on('error', no))))).flat();
  const r = await all(N), T = r.map(x => x.t).sort((a, b) => a - b);
  console.log(`${N}판. 왼쪽 승 ${pct(r.filter(x => x.over === 'a').length / N)}, 오른쪽 승 ${pct(r.filter(x => x.over === 'e').length / N)}, 무승부 ${pct(r.filter(x => x.over === 'draw').length / N)}`);
  console.log(`길이(초) 하위10% ${T[N * .1 | 0] | 0}, 중간 ${T[N * .5 | 0] | 0}, 상위10% ${T[N * .9 | 0] | 0}, 연장 돌입 ${pct(T.filter(t => t >= C.VS.late).length / N)}, 시간 종료 ${pct(T.filter(t => t >= C.VS.end).length / N)}`);
  console.log(`전선 뒤집힘 평균 ${avg(r.map(x => x.flips)).toFixed(1)}번, 이긴 쪽 필통 평균 ${pct(avg(r.map(x => Math.max(x.a, x.e))))}`);
  const rate = has => { let w = 0, n = 0; for (const x of r) if (x.over !== 'draw') { const a = has(x.d[0]), b = has(x.d[1]); if (a !== b) { n++; if ((x.over === 'a') === a) w++; } } return pct(w / n); };
  console.log('한쪽만 가졌을 때 승률:', Object.keys(C.UNITS).map(k => C.UNITS[k].name + ' ' + rate(d => d.deck.includes(k))).join(', '));
  console.log('도구:', Object.keys(C.TOOLS).map(k => C.TOOLS[k].name + ' ' + rate(d => d.tool === k)).join(', '));
  const q = await all(N / 3 | 0, [.08, .6]); console.log(`실력 차이: 잘 누르는 쪽 승률 ${pct(q.filter(x => x.over === 'a').length / q.length)}`); console.log(((Date.now() - t0) / 1000).toFixed(1) + '초');
})();
