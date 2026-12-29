/* 브라우저 검증용. 게임이 불러오지 않으며, 미리보기 콘솔에서 직접 넣어 쓴다:
   await import('/tools/playtest.js'); PT.runTo(18, 8000)
   실제 버튼을 눌러 진행하고, 가려진 탭에서도 돌도록 tick()을 직접 부른다. */
(0, eval)(`window.PT = (() => {
  const FR = ['mal', 'mong', 'ja', 'ssak', 'man', 'pin'], errs = [], logs = []; let worst = 0;
  addEventListener('error', e => errs.push(e.message)); opt.sound = opt.music = false; Sfx.set(false, false, false);
  function press() {
    const f = C.foeFront(B), danger = f < B.L * .3;
    if (B.tc >= 1 && (danger || B.F.filter(u => u.x < f + 270).length >= 4)) return $('#bTool').click();
    if (!danger && B.wl < 6 && C.canWallet(B) && B.A.length >= B.wl) return $('#bWallet').click();
    const front = B.A.filter(u => FR.includes(u.id)).length, want = front <= B.A.length - front + 1;
    const c = [...document.querySelectorAll('.card.ready')].map(b => [b, B.deck[+b.dataset.k].id]).sort((a, b) => C.UNITS[b[1]].cost - C.UNITS[a[1]].cost);
    const best = B.deck.filter(c => c.cd <= 0 && C.UNITS[c.id].cost <= C.cap(B.wl)).sort((a, b) => C.UNITS[b.id].cost - C.UNITS[a.id].cost)[0], bc = best && C.UNITS[best.id].cost;
    if ((!want || !danger) && best && front >= 2 && B.clips < bc && bc < 320 + B.wl * 60) return; // 비싼 친구를 위해 모은다
    const p = c.find(x => FR.includes(x[1]) === want) || c[0]; if (p) p[0].click();
  }
  function play(ms, stop) { const end = performance.now() + ms; for (let i = 0; performance.now() < end && B && !paused && $('#modal').hidden; i++) { if (i % 14 === 0 && !ended) press(); const s = performance.now(); now += 1 / 30; tick(1 / 30); worst = Math.max(worst, performance.now() - s); if (stop && stop()) return true; } return !$('#modal').hidden; }
  function shop() {
    for (let g = 0; g < 60; g++) {
      const lock = [...document.querySelectorAll('#roster .unit.lock')].find(b => b.querySelector('.can') && b.dataset.v !== 'dol');
      const pick = lock || [...document.querySelectorAll('#deck .slot[data-v]')].filter(b => afford(C.upCost(b.dataset.v, V.lv[b.dataset.v]))).sort((a, b) => V.lv[a.dataset.v] - V.lv[b.dataset.v])[0]; if (!pick) break;
      const id = pick.dataset.v; pick.click(); $('#modal [data-act=buy]').click(); closeModal();
      const out = { ssak: 'pul', beon: 'ja', man: 'mong', pul: 'pin' }[id];
      if (lock && !V.deck.includes(id) && V.deck.includes(out)) { $('#roster [data-v=' + out + ']').click(); $('#modal [data-act=out]').click(); $('#roster [data-v=' + id + ']').click(); $('#modal [data-act=in]').click(); }
    }
  }
  function enter(i) { closeModal(); if (screen !== 'map') go('map'); $('#tabs [data-v="' + (i / 6 | 0) + '"]').click(); $('.node[data-v="' + i + '"]').click(); $('#modal [data-act=fight]').click(); }
  function runTo(goal, ms) {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const i = V.stars.findIndex(x => !x); if (!B) { if (i < 0 || i >= goal) break; go('map'); $('#map [data-go=bag]').click(); shop(); $('#bag [data-go=map]').click(); enter(i); }
      if (!play(end - performance.now())) break;
      logs.push([C.stageId(B.stage), B.over, B.t | 0, V.deck.map(k => k + V.lv[k]).join(' ')].join(' ')); $('#modal [data-go=map]').click();
    } return { logs: logs.splice(0), errs, worst: worst | 0, left: V.stars.findIndex(x => !x), at: B && [B.stage, B.t | 0] };
  }
  return { play, shop, enter, runTo, errs };
})()`);
