/* 대전 심판(room.js) 검사: node tools/duel-test.js
   가상 시계로 방장과 손님을 흉내 낸다. 손님 쪽 메시지는 60~200ms 늦게, 순서대로 도착한다. */
const C = require('../js/core.js'), Room = require('../js/room.js'), Bot = require('../js/bot.js'), { rng } = require('./versus-sim.js');
let bad = 0; const ok = (n, x, d = '') => { console.log(x ? '통과' : '실패', n, d); if (!x) bad++; };
class World {
  constructor(seed, auto = true) { Object.assign(this, { t: 1e6, R: rng(seed), wire: [], auto, cut: false, at: [0, 0] }); this.c = [0, 1].map(() => ({ s: null, cmds: [], late: 0, sums: 0, diff: 0, end: null, got: [] })); this.D = [Bot.deck(this.R), Bot.deck(this.R)]; this.room = this.make(); }
  make(saved) { return Room({ saved, now: () => this.t, send: (i, m) => { m = JSON.parse(JSON.stringify(m)); if (!i) this.take(0, m); else if (!this.cut) this.post(1, () => this.take(1, m)); } }); }
  post(d, f) { this.at[d] = Math.max(this.at[d], this.t + 60 + this.R() * 140); this.wire.push([this.at[d], f]); }
  to(i, t) { const c = this.c[i]; while (c.s && c.s.tick < t && !c.s.over) { while (c.cmds[0]?.[0] === c.s.tick) { const k = c.cmds.shift(); if (!C.command(c.s, k[1], k[2])) c.diff++; } C.step(c.s); c.s.ev.length = 0; } }
  take(i, m) { const c = this.c[i]; c.got.push(m.m); if (m.m === 'hello') { c.state = m.state; c.end = m.end || null; if (m.seed) { c.s = C.newVersus(...m.decks, m.seed); c.cmds = m.log.slice(); c.late = m.t; this.to(i, m.t); } }
    if (m.m === 'f') { c.cmds.push(...m.c.filter(k => k[0] >= c.late)); this.to(i, m.t); if (m.h != null) { c.sums++; if (m.h !== C.digest(c.s)) c.diff++; } } if (m.m === 'end') c.end = m; }
  run(sec, stop) { for (const e = this.t + sec * 1000; this.t < e; ) { this.t += 33; for (let k; (k = this.wire.findIndex(w => w[0] <= this.t)) >= 0;) this.wire.splice(k, 1)[0][1](); if (!this.asleep) this.room.tick();
      if (this.auto) for (const i of [0, 1]) if (this.R() < .07 && this.c[i].s && !this.c[i].end) { const c = Bot.think(this.c[i].s, i ? -1 : 1, this.R, .1); if (c >= 0) this.press(i, c); } if (stop?.()) return true; } return false; }
  press(i, c) { if (!i) this.room.cmd(0, c); else if (!this.cut) this.post(0, () => this.room.cmd(1, c)); }
  open(slow) { this.room.up(0, this.D[0]); this.room.up(1, this.D[1]); this.room.start(); if (!slow) this.skip(); return this; }
  skip() { this.room.deck(0, this.D[0], true); this.room.deck(1, this.D[1], true); }
  over() { return this.run(300, () => this.c[0].end && this.c[1].end); }
}
const same = w => w.c.every(c => c.sums > 3 && !c.diff) && w.c[0].end?.over === w.c[1].end?.over;
{ let n = 0, good = 0, sums = 0; const why = {}; for (let k = 1; k <= 40; k++) { const w = new World(k).open(); n++; if (w.over() && same(w) && w.c[0].s.over === w.c[0].end.over) good++; sums += w.c[1].sums; why[w.c[0].end?.why] = (why[w.c[0].end?.why] || 0) + 1; } ok('온전한 판 40개에서 두 화면과 심판이 일치', good === n, `${good}/${n}, 견준 횟수 ${sums}, ${JSON.stringify(why)}`); }
{ const w = new World(50); w.room.up(0, w.D[0]); w.run(30); ok('혼자서는 시작하지 않음', w.room.state === 'wait'); ok('잘못된 편성 거절', ![{ deck: ['mong'], tool: 'rain' }, { deck: ['constructor', 'mong', 'mal', 'ja', 'pul'], tool: 'rain' }, { deck: ['mong', 'mong', 'mal', 'ja', 'pul'], tool: 'rain' }, { deck: 'x' }, 5].some(d => w.room.up(1, d))); }
{ const w = new World(51, false); w.D[1] = { deck: ['mong', 'mal', 'chal', 'ja', 'pul'], tool: 'rain' }; w.open(); w.run(5); for (const c of [-1, 7, 1.5, '1', null, {}, NaN]) w.room.cmd(1, c); for (let i = 0; i < 9; i++) w.room.cmd(1, 0); w.run(1); ok('이상한 명령 무시, 쿨타임 지킴', w.c[1].s.p[1].made === 1, '소환 ' + w.c[1].s.p[1].made); }
{ const w = new World(52).open(); w.run(30); w.cut = true; w.room.down(1); w.run(8); w.cut = false; w.wire.length = 0; ok('끊김 알림', w.c[0].got.includes('off')); w.room.up(1, w.D[1]); w.over(); ok('손님이 8초 끊겼다 돌아와도 일치', same(w) && w.c[1].end.why !== 'left', w.c[1].end?.why); }
{ const w = new World(53).open(); w.run(30); w.cut = true; w.room.down(1); w.run(22); ok('손님이 20초 넘게 없으면 방장 승', w.c[0].end?.over === 'a' && w.c[0].end.why === 'left'); }
{ const w = new World(54).open(); w.run(40); const d = JSON.parse(JSON.stringify(w.room.dump())), was = d.t; w.run(1); w.t += 4000; w.wire.length = 0; w.room = w.make(d); w.room.up(0); w.room.up(1, w.D[1]); w.run(1); ok('방장이 새로고침해도 이어짐', w.room.state === 'play' && w.c[0].s.tick > was && w.c[0].s.tick < was + 200, `칸 ${was}→${w.c[0].s.tick}`); w.c.forEach(c => { c.diff = 0; }); w.over(); ok('이어진 판도 일치', same(w)); }
{ const w = new World(55).open(); w.run(30); w.t += 25000; w.run(1); ok('방장 기기가 25초 잠들면 손님 승', w.c[1].end?.over === 'e' && w.c[1].end.why === 'left'); }
{ const w = new World(56).open(); w.run(20); w.room.leave(1); w.run(1); ok('항복하면 상대 승', w.c[0].end?.over === 'a' && w.c[0].end.why === 'quit' && w.c[0].got.includes('gone')); }
{ const w = new World(57).open(); w.over(); const s = w.room.dump().seed; w.room.again(1); w.run(.5); ok('한 판 더 요청 전달', w.c[0].got.includes('again') && w.room.state === 'over'); w.room.again(0); ok('한 판 더는 편성부터', w.room.state === 'pick'); w.skip(); ok('한 판 더 시작', w.room.state === 'play' && w.room.dump().seed !== s); w.over(); ok('둘째 판도 일치, 전적 합 2', same(w) && w.room.dump().win.reduce((a, b) => a + b) === 2); }
{ const w = new World(58).open(true), N = { deck: ['pin', 'pul', 'dol', 'ssak', 'man'], tool: 'line' }; w.run(3); w.room.deck(1, N, false); w.room.deck(1, { deck: ['pin'], tool: 'line' }, false); w.run(6.5); ok('편성 10초 동안은 시작 안 함', w.room.state === 'pick'); w.run(1); ok('10초 뒤 고친 편성으로 시작', w.room.state === 'play' && w.room.dump().plays[1].deck.join() === N.deck.join() && w.room.dump().plays[1].tool === 'line'); w.room.deck(1, w.D[0], true); ok('시작 뒤 편성 변경은 무시', w.room.dump().plays[1].deck.join() === N.deck.join()); w.over(); ok('바꾼 편성으로도 일치', same(w)); }
{ const w = new World(59).open(true); w.room.deck(0, w.D[0], true); w.run(1); ok('한쪽만 준비하면 기다림', w.room.state === 'pick' && w.c[1].got.includes('set')); w.room.down(1); w.run(12); ok('편성 중 끊기면 다시 기다림', w.room.state === 'wait'); w.room.up(1, w.D[1]); w.room.start(); ok('돌아오면 다시 편성', w.room.state === 'pick'); }
console.log(bad ? `실패 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
