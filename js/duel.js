/* 1:1 대전: 편성 화면, 링크 초대, 박자 맞추기.
   방을 만든 사람의 브라우저가 심판(room.js)을 맡고, 친구는 링크로 들어와 직접 연결된다(link.js).
   심판이 "여기까지 진행해도 된다"(target)와 그 사이 눌린 명령을 보내면 두 화면이 같은 규칙으로 따라 계산한다.
   연습 상대(Bot)와 할 때는 연결 없이 같은 화면을 쓴다. */
const Duel = (() => {
  const BASIC = ['mal', 'mong', 'ja', 'chal', 'beon'], K2 = KEY + '-vs', me0 = () => { const d = store.get(K2) || {}; return { deck: BASIC.slice(), tool: 'rain', win: 0, lose: 0, draw: 0, ...d }; };
  let D2 = me0(), net = null, target = 0, cmds = [], hashes = new Map(), botR = null, late = 0, tapped = 0, stall = 0; if (!Array.isArray(D2.deck)) D2.deck = []; D2.deck = [...new Set(D2.deck)].filter(k => Object.hasOwn(C.UNITS, k)).slice(0, C.DECK); if (!C.TOOLS[D2.tool]) D2.tool = 'rain';
  const keep = () => store.set(K2, D2), pick = () => ({ deck: [...D2.deck, ...BASIC.filter(k => !D2.deck.includes(k))].slice(0, C.DECK), tool: D2.tool }), // 빈칸은 기본 친구로 채운다
     sess = { get() { try { return JSON.parse(sessionStorage.getItem(K2)); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem(K2, JSON.stringify(v)) : sessionStorage.removeItem(K2); } catch { } } };
  const note = (h, p, acts = '<button class="btn hot" data-act="close">알겠어</button>', close = () => { }) => modal(`<h2>${h}</h2>${p}<div class="acts">${acts}</div>`, close);

  function draw() {
    $('#duelN').textContent = `${D2.deck.length} / ${C.DECK}`; $('#duelRec').textContent = D2.win + D2.lose + D2.draw ? `${D2.win}승 ${D2.lose}패${D2.draw ? ` ${D2.draw}무` : ''}` : '';
    $('#duelRoster').innerHTML = Object.entries(C.UNITS).map(([k, u]) => `<button class="unit ${D2.deck.includes(k) ? 'in' : ''}" data-act="duelUnit" data-v="${k}" aria-pressed="${D2.deck.includes(k)}">${D2.deck.includes(k) ? '<span class="can">출전</span>' : ''}${cv(k, 70)}<span>${u.name}</span><small>${u.role} ${u.cost}</small></button>`).join('');
    $('#duelTools').innerHTML = Object.entries(C.TOOLS).map(([k, t]) => `<button class="row" data-act="duelTool" data-v="${k}" aria-pressed="${D2.tool === k}"><div>${t.name}<small>${t.desc}</small></div></button>`).join('');
    const ok = D2.deck.length === C.DECK; document.querySelectorAll('#join button').forEach(b => b.disabled = !ok); paint($('#duelRoster'));
  }

  /* ---------- 연결 ---------- */
  const code = () => [...crypto.getRandomValues(new Uint8Array(12))].map(n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join(''), linkOf = id => `${location.origin}${location.pathname}?duel=${id}`, title = document.title;
  function close() { net?.stop?.(); net?.link.close(); net = null; sess.set(null); document.title = title; band(); }
  function quit() { if (net?.role === 'host') net.room.leave(0); else net?.link.send({ m: 'leave' }); close(); }
  function play(c) { if (net.role === 'host') net.room.cmd(0, c); else net.link.send({ m: 'cmd', c }); }
  const unable = () => { if (Link.can()) return false; note('이 브라우저로는 대결할 수 없다', '<p>크롬, 사파리, 엣지 같은 최신 브라우저로 링크를 열어 보자.</p>'); return true; };
  function host(old) { // 방장: 심판을 켜고 친구를 기다린다
    if (unable()) return; close(); if (old) sess.set(old); const n = net = { role: 'host', id: old?.id || code(), foe: old?.foe || null, me: 0, win: [0, 0], up: true, seen: false, ready: null };
    const put = () => { if (n === net) sess.set({ ...(sess.get() || {}), role: 'host', id: n.id, foe: n.foe, room: n.room.dump() }); };
    n.link = Link.host(n.id, {
      ready(ok) { if (n !== net) return; n.ready = ok; if (n.room.state === 'wait' && !n.room.both) waiting(); },
      join: m => !n.gone && C.okDeck(m.deck) && typeof m.me === 'string' && (!n.foe || n.foe === m.me),
      up(m) { n.foe = m.me; n.seen = !!m.seen; n.room.up(1, m.deck); if (n.room.state === 'wait') { document.title = '친구가 들어왔다!'; Sfx.play('bell'); } n.go(); put(); },
      msg(m) { if (m.m === 'cmd') n.room.cmd(1, m.c); if (m.m === 'deck') n.room.deck(1, m.deck, m.set === true); if (m.m === 'again') n.room.again(1); if (m.m === 'sync') n.room.up(1); if (m.m === 'seen') { n.seen = !!m.on; n.go(); } if (m.m === 'leave') { n.gone = true; if (n.room.state === 'wait') { n.foe = null; n.gone = false; n.room.down(1); waiting(); } else n.room.leave(1); } },
      down() { n.seen = false; n.room.down(1); if (n.room.state === 'wait') waiting(); },
    });
    n.go = () => { if (n === net && n.seen && !document.hidden && n.room.state === 'wait') { document.title = title; n.room.start(); put(); } }; // 둘 다 화면을 보고 있을 때 시작한다
    n.room = Room({ saved: old?.room || null, send: (i, m) => { if (n !== net) return; if (i) n.link.send(m); else take(m); } });
    let k = 0, st = ''; n.stop = Link.beat(() => { if (n !== net) return; n.room.tick(); if (++k % 30 === 0 && n.room.state === 'play' || st !== n.room.state) { st = n.room.state; put(); } }, 33);
    n.room.up(0, old?.room ? undefined : pick()); put();
  }
  function guest(id, old) { // 손님: 링크로 들어와 방장이 받을 때까지 계속 두드린다
    if (unable()) return; close(); const n = net = { role: 'guest', id, my: old?.my || code(), me: 1, win: [0, 0], up: false, why: '' }; sess.set({ ...(old || {}), role: 'guest', id, my: n.my }); waiting();
    n.link = Link.guest(id, {
      up() { n.up = true; n.downAt = null; n.link.send({ m: 'join', me: n.my, deck: pick(), seen: !document.hidden }); },
      msg(m) { if (n === net) take(m); }, down() { n.up = false; n.downAt = Date.now(); if (!B?.vs) waiting(); }, away(w) { if (n !== net || n.why === w) return; n.why = w; if (!B?.vs) waiting(); },
    });
  }
  document.addEventListener('visibilitychange', () => { if (!net) return; if (net.role === 'host') net.go(); else net.link.send({ m: 'seen', on: !document.hidden }); });
  /* 편성 시간: 고칠 때마다 심판에게 알리므로 시간이 다 되면 보이는 그대로 나간다 */
  const tellDeck = set => { if (net.role === 'host') net.room.deck(0, pick(), set); else net.link.send({ m: 'deck', deck: pick(), set }); };
  function choosing(m) {
    if (B?.vs) go('duel'); document.title = title; const n = net, end = performance.now() + m.left; n.set = m.set[n.me]; n.foeSet = m.set[1 - n.me]; n.asked = false; band(); tellDeck(false);
    modal('<h2>편성 시간 <span id="pickT"></span></h2><div id="pick"></div>'); drawPick(); let was = 99;
    const id = setInterval(() => { const e = $('#pickT'); if (!e || n !== net) return clearInterval(id); const s = Math.max(0, Math.ceil((end - performance.now()) / 1000)); if (s !== was) { e.textContent = s; e.className = s <= 3 ? 'hurry' : ''; if (s <= 3 && s < was) Sfx.play('tap'); was = s; } }, 100); $('#pickT').textContent = Math.ceil(m.left / 1000);
  }
  function drawPick() {
    const e = $('#pick'); if (!e) return; const off = net.set ? 'disabled' : '';
    e.innerHTML = `<div class="picks">${Object.entries(C.UNITS).map(([k, u]) => { const on = D2.deck.includes(k); return `<button class="pickU ${on ? 'in' : ''}" data-act="pickUnit" data-v="${k}" aria-pressed="${on}" ${off}>${cv(k, 40)}<span>${u.name}</span><small>${u.cost}</small></button>`; }).join('')}</div>
      <div class="pickT">${Object.entries(C.TOOLS).map(([k, x]) => `<button class="btn small" data-act="pickTool" data-v="${k}" aria-pressed="${D2.tool === k}" ${off}>${x.name}</button>`).join('')}</div>
      <p id="pickMsg" aria-live="polite">${net.set ? '상대가 고르는 중…' : `${D2.deck.length} / ${C.DECK}${D2.deck.length < C.DECK ? ' 빈칸은 자동으로 채워진다' : ' 바꾸려면 하나를 눌러 빼자'}${net.foeSet ? '. 상대는 준비 끝!' : ''}`}</p>
      <button class="btn hot" data-act="pickSet" ${off}>${net.set ? '준비 완료' : '준비 끝'}</button>`; paint(e);
  }
  /* 기다리는 동안에는 창으로 가리지 않고 아래 띠만 띄운다. 편성은 그대로 고칠 수 있고, 시작할 때 choosing()이 최신 편성을 심판에게 알린다 */
  function band(h, p, share) {
    const w = $('#wait'), was = w.hidden, html = h ? `<div role="status"><b>${h}</b><small>${p}</small></div><div class="acts">${share ? '<button class="btn small hot" data-act="duelShare">링크 보내기</button>' : ''}<button class="btn small" data-act="duelLeave">취소</button></div>` : '';
    if (w.dataset.h !== html) { w.innerHTML = html; w.dataset.h = html; } w.hidden = !h; $('#join').hidden = !!h; $('#duel [data-act=duelHome]').disabled = !!h; if (h && was) w.querySelector('button').focus({ preventScroll: true });
  }
  function waiting() {
    if (!net || B?.vs && screen === 'game') return; const n = net; if ($('#modal #pick, #modal .versus, #modal .sum')) closeModal();
    const bad = '연결을 준비하지 못했다. 인터넷을 확인해 보자. 계속 다시 시도한다.';
    if (n.role === 'host') return n.room.both ? band('친구가 들어왔다!', '친구가 화면을 열면 시작한다.') : band('친구 대기 중…', n.ready === false ? bad : '기다리는 동안 편성을 바꿔도 된다.', true);
    band(n.up ? '친구와 이어졌다!' : '친구에게 가는 중…', n.up ? '친구가 화면을 열면 시작한다.' : { host: '친구가 게임 화면에 없다. 돌아오면 저절로 시작한다. 초대를 취소했다면 새 링크를 받자.', blocked: '두 기기를 바로 이을 수 없다. 회사나 학교 와이파이라면 휴대폰 데이터로 바꿔 보자.', net: bad }[n.why] || '잠깐만 기다리면 시작한다.');
  }
  function take(m) {
    if (m.m === 'hello') { net.up = true; net.downAt = null; net.me = m.me; net.win = m.win; if (m.state === 'wait') { if (B?.vs) go('duel'); return waiting(); } if (m.state === 'pick') return choosing(m); begin(m); if (m.end) over(m.end); }
    if (m.m === 'f') { target = m.t; for (const c of m.c) if (c[0] >= late) cmds.push(c); if (m.h != null) hashes.set(m.t, m.h); }
    if (m.m === 'end') { net.win = m.win; over(m); }
    if (m.m === 'full') { close(); if (B?.vs) go('duel'); return note('들어갈 수 없는 방', '<p>이미 다른 사람과 붙고 있거나 끝난 방이다. 친구에게 새 링크를 받자.</p>'); }
    if (m.m === 'set') { net.foeSet = true; drawPick(); }
    if (m.m === 'on') net.foeOff = false; if (m.m === 'off') net.foeOff = true;
    if (m.m === 'again' && ended >= 1.5 && !net.asked) { const p = $('#again'); if (p) p.textContent = '상대가 한 판 더 하자고 한다!'; }
    if (m.m === 'gone') { net.left = true; if (net.role === 'guest') net.link.close(); if (!B?.vs) { close(); note('친구가 나갔다', '<p>새 링크로 다시 만나자.</p>'); } else if (ended >= 1.5) result(); }
  }
  function begin(m) { // 처음 시작과 다시 이어 붙기 모두 여기로 온다. 이어 붙을 때는 지난 명령을 빠르게 되짚는다
    const again = B?.vs && B.seed === m.seed; if (again && ended) return; band(); closeModal(); const b = C.newVersus(m.decks[0], m.decks[1], m.seed); b.me = m.me; b.net = true; b.seed = m.seed; cmds = m.log.slice(); target = late = m.t; hashes.clear(); net.asked = net.left = net.foeOff = false; stall = 0;
    enter(b, ''); B.openAt = performance.now() + m.wait; while (B.tick < target && !B.over) { apply(); C.step(B); } B.ev.length = 0; if (!again && m.wait > 500) intro();
  }
  function intro() { const s = i => B.p[i].deck.map(c => cv(c.id, 40)).join(''); modal(`<div class="versus"><div><b>나</b><div class="foes">${s(B.me)}</div></div><h2>대</h2><div><b>상대</b><div class="foes">${s(1 - B.me)}</div></div></div><p style="text-align:center">상대 도구: ${C.TOOLS[B.p[1 - B.me].tool].name}</p>`); const b = B; setTimeout(() => { if (B === b && $('#modal .versus')) closeModal(); if (B === b && !ended) say('시작!', 1); }, Math.max(0, B.openAt - performance.now())); }
  const apply = () => { while (cmds.length && cmds[0][0] <= B.tick) { const c = cmds.shift(); if (c[0] === B.tick) C.command(B, c[1], c[2]); } };
  function over(e) { B.endAt = e; }
  function finish(o, why) { B.over = o; B.why = why; B.res = o === 'draw' ? 'draw' : (o === 'a') === (B.me === 0) ? 'win' : 'lose'; ended = .001; if (why === 'left' && net) net.left = net.gone = true; closeModal(); Sfx.song(null); Sfx.play(B.res === 'lose' ? 'lose' : 'win'); shake = 14; if (B.net && !B.saved && sess.get()?.done !== B.seed) { B.saved = 1; D2[B.res]++; keep(); sess.set({ ...sess.get(), done: B.seed }); } }

  /* ---------- 진행 ---------- */
  function run(dt) {
    if (B.net) {
      const lag = target - B.tick; if (lag > 45) { while (target - B.tick > 6 && !B.over) { apply(); C.step(B); check(); } B.ev.length = 0; acc = 0; } // 오래 멈췄다 돌아오면 건너뛴다
      acc += dt * (lag < 2 ? .92 : lag > 7 ? 1.2 : 1);
      while (acc >= C.DT && !B.over) { if (B.tick >= target) { acc = Math.min(acc, C.DT); break; } acc -= C.DT; apply(); C.step(B); check(); events(); }
      stall = B.tick >= target && performance.now() > B.openAt + 500 ? stall + dt : 0;
      if (net?.downAt && !B.endAt && Date.now() - net.downAt > 20e3) { over({ t: B.tick, over: B.me ? 'e' : 'a', why: 'left' }); net.left = true; net.link.close(); } // 방장이 사라지면 심판도 없으므로 손님이 직접 끝낸다
      if (B.endAt && (B.tick >= B.endAt.t || B.over)) finish(B.endAt.over, B.endAt.why); return;
    }
    if (performance.now() < B.openAt) return; acc += dt;
    while (acc >= C.DT && !B.over) { acc -= C.DT; if (B.tick % 14 === 0) { const c = Bot.think(B, -1, botR, .12); if (c >= 0) C.command(B, -1, c); } C.step(B); events(); } if (B.over) finish(B.over, B.a.hp > 0 && B.e.hp > 0 ? 'time' : 'base');
  }
  function check() { const h = hashes.get(B.tick); if (h == null) return; hashes.delete(B.tick); if (h !== C.digest(B)) { console.error('대전 계산이 방장과 어긋남', B.tick); if (net && !net.fixed) { net.fixed = true; net.link.send({ m: 'sync' }); } } }
  function press(c) {
    if (!B || ended || paused || !$('#modal').hidden) return; const p = B.p[B.me], s = seat(), ok = c < 5 ? C.canSummon(B, c, s) : c === 5 ? C.canWallet(B, s) : p.tc >= 1; if (!ok) return Sfx.play('no');
    if (!B.net) { if (!C.command(B, s, c)) return Sfx.play('no'); if (c < 5) Sfx.play('summon'); return; }
    const t = performance.now(); if (press.c === c && t - tapped < 250) return; press.c = c; tapped = t; if (c < 5) Sfx.play('summon'); play(c); // 실제 소환은 심판 박자에 맞춰 나온다
  }
  function pause(same) {
    if (ended || !$('#modal').hidden && !same) return; if (!B.net) paused = true; const t = (k, n) => `<button class="btn toggle" data-act="opt" data-v="${k}" aria-pressed="${opt[k]}"><span>${n}</span><span>${opt[k] ? '켜짐' : '꺼짐'}</span></button>`;
    modal(`<h2>${B.net ? '대전은 멈추지 않는다' : '잠깐 쉬는 중'}</h2>${t('sound', '효과음')}${t('music', '배경 가락')}${t('vib', '진동')}<div class="acts"><button class="btn" data-act="duelQuit">${B.net ? '항복하기' : '그만두기'}</button><button class="btn hot" data-act="resume">계속하기</button></div>`, resume);
  }
  const sent = k => B.net && press.c === k && performance.now() - tapped < 1200 && B.p[B.me].deck[k].cd <= 0; // 눌렀지만 아직 심판 답이 오지 않은 카드
  const clk = () => clock(Math.ceil((B.t < C.VS.late ? C.VS.late : C.VS.end) - B.t));
  function coachMsg() { const t = !B.net || ended ? '' : !net?.up || stall > 1.2 ? net?.role === 'guest' ? '친구와 연결이 끊겼다. 다시 잇는 중…' : '잠시 멈췄다…' : net.foeOff ? '상대 연결이 끊겼다. 20초 안에 안 오면 내가 이긴다.' : ''; if (t !== hint) $('#coach').textContent = hint = t; }
  function result() {
    const w = B.res, a = myBase(), f = foeBase(), WY = { base: w === 'win' ? '상대 필통을 넘어뜨렸다.' : w === 'lose' ? '내 필통이 먼저 넘어졌다.' : '두 필통이 함께 넘어졌다.', time: '시간이 다 되어 남은 필통 체력으로, 같으면 더 멀리 나아간 쪽으로 정했다.', quit: w === 'win' ? '상대가 항복했다.' : '항복했다.', left: w === 'win' ? '상대가 돌아오지 않았다.' : w === 'lose' ? '연결이 오래 끊겨 졌다.' : '둘 다 연결이 끊겼다.' };
    modal(`<h2>${w === 'win' ? '이겼다!' : w === 'lose' ? '아깝게 졌다' : '비겼다'}</h2><p>${WY[B.why]}</p><dl class="sum"><dt>내 필통</dt><dd>${a.hp}</dd><dt>상대 필통</dt><dd>${f.hp}</dd><dt>부른 친구</dt><dd>나 ${mine().made}, 상대 ${B.p[1 - B.me].made}</dd>${B.net ? `<dt>이 방 전적</dt><dd>나 ${net?.win[B.me] ?? 0} : ${net?.win[1 - B.me] ?? 0} 상대</dd>` : ''}</dl><p id="again" aria-live="polite">${net?.left ? '상대가 방을 나갔다.' : ''}</p>
      <div class="acts"><button class="btn" data-act="duelLeave">편성으로</button>${B.net ? net?.left ? '' : '<button class="btn hot" data-act="duelAgain">한 판 더</button>' : '<button class="btn hot" data-act="duelBot">한 판 더</button>'}</div>`);
  }
  Object.assign(acts, {
    duelHome() { Sfx.play('page'); go('home'); }, duelUnit(k) { const i = D2.deck.indexOf(k); if (i >= 0) D2.deck.splice(i, 1); else if (D2.deck.length < C.DECK) D2.deck.push(k); else return Sfx.play('no'); Sfx.play('tap'); keep(); draw(); $(`#duelRoster [data-v=${k}]`).focus({ preventScroll: true }); }, duelTool(k) { D2.tool = k; keep(); Sfx.play('tap'); draw(); },
    pickUnit(k) { const i = D2.deck.indexOf(k); if (i >= 0) D2.deck.splice(i, 1); else if (D2.deck.length < C.DECK) D2.deck.push(k); else { Sfx.play('no'); $('#pickMsg').textContent = '다섯이 찼다. 먼저 하나를 눌러 빼자.'; return; } Sfx.play('tap'); keep(); tellDeck(false); drawPick(); $(`#pick [data-v=${k}]`)?.focus({ preventScroll: true }); },
    pickTool(k) { D2.tool = k; Sfx.play('tap'); keep(); tellDeck(false); drawPick(); $(`#pick [data-v=${k}]`)?.focus({ preventScroll: true }); },
    pickSet() { D2.deck = pick().deck; keep(); Sfx.play('up'); net.set = true; drawPick(); tellDeck(true); },
    async duelShare(_, el) {
      if (!net) return; const url = linkOf(net.id);
      if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({ title: '필통 원정대', text: '필통 원정대에서 한 판 붙자!', url }); } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); el = el?.isConnected ? el : $('#wait [data-act=duelShare]'); if (el) el.textContent = '링크를 복사했다'; } catch { if (net && !$('#wait').hidden) note('링크를 복사해 보내자', `<p class="link">${url}</p>`); }
    },
    duelNew() { host(); if (net && matchMedia('(pointer: coarse)').matches) acts.duelShare(); }, duelLeave() { quit(); closeModal(); go('duel'); }, duelQuit() { paused = false; if (B.net) { quit(); D2.lose++; keep(); } closeModal(); go('duel'); },
    duelBot() { closeModal(); const sd = (Math.random() * 1e9 | 0) + 1; botR = () => Math.random(); const b = C.newVersus(pick(), Bot.deck(botR), sd); b.me = 0; b.net = false; b.openAt = performance.now() + 2800; enter(b, ''); intro(); },
    duelAgain(_, el) { if (!net || net.left) return result(); el.disabled = true; net.asked = true; $('#again').textContent = '상대의 대답을 기다리는 중…'; if (net.role === 'host') net.room.again(0); else net.link.send({ m: 'again' }); },
  });
  setTimeout(() => { // Duel이 다 만들어진 뒤에 화면을 바꾼다
  const old = sess.get(), q = new URLSearchParams(location.search).get('duel'); if (q) history.replaceState(null, '', location.pathname);
  if (/^[a-z0-9]{12}$/.test(q || '') && q !== old?.id) { go('duel'); guest(q); } else if (old?.role === 'host') { go('duel'); host(old); } else if (old?.role === 'guest') { go('duel'); guest(old.id, old); }
  });
  addEventListener('pageshow', e => { if (e.persisted && sess.get()) location.reload(); });
  return { draw, sent, run, press, pause, clock: clk, coach: coachMsg, result, state: () => ({ target, tick: B?.tick, stall, net }) };
})();
