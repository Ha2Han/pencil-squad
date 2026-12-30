/* 필통 원정대 규칙 엔진. 화면을 모르며 브라우저와 Node 봇이 함께 쓴다.
   수치 조정은 거의 다 아래 표에서 끝난다. */
const Core = (() => {
  const DT = 1 / 30;

  /* 아군. per=공격 간격(초), kb=체력이 닳는 동안 밀려나는 횟수, open=몇 번째 스테이지를 깨야 영입 가능한지(0부터, -1은 처음부터) */
  const UNITS = {
    mong: { name: '몽당이', role: '근접', cost: 50, cd: 2.2, hp: 95, atk: 12, per: 1, range: 32, spd: 54, kb: 2, open: -1, price: 0, desc: '값싸고 빨리 나오는 몽당연필. 줄이 비지 않게 계속 보낸다.' },
    mal: { name: '말랑이', role: '방패', cost: 90, cd: 6, hp: 430, atk: 7, per: 1.5, range: 30, spd: 36, kb: 1, open: -1, price: 0, desc: '온몸으로 버티는 지우개. 뒤에 선 친구들을 지킨다.' },
    chal: { name: '찰칵이', role: '원거리', cost: 120, cd: 4.5, hp: 95, atk: 27, per: 1.6, range: 175, spd: 38, kb: 2, shot: 'staple', open: -1, price: 0, desc: '멀리서 심을 쏘는 스테이플러. 앞을 막아 줄 친구가 필요하다.' },
    pin: { name: '압정콩', role: '돌격', cost: 70, cd: 4, hp: 85, atk: 17, per: .9, range: 30, spd: 108, kb: 1, first: 4, open: 0, price: 40, desc: '가장 빠른 압정. 첫 공격이 네 배로 아프다.' },
    ja: { name: '자대장', role: '범위', cost: 180, cd: 8, hp: 270, atk: 32, per: 1.8, range: 74, spd: 36, kb: 2, area: 1, open: 2, price: 70, desc: '긴 자를 휘둘러 앞에 뭉친 적을 한꺼번에 친다.' },
    pul: { name: '딱풀이', role: '방해', cost: 140, cd: 7, hp: 170, atk: 16, per: 1.7, range: 145, spd: 38, kb: 2, shot: 'glue', splash: 45, slow: 2.6, open: 4, price: 110, desc: '풀을 던져 적의 걸음과 공격을 늦춘다.' },
    dol: { name: '돌돌이', role: '회복', cost: 160, cd: 9, hp: 180, atk: 0, heal: 44, per: 1.6, range: 135, spd: 38, kb: 2, open: 6, price: 160, desc: '테이프로 다친 친구를 붙여 준다. 공격은 하지 못한다.' },
    ssak: { name: '싹둑이', role: '강습', cost: 240, cd: 9, hp: 430, atk: 96, per: 1.15, range: 38, spd: 50, kb: 3, open: 8, price: 240, desc: '한 명을 확실하게 자르는 가위. 튼튼한 적에게 강하다.' },
    beon: { name: '번쩍이', role: '관통', cost: 300, cd: 12, hp: 180, atk: 54, per: 2.5, range: 225, spd: 34, kb: 2, area: 1, open: 10, price: 340, desc: '형광 빛줄기로 줄에 선 적을 모두 꿰뚫는다.' },
    man: { name: '만년필 경', role: '정예', cost: 600, cd: 32, hp: 2000, atk: 235, per: 1.6, range: 66, spd: 42, kb: 2, area: 1, open: 13, price: 520, desc: '비싸지만 혼자 전선을 뒤집는 기사.' },
  };
  /* 적. most=동시에 나올 수 있는 최대 수 */
  const FOES = {
    drop: { name: '잉크방울', hp: 85, atk: 12, per: 1.1, range: 28, spd: 40, kb: 2, gold: 12, desc: '가장 흔한 얼룩' },
    run: { name: '번짐이', hp: 60, atk: 10, per: .7, range: 28, spd: 92, kb: 1, gold: 12, desc: '빠르게 파고든다' },
    crum: { name: '구김이', hp: 470, atk: 14, per: 1.6, range: 30, spd: 27, kb: 1, gold: 34, most: 6, desc: '오래 버틴다' },
    spit: { name: '먹총이', hp: 105, atk: 20, per: 2, range: 165, spd: 34, kb: 2, gold: 22, most: 5, shot: 'ink', desc: '멀리서 먹물을 쏜다' },
    snake: { name: '낙서뱀', hp: 290, atk: 23, per: 1.8, range: 58, spd: 42, kb: 2, gold: 36, most: 5, area: 1, desc: '여럿을 함께 친다' },
    coffee: { name: '커피링', hp: 560, atk: 22, per: 1.6, range: 34, spd: 32, kb: 2, gold: 48, most: 2, aura: 1, desc: '주변 적의 공격을 빠르게 한다' },
    ghost: { name: '수정액 유령', hp: 200, atk: 34, per: 3.2, range: 178, spd: 30, kb: 2, gold: 46, most: 3, shot: 'white', splash: 42, desc: '멀리서 넓게 덮어 버린다' },
    blot: { name: '왕얼룩', boss: 1, hp: 1900, atk: 44, per: 2.2, range: 72, spd: 22, kb: 4, gold: 150, area: 1, desc: '밀려날 때마다 잉크방울을 흘린다' },
    redpen: { name: '빨간펜 대왕', boss: 1, hp: 2100, atk: 36, per: 2.6, range: 165, spd: 20, kb: 4, gold: 200, area: 1, desc: '주기적으로 빵점을 매겨 모두를 밀쳐 낸다' },
    octo: { name: '먹물문어', boss: 1, hp: 4800, atk: 46, per: 2, range: 125, spd: 18, kb: 5, gold: 300, area: 1, desc: '먹물로 소환 카드를 덮는다' },
  };
  const TOOLS = {
    rain: { name: '연필비', cd: 28, open: -1, desc: '맨 앞의 적 무리에 연필을 쏟아 피해를 주고 밀쳐 낸다.' },
    bell: { name: '쉬는 시간 종', cd: 32, open: 5, desc: '종이 울리는 동안 모든 적이 멈춘다.' },
    line: { name: '밑줄 쫙', cd: 27, open: 8, desc: '잠시 모든 아군이 더 빠르고 세게 싸운다.' },
  };
  const BASEUP = {
    box: { name: '튼튼한 필통', max: 8, base: 30, desc: '필통 체력 +20%' },
    clip: { name: '클립 자석', max: 8, base: 45, desc: '클립 생산 +5%' },
    tool: { name: '도구 손질', max: 8, base: 40, desc: '필살 도구 충전 +5%, 효과 +20%' },
  };
  const CHAPTERS = [
    { name: '국어 공책', sub: '줄 사이로 스며든 얼룩' },
    { name: '수학 공책', sub: '정답을 지우는 붉은 펜' },
    { name: '스케치북', sub: '그림을 삼킨 먹물 바다' },
  ];
  /* 무리: [적, 첫 등장(초), 마릿수, 간격, 반복 주기(0=한 번)].
     hurt: 잉크병 체력이 이 비율 아래로 처음 떨어질 때 나오는 무리. */
  const STAGES = [
    { name: '첫 줄', len: 820, hp: 420, m: .9, w: [['drop', 5, 1, 0, 7]], hurt: [[.5, 'drop', 2]] },
    { name: '번지는 글씨', len: 860, hp: 560, m: 1, w: [['drop', 4, 1, 0, 7], ['run', 18, 2, 1, 20]], hurt: [[.5, 'run', 2]] },
    { name: '구겨진 쪽지', len: 900, hp: 800, m: 1.05, w: [['drop', 4, 2, 1.5, 11], ['crum', 22, 1, 0, 34]], hurt: [[.5, 'crum', 1]] },
    { name: '먹총 받아쓰기', len: 940, hp: 950, m: 1.12, w: [['drop', 4, 2, 1.2, 10], ['spit', 16, 1, 0, 17], ['run', 34, 2, .8, 26]], hurt: [[.5, 'spit', 2]] },
    { name: '받침 무너진 날', len: 980, hp: 1150, m: 1.2, w: [['drop', 3, 3, 1, 11], ['crum', 12, 1, 0, 22], ['spit', 24, 1, 0, 16]], hurt: [[.6, 'crum', 2]] },
    { name: '왕얼룩', len: 1000, hp: 1500, m: 1.2, boss: 'blot', w: [['drop', 3, 2, 1, 10], ['run', 20, 2, .7, 24], ['crum', 12, 1, 0, 30], ['blot', 36, 1, 0, 0], ['spit', 30, 1, 0, 22]], hurt: [[.7, 'blot', 1]] },

    { name: '삐뚤어진 좌표', len: 1000, hp: 1300, m: 1.32, w: [['drop', 3, 2, 1, 9], ['snake', 16, 1, 0, 22], ['run', 28, 3, .6, 24]], hurt: [[.5, 'snake', 2]] },
    { name: '곱하기 행렬', len: 1040, hp: 1450, m: 1.42, w: [['drop', 3, 4, .7, 12], ['crum', 14, 1, 0, 24], ['spit', 22, 2, 1, 22]], hurt: [[.5, 'drop', 6]] },
    { name: '밤샘 커피', len: 1060, hp: 1600, m: 1.5, w: [['drop', 3, 3, .8, 11], ['coffee', 18, 1, 0, 34], ['snake', 26, 1, 0, 30]], hurt: [[.5, 'coffee', 1]] },
    { name: '분수의 벽', len: 1100, hp: 1800, m: 1.6, w: [['crum', 4, 2, 2, 24], ['spit', 12, 2, 1, 17], ['run', 30, 4, .5, 25]], hurt: [[.6, 'crum', 3]] },
    { name: '지워진 정답', len: 1120, hp: 1950, m: 1.7, w: [['drop', 3, 3, .8, 11], ['ghost', 20, 1, 0, 26], ['crum', 14, 1, 0, 26], ['run', 40, 3, .6, 28]], hurt: [[.5, 'ghost', 2]] },
    { name: '빨간펜 대왕', len: 1150, hp: 2100, m: 1.72, boss: 'redpen', w: [['drop', 3, 3, .8, 12], ['snake', 18, 1, 0, 28], ['spit', 26, 1, 0, 24], ['redpen', 48, 1, 0, 0]], hurt: [[.7, 'redpen', 1]] },

    { name: '젖은 도화지', len: 1150, hp: 2500, m: 2, w: [['run', 6, 3, .5, 15], ['snake', 14, 1, 0, 20], ['crum', 24, 1, 0, 24]], hurt: [[.5, 'snake', 3]] },
    { name: '하얀 안개', len: 1180, hp: 2700, m: 2.12, w: [['drop', 3, 4, .7, 13], ['ghost', 16, 1, 0, 24], ['snake', 24, 1, 0, 24]], hurt: [[.5, 'ghost', 3]] },
    { name: '엎지른 커피', len: 1200, hp: 2900, m: 2.24, w: [['drop', 3, 4, .6, 12], ['coffee', 20, 1, 0, 32], ['spit', 14, 2, .8, 24], ['crum', 32, 1, 0, 24]], hurt: [[.6, 'coffee', 2]] },
    { name: '검은 소나기', len: 1220, hp: 3100, m: 2.36, w: [['run', 6, 4, .4, 16], ['spit', 14, 2, .8, 20], ['ghost', 26, 1, 0, 26], ['snake', 34, 2, 1, 30]], hurt: [[.6, 'run', 8]] },
    { name: '소용돌이 낙서', len: 1250, hp: 3300, m: 2.42, w: [['drop', 3, 3, .8, 13], ['snake', 9, 1, 0, 23], ['crum', 18, 1, 0, 28], ['coffee', 32, 1, 0, 36], ['ghost', 40, 1, 0, 30]], hurt: [[.6, 'snake', 3]] },
    { name: '먹물문어', len: 1280, hp: 4000, m: 2.7, boss: 'octo', w: [['drop', 3, 4, .6, 12], ['snake', 14, 1, 0, 23], ['ghost', 28, 1, 0, 28], ['run', 36, 4, .5, 26], ['octo', 55, 1, 0, 0]], hurt: [[.7, 'octo', 1]] },
  ];
  const PER = 6, DECK = 5, MAXLV = 10, WMAX = 7, CAP = 24;
  const stageId = i => `${(i / PER | 0) + 1}-${i % PER + 1}`;

  /* ---------- 진행 상황 ---------- */
  const newSave = () => ({ v: 1, st: 0, stars: STAGES.map(() => 0), lv: { mong: 1, mal: 1, chal: 1 }, base: { box: 0, clip: 0, tool: 0 }, deck: ['mong', 'mal', 'chal'], tool: 'rain', plays: 0 });
  const cleared = (v, i) => i < 0 || v.stars[i] > 0;
  const canPlay = (v, i) => i === 0 || cleared(v, i - 1);
  const lvMul = l => 1 + .15 * (l - 1);
  const upCost = (id, l) => l >= MAXLV ? null : Math.round((16 + UNITS[id].cost * .09) * 1.36 ** (l - 1));
  const baseCost = (id, l) => l >= BASEUP[id].max ? null : Math.round(BASEUP[id].base * 1.45 ** l);
  function buyUnit(v, id) { // 영입 또는 강화
    const l = v.lv[id] || 0, c = l ? upCost(id, l) : UNITS[id].price;
    if (c == null || v.st < c || (!l && !cleared(v, UNITS[id].open))) return false;
    v.st -= c; v.lv[id] = l + 1; if (!l && v.deck.length < DECK) v.deck.push(id); return true;
  }
  function buyBase(v, id) { const c = baseCost(id, v.base[id]); if (c == null || v.st < c) return false; v.st -= c; v.base[id]++; return true; }
  const stageReward = i => 45 + 15 * i + (STAGES[i].boss ? 60 : 0);
  const par = i => { const b = (STAGES[i].boss ? 25 : 0) + 75 + i * 7; return [Math.round(b * 1.35 / 5) * 5, Math.round(b / 5) * 5]; }; // 별 2개, 3개 기준 시간(초)
  /* 전투 결과를 저장 데이터에 반영하고 화면에 보여 줄 내역을 돌려준다 */
  function settle(v, s) {
    const i = s.stage, R = stageReward(i), r = { win: s.over === 'win', stars: 0, lines: [], news: [] };
    v.plays++;
    if (r.win) {
      r.stars = 1 + par(i).filter(p => s.t <= p).length;
      const was = v.stars[i];
      if (!was) { r.lines.push(['첫 승리', R]); for (const k in UNITS) if (UNITS[k].open === i) r.news.push(['unit', k]); for (const k in TOOLS) if (TOOLS[k].open === i) r.news.push(['tool', k]); }
      else r.lines.push(['다시 승리', Math.round(R * .45)]);
      if (r.stars > was) { r.lines.push([`새 별 ${r.stars - was}개`, Math.round(R * .2) * (r.stars - was)]); v.stars[i] = r.stars; }
    } else r.lines.push(['분투상', Math.round(R * (.2 + .3 * (1 - s.e.hp / s.e.max)))]);
    r.total = r.lines.reduce((a, l) => a + l[1], 0); v.st += r.total; return r;
  }

  /* ---------- 전투 ---------- */
  const rate = (s, l = s.wl) => (9 + 5 * (l - 1)) * s.rateMul;
  const cap = l => 200 + 120 * (l - 1);
  const walletCost = l => l >= WMAX ? null : 50 + 50 * (l - 1);
  function newBattle(stage, v, seed = 1) {
    const S = STAGES[stage], hp = Math.round(900 * (1 + .2 * v.base.box));
    return {
      stage, S, L: S.len, t: 0, tick: 0, rnd: seed >>> 0 || 1, uid: 0, over: null, ev: [],
      clips: 60, wl: 1, rateMul: 1 + .05 * v.base.clip,
      a: { hp, max: hp }, e: { hp: S.hp, max: S.hp }, units: [], A: [], F: [], shots: [], // A, F는 진영별 목록(빠른 탐색용)
      deck: v.deck.map(id => ({ id, lv: v.lv[id], cd: 0, seal: 0 })),
      tool: v.tool, tc: .35, tLv: v.base.tool, rally: 0, freeze: 0,
      w: S.w.map(w => ({ next: w[1], left: w[2], w })), hurt: S.hurt.map(h => ({ h, done: 0 })), bossOut: 0, made: 0, kills: 0,
    };
  }
  /* 1:1 대전. 양쪽이 같은 친구, 같은 레벨로 붙는다. 진영별 살림은 s.p[0](왼쪽), s.p[1](오른쪽)에 있다.
     over는 'a'(왼쪽 승), 'e'(오른쪽 승), 'draw' */
  const VS = { len: 860, hp: 1800, lv: 1, clips: 100, kill: .1, late: 180, end: 270, snap: [.7, .35], snapClips: 250, rain: .75, bell: 1.6, same: 4 };
  /* 대전에서만 바뀌는 수치. 스테이지용 표는 그대로 둔다 */
  const DUEL = Object.fromEntries(Object.entries({
    mong: { hp: 112, atk: 14 }, mal: { hp: 372 }, chal: { atk: 39, hp: 112 }, pin: { hp: 104, atk: 19.2 }, ja: { hp: 320, atk: 38 }, pul: {}, dol: { hp: 220, heal: 56 }, ssak: { hp: 400 }, beon: { atk: 41, hp: 155 }, man: { hp: 1620 },
  }).map(([k, v]) => [k, { ...UNITS[k], ...v }]));
  /* 필통이 70%, 35% 아래로 처음 떨어지면 뚜껑이 튀어 올라 앞의 적을 밀쳐 내고 클립을 조금 준다. 한 번 밀렸다고 끝나지 않게 한다 */
  function snap(s, side) {
    const b = side > 0 ? s.a : s.e, p = own(s, side); b.n ??= 0;
    while (b.hp > 0 && b.n < VS.snap.length && b.hp < b.max * VS.snap[b.n]) { b.n++; p.clips = Math.min(cap(p.wl), p.clips + VS.snapClips); s.ev.push({ k: 'snap', side }); for (const u of mob(s, -side)) if (u.hp > 0 && (side > 0 ? u.x : s.L - u.x) < 340) { push(u, 190); u.slow = Math.max(u.slow, 2); } }
  }
  const purse = d => ({ clips: VS.clips, wl: 1, rateMul: 1, deck: d.deck.map(id => ({ id, lv: VS.lv, cd: 0, seal: 0 })), tool: d.tool, tc: .35, tLv: 0, rally: 0, freeze: 0, made: 0, kills: 0 });
  function okDeck(d) { return !!d && Array.isArray(d.deck) && d.deck.length === DECK && new Set(d.deck).size === DECK && d.deck.every(k => typeof k === 'string' && Object.hasOwn(UNITS, k)) && typeof d.tool === 'string' && Object.hasOwn(TOOLS, d.tool); }
  function newVersus(a, b, seed = 1) {
    return { vs: 1, duo: 1, stage: -1, S: { name: '1:1 대전' }, L: VS.len, t: 0, tick: 0, rnd: seed >>> 0 || 1, uid: 0, over: null, ev: [], a: { hp: VS.hp, max: VS.hp }, e: { hp: VS.hp, max: VS.hp }, units: [], A: [], F: [], shots: [], w: [], hurt: [], p: [purse(a), purse(b)] };
  }
  /* 무한 협동. 두 사람이 모두 왼쪽에 서고 살림은 s.q[0], s.q[1]에 따로 있다. 명령의 자리 번호는 1(방장)과 2(손님).
     잉크병을 깨면 REST초 강화 시간이 오고 다음 단계로 넘어간다. 강화 시간도 규칙 안에서 흐르므로 명령만 되짚으면 똑같이 재현된다 */
  const CO = { hp: 1500, len: 1040, clips: 150, m: .95, gm: 1.2, foe: 900, gf: 1.15, pace: .72, kill: .7, lv: .2, clip: .12, box: .15, heal: .3, rest: 15, lead: 2, pts: 3, bossPts: 5, most: 14, late: 100 };
  const times = (x, n) => { let r = 1; while (n-- > 0) r *= x; return r; }; // 거듭제곱(**)은 브라우저마다 끝자리가 달라 두 화면이 어긋날 수 있다
  const coStage = n => { const i = n <= STAGES.length ? n - 1 : PER + (n - 1 - STAGES.length) % (STAGES.length - PER), T = STAGES[i]; return { i, S: { ...T, len: CO.len, m: CO.m * times(CO.gm, n - 1), hp: Math.round(CO.foe * times(CO.gf, n - 1) / 10) * 10, w: T.w.map(w => [w[0], w[1], w[2], w[3], w[4] * CO.pace]) } }; };
  function newCoop(a, b, seed = 1) {
    const s = { co: 1, duo: 1, round: 0, rest: 0, box: 0, L: CO.len, t: 0, tick: 0, rnd: seed >>> 0 || 1, uid: 0, over: null, ev: [], a: { hp: CO.hp, max: CO.hp }, e: null, units: [], A: [], F: [], shots: [], rally: 0, freeze: 0, q: [purse(a), purse(b)].map(p => ({ ...p, pts: 0, clip: 0, ok: false })) };
    coNext(s); return s;
  }
  function coNext(s) { // 다음 단계의 잉크병과 무리를 차린다
    const { i, S } = coStage(++s.round); Object.assign(s, { stage: i, S, t: 0, rest: 0, e: { hp: S.hp, max: S.hp }, units: [], A: [], F: [], shots: [], bossOut: 0, w: S.w.map(w => ({ next: w[1], left: w[2], w })), hurt: S.hurt.map(h => ({ h, done: 0 })) });
    for (const p of s.q) { p.clips = CO.clips; p.wl = 1; p.ok = false; for (const c of p.deck) c.cd = c.seal = 0; } s.ev.push({ k: 'round' });
  }
  function coClear(s) {
    s.ev.push({ k: 'clear', us: s.F }); const pts = s.S.boss ? CO.bossPts : CO.pts; for (const p of s.q) { p.pts += pts; p.ok = false; }
    s.units = s.A.slice(); s.F = []; s.shots = []; s.rally = s.freeze = 0; for (const u of s.units) { u.px = u.x; u.kbT = u.wind = u.moving = 0; } s.a.hp = Math.min(s.a.max, s.a.hp + Math.round(s.a.max * CO.heal)); s.rest = CO.rest + CO.lead;
  }
  /* 강화 시간 명령: 10~14 친구, 15 클립 자석, 16 튼튼한 필통(함께 쓴다), 17 도구 손질, 20 준비 끝 */
  function grow(s, side, c) {
    const p = own(s, side); if (!(s.rest > 0) || s.over || p.ok) return false; if (c === 20) return p.ok = true; if (p.pts < 1) return false;
    if (c >= 10 && c < 10 + DECK) p.deck[c - 10].lv++; else if (c === 15) p.rateMul = 1 + CO.clip * ++p.clip; else if (c === 16) { s.box++; const m = Math.round(CO.hp * (1 + CO.box * s.box)); s.a.hp += m - s.a.max; s.a.max = m; s.a.hp = Math.min(m, s.a.hp + Math.round(m * .1)); } else if (c === 17) p.tLv++; else return false;
    p.pts--; return true;
  }
  const NONE = { rally: 0, freeze: 0 }; // 혼자 하는 스테이지의 적은 살림이 없다
  const own = (s, side) => s.p ? s.p[side > 0 ? 0 : 1] : side > 0 ? s.q ? s.q[side === 2 ? 1 : 0] : s : NONE;
  const pow = (s, side) => s.p ? s.p[side > 0 ? 0 : 1] : side > 0 ? s : NONE; // 밑줄과 종은 협동에서 둘이 함께 누린다
  const mob = (s, side) => side > 0 ? s.A : s.F;
  const worth = (s, u) => s.p ? Math.round(u.d.cost * VS.kill) : u.side < 0 ? Math.round(u.d.gold * (s.q ? CO.kill : 1)) : 0; // 쓰러뜨린 쪽이 받는 클립
  /* 대전 명령 한 글자: 0~4 소환, 5 클립통, 6 도구 */
  function command(s, side, c) { return c >= 10 ? !!s.q && grow(s, side, c) : c === 5 ? wallet(s, side) : c === 6 ? useTool(s, side) : c >= 0 && c < DECK && summon(s, c, side); }
  /* 두 기기의 계산이 같은지 견주는 값 */
  function digest(s) { let h = 7; const m = x => { h = Math.imul(h ^ Math.round(x * 100), 16777619) >>> 0; }; m(s.tick); m(s.rnd); m(s.a.hp); m(s.e.hp); if (s.q) { m(s.round); m(s.rest); } for (const p of s.p || s.q) { m(p.clips); m(p.wl); m(p.tc); if (s.q) m(p.pts); } for (const u of s.units) { m(u.uid); m(u.x); m(u.hp); } return h; }
  const rnd = s => { s.rnd = (s.rnd + 0x6D2B79F5) | 0; let t = Math.imul(s.rnd ^ s.rnd >>> 15, 1 | s.rnd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function add(s, side, id, x, mul) {
    const d = s.p || s.q && side > 0 ? DUEL[id] : side > 0 ? UNITS[id] : FOES[id], hp = Math.round(d.hp * mul);
    const u = { uid: ++s.uid, side, id, d, x, px: x, hp, max: hp, atk: d.atk * mul, heal: (d.heal || 0) * mul, cd: .15, wind: 0, tgt: 0, kbN: 0, kbT: 0, slow: 0, used: 0, sp: 8, age: 0, y: rnd(s) };
    s.units.push(u); (side > 0 ? s.A : s.F).push(u); s.ev.push({ k: 'spawn', u }); return u;
  }
  function spawnFoe(s, id) {
    const boss = FOES[id].boss; if (boss) { if (s.bossOut) return; s.bossOut = 1; s.ev.push({ k: 'boss', id }); }
    else if (s.F.length >= CAP || s.F.filter(u => u.id === id).length >= (FOES[id].most || CAP)) return; // most: 한 종류가 끝없이 쌓여 뒤집을 수 없게 되는 것을 막는다
    const late = 1 + Math.max(0, Math.floor((s.t - (s.q ? CO.late : 180)) / 30)) * .1; // 너무 길어지면 적이 점점 세진다
    add(s, -1, id, s.L - 10 + rnd(s) * 14, s.S.m * late);
  }
  /* 대전에서는 같은 친구가 한 번에 VS.same명까지만 나온다. 한 종류만 끝없이 쌓는 것을 막는다 */
  const alike = (s, i, side = 1) => { const id = own(s, side).deck[i]?.id; return mob(s, side).filter(u => u.hp > 0 && u.id === id && (!s.q || u.by === side)).length; }, full = (s, i, side = 1) => !!s.duo && alike(s, i, side) >= VS.same;
  const canSummon = (s, i, side = 1) => { const p = own(s, side), c = p.deck[i]; return !!c && !full(s, i, side) && !s.over && c.cd <= 0 && c.seal <= 0 && p.clips >= UNITS[c.id].cost && (s.q ? !(s.rest > 0) && s.A.filter(u => u.by === side).length < CO.most : mob(s, side).length < CAP); };
  function summon(s, i, side = 1) {
    if (!canSummon(s, i, side)) return false;
    const p = own(s, side), c = p.deck[i], d = UNITS[c.id], x = 8 + rnd(s) * 10; p.clips -= d.cost; c.cd = d.cd; p.made++; const u = add(s, side > 0 ? 1 : -1, c.id, side > 0 ? x : s.L - x, s.q ? 1 + CO.lv * (c.lv - 1) : lvMul(c.lv)); if (s.q) u.by = side; return true;
  }
  const canWallet = (s, side = 1) => { const p = own(s, side), c = walletCost(p.wl); return !s.over && !(s.rest > 0) && c != null && p.clips >= c; };
  function wallet(s, side = 1) { if (!canWallet(s, side)) return false; const p = own(s, side); p.clips -= walletCost(p.wl); p.wl++; s.ev.push({ k: 'wallet', side: side > 0 ? 1 : -1, by: side }); return true; }
  const foeFront = s => s.units.reduce((m, u) => u.side < 0 && u.x < m ? u.x : m, Infinity);
  const allyFront = s => s.units.reduce((m, u) => u.side > 0 && u.x > m ? u.x : m, -Infinity);
  function useTool(s, side = 1) {
    const p = own(s, side), to = s.q ? s : p; if (s.over || s.rest > 0 || p.tc < 1) return false; if (side > 0) side = 1;
    const pw = (1 + .2 * p.tLv) * (s.p ? VS.rain : s.q ? Math.sqrt(s.S.m) : 1), f = side > 0 ? foeFront(s) : allyFront(s); // f: 상대 맨 앞줄
    if (p.tool !== 'line' && !Number.isFinite(f)) return false; // 적이 없으면 아껴 둔다
    if (p.tool === 'line' && !mob(s, side).length) return false;
    p.tc = 0;
    if (p.tool === 'rain') { s.ev.push({ k: 'rain', side, x: side > 0 ? f : f - 270, w: 270 }); for (const u of s.units.filter(u => u.side !== side && (u.x - f) * side <= 270)) { hurt(s, u, 75 * pw); if (u.hp > 0) push(u, u.d.boss ? 35 : s.p ? 60 : 90); } }
    if (p.tool === 'bell') { to.freeze = 3.4 * (1 + .1 * p.tLv) * (s.p ? VS.bell : 1); s.ev.push({ k: 'bell', side }); }
    if (p.tool === 'line') { to.rally = 8 * (1 + .1 * p.tLv); s.ev.push({ k: 'line', side }); }
    return true;
  }
  function push(u, dist) { u.kbT = .35; u.kbV = dist / .35; u.wind = 0; }
  function hurt(s, u, dmg) {
    if (u.hp <= 0) return; dmg = Math.max(1, Math.round(dmg)); u.hp -= dmg; s.ev.push({ k: 'hit', u, dmg });
    if (u.hp <= 0) { if (s.q) { if (u.side < 0) for (const p of s.q) p.clips = Math.min(cap(p.wl), p.clips + worth(s, u)); } else if (s.p || u.side < 0) { const p = own(s, -u.side); p.clips = Math.min(cap(p.wl), p.clips + worth(s, u)); p.kills++; } s.ev.push({ k: 'die', u }); return; }
    const n = Math.floor((1 - u.hp / u.max) * (u.d.kb + 1)); // 체력 구간을 넘을 때마다 밀려난다
    if (n > u.kbN) { u.kbN = n; push(u, u.d.boss ? 70 : 52); if (u.id === 'blot') for (let i = 0; i < 2; i++) { const c = add(s, -1, 'drop', u.x + 10 * i, s.S.m * .8); c.cd = .6; } }
  }
  function hitBase(s, side, dmg) { // side: 맞는 쪽
    const b = side > 0 ? s.a : s.e; if (b.hp <= 0) return; if (s.p && s.t >= VS.late) dmg *= 2; b.hp = Math.max(0, b.hp - Math.round(dmg)); s.ev.push({ k: 'base', side, dmg: Math.round(dmg) });
    if (side < 0) for (const h of s.hurt) if (!h.done && b.hp < b.max * h.h[0]) { h.done = 1; for (let i = 0; i < h.h[2]; i++) spawnFoe(s, h.h[1]); }
    if (s.p) snap(s, side);
    if (b.hp <= 0 && !s.duo) { s.over = side > 0 ? 'lose' : 'win'; s.ev.push({ k: 'over' }); }
  }
  const gap = (u, o) => (o.x - u.x) * u.side; // 앞쪽이 양수
  const BACK = -26; // 살짝 지나친 적도 때릴 수 있다
  function nearest(s, u) { let b = null, m = u.d.range + .01; for (const o of u.side > 0 ? s.F : s.A) if (o.hp > 0) { const g = gap(u, o); if (g >= BACK && g < m) { m = g; b = o; } } return b; }
  const baseIn = (s, u) => (u.side > 0 ? s.L - u.x : u.x) <= u.d.range + 12;
  function strike(s, u) {
    const dmg = u.atk * (pow(s, u.side).rally > 0 ? 1.6 : 1) * (u.d.first && !u.used ? u.d.first : 1); u.used = 1;
    s.ev.push({ k: 'strike', u });
    if (u.d.heal) { const o = wounded(s, u); if (o) { const h = Math.min(o.max - o.hp, Math.round(u.heal)); o.hp += h; s.ev.push({ k: 'heal', u: o, h }); } return; }
    const t = nearest(s, u);
    if (u.d.shot) { if (t || baseIn(s, u)) { const x = t ? t.x : u.side > 0 ? s.L : 0; const d = Math.max(.08, Math.abs(x - u.x) / 420); s.shots.push({ k: u.d.shot, side: u.side, x0: u.x, x1: x, t: 0, d, dmg, tgt: t ? t.uid : 0, splash: u.d.splash || 0, slow: u.d.slow || 0 }); } return; }
    if (u.d.area) { for (const o of s.units.slice()) if (o.side !== u.side && o.hp > 0) { const g = gap(u, o); if (g >= BACK && g <= u.d.range + 14) hurt(s, o, dmg); } if (baseIn(s, u)) hitBase(s, -u.side, dmg); return; }
    if (t) hurt(s, t, dmg); else if (baseIn(s, u)) hitBase(s, -u.side, dmg);
  }
  function wounded(s, u) { let b = null, m = .95; for (const o of u.side > 0 ? s.A : s.F) if (o !== u && o.hp > 0 && Math.abs(o.x - u.x) <= u.d.range) { const r = o.hp / o.max; if (r < m) { m = r; b = o; } } return b; }
  function land(s, p) {
    const hit = o => { hurt(s, o, p.dmg); if (p.slow && o.hp > 0) o.slow = Math.max(o.slow, p.slow * (o.d.boss ? .5 : 1)); };
    s.ev.push({ k: 'land', p });
    if (p.splash) { const t = s.units.find(o => o.uid === p.tgt), x = t ? t.x : p.x1; p.x1 = x; let any = 0; for (const o of s.units.slice()) if (o.side !== p.side && o.hp > 0 && Math.abs(o.x - x) <= p.splash) { hit(o); any = 1; } if (!any && !p.tgt) hitBase(s, -p.side, p.dmg); return; }
    if (!p.tgt) return hitBase(s, -p.side, p.dmg);
    let t = s.units.find(o => o.uid === p.tgt && o.hp > 0) || s.units.find(o => o.side !== p.side && o.hp > 0 && Math.abs(o.x - p.x1) < 24); if (t) hit(t);
  }
  function special(s, u) { // 보스 고유 행동
    if ((u.sp -= DT) > 0) return;
    if (u.id === 'redpen') { const near = s.units.filter(o => o.side > 0 && u.x - o.x < 260 && o.x < u.x + 30); if (!near.length) return; u.sp = 14; s.ev.push({ k: 'zero', u }); for (const o of near) { hurt(s, o, u.atk * .5); if (o.hp > 0) push(o, 85); } }
    if (u.id === 'octo') { const deck = s.q ? s.q.flatMap(p => p.deck) : s.deck, free = deck.filter(c => c.seal <= 0); if (!free.length) return; u.sp = 9; const c = free[rnd(s) * free.length | 0]; c.seal = 5; s.ev.push({ k: 'seal', i: deck.indexOf(c) }); }
  }
  function step(s) {
    if (s.over) return; s.t += DT; s.tick++; if (s.rest > 0) { s.rest -= DT; if (s.rest <= 0 || s.q.every(p => p.ok)) coNext(s); return; }
    const boost = s.p && s.t >= VS.late ? 2 : 1; if (s.p && !s.lateOn && boost > 1) { s.lateOn = 1; s.ev.push({ k: 'late' }); }
    if (s.q) { s.rally = Math.max(0, s.rally - DT); s.freeze = Math.max(0, s.freeze - DT); }
    for (const p of s.p || s.q || [s]) {
      p.clips = Math.min(cap(p.wl), p.clips + rate(p) * boost * DT); p.tc = Math.min(1, p.tc + DT / TOOLS[p.tool].cd * (1 + .05 * p.tLv));
      p.rally = Math.max(0, p.rally - DT); p.freeze = Math.max(0, p.freeze - DT);
      for (const c of p.deck) { c.cd = Math.max(0, c.cd - DT); c.seal = Math.max(0, c.seal - DT); }
    }
    for (const g of s.w) if (g.left > 0 && s.t >= g.next) { const [id, , n, gp, every] = g.w; spawnFoe(s, id); g.left--; g.next += gp; if (g.left <= 0 && every) { g.left = n; g.next += Math.max(1, every - gp * n); } }
    const auras = s.units.filter(u => u.d.aura && u.hp > 0);
    const order = s.units.slice(); if (s.p && s.tick & 1) order.reverse(); // 먼저 움직이는 쪽이 유리하지 않게 번갈아 돈다
    for (const u of order) {
      if (u.hp <= 0) continue; const mine = pow(s, u.side), frz = pow(s, -u.side).freeze; u.px = u.x; u.age += DT; u.moving = 0;
      if (u.kbT > 0) { u.kbT -= DT; u.x = Math.min(s.L - 4, Math.max(4, u.x - u.side * u.kbV * DT)); continue; }
      if (frz > 0 && !(u.d.boss && frz < 1.5)) continue;
      u.slow = Math.max(0, u.slow - DT);
      let sp = u.slow > 0 ? .65 : 1; if (mine.rally > 0) sp *= 1.3;
      if (u.side < 0 && auras.length && auras.some(a => a !== u && Math.abs(a.x - u.x) < 150)) sp *= 1.3;
      if (u.d.boss) special(s, u);
      if (u.wind > 0) { u.wind -= DT * sp; if (u.wind <= 0) { u.wind = 0; strike(s, u); if (s.over) return; } continue; }
      u.cd -= DT * sp;
      if (u.d.heal) { // 회복 담당은 맨 앞 친구 뒤를 따라간다
        if (wounded(s, u)) { if (u.cd <= 0) { u.wind = .3; u.cd = u.d.per - .3; } continue; }
        let f = -Infinity; for (const o of mob(s, u.side)) if (!o.d.heal && o.x * u.side > f) f = o.x * u.side; if (u.x * u.side >= f - 70) continue;
      } else if (nearest(s, u) || baseIn(s, u)) { if (u.cd <= 0) { u.wind = .3; u.cd = u.d.per - .3; } continue; }
      u.moving = 1; u.x += u.side * u.d.spd * (u.slow > 0 ? .5 : 1) * (mine.rally > 0 ? 1.3 : 1) * DT;
    }
    for (const p of s.shots) { p.t += DT; if (p.t >= p.d) { p.done = 1; land(s, p); if (s.over) return; } }
    s.shots = s.shots.filter(p => !p.done); if (s.units.some(u => u.hp <= 0)) { const live = u => u.hp > 0; s.units = s.units.filter(live); s.A = s.A.filter(live); s.F = s.F.filter(live); }
    if (s.q) { if (s.e.hp <= 0) coClear(s); else if (s.a.hp <= 0) { s.over = 'lose'; s.ev.push({ k: 'over' }); } }
    if (s.p && (s.a.hp <= 0 || s.e.hp <= 0 || s.t >= VS.end)) { const d = s.a.hp - s.e.hp || Math.round((s.A.length ? allyFront(s) : 0) - (s.F.length ? s.L - foeFront(s) : 0)); /* 체력이 같으면 더 멀리 나아간 쪽이 이긴다 */ s.over = d > 0 ? 'a' : d < 0 ? 'e' : 'draw'; s.ev.push({ k: 'over' }); }
  }
  return { DT, UNITS, FOES, TOOLS, BASEUP, CHAPTERS, STAGES, PER, DECK, MAXLV, WMAX, stageId, newSave, cleared, canPlay, lvMul, upCost, baseCost, buyUnit, buyBase, stageReward, par, settle, newBattle, step, summon, canSummon, full, wallet, canWallet, walletCost, cap, rate, useTool, foeFront, allyFront, VS, DUEL, newVersus, okDeck, command, digest, own, pow, worth, CO, coStage, newCoop };
})();
if (typeof module !== 'undefined') module.exports = Core;
