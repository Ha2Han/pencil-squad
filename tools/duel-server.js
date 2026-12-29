/* 1:1 대전 서버. 외부 패키지 없이 serve.js가 /vs/ 아래에 붙여 쓴다.
   서버가 같은 규칙 엔진(core.js)을 돌려 승패를 정하고, 두 화면에는 "몇 번째 칸에 누가 무엇을 눌렀나"만 보낸다.
   받기는 SSE(GET /vs/ev), 보내기는 JSON POST. 방과 기록은 메모리에만 있고 끝나면 사라진다. */
const C = require('../js/core.js'), crypto = require('crypto');
const LEAVE = 20e3, IDLE = 30e3, BATCH = 3, READY = 3500, MAXROOM = 200;
module.exports = function duel({ addr = () => null, speed = 1, perMin = 60 } = {}) {
  const rooms = new Map(), tries = new Map(); let timer = null;
  /* 방 만들기와 들어가기는 한 주소에서 1분에 perMin번까지. 앞단 서버가 맨 뒤에 붙인 주소를 쓴다(앞쪽 값은 보내는 사람이 꾸밀 수 있다) */
  const busy = q => { const ip = String(q.headers['x-forwarded-for'] || '').split(',').pop().trim() || q.socket.remoteAddress, n = (tries.get(ip) || 0) + 1; if (tries.size < 5000 || tries.has(ip)) tries.set(ip, n); return n > perMin; };
  setInterval(() => tries.clear(), 60e3).unref();
  const code = () => { for (;;) { const c = String(crypto.randomInt(1000, 10000)); if (!rooms.has(c)) return c; } };
  const send = (p, m) => { if (!p?.res) return; if (p.res.writableLength > 2e5) return p.res.destroy(); p.res.write(`data: ${JSON.stringify(m)}\n\n`); }; // 받지 못하고 쌓이기만 하는 연결은 끊고 다시 잇게 한다
  const both = (r, m) => r.p.forEach(p => send(p, m));
  const player = d => ({ key: crypto.randomBytes(12).toString('hex'), deck: { deck: d.deck.slice(), tool: d.tool }, res: null, gone: Date.now(), again: false, q: [], win: 0 });
  function hello(r, i) {
    const m = { m: 'hello', room: r.id, me: i, state: r.state, win: r.p.map(p => p.win), addr: addr() };
    if (r.s) Object.assign(m, { seed: r.seed, decks: r.p.map(p => p.play), t: r.s.tick, log: r.log, wait: Math.max(0, r.at - Date.now()), end: r.end });
    send(r.p[i], m);
  }
  function begin(r) { r.seed = crypto.randomInt(1, 2 ** 31); for (const p of r.p) { p.play = p.deck; p.again = false; p.q = []; } r.s = C.newVersus(r.p[0].play, r.p[1].play, r.seed); r.log = []; r.buf = []; r.end = null; r.at = Date.now() + READY; r.state = 'play'; r.p.forEach((_, i) => hello(r, i)); run(); }
  function finish(r, over, why) { r.state = 'over'; r.end = { t: r.s.tick, over, why }; if (over !== 'draw') r.p[over === 'a' ? 0 : 1].win++; r.idle = Date.now(); both(r, { m: 'f', t: r.s.tick, c: r.buf }); r.buf = []; both(r, { m: 'end', ...r.end, win: r.p.map(p => p.win) }); }
  function drop(r) { rooms.delete(r.id); for (const p of r.p) { p.res?.end(); p.res = null; } }
  function leave(r, i) {
    if (r.state === 'play') finish(r, i ? 'a' : 'e', 'quit'); r.p[i].left = 1; send(r.p[1 - i], { m: 'gone' }); r.p[i].res?.end(); r.p[i].res = null;
    if (r.state === 'wait' || r.p.every(p => p.left)) drop(r);
  }
  function tick() {
    const now = Date.now(); if (!rooms.size) { clearInterval(timer); timer = null; return; }
    for (const r of [...rooms.values()]) {
      if (r.state === 'play') {
        const want = Math.min(r.s.tick + 90, Math.floor((now - r.at) * speed / 1000 / C.DT)); // 서버가 잠깐 멈췄어도 한 번에 3초까지만 따라간다
        while (r.s.tick < want && !r.s.over) {
          for (const i of [r.s.tick & 1, 1 - (r.s.tick & 1)]) { const p = r.p[i]; for (const c of p.q.splice(0)) { const e = [r.s.tick, i ? -1 : 1, c]; if (C.command(r.s, e[1], c)) { r.log.push(e); r.buf.push(e); } } }
          C.step(r.s); r.s.ev.length = 0;
          if (r.s.tick % BATCH === 0 || r.s.over) { both(r, { m: 'f', t: r.s.tick, c: r.buf, h: r.s.tick % 90 === 0 ? C.digest(r.s) : undefined }); r.buf = []; }
        }
        if (!r.s.over && (now - r.at) * speed / 1000 / C.DT - r.s.tick > 90) r.at = now - r.s.tick * C.DT * 1000 / speed;
        if (r.s.over) { finish(r, r.s.over, r.s.a.hp > 0 && r.s.e.hp > 0 ? 'time' : 'base'); continue; }
        const off = r.p.map(p => !p.res && now - p.gone > LEAVE); if (off[0] && off[1]) finish(r, 'draw', 'left'); else if (off[0] || off[1]) finish(r, off[0] ? 'e' : 'a', 'left');
      } else if (r.state === 'ready' && !r.p[1].res && now - r.p[1].gone > 10e3) { r.p.pop(); r.state = 'wait'; // 들어오다 만 사람은 비운다
      } else if (r.state === 'over' && r.p.some(p => !p.left && !p.res && now - p.gone > LEAVE)) leave(r, r.p.findIndex(p => !p.left && !p.res && now - p.gone > LEAVE));
      else if (r.p.every(p => !p.res && now - p.gone > IDLE) || r.state === 'over' && now - r.idle > 600e3) drop(r);
    }
  }
  const run = () => timer ??= setInterval(tick, 33);
  setInterval(() => { for (const r of rooms.values()) for (const p of r.p) p.res?.write(': ping\n\n'); }, 10e3).unref();
  const find = d => { const r = rooms.get(String(d.room)), i = r ? r.p.findIndex(p => p.key === d.key) : -1; return i < 0 ? [] : [r, i]; };
  const post = {
    new(d) { if (!C.okDeck(d)) return [400, 'deck']; if (rooms.size >= MAXROOM) return [503, 'full']; const r = { id: code(), open: !!d.open, state: 'wait', p: [player(d)], s: null, log: [], buf: [] }; rooms.set(r.id, r); run(); return [200, { room: r.id, key: r.p[0].key }]; },
    join(d) { if (!C.okDeck(d)) return [400, 'deck']; const r = rooms.get(String(d.room)); if (!r) return [404, 'room']; if (r.p.length > 1 || !r.p[0].res) return [409, 'busy']; r.open = false; const p = player(d); r.p.push(p); r.state = 'ready'; return [200, { room: r.id, key: p.key }]; },
    quick(d) { if (!C.okDeck(d)) return [400, 'deck']; const r = [...rooms.values()].find(r => r.open && r.state === 'wait' && r.p[0].res); return r ? post.join({ ...d, room: r.id }) : post.new({ ...d, open: true }); },
    ping(d) { return find(d)[0] ? [200, {}] : [404, 'room']; }, // 기다리는 동안 무료 서버가 잠들지 않게, 그리고 방이 아직 있는지 확인
    cmd(d) { const [r, i] = find(d); if (!r) return [404, 'room']; if (r.state === 'play' && Number.isInteger(d.c) && d.c >= 0 && d.c <= 6 && r.p[i].q.length < 4) r.p[i].q.push(d.c); return [200, {}]; },
    again(d) { const [r, i] = find(d); if (!r) return [404, 'room']; if (r.state !== 'over') return [200, {}]; if (r.p[1 - i].left) return [409, 'gone']; r.p[i].again = true; r.idle = Date.now(); if (r.p.every(p => p.again)) begin(r); else send(r.p[1 - i], { m: 'again' }); return [200, {}]; },
    leave(d) { const [r, i] = find(d); if (r) leave(r, i); return [200, {}]; },
  };
  function events(q, res) {
    const u = new URL(q.url, 'http://x'), [r, i] = find({ room: u.searchParams.get('room'), key: u.searchParams.get('key') }); if (!r || r.p[i].left) return res.writeHead(204).end(); // 204면 브라우저가 다시 잇지 않는다
    const p = r.p[i]; p.res?.end(); res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); res.write('retry: 1000\n\n'); p.res = res; res.on('error', () => { }); if (r.state === 'play') both(r, { m: 'on', i });
    res.on('close', () => { if (p.res === res) { p.res = null; p.gone = Date.now(); if (r.state === 'play') send(r.p[1 - i], { m: 'off' }); } });
    if (r.state === 'ready' && r.p.every(x => x.res)) begin(r); else hello(r, i);
  }
  return (q, res) => {
    const name = q.url.split('?')[0].slice(4); if (q.method === 'GET' && name === 'ev') return events(q, res);
    const out = (n, b) => res.writeHead(n, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(typeof b === 'string' ? { err: b } : b));
    if (q.method !== 'POST' || !Object.hasOwn(post, name)) return out(404, 'path'); if (!/^application\/json/.test(q.headers['content-type'] || '')) return out(415, 'type'); // 다른 사이트의 양식 전송을 막는다
    if (/^(new|join|quick)$/.test(name) && busy(q)) return out(429, 'slow');
    let s = ''; q.setEncoding('utf8'); q.on('data', d => { s += d; if (s.length > 1000) { q.destroy(); s = ''; } }); q.on('end', () => { let d; try { d = JSON.parse(s); } catch { } if (!d || typeof d !== 'object') return out(400, 'json'); out(...post[name](d)); });
  };
};
