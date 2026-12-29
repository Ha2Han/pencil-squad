/* 난이도 측정 봇: node tools/sim.js [판 수=12]
   새 저장 데이터로 시작해 끝까지 진행하며 스테이지마다 도전 횟수와 시간을 잰다.
   normal: 앞줄을 세우고 뒤에 원거리를 쌓는 평범한 사람. novice: 느리고 되는대로 누르는 사람. mong: 몽당이만 뽑는 꼼수.
   두 번째 인자로 일부만: node tools/sim.js 12 novice,base
   normal-X: X 유닛을 끝까지 쓰지 않는 사람. */
const C = require('../js/core.js'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const FRONT = ['man', 'ssak', 'ja', 'mal', 'mong', 'pin'], BACK = ['beon', 'pul', 'chal', 'dol'];

function act(s, kind, R) {
  const f = C.foeFront(s), mine = s.A, foes = s.F, can = s.deck.map((_, i) => i).filter(i => C.canSummon(s, i));
  if (kind === 'mong') { const i = s.deck.findIndex(c => c.id === 'mong'); return s.wl < 3 && C.canWallet(s) ? C.wallet(s) : C.summon(s, i); }
  if (kind === 'novice') {
    if (R() < .25 && s.tc >= 1 && foes.length) return C.useTool(s);
    if (R() < .22 && s.wl < 5 && C.canWallet(s)) return C.wallet(s);
    return can.length && R() < .7 && C.summon(s, can[R() * can.length | 0]);
  }
  const danger = f < s.L * .3, boss = foes.some(u => u.d.boss);
  if (s.tc >= 1 && (foes.filter(u => u.x < f + 270).length >= 4 || danger || boss && f < C.allyFront(s) + 120)) { if (C.useTool(s)) return; }
  if (!danger && s.wl < 6 && C.canWallet(s) && mine.length >= s.wl) return C.wallet(s);
  const front = mine.filter(u => FRONT.includes(u.id)), back = mine.length - front.length, wantFront = front.length <= back + 1;
  if (!wantFront || !danger) { // 비싼 유닛을 위해 잠깐 모은다
    const best = s.deck.filter(c => c.cd <= 0 && C.UNITS[c.id].cost <= C.cap(s.wl)).sort((a, b) => C.UNITS[b.id].cost - C.UNITS[a.id].cost)[0];
    if (best && front.length >= 2 && s.clips < C.UNITS[best.id].cost && C.UNITS[best.id].cost < 320 + s.wl * 60) return;
  }
  const list = can.sort((a, b) => C.UNITS[s.deck[b].id].cost - C.UNITS[s.deck[a].id].cost), pick = list.find(i => FRONT.includes(s.deck[i].id) === wantFront) ?? list[0];
  if (pick != null && (s.deck[pick].id !== 'dol' || mine.filter(u => u.id === 'dol').length < 2)) C.summon(s, pick);
}
function battle(i, v, kind, seed) {
  const s = C.newBattle(i, v, seed), R = rng(seed * 7 + 3), every = kind === 'novice' ? 36 : 14;
  while (!s.over && s.t < 420) { C.step(s); s.ev.length = 0; if (s.tick % every === 0) act(s, kind, R); }
  if (!s.over) { s.over = 'lose'; s.timeout = 1; } return s;
}
function shop(v, kind, ban, R) {
  const order = ['ssak', 'chal', 'beon', 'ja', 'mal', 'man', 'pul', 'mong', 'dol', 'pin'].filter(k => k !== ban);
  for (let guard = 0; guard < 99; guard++) {
    if (kind === 'novice') { const ks = [...Object.keys(v.lv), ...Object.keys(C.UNITS).filter(k => !v.lv[k] && C.cleared(v, C.UNITS[k].open))]; let done = 0; for (let n = 0; n < 6 && !done; n++) done = R() < .25 ? C.buyBase(v, ['box', 'clip', 'tool'][R() * 3 | 0]) : C.buyUnit(v, ks[R() * ks.length | 0]); if (!done) break; continue; }
    if (kind === 'mong') { if (!C.buyUnit(v, 'mong') && !C.buyBase(v, 'clip') && !C.buyBase(v, 'box')) break; continue; }
    const lock = order.find(k => !v.lv[k] && C.cleared(v, C.UNITS[k].open)); if (lock) { if (C.buyUnit(v, lock)) continue; break; }
    const opts = [...v.deck.map(k => [C.upCost(k, v.lv[k]), () => C.buyUnit(v, k)]), ...(ban === 'base' ? [] : ['box', 'clip', 'tool']).map(k => [(C.baseCost(k, v.base[k]) ?? 1e9) * 1.3, () => C.buyBase(v, k)])].filter(o => o[0] != null).sort((a, b) => a[0] - b[0]);
    if (!opts.length || !opts[0][1]()) break;
  }
  const own = order.filter(k => v.lv[k]);
  if (kind === 'novice') { v.deck = Object.keys(v.lv).sort(() => R() - .5).slice(0, 5); if (!v.deck.some(k => FRONT.includes(k))) v.deck[0] = 'mong'; }
  else if (kind === 'normal') { const f = own.filter(k => FRONT.includes(k)), b = own.filter(k => BACK.includes(k) && k !== 'dol'); v.deck = [...new Set([...['mal', 'mong'].filter(k => own.includes(k)), ...b.slice(0, 1), ...f.filter(k => k !== 'mal' && k !== 'mong' && k !== 'man').slice(0, 1), ...own])].slice(0, 5); }
  if (kind !== 'normal') return;
  if (ban && ban.startsWith('t:')) v.tool = ban.slice(2);
}
function campaign(kind, ban, seed) {
  const v = C.newSave(), R = rng(seed), out = [];
  for (let i = 0; i < C.STAGES.length; i++) {
    let n = 0, s, r;
    do { shop(v, kind, ban, R); if (ban && ban.startsWith('t:') && C.cleared(v, C.TOOLS[ban.slice(2)].open)) v.tool = ban.slice(2); else v.tool = 'rain'; s = battle(i, v, kind, seed * 1000 + i * 40 + n); r = C.settle(v, s); n++; } while (!r.win && n < 12);
    const L = v.deck.map(k => v.lv[k]); out.push({ n, t: s.t, hp: s.a.hp / s.a.max, stars: r.stars, lv: L.reduce((a, b) => a + b) / L.length, to: s.timeout ? 1 : 0 }); if (!r.win) break;
  } return out;
}
module.exports = { battle, shop, act, rng };
if (require.main !== module && isMainThread) return;
if (!isMainThread) { const { kind, ban, a, b } = workerData, r = []; for (let i = a; i < b; i++) r.push(campaign(kind, ban, i + 1)); parentPort.postMessage(r); }
else (async () => {
  const N = +process.argv[2] || 12, t0 = Date.now(), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const only = process.argv[3], jobs = [['normal'], ['novice'], ['mong'], ...['pin', 'ja', 'pul', 'dol', 'ssak', 'beon', 'man', 'base', 't:bell', 't:line'].map(k => ['normal', k])].filter(j => !only || only.split(',').some(o => j.includes(o)));
  // 캠페인 하나씩 쪼개 코어 수만큼 동시에 돌린다. 오래 걸리는 novice가 먼저.
  const parts = jobs.flatMap(([kind, ban], j) => Array.from({ length: N }, (_, k) => ({ j, kind, ban, a: k, b: k + 1 }))).sort((a, b) => (b.kind === 'novice') - (a.kind === 'novice')), res = jobs.map(() => []);
  const run = d => new Promise((ok, no) => new Worker(__filename, { workerData: d }).on('message', ok).on('error', no));
  await Promise.all(Array.from({ length: Math.max(2, require('os').cpus().length - 2) }, async () => { for (let d; d = parts.shift();) res[d.j].push(...await run(d)); }));
  res.forEach((r, j) => {
    const [kind, ban] = jobs[j], done = r.filter(x => x.length === C.STAGES.length && x.at(-1).stars).length;
    if (ban) return console.log(`${ban.startsWith('t:') ? '도구 ' + ban.slice(2) : (ban === 'base' ? '필통 손보기' : ban) + ' 없이'}: 완주 ${done}/${N}, 총 도전 ${avg(r.map(x => x.reduce((a, y) => a + y.n, 0))).toFixed(1)}, 도달 ${avg(r.map(x => x.length)).toFixed(1)}, 막힌 곳 ${C.STAGES.map((_, i) => [C.stageId(i), avg(r.map(x => x[i]?.n || 0))]).filter(x => x[1] >= 2).map(x => x[0] + '×' + x[1].toFixed(1)).join(' ') || '없음'}`);
    console.log(`\n[${kind}] 완주 ${done}/${N}, 총 도전 ${avg(r.map(x => x.reduce((a, y) => a + y.n, 0))).toFixed(1)}, 전투 시간 합(마지막 승리만) ${(avg(r.map(x => x.reduce((a, y) => a + y.t, 0))) / 60).toFixed(0)}분`);
    for (let i = 0; i < C.STAGES.length; i++) { const x = r.filter(y => y[i]).map(y => y[i]); if (x.length) console.log(C.stageId(i), '도전', avg(x.map(y => y.n)).toFixed(1).padStart(4), '최대', String(Math.max(...x.map(y => y.n))).padStart(2), '시간', avg(x.map(y => y.t)).toFixed(0).padStart(4), '필통', (avg(x.map(y => y.hp)) * 100).toFixed(0).padStart(3) + '%', '별', avg(x.map(y => y.stars)).toFixed(1), '평균레벨', avg(x.map(y => y.lv)).toFixed(1)); }
  });
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)}초`);
})();
