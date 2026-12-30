/* 1:1 대전: 편성 화면, 링크 초대, 박자 맞추기.
   방을 만든 사람의 브라우저가 심판(room.js)을 맡고, 친구는 링크로 들어와 직접 연결된다(link.js).
   심판이 "여기까지 진행해도 된다"(target)와 그 사이 눌린 명령을 보내면 두 화면이 같은 규칙으로 따라 계산한다.
   연습 상대(Bot)와 할 때는 연결 없이 같은 화면을 쓴다. */
const Duel = (() => {
  const BASIC = ['mal', 'mong', 'ja', 'chal', 'beon'], K2 = KEY + '-vs', me0 = () => { const d = store.get(K2) || {}; return { deck: BASIC.slice(), tool: 'rain', win: 0, lose: 0, draw: 0, mode: 'vs', best: 0, ...d }; };
  let D2 = me0(), net = null, target = 0, cmds = [], hashes = new Map(), botR = null, late = 0, tapped = 0, stall = 0; if (!Array.isArray(D2.deck)) D2.deck = []; D2.deck = [...new Set(D2.deck)].filter(k => Object.hasOwn(C.UNITS, k)).slice(0, C.DECK); if (!C.TOOLS[D2.tool]) D2.tool = 'rain';
  const keep = () => store.set(K2, D2), pick = () => ({ deck: [...D2.deck, ...BASIC.filter(k => !D2.deck.includes(k))].slice(0, C.DECK), tool: D2.tool }), // 빈칸은 기본 친구로 채운다
     sess = { get() { try { return JSON.parse(sessionStorage.getItem(K2)); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem(K2, JSON.stringify(v)) : sessionStorage.removeItem(K2); } catch { } } };
  const note = (h, p, acts = '<button class="btn hot" data-act="close">알겠어</button>', close = () => { }) => modal(`<h2>${h}</h2>${p}<div class="acts">${acts}</div>`, close);

  const co = () => (net ? net.mode : D2.mode) === 'co', best = n => { if (n > D2.best) { D2.best = n; keep(); return true; } return false; };
  function draw() {
    $('#duelN').textContent = `${D2.deck.length} / ${C.DECK}`; document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === D2.mode)); $('#modeNote').textContent = co() ? '둘이 한편이 되어 잉크를 막는다. 단계를 깰 때마다 15초 동안 강화하고, 어디까지 가는지 겨룬다.' : '상대 필통을 먼저 넘어뜨리면 이긴다. 링크를 받은 친구가 누르면 편성 시간 10초를 거쳐 바로 붙는다.'; $('#bSolo').textContent = co() ? '로봇 친구와' : '연습 상대와';
    $('#duelRec').textContent = co() ? D2.best ? `최고 ${D2.best}단계` : '' : D2.win + D2.lose + D2.draw ? `${D2.win}승 ${D2.lose}패${D2.draw ? ` ${D2.draw}무` : ''}` : '';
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
    if (unable()) return; close(); if (old) sess.set(old); const n = net = { role: 'host', mode: old?.room?.mode || old?.mode || D2.mode, id: old?.id || code(), foe: old?.foe || null, me: 0, win: [0, 0], up: true, seen: false, ready: null };
    const put = () => { if (n === net) sess.set({ ...(sess.get() || {}), role: 'host', mode: n.mode, id: n.id, foe: n.foe, room: n.room.dump() }); };
    n.link = Link.host(n.id, {
      ready(ok) { if (n !== net) return; n.ready = ok; if (n.room.state === 'wait' && !n.room.both) waiting(); },
      join: m => !n.gone && C.okDeck(m.deck) && typeof m.me === 'string' && (!n.foe || n.foe === m.me),
      up(m) { n.foe = m.me; n.seen = !!m.seen; n.room.up(1, m.deck); if (n.room.state === 'wait') { document.title = '친구가 들어왔다!'; Sfx.play('bell'); } n.go(); put(); },
      msg(m) { if (m.m === 'cmd') n.room.cmd(1, m.c); if (m.m === 'deck') n.room.deck(1, m.deck, m.set === true); if (m.m === 'again') n.room.again(1); if (m.m === 'sync') n.room.up(1); if (m.m === 'seen') { n.seen = !!m.on; n.go(); } if (m.m === 'leave') { n.gone = true; if (n.room.state === 'wait') { n.foe = null; n.gone = false; n.room.down(1); waiting(); } else n.room.leave(1); } },
      down() { n.seen = false; n.room.down(1); if (n.room.state === 'wait') waiting(); },
    });
    n.go = () => { if (n === net && n.seen && !document.hidden && n.room.state === 'wait') { document.title = title; n.room.start(); put(); } }; // 둘 다 화면을 보고 있을 때 시작한다
    n.room = Room({ mode: n.mode, saved: old?.room || null, send: (i, m) => { if (n !== net) return; if (i) n.link.send(m); else take(m); } });
    let k = 0, st = ''; n.stop = Link.beat(() => { if (n !== net) return; n.room.tick(); if (++k % 30 === 0 && n.room.state === 'play' || st !== n.room.state) { st = n.room.state; put(); } }, 33);
    n.room.up(0, old?.room ? undefined : pick()); put();
  }
  function guest(id, old) { // 손님: 링크로 들어와 방장이 받을 때까지 계속 두드린다
    if (unable()) return; close(); const n = net = { role: 'guest', mode: '', id, my: old?.my || code(), me: 1, win: [0, 0], up: false, why: '' }; sess.set({ ...(old || {}), role: 'guest', id, my: n.my }); waiting();
    n.link = Link.guest(id, {
      up() { n.up = true; n.downAt = null; n.link.send({ m: 'join', me: n.my, deck: pick(), seen: !document.hidden }); },
      msg(m) { if (n === net) take(m); }, down() { n.up = false; n.downAt = Date.now(); if (!B?.duo) waiting(); }, away(w) { if (n !== net || n.why === w) return; n.why = w; if (!B?.duo) waiting(); },
    });
  }
  document.addEventListener('visibilitychange', () => { if (!net) return; if (net.role === 'host') net.go(); else net.link.send({ m: 'seen', on: !document.hidden }); });
  /* 편성 시간: 고칠 때마다 심판에게 알리므로 시간이 다 되면 보이는 그대로 나간다 */
  const tellDeck = set => { if (net.role === 'host') net.room.deck(0, pick(), set); else net.link.send({ m: 'deck', deck: pick(), set }); };
  function choosing(m) {
    if (B?.duo) go('duel'); document.title = title; const n = net, end = performance.now() + m.left; n.set = m.set[n.me]; n.foeSet = m.set[1 - n.me]; n.asked = false; band(); tellDeck(false);
    modal(`<h2>편성 시간 <span id="pickT"></span></h2>${co() ? '<p>무한 협동: 친구와 한편이다. 서로 다른 친구를 골라 보자.</p>' : ''}<div id="pick"></div>`); drawPick(); let was = 99;
    const id = setInterval(() => { const e = $('#pickT'); if (!e || n !== net) return clearInterval(id); const s = Math.max(0, Math.ceil((end - performance.now()) / 1000)); if (s !== was) { e.textContent = s; e.className = s <= 3 ? 'hurry' : ''; if (s <= 3 && s < was) Sfx.play('tap'); was = s; } }, 100); $('#pickT').textContent = Math.ceil(m.left / 1000);
  }
  function drawPick() {
    const e = $('#pick'); if (!e) return; const off = net.set ? 'disabled' : '';
    e.innerHTML = `<div class="picks">${Object.entries(C.UNITS).map(([k, u]) => { const on = D2.deck.includes(k); return `<button class="pickU ${on ? 'in' : ''}" data-act="pickUnit" data-v="${k}" aria-pressed="${on}" ${off}>${cv(k, 40)}<span>${u.name}</span><small>${u.cost}</small></button>`; }).join('')}</div>
      <div class="pickT">${Object.entries(C.TOOLS).map(([k, x]) => `<button class="btn small" data-act="pickTool" data-v="${k}" aria-pressed="${D2.tool === k}" ${off}>${x.name}</button>`).join('')}</div>
      <p id="pickMsg" aria-live="polite">${net.set ? `${co() ? '친구' : '상대'}가 고르는 중…` : `${D2.deck.length} / ${C.DECK}${D2.deck.length < C.DECK ? ' 빈칸은 자동으로 채워진다' : ' 바꾸려면 하나를 눌러 빼자'}${net.foeSet ? `. ${co() ? '친구' : '상대'}는 준비 끝!` : ''}`}</p>
      <button class="btn hot" data-act="pickSet" ${off}>${net.set ? '준비 완료' : '준비 끝'}</button>`; paint(e);
  }
  /* 기다리는 동안에는 창으로 가리지 않고 아래 띠만 띄운다. 편성은 그대로 고칠 수 있고, 시작할 때 choosing()이 최신 편성을 심판에게 알린다 */
  function band(h, p, share) {
    const w = $('#wait'), was = w.hidden, html = h ? `<div role="status"><b>${h}</b><small>${p}</small></div><div class="acts">${share ? '<button class="btn small hot" data-act="duelShare">링크 보내기</button>' : ''}<button class="btn small" data-act="duelLeave">취소</button></div>` : '';
    if (w.dataset.h !== html) { w.innerHTML = html; w.dataset.h = html; } w.hidden = !h; $('#join').hidden = !!h; $('#duel [data-act=duelHome]').disabled = !!h; if (h && was) w.querySelector('button').focus({ preventScroll: true });
  }
  function waiting() {
    if (!net || B?.duo && screen === 'game') return; const n = net; if ($('#modal #pick, #modal .versus, #modal .sum')) closeModal();
    const bad = '연결을 준비하지 못했다. 인터넷을 확인해 보자. 계속 다시 시도한다.';
    if (n.role === 'host') return n.room.both ? band('친구가 들어왔다!', '친구가 화면을 열면 시작한다.') : band(co() ? '함께할 친구 대기 중…' : '친구 대기 중…', n.ready === false ? bad : '기다리는 동안 편성을 바꿔도 된다.', true);
    band(n.up ? '친구와 이어졌다!' : '친구에게 가는 중…', n.up ? '친구가 화면을 열면 시작한다.' : { host: '친구가 게임 화면에 없다. 돌아오면 저절로 시작한다. 초대를 취소했다면 새 링크를 받자.', blocked: '두 기기를 바로 이을 수 없다. 회사나 학교 와이파이라면 휴대폰 데이터로 바꿔 보자.', net: bad }[n.why] || '잠깐만 기다리면 시작한다.');
  }
  function take(m) {
    if (m.m === 'hello') { net.mode = m.mode || 'vs'; net.up = true; net.downAt = null; net.me = m.me; net.win = m.win; if (m.state === 'wait') { if (B?.duo) go('duel'); return waiting(); } if (m.state === 'pick') return choosing(m); begin(m); if (m.end) over(m.end); }
    if (m.m === 'f') { target = m.t; for (const c of m.c) if (c[0] >= late) cmds.push(c); if (m.h != null) hashes.set(m.t, m.h); }
    if (m.m === 'end') { net.win = m.win; over(m); }
    if (m.m === 'full') { close(); if (B?.duo) go('duel'); return note('들어갈 수 없는 방', '<p>이미 다른 사람과 붙고 있거나 끝난 방이다. 친구에게 새 링크를 받자.</p>'); }
    if (m.m === 'set') { net.foeSet = true; drawPick(); }
    if (m.m === 'on') net.foeOff = false; if (m.m === 'off') net.foeOff = true;
    if (m.m === 'again' && ended >= 1.5 && !net.asked) { const p = $('#again'); if (p) p.textContent = (co() ? '친구' : '상대') + '가 한 판 더 하자고 한다!'; }
    if (m.m === 'gone') { net.left = true; if (net.role === 'guest') net.link.close(); if (!B?.duo) { close(); note('친구가 나갔다', '<p>새 링크로 다시 만나자.</p>'); } else if (ended >= 1.5) result(); }
  }
  function begin(m) { // 처음 시작과 다시 이어 붙기 모두 여기로 온다. 이어 붙을 때는 지난 명령을 빠르게 되짚는다
    const again = B?.duo && B.seed === m.seed; if (again && ended) return; band(); closeModal(); const b = (co() ? C.newCoop : C.newVersus)(m.decks[0], m.decks[1], m.seed); b.me = m.me; b.net = true; b.seed = m.seed; cmds = m.log.slice(); target = late = m.t; hashes.clear(); net.asked = net.left = net.foeOff = false; stall = 0;
    enter(b, ''); B.openAt = performance.now() + m.wait; while (B.tick < target && !B.over) { apply(); C.step(B); } B.ev.length = 0; if (!again && m.wait > 500) intro();
  }
  function intro() { const P = B.p || B.q, s = i => P[i].deck.map(c => cv(c.id, 40)).join(''); modal(`<div class="versus"><div><b>나</b><div class="foes">${s(B.me)}</div></div><h2>${B.co ? '+' : '대'}</h2><div><b>${B.co ? '친구' : '상대'}</b><div class="foes">${s(1 - B.me)}</div></div></div><p style="text-align:center">${B.co ? '친구' : '상대'} 도구: ${C.TOOLS[P[1 - B.me].tool].name}</p>`); const b = B; setTimeout(() => { if (B === b && $('#modal .versus')) closeModal(); if (B === b && !ended) say(B.co ? `1단계 ${B.S.name}` : '시작!', 1.6); }, Math.max(0, B.openAt - performance.now())); }
  const apply = () => { while (cmds.length && cmds[0][0] <= B.tick) { const c = cmds.shift(); if (c[0] === B.tick) C.command(B, c[1], c[2]); } };
  function over(e) { B.endAt = e; }
  function finish(o, why) { B.over = o; B.why = why; B.res = B.co ? 'lose' : o === 'draw' ? 'draw' : (o === 'a') === (B.me === 0) ? 'win' : 'lose'; ended = .001; if (why === 'left' && net) net.left = net.gone = true; closeModal(); Sfx.song(null); Sfx.play(B.res === 'lose' ? 'lose' : 'win'); shake = 14; if (B.co) { B.rec = best(B.round); if (sess.get()) sess.set({ ...sess.get(), done: B.seed }); } else if (B.net && !B.saved && sess.get()?.done !== B.seed) { B.saved = 1; D2[B.res]++; keep(); sess.set({ ...sess.get(), done: B.seed }); } }

  /* ---------- 진행 ---------- */
  function run(dt) { step(dt); if (B.co && !ended) camp(); }
  function step(dt) {
    if (B.net) {
      const lag = target - B.tick; if (lag > 45) { while (target - B.tick > 6 && !B.over) { apply(); C.step(B); check(); } B.ev.length = 0; acc = 0; } // 오래 멈췄다 돌아오면 건너뛴다
      acc += dt * (lag < 2 ? .92 : lag > 7 ? 1.2 : 1);
      while (acc >= C.DT && !B.over) { if (B.tick >= target) { acc = Math.min(acc, C.DT); break; } acc -= C.DT; apply(); C.step(B); check(); events(); }
      stall = B.tick >= target && performance.now() > B.openAt + 500 ? stall + dt : 0;
      if (net?.downAt && !B.endAt && Date.now() - net.downAt > (B.co ? 60e3 : 20e3)) { over({ t: B.tick, over: B.co ? 'lose' : B.me ? 'e' : 'a', why: 'left' }); net.left = true; net.link.close(); } // 방장이 사라지면 심판도 없으므로 손님이 직접 끝낸다
      if (B.endAt && (B.tick >= B.endAt.t || B.over)) finish(B.endAt.over, B.endAt.why); return;
    }
    if (performance.now() < B.openAt) return; acc += dt;
    while (acc >= C.DT && !B.over) { acc -= C.DT; if (B.tick % 14 === 0) { const sd = B.co ? 2 : -1, c = B.rest > 0 ? Bot.grow(B, sd, botR) : Bot.think(B, sd, botR, .12); if (c >= 0) C.command(B, sd, c); } C.step(B); events(); } if (B.over) finish(B.over, B.co ? 'base' : B.a.hp > 0 && B.e.hp > 0 ? 'time' : 'base');
  }
  /* 협동의 강화 시간. 창은 전투 상태(B)만 보고 그리므로 새로고침하거나 늦게 이어져도 맞는다 */
  function camp() {
    const open = $('#grow') && !$('#modal').hidden, on = B.rest > 0 && B.rest <= C.CO.rest;
    if (B.shown !== B.round) { if (B.shown) { say(`${B.round}단계 ${B.S.name}`, 2); cam = -90; decals = []; hold = 0; Sfx.song(0); Sfx.play('page'); } B.shown = B.round; }
    if (!on) { if (open) closeModal(); return; } if (!open) { if (!$('#modal').hidden && !$('#modal .versus')) return; modal('<h2></h2><div id="grow"></div>'); B.gsig = ''; }
    const p = mine(), q = B.q[1 - B.me], sig = [p.pts, p.deck.map(c => c.lv), p.clip, p.tLv, B.box, p.ok, q.ok].join(), sec = Math.ceil(B.rest); if (B.gsec !== sec) { B.gsec = sec; $('#modal h2').innerHTML = `강화 시간 <span class="${sec <= 3 ? 'hurry' : ''}">${sec}</span>`; if (sec <= 3) Sfx.play('tap'); } if (sig === B.gsig) return; B.gsig = sig;
    const no = p.ok || p.pts < 1 ? 'disabled' : '', at = document.activeElement?.dataset?.v, next = C.coStage(B.round + 1).S, row = (c, n, l, d) => `<button class="growB" data-act="growUp" data-v="${c}" ${no}><b>${n} <small>Lv.${l}</small></b><small>${d}</small></button>`;
    $('#grow').innerHTML = `<p>강화 점수 <b class="pts">${p.pts}</b> ${p.pts ? '친구는 하나에 체력과 공격 +20%' : '다 썼다.'}</p>
      <div class="growU">${p.deck.map((c, i) => `<button class="pickU" data-act="growUp" data-v="${10 + i}" aria-label="${C.UNITS[c.id].name} 강화, 지금 ${c.lv}레벨" ${no}>${cv(c.id, 44)}<span>${C.UNITS[c.id].name}</span><small>Lv.${c.lv}</small></button>`).join('')}</div>
      <div class="growO">${row(15, '클립 자석', p.clip + 1, '클립 생산 +12%')}${row(17, '도구 손질', p.tLv + 1, C.TOOLS[p.tool].name + ' 강화')}${row(16, '튼튼한 필통', B.box + 1, '함께 쓰는 필통 +15%')}</div>
      <p><small>다음 ${B.round + 1}단계: ${next.name}${next.boss ? ' (보스!)' : ''}${q.ok ? '. 친구는 준비 끝!' : ''}</small></p><button class="btn hot" data-act="growOk" ${p.ok ? 'disabled' : ''}>${p.ok ? '친구를 기다리는 중…' : '준비 끝'}</button>`; paint($('#grow')); if (at) $(`#grow [data-v="${at}"]`)?.focus({ preventScroll: true });
  }
  const send = c => { if (!B?.co || ended) return; Sfx.play(c === 20 ? 'up' : 'tap'); if (B.net) play(c); else C.command(B, 1, c); };
  function check() { const h = hashes.get(B.tick); if (h == null) return; hashes.delete(B.tick); if (h !== C.digest(B)) { console.error('대전 계산이 방장과 어긋남', B.tick); if (net && !net.fixed) { net.fixed = true; net.link.send({ m: 'sync' }); } } }
  function press(c) {
    if (!B || ended || paused || !$('#modal').hidden) return; const p = mine(), s = seat(), ok = c < 5 ? C.canSummon(B, c, s) : c === 5 ? C.canWallet(B, s) : p.tc >= 1; if (!ok) return Sfx.play('no');
    if (!B.net) { if (!C.command(B, s, c)) return Sfx.play('no'); if (c < 5) Sfx.play('summon'); return; }
    const t = performance.now(); if (press.c === c && t - tapped < 250) return; press.c = c; tapped = t; if (c < 5) Sfx.play('summon'); play(c); // 실제 소환은 심판 박자에 맞춰 나온다
  }
  function pause(same) {
    if (ended || !$('#modal').hidden && !same) return; if (!B.net) paused = true; const t = (k, n) => `<button class="btn toggle" data-act="opt" data-v="${k}" aria-pressed="${opt[k]}"><span>${n}</span><span>${opt[k] ? '켜짐' : '꺼짐'}</span></button>`;
    modal(`<h2>${B.net ? B.co ? '협동은 멈추지 않는다' : '대전은 멈추지 않는다' : '잠깐 쉬는 중'}</h2>${t('sound', '효과음')}${t('music', '배경 가락')}${t('vib', '진동')}<div class="acts"><button class="btn" data-act="duelQuit">${B.net && !B.co ? '항복하기' : '그만두기'}</button><button class="btn hot" data-act="resume">계속하기</button></div>`, resume);
  }
  const sent = k => B.net && press.c === k && performance.now() - tapped < 1200 && mine().deck[k].cd <= 0; // 눌렀지만 아직 심판 답이 오지 않은 카드
  const clk = () => B.co ? B.round + '단계' : clock(Math.ceil((B.t < C.VS.late ? C.VS.late : C.VS.end) - B.t));
  function coachMsg() { const t = !B.net || ended ? '' : !net?.up || stall > 1.2 && !(B.co && net.foeOff) ? net?.role === 'guest' ? '친구와 연결이 끊겼다. 다시 잇는 중…' : '잠시 멈췄다…' : net.foeOff && B.co ? '친구 연결이 끊겨 멈췄다. 1분까지 기다린다.' : net.foeOff ? '상대 연결이 끊겼다. 20초 안에 안 오면 내가 이긴다.' : ''; if (t !== hint) $('#coach').textContent = hint = t; }
  function resultCo() {
    const why = { base: '필통이 넘어졌다.', quit: '친구가 그만뒀다.', left: '연결이 오래 끊겨 여기서 끝났다.' }[B.why], q = B.q;
    modal(`<h2>${B.round}단계까지 갔다!</h2><p>${why} ${B.rec ? '새 최고 기록이다!' : ''}</p><dl class="sum"><dt>깬 단계</dt><dd>${B.round - 1}개</dd><dt>내 최고 기록</dt><dd>${D2.best}단계</dd><dt>부른 친구</dt><dd>나 ${q[B.me].made}, 친구 ${q[1 - B.me].made}</dd></dl><p id="again" aria-live="polite">${net?.left && B.why === 'base' ? '친구가 방을 나갔다.' : ''}</p>
      <div class="acts"><button class="btn" data-act="duelLeave">편성으로</button>${B.net ? net?.left ? '' : '<button class="btn hot" data-act="duelAgain">한 판 더</button>' : '<button class="btn hot" data-act="duelBot">한 판 더</button>'}</div>`);
  }
  function result() {
    if (B.co) return resultCo();
    const w = B.res, a = myBase(), f = foeBase(), WY = { base: w === 'win' ? '상대 필통을 넘어뜨렸다.' : w === 'lose' ? '내 필통이 먼저 넘어졌다.' : '두 필통이 함께 넘어졌다.', time: '시간이 다 되어 남은 필통 체력으로, 같으면 더 멀리 나아간 쪽으로 정했다.', quit: w === 'win' ? '상대가 항복했다.' : '항복했다.', left: w === 'win' ? '상대가 돌아오지 않았다.' : w === 'lose' ? '연결이 오래 끊겨 졌다.' : '둘 다 연결이 끊겼다.' };
    modal(`<h2>${w === 'win' ? '이겼다!' : w === 'lose' ? '아깝게 졌다' : '비겼다'}</h2><p>${WY[B.why]}</p><dl class="sum"><dt>내 필통</dt><dd>${a.hp}</dd><dt>상대 필통</dt><dd>${f.hp}</dd><dt>부른 친구</dt><dd>나 ${mine().made}, 상대 ${B.p[1 - B.me].made}</dd>${B.net ? `<dt>이 방 전적</dt><dd>나 ${net?.win[B.me] ?? 0} : ${net?.win[1 - B.me] ?? 0} 상대</dd>` : ''}</dl><p id="again" aria-live="polite">${net?.left ? '상대가 방을 나갔다.' : ''}</p>
      <div class="acts"><button class="btn" data-act="duelLeave">편성으로</button>${B.net ? net?.left ? '' : '<button class="btn hot" data-act="duelAgain">한 판 더</button>' : '<button class="btn hot" data-act="duelBot">한 판 더</button>'}</div>`);
  }
  Object.assign(acts, {
    duelMode(v) { if (net) return; D2.mode = v; keep(); Sfx.play('tap'); draw(); }, growUp(c) { send(+c); }, growOk() { send(20); },
    duelHome() { Sfx.play('page'); go('home'); }, duelUnit(k) { const i = D2.deck.indexOf(k); if (i >= 0) D2.deck.splice(i, 1); else if (D2.deck.length < C.DECK) D2.deck.push(k); else return Sfx.play('no'); Sfx.play('tap'); keep(); draw(); $(`#duelRoster [data-v=${k}]`).focus({ preventScroll: true }); }, duelTool(k) { D2.tool = k; keep(); Sfx.play('tap'); draw(); },
    pickUnit(k) { const i = D2.deck.indexOf(k); if (i >= 0) D2.deck.splice(i, 1); else if (D2.deck.length < C.DECK) D2.deck.push(k); else { Sfx.play('no'); $('#pickMsg').textContent = '다섯이 찼다. 먼저 하나를 눌러 빼자.'; return; } Sfx.play('tap'); keep(); tellDeck(false); drawPick(); $(`#pick [data-v=${k}]`)?.focus({ preventScroll: true }); },
    pickTool(k) { D2.tool = k; Sfx.play('tap'); keep(); tellDeck(false); drawPick(); $(`#pick [data-v=${k}]`)?.focus({ preventScroll: true }); },
    pickSet() { D2.deck = pick().deck; keep(); Sfx.play('up'); net.set = true; drawPick(); tellDeck(true); },
    async duelShare(_, el) {
      if (!net) return; const url = linkOf(net.id);
      if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({ title: '필통 원정대', text: co() ? '필통 원정대, 둘이 한편으로 어디까지 갈까?' : '필통 원정대에서 한 판 붙자!', url }); } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); el = el?.isConnected ? el : $('#wait [data-act=duelShare]'); if (el) el.textContent = '링크를 복사했다'; } catch { if (net && !$('#wait').hidden) note('링크를 복사해 보내자', `<p class="link">${url}</p>`); }
    },
    duelNew() { host(); if (net && matchMedia('(pointer: coarse)').matches) acts.duelShare(); }, duelLeave() { quit(); closeModal(); go('duel'); }, duelQuit() { paused = false; if (B.co) best(B.round); if (B.net) { const lost = B.vs; quit(); if (lost) { D2.lose++; keep(); } } closeModal(); go('duel'); },
    duelBot() { closeModal(); const sd = (Math.random() * 1e9 | 0) + 1; botR = () => Math.random(); const b = (D2.mode === 'co' ? C.newCoop : C.newVersus)(pick(), Bot.deck(botR), sd); b.me = 0; b.net = false; b.openAt = performance.now() + 2800; enter(b, ''); intro(); },
    duelAgain(_, el) { if (!net || net.left) return result(); el.disabled = true; net.asked = true; $('#again').textContent = (co() ? '친구' : '상대') + '의 대답을 기다리는 중…'; if (net.role === 'host') net.room.again(0); else net.link.send({ m: 'again' }); },
  });
  setTimeout(() => { // Duel이 다 만들어진 뒤에 화면을 바꾼다
  const old = sess.get(), q = new URLSearchParams(location.search).get('duel'); if (q) history.replaceState(null, '', location.pathname);
  if (/^[a-z0-9]{12}$/.test(q || '') && q !== old?.id) { go('duel'); guest(q); } else if (old?.role === 'host') { go('duel'); host(old); } else if (old?.role === 'guest') { go('duel'); guest(old.id, old); }
  });
  addEventListener('pageshow', e => { if (e.persisted && sess.get()) location.reload(); });
  return { draw, sent, run, press, pause, clock: clk, coach: coachMsg, result, state: () => ({ target, tick: B?.tick, stall, net }) };
})();
