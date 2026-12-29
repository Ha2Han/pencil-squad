/* 브라우저 대전 검증용. 게임이 불러오지 않는다. 콘솔에서 await import('/tools/duel-play.js')
   실제 버튼을 봇이 대신 누르고, 가려진 탭에서도 돌도록 tick()을 직접 부른다. */
(0, eval)(`if (!window.DP) { window.DP = { errs: [], sync: 0, on: true }; addEventListener('error', e => DP.errs.push(e.message)); addEventListener('unhandledrejection', e => DP.errs.push(String(e.reason)));
  const ce = console.error; console.error = (...a) => { DP.errs.push(a.join(' ')); ce(...a); };
  let last = performance.now(), n = 0; setInterval(() => { const t = performance.now(); let k = Math.min(90, (t - last) / 33.3 | 0); last = t - last > 3000 ? t : last + k * 33.3;
    while (k-- > 0 && B) { if (!paused) { now += 1 / 30; tick(1 / 30); } if (++n % 14 === 0 && B && !ended && $('#modal').hidden && DP.on) { const c = Bot.think(B, seat(), Math.random, .1); if (c >= 0) (c < 5 ? $('.card[data-k="' + c + '"]') : $(c === 5 ? '#bWallet' : '#bTool')).click(); } } }, 33);
  DP.st = () => JSON.stringify({ screen, me: B?.me, tick: B?.tick, target: Duel.state().target, over: B?.over, res: B?.res, hp: B && [B.a.hp, B.e.hp], made: B?.p?.map(p => p.made), modal: $('#modal').hidden ? '' : $('#modal').innerText.replace(/\\n+/g, ' | '), coach: $('#coach').textContent, errs: DP.errs }); }`);
