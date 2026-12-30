/* 화면, 입력, 저장. 규칙은 core.js, 그림은 art.js가 맡는다. */
const $ = q => document.querySelector(q), KEY = 'pencil-squad-v1', C = Core;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
function load() { // 깨졌거나 예전 형식이면 빈칸을 기본값으로 채운다
  const d = C.newSave(), v = store.get(KEY); if (!v || v.v !== 1 || !Array.isArray(v.stars)) return d;
  const r = { ...d, ...v, base: { ...d.base, ...v.base }, lv: {}, stars: d.stars.map((_, i) => Math.min(3, Math.max(0, v.stars[i] | 0))) };
  for (const k in C.UNITS) if ((v.lv || {})[k] > 0) r.lv[k] = Math.min(C.MAXLV, v.lv[k] | 0); for (const k of d.deck) r.lv[k] ??= 1;
  r.st = Math.max(0, +v.st | 0); r.deck = [...new Set(Array.isArray(v.deck) ? v.deck : [])].filter(k => r.lv[k]).slice(0, C.DECK); if (!r.deck.length) r.deck = d.deck; if (!C.TOOLS[r.tool] || !C.cleared(r, C.TOOLS[r.tool].open)) r.tool = 'rain'; return r;
}
let V = load(), opt = { sound: true, music: true, vib: true, speed: 1, ...store.get(KEY + '-opt') };
const save = () => store.set(KEY, V), saveOpt = () => { store.set(KEY + '-opt', opt); Sfx.set(opt.sound, opt.music, opt.vib); }; Sfx.set(opt.sound, opt.music, opt.vib);
const nextStage = () => { const i = V.stars.findIndex(x => !x); return i < 0 ? C.STAGES.length - 1 : i; };

/* ---------- 화면 전환과 쪽지창 ---------- */
let screen = 'home', chap = nextStage() / C.PER | 0, B = null, paused = false;
function go(n) { screen = n; for (const s of ['home', 'map', 'bag', 'duel', 'game']) $('#' + s).hidden = s !== n; $('#stage').hidden = n === 'map' || n === 'bag' || n === 'duel'; if (n === 'map') drawMap(); if (n === 'duel') Duel.draw(); if (n === 'bag') drawBag(); if (n === 'home') $('#bStart').textContent = V.plays ? '이어서 하기' : '시작하기'; if (n !== 'game') { B = null; Sfx.song(null); } resize(); }
let onClose = null, back = null;
function modal(html, close) { if ($('#modal').hidden) back = document.activeElement; const m = $('#modal section'); m.innerHTML = html; $('#modal').hidden = false; onClose = close || null; m.scrollTop = 0; m.focus(); m.querySelectorAll('canvas[data-id]').forEach(c => Art.portrait(c, c.dataset.id, +c.dataset.px || 64, { dark: c.dataset.dark })); }
function closeModal() { $('#modal').hidden = true; onClose = null; if (back?.isConnected) back.focus({ preventScroll: true }); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && onClose) { const f = onClose; closeModal(); f(); } });
document.addEventListener('pointerdown', Sfx.wake, { capture: true }); document.addEventListener('keydown', Sfx.wake, { capture: true });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.go) { Sfx.play('page'); closeModal(); go(d.go); } if (d.act) acts[d.act]?.(d.v, b);
});
const cv = (id, px = 64, dark) => `<canvas data-id="${id}" data-px="${px}"${dark ? ' data-dark="1"' : ''}></canvas>`, stars = n => `<span class="stars" aria-label="별 ${n}개"><b>${'★'.repeat(n)}</b>${'★'.repeat(3 - n)}</span>`;
const eul = w => { const n = w.charCodeAt(w.length - 1) - 0xAC00; return w + (n >= 0 && n % 28 ? '을' : '를'); }; // 받침에 맞는 조사
const clock = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`;
const paint = root => root.querySelectorAll('canvas[data-id]').forEach(c => Art.portrait(c, c.dataset.id, +c.dataset.px, { dark: c.dataset.dark, fluid: c.closest('.slot,.card') }));

/* ---------- 지도 ---------- */
function drawMap() {
  const now = nextStage(), all = V.stars.reduce((a, b) => a + b, 0), wide = innerWidth > innerHeight;
  $('#mapTitle').textContent = innerWidth > 560 ? `${C.CHAPTERS[chap].name}: ${C.CHAPTERS[chap].sub}` : C.CHAPTERS[chap].name; $('#mapStk').textContent = V.st; $('#starSum').textContent = `별 ${all} / ${C.STAGES.length * 3}`;
  $('#tabs').innerHTML = C.CHAPTERS.map((c, i) => `<button data-act="chap" data-v="${i}" aria-current="${i === chap}" ${C.canPlay(V, i * C.PER) ? '' : 'disabled'}>${c.name}</button>`).join('');
  const pos = wide ? [[10, 66], [26, 32], [42, 66], [58, 32], [74, 66], [90, 36]] : [[27, 12], [70, 24], [30, 40], [71, 54], [29, 69], [68, 85]];
  let d = `M${pos[0]}`; for (let i = 1; i < 6; i++) { const [a, b] = pos[i - 1], [x, y] = pos[i]; d += wide ? ` C${(a + x) / 2} ${b} ${(a + x) / 2} ${y} ${x} ${y}` : ` C${a} ${(b + y) / 2} ${x} ${(b + y) / 2} ${x} ${y}`; }
  $('#trail').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#6b6776" stroke-width="3" stroke-dasharray="9 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>` + pos.map(([x, y], k) => { const i = chap * C.PER + k, S = C.STAGES[i], ok = C.canPlay(V, i); return `<button class="node ${S.boss ? 'boss' : ''} ${i === now && !V.stars[i] ? 'now' : ''}" style="left:${x}%;top:${y}%" data-act="stage" data-v="${i}" ${ok ? '' : 'disabled'}><span class="n">${C.stageId(i)}</span><span class="t">${S.name}</span>${ok ? stars(V.stars[i]) : ''}</button>`; }).join('');
}
function stageSheet(i) {
  const S = C.STAGES[i], ids = [...new Set([...S.w.map(w => w[0]), ...S.hurt.map(h => h[1])])], [p2, p3] = C.par(i), R = C.stageReward(i);
  modal(`<h2>${C.stageId(i)} ${S.name}</h2><div class="foes">${ids.map(k => `<div>${cv(k, 58)}<b>${C.FOES[k].name}</b><br><small>${C.FOES[k].desc}</small></div>`).join('')}</div>
    <dl class="sum"><dt>별 1개</dt><dd>잉크병 깨기</dd><dt>별 2개, 3개</dt><dd>${clock(p2)}, ${clock(p3)} 안에</dd><dt>스티커</dt><dd class="stkv">${V.stars[i] ? Math.round(R * .45) : R}개</dd></dl>
    <div class="foes" aria-label="출전 편성">${V.deck.map(k => cv(k, 46)).join('')}</div>
    <div class="acts"><button class="btn" data-go="bag">편성 바꾸기</button><button class="btn hot" data-act="fight" data-v="${i}">출동!</button></div>`, () => { });
}

