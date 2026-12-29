/* 1:1 대전: 편성 화면, 방 연결, 서버와 박자 맞추기.
   서버가 "여기까지 진행해도 된다"(target)와 그 사이 눌린 명령을 보내면 같은 규칙으로 따라 계산한다.
   연습 상대(Bot)와 할 때는 서버 없이 같은 화면을 쓴다. */
const Duel = (() => {
  const K2 = KEY + '-vs', me0 = () => { const d = store.get(K2) || {}; return { deck: ['mal', 'mong', 'ja', 'chal', 'beon'], tool: 'rain', win: 0, lose: 0, draw: 0, ...d }; };
  let D2 = me0(), net = null, target = 0, cmds = [], hashes = new Map(), botR = null, late = 0, tapped = 0, stall = 0, beat = 0; if (!Array.isArray(D2.deck)) D2.deck = []; D2.deck = [...new Set(D2.deck)].filter(k => Object.hasOwn(C.UNITS, k)).slice(0, C.DECK); if (!C.TOOLS[D2.tool]) D2.tool = 'rain';
  const keep = () => store.set(K2, D2), pick = () => ({ deck: D2.deck, tool: D2.tool }), sess = { get() { try { return JSON.parse(sessionStorage.getItem(K2)); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem(K2, JSON.stringify(v)) : sessionStorage.removeItem(K2); } catch { } } };
  const post = async (n, d) => { try { const r = await fetch('/vs/' + n, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }); const b = await r.json(); return r.ok ? b : { err: b.err || 'net' }; } catch { return { err: 'net' }; } };
  const WHY = { net: '대전 서버에 닿지 않는다. 게임을 연 서버가 켜져 있는지 확인해 보자.', path: '대전 서버에 닿지 않는다. 서버를 새 버전으로 다시 켜야 한다.', room: '그 번호의 방이 없다. 번호를 다시 확인해 보자.', busy: '이미 두 명이 찼거나 방 주인이 자리를 비웠다.', full: '지금은 방이 가득 찼다.', slow: '너무 자주 눌렀다. 1분쯤 뒤에 다시 해 보자.', deck: '친구 다섯을 골라야 한다.', gone: '상대가 나갔다.' };
  const note = (h, p, acts = '<button class="btn hot" data-act="close">알겠어</button>', close = () => { }) => modal(`<h2>${h}</h2>${p}<div class="acts">${acts}</div>`, close);

  function draw() {
    $('#duelN').textContent = `${D2.deck.length} / ${C.DECK}`; $('#duelRec').textContent = D2.win + D2.lose + D2.draw ? `${D2.win}승 ${D2.lose}패${D2.draw ? ` ${D2.draw}무` : ''}` : '';
    $('#duelRoster').innerHTML = Object.entries(C.UNITS).map(([k, u]) => `<button class="unit ${D2.deck.includes(k) ? 'in' : ''}" data-act="duelUnit" data-v="${k}" aria-pressed="${D2.deck.includes(k)}">${D2.deck.includes(k) ? '<span class="can">출전</span>' : ''}${cv(k, 70)}<span>${u.name}</span><small>${u.role} ${u.cost}</small></button>`).join('');
    $('#duelTools').innerHTML = Object.entries(C.TOOLS).map(([k, t]) => `<button class="row" data-act="duelTool" data-v="${k}" aria-pressed="${D2.tool === k}"><div>${t.name}<small>${t.desc}</small></div></button>`).join('');
    const ok = D2.deck.length === C.DECK; document.querySelectorAll('#join button').forEach(b => b.disabled = !ok); paint($('#duelRoster'));
  }

  /* ---------- 연결 ---------- */
  function close() { net?.es?.close(); net = null; sess.set(null); }
  function quit() { if (net) post('leave', { room: net.room, key: net.key }); close(); }
  function connect(r) {
    net?.es?.close(); const n = net = { room: r.room, key: r.key, es: new EventSource(`/vs/ev?room=${r.room}&key=${r.key}`), up: false, foeOff: false }; sess.set({ ...(sess.get()?.key === r.key ? sess.get() : {}), room: r.room, key: r.key });
    n.es.onmessage = e => { if (n === net) take(JSON.parse(e.data)); };
    n.es.onerror = () => { if (n !== net) return; n.up = false; n.downAt ??= Date.now(); if (n.es.readyState === 2) setTimeout(() => retry(n), 700); }; // 새로고침할 때도 여기로 오므로 잠깐 기다린다
    clearInterval(beat); beat = setInterval(() => net && post('ping', { room: net.room, key: net.key }), 60e3);
  }
  async function retry(n) { // 브라우저가 포기한 연결은 방이 남아 있는지 물어보고 직접 다시 잇는다
    if (n !== net) return; const r = await post('ping', { room: n.room, key: n.key }); if (n !== net) return; const at = n.downAt;
    if (!r.err) { const keepMe = n.quick; connect(n); net.quick = keepMe; net.downAt = at; } else if (r.err === 'net' && Date.now() - at < 25e3) setTimeout(() => retry(n), 1500);
    else { close(); if (B?.vs) go('duel'); note('방이 사라졌다', '<p>연결이 끊긴 사이 대전이 끝났거나 서버가 다시 켜졌다.</p>'); }
  }
  async function enterRoom(kind, extra) {
    if (net) return; modal('<h2>연결하는 중…</h2>'); const r = await post(kind, { ...pick(), ...extra }); if (r.err) return note('들어가지 못했다', `<p>${WHY[r.err] || WHY.net}</p>`); net = null; connect({ ...r, kind }); net.quick = kind === 'quick';
  }
  function waiting(m) {
    if (net.quick) return note('상대를 찾는 중…', '<p>누군가 바로 붙기를 누르면 시작한다.</p>', '<button class="btn" data-act="duelLeave">그만 기다리기</button>', null);
    const here = /^(localhost|127\.|\[::1)/.test(location.host), base = here ? m.addr : location.origin;
    note('친구를 기다리는 중', `<div class="code">${m.room}</div>${base ? `<p>친구가 아래 주소를 열거나 방 번호를 넣으면 시작한다.</p><p class="link">${base}/?room=${m.room}</p><button class="btn" data-act="duelShare" data-v="${base}/?room=${m.room}">주소 보내기</button>` : '<p>지금 서버는 이 컴퓨터에서만 열린다. 다른 창에서 이 번호를 넣거나, 다른 기기와 하려면 서버를 <span style="white-space:nowrap">--lan</span> 옵션으로 다시 켜자.</p>'}`, '<button class="btn" data-act="duelLeave">방 닫기</button>', null);
  }
  function take(m) {
    if (m.m === 'hello') { net.up = true; net.downAt = null; net.me = m.me; net.win = m.win; if (m.state === 'wait' || m.state === 'ready') return waiting(m); begin(m); if (m.end) over(m.end); }
    if (m.m === 'f') { target = m.t; for (const c of m.c) if (c[0] >= late) cmds.push(c); if (m.h != null) hashes.set(m.t, m.h); }
    if (m.m === 'end') { net.win = m.win; over(m); }
    if (m.m === 'on' && m.i !== net.me) net.foeOff = false; if (m.m === 'off') net.foeOff = true;
    if (m.m === 'again' && ended >= 1.5 && !net.asked) { const p = $('#again'); if (p) p.textContent = '상대가 한 판 더 하자고 한다!'; }
    if (m.m === 'gone') { net.left = true; if (net.asked) result(); else if (!B?.vs) { quit(); note('상대가 나갔다', '<p>다시 방을 만들어 보자.</p>'); } else if (ended >= 1.5) result(); }
  }
  function begin(m) { // 처음 시작과 다시 이어 붙기 모두 여기로 온다. 이어 붙을 때는 지난 명령을 빠르게 되짚는다
    const again = B?.vs && B.seed === m.seed; if (again && ended) return; closeModal(); const b = C.newVersus(m.decks[0], m.decks[1], m.seed); b.me = m.me; b.net = true; b.seed = m.seed; cmds = m.log.slice(); target = late = m.t; hashes.clear(); net.asked = net.left = net.foeOff = false; stall = 0;
    enter(b, ''); B.openAt = performance.now() + m.wait; while (B.tick < target && !B.over) { apply(); C.step(B); } B.ev.length = 0; if (!again && m.wait > 500) intro();
  }
  function intro() { const s = i => B.p[i].deck.map(c => cv(c.id, 40)).join(''); modal(`<div class="versus"><div><b>나</b><div class="foes">${s(B.me)}</div></div><h2>대</h2><div><b>상대</b><div class="foes">${s(1 - B.me)}</div></div></div><p style="text-align:center">상대 도구: ${C.TOOLS[B.p[1 - B.me].tool].name}</p>`); const b = B; setTimeout(() => { if (B === b && $('#modal .versus')) closeModal(); if (B === b && !ended) say('시작!', 1); }, Math.max(0, B.openAt - performance.now())); }
  const apply = () => { while (cmds.length && cmds[0][0] <= B.tick) { const c = cmds.shift(); if (c[0] === B.tick) C.command(B, c[1], c[2]); } };
  function over(e) { B.endAt = e; }
  function finish(o, why) { B.over = o; B.why = why; B.res = o === 'draw' ? 'draw' : (o === 'a') === (B.me === 0) ? 'win' : 'lose'; ended = .001; closeModal(); Sfx.song(null); Sfx.play(B.res === 'lose' ? 'lose' : 'win'); shake = 14; if (B.net && !B.saved && sess.get()?.done !== B.seed) { B.saved = 1; D2[B.res]++; keep(); sess.set({ ...sess.get(), done: B.seed }); } }

  /* ---------- 진행 ---------- */
  function run(dt) {
    if (B.net) {
      const lag = target - B.tick; if (lag > 45) { while (target - B.tick > 6 && !B.over) { apply(); C.step(B); check(); } B.ev.length = 0; acc = 0; } // 오래 멈췄다 돌아오면 건너뛴다
      acc += dt * (lag < 2 ? .92 : lag > 7 ? 1.2 : 1);
      while (acc >= C.DT && !B.over) { if (B.tick >= target) { acc = Math.min(acc, C.DT); break; } acc -= C.DT; apply(); C.step(B); check(); events(); }
      stall = B.tick >= target && performance.now() > B.openAt + 500 ? stall + dt : 0;
      if (B.endAt && (B.tick >= B.endAt.t || B.over)) finish(B.endAt.over, B.endAt.why); return;
    }
    if (performance.now() < B.openAt) return; acc += dt;
    while (acc >= C.DT && !B.over) { acc -= C.DT; if (B.tick % 14 === 0) { const c = Bot.think(B, -1, botR, .12); if (c >= 0) C.command(B, -1, c); } C.step(B); events(); } if (B.over) finish(B.over, B.a.hp > 0 && B.e.hp > 0 ? 'time' : 'base');
  }
  function check() { const h = hashes.get(B.tick); if (h == null) return; hashes.delete(B.tick); if (h !== C.digest(B)) { console.error('대전 계산이 서버와 어긋남', B.tick); if (net && !net.fixed) { const r = { room: net.room, key: net.key }; connect(r); net.fixed = true; } } }
  function press(c) {
    if (!B || ended || paused || !$('#modal').hidden) return; const p = B.p[B.me], s = seat(), ok = c < 5 ? C.canSummon(B, c, s) : c === 5 ? C.canWallet(B, s) : p.tc >= 1; if (!ok) return Sfx.play('no');
    if (!B.net) { if (!C.command(B, s, c)) return Sfx.play('no'); if (c < 5) Sfx.play('summon'); return; }
    const t = performance.now(); if (press.c === c && t - tapped < 250) return; press.c = c; tapped = t; if (c < 5) Sfx.play('summon'); post('cmd', { room: net.room, key: net.key, c }); // 실제 소환은 서버 박자에 맞춰 나온다
  }
  function pause(same) {
    if (ended || !$('#modal').hidden && !same) return; if (!B.net) paused = true; const t = (k, n) => `<button class="btn toggle" data-act="opt" data-v="${k}" aria-pressed="${opt[k]}"><span>${n}</span><span>${opt[k] ? '켜짐' : '꺼짐'}</span></button>`;
    modal(`<h2>${B.net ? '대전은 멈추지 않는다' : '잠깐 쉬는 중'}</h2>${t('sound', '효과음')}${t('music', '배경 가락')}${t('vib', '진동')}<div class="acts"><button class="btn" data-act="duelQuit">${B.net ? '항복하기' : '그만두기'}</button><button class="btn hot" data-act="resume">계속하기</button></div>`, resume);
  }
  const sent = k => B.net && press.c === k && performance.now() - tapped < 1200 && B.p[B.me].deck[k].cd <= 0; // 눌렀지만 아직 서버 답이 오지 않은 카드
  const clk = () => clock(Math.ceil((B.t < C.VS.late ? C.VS.late : C.VS.end) - B.t));
  function coachMsg() { const t = !B.net ? '' : !net?.up || stall > 1.2 ? '연결이 끊겼다. 다시 잇는 중…' : net.foeOff ? '상대 연결이 끊겼다. 20초 안에 안 오면 내가 이긴다.' : ''; if (t !== hint) $('#coach').textContent = hint = t; }
  function result() {
    const w = B.res, a = myBase(), f = foeBase(), WY = { base: w === 'win' ? '상대 필통을 넘어뜨렸다.' : w === 'lose' ? '내 필통이 먼저 넘어졌다.' : '두 필통이 함께 넘어졌다.', time: '시간이 다 되어 남은 필통 체력으로, 같으면 더 멀리 나아간 쪽으로 정했다.', quit: w === 'win' ? '상대가 항복했다.' : '항복했다.', left: w === 'win' ? '상대가 돌아오지 않았다.' : w === 'lose' ? '연결이 오래 끊겨 졌다.' : '둘 다 연결이 끊겼다.' };
    modal(`<h2>${w === 'win' ? '이겼다!' : w === 'lose' ? '아깝게 졌다' : '비겼다'}</h2><p>${WY[B.why]}</p><dl class="sum"><dt>내 필통</dt><dd>${a.hp}</dd><dt>상대 필통</dt><dd>${f.hp}</dd><dt>부른 친구</dt><dd>나 ${mine().made}, 상대 ${B.p[1 - B.me].made}</dd>${B.net ? `<dt>이 방 전적</dt><dd>나 ${net?.win[B.me] ?? 0} : ${net?.win[1 - B.me] ?? 0} 상대</dd>` : ''}</dl><p id="again" aria-live="polite">${net?.left ? '상대가 방을 나갔다.' : ''}</p>
      <div class="acts"><button class="btn" data-act="duelLeave">편성으로</button>${B.net ? net?.left ? '' : '<button class="btn hot" data-act="duelAgain">한 판 더</button>' : '<button class="btn hot" data-act="duelBot">한 판 더</button>'}</div>`);
  }
  Object.assign(acts, {
    duelHome() { Sfx.play('page'); go('home'); }, duelUnit(k) { const i = D2.deck.indexOf(k); if (i >= 0) D2.deck.splice(i, 1); else if (D2.deck.length < C.DECK) D2.deck.push(k); else return Sfx.play('no'); Sfx.play('tap'); keep(); draw(); $(`#duelRoster [data-v=${k}]`).focus({ preventScroll: true }); }, duelTool(k) { D2.tool = k; keep(); Sfx.play('tap'); draw(); },
    async duelShare(u, el) { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: '필통 원정대 1:1 대전', url: u }); else { await navigator.clipboard.writeText(u); el.textContent = '주소를 복사했다'; } } catch (e) { if (e.name !== 'AbortError') el.textContent = '위 주소를 직접 복사해 주자'; } },
    duelQuick() { enterRoom('quick'); }, duelNew() { enterRoom('new'); }, duelLeave() { quit(); closeModal(); go('duel'); }, duelQuit() { paused = false; if (B.net) { quit(); closeModal(); D2.lose++; keep(); } closeModal(); go('duel'); },
    duelBot() { closeModal(); const sd = (Math.random() * 1e9 | 0) + 1; botR = () => Math.random(); const b = C.newVersus(pick(), Bot.deck(botR), sd); b.me = 0; b.net = false; b.openAt = performance.now() + 2800; enter(b, ''); intro(); },
    async duelAgain(_, el) { el.disabled = true; net.asked = true; $('#again').textContent = '상대의 대답을 기다리는 중…'; const r = await post('again', { room: net?.room, key: net?.key }); if (r.err) { if (net) net.left = true; result(); } },
  });
  $('#codeForm').addEventListener('submit', e => { e.preventDefault(); const c = $('#code').value.trim(); if (/^\d{4}$/.test(c)) enterRoom('join', { room: c }); else note('방 번호는 숫자 네 자리', '<p>친구 화면에 크게 보이는 번호를 넣자.</p>'); });
  setTimeout(() => { // Duel이 다 만들어진 뒤에 화면을 바꾼다
  const old = sess.get(), q = new URLSearchParams(location.search).get('room');
  if (old?.key) { go('duel'); connect(old); } else if (/^\d{4}$/.test(q || '')) { go('duel'); $('#code').value = q; } if (q) history.replaceState(null, '', location.pathname);
  });
  addEventListener('pageshow', e => { if (e.persisted && sess.get()) location.reload(); });
  return { draw, sent, run, press, pause, clock: clk, coach: coachMsg, result, state: () => ({ target, tick: B?.tick, stall, net }) };
})();
