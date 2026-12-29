/* 대전 서버 검사: node tools/duel-test.js
   실제 HTTP로 접속자 둘을 흉내 내 여러 경우를 동시에 돌린다. 온전한 한 판은 15배속. */
const http = require('http'), C = require('../js/core.js'), Bot = require('../js/bot.js'), { rng } = require('./versus-sim.js'), make = require('./duel-server.js'), wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, x, d = '') => { console.log(x ? '통과' : '실패', n, d); if (!x) bad++; };
const serve = speed => new Promise(r => { const d = make({ speed, perMin: speed === 2 ? 5 : 60 }), s = http.createServer(d).listen(0, '127.0.0.1', () => r({ s, base: `http://127.0.0.1:${s.address().port}/vs/` })); });
const post = async (b, n, d, h = { 'content-type': 'application/json' }) => { const r = await fetch(b + n, { method: 'POST', headers: h, body: typeof d === 'string' ? d : JSON.stringify(d) }); return { st: r.status, ...await r.json() }; };
class Client { // 브라우저와 같은 방식으로 따라 계산한다
  constructor(b, r, seed) { Object.assign(this, { b, r, R: rng(seed), cmds: [], sums: 0, diff: 0, msgs: [] }); }
  async open() { this.ac = new AbortController(); const r = await fetch(`${this.b}ev?room=${this.r.room}&key=${this.r.key}`, { signal: this.ac.signal }); this.code = r.status; if (r.status === 200) this.read(r.body).catch(() => { }); }
  async read(body) { let s = ''; for await (const c of body.pipeThrough(new TextDecoderStream())) { s += c; let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (l.includes('data: ')) this.take(JSON.parse(l.slice(l.indexOf('data: ') + 6))); } } }
  to(t) { while (this.s.tick < t && !this.s.over) { while (this.cmds[0]?.[0] === this.s.tick) { const c = this.cmds.shift(); if (!C.command(this.s, c[1], c[2])) this.diff++; } C.step(this.s); this.s.ev.length = 0; if (this.auto && this.s.tick % 14 === 0) { const c = Bot.think(this.s, this.me ? -1 : 1, this.R, .1); if (c >= 0) post(this.b, 'cmd', { ...this.r, c }).catch(() => { }); } } }
  take(m) { this.msgs.push(m.m); if (m.m === 'hello') { this.me = m.me; this.state = m.state; this.end = m.end || null; if (m.seed) { this.s = C.newVersus(...m.decks, m.seed); this.cmds = m.log; this.late = m.t; const a = this.auto; this.auto = false; this.to(m.t); this.auto = a; } }
    if (m.m === 'f') { this.cmds.push(...m.c.filter(c => c[0] >= this.late)); this.to(m.t); if (m.h != null) { this.sums++; if (m.h !== C.digest(this.s)) this.diff++; } } if (m.m === 'end') { this.end = m; this.state = 'over'; } }
}
const pair = async (b, seed, auto) => { const R = rng(seed), n = await post(b, 'new', Bot.deck(R)), p = new Client(b, n, seed); await p.open(); await wait(60); const j = await post(b, 'join', { ...Bot.deck(R), room: n.room }), q = new Client(b, j, seed + 1); p.auto = q.auto = auto; await q.open(); await wait(60); return [p, q]; };
const until = async (f, ms) => { const e = Date.now() + ms; while (!f() && Date.now() < e) await wait(50); return !!f(); };
(async () => {
  const fast = await serve(15), real = await serve(1), b = real.base, D = { deck: ['mong', 'mal', 'chal', 'ja', 'pul'], tool: 'rain' };
  await Promise.all([
    (async () => { const g = await Promise.all([1, 2, 3, 4].map(i => pair(fast.base, i * 50, true))); // 온전한 판 넷을 한꺼번에
      ok('판 넷이 끝까지 진행', await until(() => g.every(([p, q]) => p.end && q.end), 45000)); ok('두 화면과 서버 계산 일치', g.flat().every(c => c.sums > 5 && !c.diff), `견준 횟수 ${g.flat().map(c => c.sums).join()}, 어긋남 ${g.flat().map(c => c.diff).join()}`);
      ok('승자가 양쪽에서 같음', g.every(([p, q]) => p.end.over === q.end.over && p.s.over === q.s.over && p.s.over === p.end.over), g.map(([p]) => `${p.end.over}/${p.end.why}/${p.s.t | 0}초`).join(' '));
      const [p, q] = g[0]; await post(p.b, 'again', p.r); await wait(80); ok('한 판 더 요청 전달', q.msgs.includes('again')); await post(q.b, 'again', q.r); ok('한 판 더 시작', await until(() => p.state === 'play' && q.state === 'play' && p.s.tick < 400, 2000)); })(),
    (async () => { const [p, q] = await pair(b, 900, true); await wait(9000); q.ac.abort(); await wait(1500); ok('끊김 알림', p.msgs.includes('off')); await q.open(); await wait(6500); ok('다시 붙어 이어서 계산', q.s.tick > 200 && Math.abs(q.s.tick - p.s.tick) <= 3 && q.sums > 1 && !q.diff && !p.diff, `칸 ${p.s.tick}/${q.s.tick}`);
      await post(b, 'leave', q.r); await wait(120); ok('항복하면 상대 승', p.end?.over === 'a' && p.end.why === 'quit' && p.msgs.includes('gone')); ok('나간 뒤 한 판 더는 거절', (await post(b, 'again', p.r)).st === 409); })(),
    (async () => { const [p, q] = await pair(b, 700, false); await wait(500); p.ac.abort(); ok('20초 넘게 안 오면 상대 승', await until(() => q.end, 25000) && q.end.over === 'e' && q.end.why === 'left'); })(),
    (async () => { const n = await post(b, 'new', D); ok('주인이 없는 방에는 못 들어감', (await post(b, 'join', { ...D, room: n.room })).st === 409); const p = new Client(b, n, 1); await p.open(); await wait(60);
      await post(b, 'join', { ...D, room: n.room }); ok('세 번째 사람 거절', (await post(b, 'join', { ...D, room: n.room })).st === 409); ok('들어오다 만 사람은 비워짐', await (async () => { await wait(10500); return (await post(b, 'join', { ...D, room: n.room })).st === 200; })()); })(),
    (async () => { const l = (await serve(2)).base, H = ip => ({ 'content-type': 'application/json', 'x-forwarded-for': ip }), st = []; for (let i = 0; i < 7; i++) st.push((await post(l, 'join', { ...D, room: '1' }, H('9.9.9.' + i + ', 1.1.1.1'))).st); ok('번호 마구 넣기를 막음(앞쪽 주소를 꾸며도)', st.join() === '404,404,404,404,404,429,429', st.join()); ok('다른 주소는 그대로 됨', (await post(l, 'new', D, H('2.2.2.2'))).st === 200); })(),
    (async () => { const n = await post(b, 'new', D); ok('방 확인 신호', (await post(b, 'ping', n)).st === 200 && (await post(b, 'ping', { ...n, key: 'x' })).st === 404); })(),
    (async () => { const x = await post(b, 'quick', D), p = new Client(b, x, 1); await p.open(); await wait(60); const y = await post(b, 'quick', D); ok('바로 붙기가 짝을 지음', x.room === y.room && x.key !== y.key);
      const st = async (n, d, h) => (await post(b, n, d, h)).st; ok('잘못된 입력 거절', await st('new', { deck: ['mong'], tool: 'rain' }) === 400 && await st('new', { ...D, deck: ['mong', 'mong', 'mal', 'ja', 'pul'] }) === 400 && await st('new', { ...D, deck: ['constructor', 'mong', 'mal', 'ja', 'pul'] }) === 400 && await st('new', '{') === 400 && await st('new', 'null') === 400 && await st('__proto__', {}) === 404 && await st('new', D, { 'content-type': 'text/plain' }) === 415 && await st('join', { ...D, room: '0000' }) === 404);
      ok('남의 열쇠로는 조작 불가', await st('cmd', { room: x.room, key: 'x', c: 1 }) === 404); const z = new Client(b, { room: x.room, key: 'x' }, 1); await z.open(); ok('남의 열쇠로는 볼 수 없음', z.code === 204); const q = new Client(b, y, 1); await q.open(); await wait(4200); for (const c of [-1, 7, 1.5, '1', null, {}]) await post(b, 'cmd', { ...x, c }); for (let i = 0; i < 9; i++) await post(b, 'cmd', { ...x, c: 0 }); await wait(300); ok('이상한 명령 무시, 쿨타임 지킴', q.s.p[0].made === 1, '소환 ' + q.s.p[0].made); })(),
  ]);
  console.log(bad ? `실패 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
})();