/* ---------- 필통 ---------- */
const afford = c => c != null && V.st >= c;
function drawBag() {
  $('#bagStk').textContent = V.st; $('#deckN').textContent = `${V.deck.length} / ${C.DECK}`;
  $('#deck').innerHTML = Array.from({ length: C.DECK }, (_, i) => V.deck[i] ? `<button class="slot" data-act="unit" data-v="${V.deck[i]}" aria-label="${C.UNITS[V.deck[i]].name}">${cv(V.deck[i], 90)}</button>` : '<div class="slot empty" style="display:grid;place-items:center">빈칸</div>').join('');
  $('#tools').innerHTML = Object.entries(C.TOOLS).map(([k, t]) => { const ok = C.cleared(V, t.open); return `<button class="row" data-act="tool" data-v="${k}" aria-pressed="${V.tool === k}" ${ok ? '' : 'disabled'}><div>${t.name}<small>${ok ? t.desc : C.stageId(t.open) + '을 깨면 쓸 수 있다'}</small></div></button>`; }).join('');
  $('#roster').innerHTML = Object.entries(C.UNITS).map(([k, u]) => { const l = V.lv[k], open = C.cleared(V, u.open), c = l ? C.upCost(k, l) : u.price; return `<button class="unit ${V.deck.includes(k) ? 'in' : ''} ${l ? '' : 'lock'}" data-act="unit" data-v="${k}">${afford(c) && open ? `<span class="can">${l ? '강화' : '영입'}</span>` : ''}${cv(k, 70, !l && !open)}<span>${open || l ? u.name : '???'}</span><small>${l ? `Lv ${l}` : open ? `<span class="cost">${u.price}</span>` : C.stageId(u.open) + ' 클리어'}</small></button>`; }).join('');
  $('#baseup').innerHTML = Object.entries(C.BASEUP).map(([k, b]) => { const l = V.base[k], c = C.baseCost(k, l); return `<div class="row"><div>${b.name} Lv ${l}<small>${b.desc}</small></div>${c == null ? '최고' : `<button class="btn small" data-act="base" data-v="${k}" ${afford(c) ? '' : 'disabled'}><span class="cost">${c}</span></button>`}</div>`; }).join('');
  paint($('#bag'));
}
function unitSheet(k) {
  const u = C.UNITS[k], l = V.lv[k] || 0, open = C.cleared(V, u.open); if (!open && !l) { Sfx.play('no'); return modal(`<h2>아직 못 만난 친구</h2><p>${C.stageId(u.open)} ${eul(C.STAGES[u.open].name)} 깨면 문구점에 나타난다.</p><div class="acts"><button class="btn hot" data-act="close">알겠어</button></div>`, () => { }); }
  const m = C.lvMul(l || 1), n = l && l < C.MAXLV ? C.lvMul(l + 1) : 0, st = (v, d = 0) => `${(v * m).toFixed(d)}${n ? ` <em>→ ${(v * n).toFixed(d)}</em>` : ''}`, c = l ? C.upCost(k, l) : u.price, inD = V.deck.includes(k);
  modal(`<div class="who">${cv(k, 104)}<div><h2>${u.name}</h2><small>${u.role}${l ? `, 레벨 ${l}` : ''}</small><p>${u.desc}</p></div></div>
    <dl class="sum"><dt>체력</dt><dd>${st(u.hp)}</dd><dt>${u.heal ? '회복량' : '공격력'}</dt><dd>${st(u.heal || u.atk)}</dd><dt>${u.heal ? '회복' : '공격'} 간격</dt><dd>${u.per}초</dd><dt>사거리</dt><dd>${u.range}</dd><dt>소환 비용</dt><dd>클립 ${u.cost}</dd><dt>다시 소환</dt><dd>${u.cd}초</dd></dl>
    <div class="acts">${l ? `<button class="btn" data-act="${inD ? 'out' : 'in'}" data-v="${k}" ${inD ? V.deck.length < 2 ? 'disabled' : '' : V.deck.length >= C.DECK ? 'disabled' : ''}>${inD ? '출전에서 빼기' : V.deck.length >= C.DECK ? '출전 칸이 가득 참' : '출전시키기'}</button>` : ''}${c == null ? '<button class="btn" disabled>최고 레벨</button>' : `<button class="btn hot" data-act="buy" data-v="${k}" ${afford(c) ? '' : 'disabled'}>${l ? '강화' : '영입'} <span class="cost">${c}</span></button>`}</div><div class="acts"><button class="btn small" data-act="close">닫기</button></div>`, () => { });
}
function settings(inGame) {
  const t = (k, n) => `<button class="btn toggle" data-act="opt" data-v="${k}" aria-pressed="${opt[k]}"><span>${n}</span><span>${opt[k] ? '켜짐' : '꺼짐'}</span></button>`;
  modal(`<h2>${inGame ? '잠깐 쉬는 중' : '설정'}</h2>${t('sound', '효과음')}${t('music', '배경 가락')}${t('vib', '진동')}<div class="acts">${inGame ? '<button class="btn" data-act="quit">그만두기</button><button class="btn" data-act="retry">다시 시작</button><button class="btn hot" data-act="resume">계속하기</button>' : '<button class="btn" data-act="wipe">기록 지우기</button><button class="btn hot" data-act="close">닫기</button>'}</div>`, inGame ? resume : () => { });
}
const resume = () => { paused = false; closeModal(); };
const acts = {
  chap(i) { chap = +i; Sfx.play('page'); drawMap(); }, stage(i) { Sfx.play('tap'); stageSheet(+i); }, fight(i) { closeModal(); start(+i); }, close() { Sfx.play('tap'); closeModal(); },
  unit(k) { Sfx.play('tap'); unitSheet(k); }, tool(k) { V.tool = k; save(); Sfx.play('tap'); drawBag(); },
  buy(k) { if (C.buyUnit(V, k)) { save(); Sfx.play('up'); drawBag(); unitSheet(k); } }, base(k) { if (C.buyBase(V, k)) { save(); Sfx.play('up'); drawBag(); } },
  in(k) { if (V.deck.length < C.DECK) V.deck.push(k); save(); Sfx.play('summon'); drawBag(); closeModal(); }, out(k) { if (V.deck.length > 1) V.deck = V.deck.filter(x => x !== k); save(); Sfx.play('tap'); drawBag(); closeModal(); },
  opt(k) { opt[k] = !opt[k]; saveOpt(); Sfx.play('tap'); B?.vs ? Duel.pause(1) : settings(!!B); }, resume, retry() { const i = B.stage; closeModal(); start(i); }, quit() { closeModal(); paused = false; go('map'); },
  wipe() { modal('<h2>기록을 지울까?</h2><p>별, 스티커, 친구들의 레벨이 모두 사라지고 되돌릴 수 없다.</p><div class="acts"><button class="btn" data-act="wipeYes">모두 지우기</button><button class="btn hot" data-act="close">그대로 두기</button></div>', () => { }); },
  wipeYes() { V = C.newSave(); save(); chap = 0; closeModal(); go('home'); },
};
$('#bStart').onclick = () => { Sfx.play('page'); if (!V.plays) return start(0); chap = nextStage() / C.PER | 0; go('map'); }; $('#bSet').onclick = () => { Sfx.play('tap'); settings(); };

/* ---------- 전투 화면 ---------- */
const stage = $('#stage'), g = stage.getContext('2d'), mini = $('#mini'), mg = mini.getContext('2d');
let W = 0, H = 0, D = 1, z = 1, gy = 0, cam = 0, hold = 0, acc = 0, fx = [], decals = [], shake = 0, flashA = 0, flashE = 0, ended = 0, hint = 0, lastAlarm = -9, now = 0;
function resize() {
  D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; stage.width = W * D; stage.height = H * D;
  const dock = screen === 'game' ? $('#dock').offsetHeight : 0, field = H - dock - 60; z = Math.max(.72, Math.min(1.6, Math.max(.96, W / 900), field / 185)); gy = screen === 'game' ? H - dock - Math.max(22, Math.min(150, (field - 190 * z) * .4)) : H - Math.min(120, H * .16);
  mini.width = mini.clientWidth * D; mini.height = mini.clientHeight * D; if (screen === 'map') drawMap();
}
addEventListener('resize', resize);
/* 대전에서는 내가 어느 자리든 왼쪽에서 오른쪽으로 싸우는 모습으로 뒤집어 그린다. me: 0 왼쪽, 1 오른쪽 */
const mir = () => !!B.vs && B.me === 1, vX = x => mir() ? B.L - x : x, vS = side => mir() ? -side : side, mine = () => B.vs ? B.p[B.me] : B.co ? B.q[B.me] : B, seat = () => mir() ? -1 : B.co && B.me ? 2 : 1, pal = u => !!B.co && u.side > 0 && u.by !== seat(), // pal: 협동에서 친구가 부른 병사
   myBase = () => mir() ? B.e : B.a, foeBase = () => mir() ? B.a : B.e, won = () => B.vs ? B.res === 'win' : B.over === 'win';
const front = () => { let a = -Infinity, f = Infinity; for (const u of B.units) { const x = vX(u.x); if (vS(u.side) > 0) a = Math.max(a, x); else f = Math.min(f, x); } return [a, f]; };
function start(i) { enter(C.newBattle(i, V, (Math.random() * 1e9 | 0) + 1), `${C.stageId(i)} ${C.STAGES[i].name}`); }
function enter(b, title) {
  go('game'); B = b; $('#bSpeed').hidden = !!B.duo; $('.hp.foe').classList.toggle('rival', !!B.vs); paused = false; acc = 0; fx = []; decals = []; shake = 0; ended = 0; hold = 0; hint = 0; lastAlarm = -9;
  $('#cards').innerHTML = Array.from({ length: C.DECK }, (_, k) => { const c = mine().deck[k]; return c ? `<button class="card" data-k="${k}" aria-label="${C.UNITS[c.id].name} 소환, 클립 ${C.UNITS[c.id].cost}"><kbd>${k + 1}</kbd>${cv(c.id, 58)}<i></i><span class="p">${C.UNITS[c.id].cost}</span></button>` : '<div class="card none"></div>'; }).join('');
  paint($('#cards')); cards = [...$('#cards').querySelectorAll('button')].map(b => ({ b, i: b.querySelector('i'), last: '' })); toolIcon(); $('#bSpeed').textContent = opt.speed + '배'; resize(); cam = -90; Sfx.song(0); if (title) say(title, 2.2);
}
let cards = [];
function toolIcon() { const c = $('#bTool canvas'), x = (c.width = c.height = 60, c.style.width = c.style.height = '30px', c.getContext('2d')); x.lineCap = x.lineJoin = 'round'; const tl = mine().tool; if (tl === 'rain') { Art.pencil(x, 20, 50, .7, '#ffcf33'); Art.pencil(x, 40, 57, .7, '#4d8fe0'); } else { x.lineWidth = 5; x.strokeStyle = Art.INK; x.beginPath(); if (tl === 'bell') { x.moveTo(10, 44); x.quadraticCurveTo(18, 36, 18, 24); x.quadraticCurveTo(30, 0, 42, 24); x.quadraticCurveTo(42, 36, 50, 44); x.closePath(); x.fillStyle = '#ffcf33'; x.fill(); x.stroke(); x.beginPath(); x.arc(30, 49, 5, 0, 7); x.fillStyle = Art.INK; x.fill(); } else { x.moveTo(8, 36); x.quadraticCurveTo(30, 28, 52, 34); x.stroke(); x.beginPath(); x.strokeStyle = '#e2453c'; x.moveTo(8, 48); x.quadraticCurveTo(30, 40, 52, 47); x.stroke(); } } }
const say = (t, d = 2) => fx.push({ k: 'title', t: 0, d, s: t });
const summon = k => { if (!B || paused || ended) return; if (B.duo) return Duel.press(k); if (C.summon(B, k)) Sfx.play('summon'); else Sfx.play('no'); };
$('#cards').addEventListener('click', e => { const b = e.target.closest('button'); if (b) summon(+b.dataset.k); });
const wallet = () => { if (B?.duo) return Duel.press(5); if (B && !paused && !C.wallet(B)) Sfx.play('no'); }, tool = () => { if (B?.duo) return Duel.press(6); if (B && !paused && !C.useTool(B)) Sfx.play('no'); };
$('#bWallet').onclick = wallet; $('#bTool').onclick = tool; const pause = () => { if (B?.duo) return Duel.pause(); if (B && !ended && !paused) { paused = true; settings(true); } };
$('#bPause').onclick = pause; $('#bSpeed').onclick = () => { opt.speed = opt.speed % 3 + 1; saveOpt(); $('#bSpeed').textContent = opt.speed + '배'; Sfx.play('tap'); };
document.addEventListener('visibilitychange', () => { if (document.hidden && !(B?.duo && B.net)) pause(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#modal').hidden) { if (onClose) { const f = onClose; closeModal(); f(); } } else pause(); return; }
  if (!$('#modal').hidden && e.key === 'Tab') { const f = [...$('#modal').querySelectorAll('button:not(:disabled)')]; if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
  if (!B || paused || ended || !$('#modal').hidden || e.repeat && e.key[0] !== 'A') return;
  if (e.key >= '1' && e.key <= '5') { if (mine().deck[e.key - 1]) summon(e.key - 1); } else if (e.code === 'KeyQ') wallet(); else if (e.code === 'Space') { e.preventDefault(); tool(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { cam += e.key === 'ArrowLeft' ? -70 : 70; hold = 3; }
});
let drag = null; stage.addEventListener('pointerdown', e => { if (B) { drag = { x: e.clientX, c: cam }; try { stage.setPointerCapture(e.pointerId); } catch { } } });
stage.addEventListener('pointermove', e => { if (drag) { cam = drag.c - (e.clientX - drag.x) / z; hold = 3; } }); for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => drag = null);
stage.addEventListener('wheel', e => { if (B) { cam += (e.deltaX || e.deltaY) * .6; hold = 3; } }, { passive: true });

const put = o => { if (fx.length < 160) fx.push({ t: 0, ...o }); };
function events() {
  for (const e of B.ev) {
    const u = e.u, us = u && vS(u.side), ux = u && vX(u.x);
    if (e.k === 'hit') { u.fl = .1; put({ k: 'num', d: .6, x: ux, y: -(Art.SIZE[u.id] || 60) + 6, s: e.dmg, c: us > 0 ? '#c93028' : '#2b2a33' }); put({ k: 'pow', d: .16, x: ux + us * 8, y: -26, r: 9 + Math.random() * 6 }); Sfx.play('hit'); }
    else if (e.k === 'strike') { u.st = .26; if (u.d.shot) Sfx.play('shot'); if (u.id === 'beon') { put({ k: 'beam', d: .3, x: ux + us * 34, w: us * (u.d.range - 20), y: -24 }); Sfx.play('beam'); } }
    else if (e.k === 'die') { if (B.vs && us < 0) put({ k: 'clip', d: .8, x: ux, y: -50, s: '+' + C.worth(B, u) }); if (u.side < 0 && !B.vs) { decals.push({ x: u.x, r: u.d.boss ? 60 : 17, s: u.uid * 31, c: u.id === 'coffee' ? '#7a4a25' : u.id === 'redpen' ? '#b8342c' : Art.BLOT }); if (decals.length > 40) decals.shift(); put({ k: 'clip', d: .8, x: u.x, y: -50, s: '+' + C.worth(B, u) }); for (let i = 0; i < (u.d.boss ? 26 : 7); i++) put({ k: 'bit', d: .6, x: u.x, y: -26, vx: (Math.random() - .5) * 260, vy: -90 - Math.random() * 190, r: 2 + Math.random() * 4, c: Art.BLOT }); Sfx.play('splat'); if (u.d.boss) { shake = 14; say('보스를 지웠다!', 1.8); } } else { for (let i = 0; i < 5; i++) put({ k: 'bit', d: .6, x: ux, y: -26, vx: us * (-40 - Math.random() * 120), vy: -90 - Math.random() * 120, r: 2 + Math.random() * 3, c: '#e0b36a' }); put({ k: 'ghosty', d: .7, x: ux, id: u.id, seed: u.uid, s: us }); Sfx.play('snap'); } }
    else if (e.k === 'base') { const bs = vS(e.side); if (bs > 0) { flashA = .1; if (B.t - lastAlarm > 3) { lastAlarm = B.t; Sfx.play('alarm'); } } else flashE = .1; put({ k: 'num', d: .6, x: bs > 0 ? -34 : B.L + 34, y: -84 - Math.random() * 14, s: e.dmg, c: bs > 0 ? '#c93028' : '#2b2a33' }); Sfx.play('base'); }
    else if (e.k === 'heal') put({ k: 'num', d: .7, x: ux, y: -64, s: '+' + e.h, c: '#1f7a43' });
    else if (e.k === 'land' && e.p.splash) put({ k: 'puff', d: .3, x: vX(e.p.x1), r: e.p.splash, c: e.p.k === 'glue' ? '#fff3a8' : '#ffffff' });
    else if (e.k === 'boss') { say(C.FOES[e.id].name + ' 등장!', 2.2); Sfx.play('boss'); Sfx.song(1); shake = 10; }
    else if (e.k === 'rain') { const rx = mir() ? B.L - e.x - e.w : e.x; for (let i = 0; i < 16; i++) put({ k: 'pencil', d: .5 + i * .02, x: rx - 10 + Math.random() * e.w, delay: i * .02, c: ['#ffcf33', '#4d8fe0', '#e2453c', '#3cc274'][i % 4] }); shake = 9; Sfx.play('rain'); }
    else if (e.k === 'zero') { put({ k: 'zero', d: .9, x: e.u.x - 120 }); shake = 8; Sfx.play('boss'); }
    else if (e.k === 'snap') { say(vS(e.side) > 0 ? '필통 뚜껑이 튀어 올랐다!' : '상대 필통 뚜껑이 튀어 올랐다!', 1.6); shake = 12; Sfx.play('boss'); } else if (e.k === 'late') { say('연장전! 클립도 피해도 두 배', 2.4); Sfx.play('bell'); Sfx.song(1); }
    else if (e.k === 'spawn' || e.k === 'over' && B.duo || e.k === 'wallet' && B.duo && e.by !== seat() || e.k === 'round') { } else if (e.k === 'clear') { for (const u of e.us) for (let i = 0; i < 6; i++) put({ k: 'bit', d: .7, x: u.x, y: -26, vx: (Math.random() - .5) * 260, vy: -90 - Math.random() * 190, r: 2 + Math.random() * 4, c: Art.BLOT }); say(B.round + '단계 클리어!', 1.9); shake = 14; Sfx.play('win'); } else if (e.k === 'wallet' || e.k === 'bell' || e.k === 'line' || e.k === 'seal') Sfx.play(e.k); else if (e.k === 'over') { ended = .001; Sfx.song(null); Sfx.play(B.over === 'win' ? 'win' : 'lose'); shake = 16; }
  } B.ev.length = 0;
}
function result() {
  const i = B.stage, s = B, first = !V.stars[i], r = C.settle(V, s); const saved = save(); chap = i / C.PER | 0; const more = i + 1 < C.STAGES.length, end = r.win && first && !more;
  modal(`${r.win ? `<div class="bigstars" aria-label="별 ${r.stars}개">${[0, 1, 2].map(k => `<canvas width="148" height="148" class="${k < r.stars ? 'on' : ''}" style="animation-delay:${.15 + k * .25}s"></canvas>`).join('')}</div>` : ''}<h2>${end ? '스케치북을 되찾았다!' : r.win ? '한 줄 지켜 냈다!' : '필통이 넘어졌다'}</h2>
    <p>${end ? '원정은 여기까지다. 남은 별을 모으러 돌아가 보자.' : r.win ? `${clock(s.t)}에 잉크병을 깼다.${r.stars < 3 ? ` ${clock(C.par(i)[r.stars - 1])} 안에 깨면 별이 하나 더.` : ''}` : lossTip(s)}</p>
    <dl class="sum">${r.lines.map(l => `<dt>${l[0]}</dt><dd>+${l[1]}</dd>`).join('')}<dt>가진 스티커</dt><dd><span class="cost">${V.st}</span></dd></dl>
    ${r.news.map(([t, k]) => `<div class="news">${t === 'unit' ? cv(k, 54) : ''}<div>${t === 'unit' ? `${eul(C.UNITS[k].name)} 영입할 수 있다` : `필살 도구 ${eul(C.TOOLS[k].name)} 얻었다`}<br><small>${t === 'unit' ? C.UNITS[k].desc : C.TOOLS[k].desc}</small></div></div>`).join('')}
    ${saved ? '' : '<p>이 브라우저에서는 저장이 막혀 있어 창을 닫으면 기록이 사라진다.</p>'}
    <div class="acts"><button class="btn" data-go="map">지도</button><button class="btn ${r.win ? '' : 'hot'}" data-go="bag">필통에서 강화</button>${r.win && more ? `<button class="btn hot" data-act="next" data-v="${i + 1}">다음 줄</button>` : `<button class="btn" data-act="fight" data-v="${i}">다시 하기</button>`}</div>`);
  $('#modal section').querySelectorAll('.bigstars canvas').forEach((c, k) => { Art.setBoil(k); Art.star(c.getContext('2d'), 74, 78, 58, k < r.stars ? '#ffcf33' : '#e7e3d6'); if (k < r.stars) setTimeout(() => Sfx.play('star'), 300 + k * 250); });
}
acts.next = i => { closeModal(); chap = i / C.PER | 0; go('map'); stageSheet(+i); };
function lossTip(s) { const have = new Set(B.deck.map(c => c.id)); if (s.wl <= 2) return '클립통을 일찍 늘리면 비싼 친구를 더 자주 부를 수 있다.'; if (s.stage > 5 && V.base.box + V.base.clip + V.base.tool < 3) return '필통 화면 맨 아래의 필통 손보기도 큰 힘이 된다. 클립 자석부터 올려 보자.'; if (!have.has('mal')) return '앞에서 버텨 줄 말랑이를 넣어 보자.'; if (s.S.boss) return '보스는 밀려나는 순간이 있다. 필살 도구를 아꼈다가 필통 앞에서 쓰자.'; return '스티커로 출전하는 친구를 강화하고 다시 도전하자.'; }

/* 첫 스테이지 길잡이. 상태를 보고 다음 한 마디만 고른다 */
function coach() {
  let t = ''; if (B.stage === 0 && !V.stars[0]) { if (!B.made) t = '몽당이 카드를 눌러 소환해 보자.'; else if (B.wl === 1 && B.t < 40) t = '왼쪽 클립통을 늘리면 클립이 더 빨리 모인다.'; else if (B.tc >= 1 && B.F.length) t = '연필비가 다 찼다. 적이 모였을 때 누르자.'; else if (B.made < 5) t = '말랑이가 앞에서 버티면 찰칵이가 뒤에서 쏜다.'; }
  else if (B.stage === 1 && B.t < 7 && !V.stars[1]) t = '화면을 옆으로 밀면 전장을 둘러볼 수 있다.'; if (t !== hint) $('#coach').textContent = hint = t;
}
const setT = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; if (k === 'text') e.textContent = v; else if (k === 'tr') e.style.transform = v; else e.className = v; } };
const H$ = { aI: $('.hp.ally i'), aB: $('.hp.ally b'), eI: $('.hp.foe i'), eB: $('.hp.foe b'), clk: $('#clock'), cn: $('#clipN'), cm: $('#clipMax'), wt: $('#walletT'), bw: $('#bWallet'), bt: $('#bTool'), ti: $('#bTool i'), ts: $('#bTool span') };
function hud() {
  const p = mine(), a = myBase(), en = foeBase();
  setT(H$.aI, 'tr', `scaleX(${(a.hp / a.max).toFixed(3)})`); setT(H$.aB, 'text', '' + a.hp); setT(H$.eI, 'tr', `scaleX(${(en.hp / en.max).toFixed(3)})`); setT(H$.eB, 'text', '' + en.hp); setT(H$.clk, 'text', B.duo ? Duel.clock() : clock(B.t));
  setT(H$.cn, 'text', '' + (p.clips | 0)); setT(H$.cm, 'text', '/' + C.cap(p.wl)); const w = C.walletCost(p.wl); setT(H$.wt, 'text', w == null ? '클립통 최대' : `늘리기 ${w}`); setT(H$.bw, 'cls', 'btn' + (C.canWallet(B, seat()) ? ' can' : ''));
  const ok = p.tc >= 1; setT(H$.ti, 'tr', `scaleX(${p.tc.toFixed(2)})`); setT(H$.bt, 'cls', 'btn' + (ok ? ' can' : '')); setT(H$.ts, 'text', C.TOOLS[p.tool].name);
  cards.forEach(({ b, i }, k) => { const c = p.deck[k], u = C.UNITS[c.id], full = B.duo && C.full(B, k, seat()); setT(i, 'tr', `scaleY(${(c.cd / u.cd).toFixed(2)})`); setT(b, 'cls', 'card' + (full ? ' poor full' : p.clips < u.cost ? ' poor' : c.cd <= 0 ? ' ready' : '') + (c.seal > 0 ? ' seal' : '') + (B.duo && Duel.sent(k) ? ' sent' : '')); }); if (B.duo) Duel.coach(); else coach();
}
function drawMini() {
  const w = mini.width, h = mini.height, X = x => 8 * D + (x / B.L) * (w - 16 * D); mg.clearRect(0, 0, w, h); mg.lineCap = 'round'; mg.strokeStyle = '#8f8a96'; mg.lineWidth = 2 * D; mg.beginPath(); mg.moveTo(X(0), h / 2); mg.lineTo(X(B.L), h / 2); mg.stroke();
  mg.strokeStyle = Art.INK; mg.lineWidth = 1.5 * D; const a = Math.max(0, cam), b = Math.min(B.L, cam + W / z); mg.strokeRect(X(a) - 3 * D, 2 * D, X(b) - X(a) + 6 * D, h - 4 * D);
  for (const u of B.units) { mg.beginPath(); mg.arc(X(vX(u.x)), h / 2, (u.d.boss ? 6 : 3.2) * D, 0, 7); mg.fillStyle = pal(u) ? '#3b7fd0' : vS(u.side) > 0 ? '#2f9e5b' : u.d.boss || B.vs ? '#e2453c' : Art.BLOT; mg.fill(); }
}
function text(s, x, y, px, col, outline = '#fdfaf0') { g.font = `700 ${px}px Gaegu,"Malgun Gothic",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * .22; g.strokeStyle = outline; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }
function drawFx(f, front) {
  const q = f.t / f.d, x = f.x; if (front !== (f.k !== 'puff')) return;
  if (f.k === 'num' || f.k === 'clip') { g.globalAlpha = Math.min(1, 2.4 - q * 2.4); text(f.s, x, f.y - q * 26, f.k === 'clip' ? 17 : 16, f.k === 'clip' ? '#9a5b00' : f.c); }
  if (f.k === 'pow') { g.globalAlpha = 1 - q; Art.star(g, x, f.y, f.r * (1 + q), '#fff3a8', x); }
  if (f.k === 'bit') { g.beginPath(); g.arc(x + f.vx * f.t, Math.min(0, f.y + f.vy * f.t + 420 * f.t * f.t), f.r, 0, 7); g.fillStyle = f.c; g.fill(); }
  if (f.k === 'beam') { g.globalAlpha = (1 - q) * .75; g.fillStyle = '#e7ff3a'; g.fillRect(x, f.y - 8, f.w, 16); g.fillStyle = '#fff'; g.fillRect(x, f.y - 2, f.w, 4); }
  if (f.k === 'puff') { g.globalAlpha = 1 - q; g.beginPath(); g.ellipse(x, -4, f.r * (.6 + q * .4), 13, 0, 0, 7); g.fillStyle = f.c; g.fill(); g.strokeStyle = Art.INK; g.lineWidth = 1.6; g.stroke(); }
  if (f.k === 'ghosty') { g.globalAlpha = 1 - q; g.save(); g.translate(x - q * 26 * f.s, -q * 30); g.scale(f.s, 1); g.rotate(-q * 1.2); Art.actor(g, f.id, { m: 2, seed: f.seed, rival: f.s < 0 }); g.restore(); }
  if (f.k === 'pencil' && f.t > f.delay) { const p = Math.min(1, (f.t - f.delay) / .22); g.globalAlpha = Math.min(1, (f.d - f.t) * 6); Art.pencil(g, x + (1 - p) * -90, -(1 - p) * 420, 1, f.c); }
  if (f.k === 'zero') { g.globalAlpha = 1 - q; text('0점!', x, -90, 64 + q * 20, '#e2453c'); } g.globalAlpha = 1;
}
function render(dt, alpha) {
  g.setTransform(D, 0, 0, D, 0, 0); const boil = (now * 6 | 0) % 3;
  if (!B) return renderHome(boil);
  const ch = B.vs ? 1 : B.stage / C.PER | 0, view = W / z, lo = -110, hi = B.L + 110 - view; hold = Math.max(0, hold - dt);
  if (!hold && !drag) { const fr = front(), a = Math.max(0, fr[0]), f = fr[1], foc = ended ? (won() ? B.L : 0) : f < 230 ? f : a > 0 ? Math.min(a + view * .16, f < a + view ? (a + f) / 2 : a + view * .16) : 60, to = foc - view * .5; cam += (Math.max(lo, Math.min(Math.max(lo, hi), to)) - cam) * Math.min(1, dt * 3); }
  cam = hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, cam)); shake = Math.max(0, shake - dt * 30); const sh = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : shake;
  Art.paper(g, ch, W, H, cam, z, gy, B.L); g.save(); g.translate(-cam * z + Math.sin(now * 70) * sh * .5, gy + Math.cos(now * 57) * sh * .5); g.scale(z, z);
  for (const d of decals) Art.splat(g, d.x, 6 + d.s % 16, d.r, d.s, d.c);
  const rl = B.vs ? B.p[1 - B.me].rally > 0 : false; const ml = C.pow(B, vS(1)).rally > 0; if (ml || rl) { g.globalAlpha = .55; g.fillStyle = ml ? '#ffe14d' : '#ffb3aa'; g.fillRect(-60, 4, B.L + 60, 13); g.globalAlpha = 1; }
  const mb = myBase(), fb = foeBase(); Art.base(g, 1, mb.hp / mb.max, now, flashA > 0); g.save(); g.translate(B.L + 40, 0); if (B.vs) { g.scale(-1, 1); Art.base(g, 1, fb.hp / fb.max, now, flashE > 0, true); } else Art.base(g, -1, fb.hp / fb.max, now, flashE > 0); g.restore();
  for (const f of fx) if (f.x != null) drawFx(f, false);
  const list = B.units.slice().sort((a, b) => (b.d.boss || 0) - (a.d.boss || 0) || a.y - b.y);
  for (const u of list) {
    const x = vX(u.px + (u.x - u.px) * alpha), y = u.y * 15 - 3, us = vS(u.side), rival = B.vs && us < 0, frozen = C.pow(B, -u.side).freeze > 0; if (u.moving && !paused && !frozen) u.an = (u.an || u.uid) + dt * opt.speed * (4 + u.d.spd * .09); u.fl = Math.max(0, (u.fl || 0) - dt); u.st = Math.max(0, (u.st || 0) - dt * opt.speed);
    if (x < cam - 90 || x > cam + view + 90) continue; g.save(); g.translate(x, y); g.fillStyle = pal(u) ? 'rgba(59,127,208,.5)' : B.co && us > 0 ? 'rgba(47,158,91,.4)' : B.vs ? rival ? 'rgba(226,69,60,.4)' : 'rgba(47,158,91,.4)' : 'rgba(40,40,60,.13)'; g.beginPath(); g.ellipse(0, 1, u.d.boss ? 52 : 18, u.d.boss ? 8 : 4, 0, 0, 7); g.fill();
    const hop = u.kbT > 0 ? Math.sin(u.kbT / .35 * Math.PI) * (u.d.boss ? 8 : 20) : 0; g.save(); g.translate(0, -hop); if (u.kbT > 0) g.rotate(-us * .22); if (u.age < .25) g.scale(.6 + u.age * 1.6, .6 + u.age * 1.6);
    if (rival) g.scale(-1, 1); Art.actor(g, u.id, { rival, a: u.an || u.uid, k: u.wind > 0 ? -(1 - u.wind / .3) : u.st > 0 ? u.st / .26 : 0, m: u.kbT > 0 || frozen ? 2 : u.wind > 0 || u.st > 0 ? 1 : 0, t: frozen ? 0 : now + u.uid, boil: frozen ? 0 : (boil + u.uid) % 3, seed: u.uid, flash: u.fl > .04, air: !u.moving }); g.restore();
    const top = -(Art.SIZE[u.id] || 62) - 8; if (u.hp < u.max) { const w = u.d.boss ? 90 : 32; g.fillStyle = Art.INK; g.fillRect(-w / 2 - 1.5, top - 1.5, w + 3, 7); g.fillStyle = '#fff'; g.fillRect(-w / 2, top, w, 4); g.fillStyle = us > 0 ? '#3cc274' : '#e2453c'; g.fillRect(-w / 2, top, w * Math.max(0, u.hp / u.max), 4); }
    if (u.slow > 0) { g.fillStyle = '#fff3a8'; g.strokeStyle = Art.INK; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -2, 18, 6, 0, 0, 7); g.fill(); g.stroke(); } if (frozen) text('쉬는 중', 0, top - 10, 15, '#1d5fae'); g.restore();
  }
  for (const p of B.shots) { const q = Math.min(1, (p.t + alpha * C.DT) / p.d), lob = p.splash ? 70 : 14, x0 = vX(p.x0), x1 = vX(p.x1), x = x0 + (x1 - x0) * q; Art.shot(g, p.k, x, -26 - Math.sin(q * Math.PI) * lob, p.k === 'staple' ? now * 14 : Math.atan2(-Math.cos(q * 3.14) * lob * 3, x1 - x0), boil); }
  for (const f of fx) if (f.x != null) drawFx(f, true); g.restore();
  if (B.vs ? B.p.some(p => p.freeze > 0) : B.freeze > 0) { g.fillStyle = 'rgba(120,180,240,.12)'; g.fillRect(0, 0, W, H); }
  for (const f of fx) if (f.k === 'title') { const q = f.t / f.d; g.globalAlpha = Math.min(1, q * 8, (1 - q) * 5); text(f.s, W / 2, Math.max(150, gy - 215 * z), Math.min(46, W / 9), Art.INK); g.globalAlpha = 1; } drawMini();
}
const PARADE = ['mong', 'mal', 'chal', 'pin', 'ja', 'dol', 'ssak', 'man'];
function renderHome(boil) {
  if (screen !== 'home') return; const s = Math.max(.9, Math.min(1.5, W / 700)); Art.paper(g, 0, W, H, 0, s, gy, W / s + 200); const span = W / s + 700, x0 = now * 34;
  g.save(); g.translate(0, gy); g.scale(s, s); ['drop', 'run', 'crum'].forEach((id, i) => { const x = ((x0 * 1.02 + 560 + i * 70) % span) - 90; g.save(); g.translate(x, 0); g.scale(-1, 1); Art.actor(g, id, { a: now * 9 + i, t: now, boil: (boil + i) % 3, seed: i, m: 2 }); g.restore(); });
  PARADE.forEach((id, i) => { const x = ((x0 + 490 - i * 66) % span + span) % span - 90; g.save(); g.translate(x, 0); Art.actor(g, id, { a: now * 7 + i * 1.3, t: now, boil: (boil + i) % 3, seed: i, m: 0 }); g.restore(); }); g.restore();
}
let prev = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (ms - prev) / 1000 || 0); prev = ms; now += paused ? 0 : dt; tick(paused ? 0 : dt);
}
function tick(dt) {
  if (B && dt) {
    flashA -= dt; flashE -= dt; for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < f.d);
    if (!ended && B.duo) Duel.run(dt); else if (!ended) { acc += dt * opt.speed; while (acc >= C.DT && !ended) { acc -= C.DT; C.step(B); events(); } } else { const was = ended; ended += dt; if (was < 1.5 && ended >= 1.5) B.duo ? Duel.result() : result(); }
    if (B) hud();
  } render(dt, ended ? 1 : Math.min(1, acc / C.DT));
}
document.fonts?.ready.then(() => { if (screen === 'home') resize(); }); go('home'); requestAnimationFrame(frame);
