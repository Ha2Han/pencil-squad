/* 두 브라우저를 직접 잇는다(WebRTC, PeerJS). 처음 서로를 찾을 때만 PeerJS 공개 서버를 거친다.
   끊기면 스스로 다시 잇고, 4초 동안 아무 소식이 없으면 끊긴 것으로 본다. */
const Link = (() => {
  const PRE = 'pencil-squad-', QUIET = 4000; let lib = null;
  const load = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('lib')); }; document.head.append(s); });
  const can = () => typeof RTCPeerConnection === 'function';
  const tell = (c, m) => { if (c?.open) try { c.send(m); } catch { } };
  /* h: ready(보이는가), msg(m, 답장), down() */
  function host(id, h) {
    let peer = null, cur = null, heard = 0, dead = false;
    function open() {
      const p = peer = new Peer(PRE + id, { debug: 0 }); p.on('open', () => h.ready(true)); p.on('disconnected', () => { if (p === peer) h.ready(false); }); p.on('error', () => { });
      p.on('connection', c => { c.on('data', m => { if (dead || !m || typeof m !== 'object') return; if (c === cur) { heard = Date.now(); if (m.m !== 'ping') h.msg(m); } else if (m.m === 'join') { if (!h.join(m)) { tell(c, { m: 'full' }); return setTimeout(() => c.close(), 500); } const o = cur; cur = c; heard = Date.now(); o?.close(); h.up(m); } }); const off = () => { if (c === cur) { cur = null; h.down(); } }; c.on('close', off); c.on('error', off); });
    }
    const watch = setInterval(() => { if (dead) return; if (cur && Date.now() - heard > QUIET) { const c = cur; cur = null; c.close(); h.down(); } if (peer?.destroyed) open(); else if (peer?.disconnected) try { peer.reconnect(); } catch { } }, 2000);
    load().then(() => { if (!dead) open(); }, () => h.ready(false));
    return { send: m => tell(cur, m), close() { dead = true; clearInterval(watch); setTimeout(() => peer?.destroy(), 300); } };
  }
  /* h: up(), msg(m), down(), away(까닭) */
  function guest(id, h) {
    let peer = null, cur = null, heard = 0, dead = false, up = false, since = 0, miss = 0;
    const lost = () => { cur?.close(); cur = null; if (up) { up = false; h.down(); } since = Date.now(); };
    function dial() {
      cur?.close(); const c = cur = peer.connect(PRE + id, { reliable: true, serialization: 'json' }); since = Date.now(); if (!c) return;
      c.on('open', () => { if (c !== cur || dead) return; up = true; miss = 0; heard = Date.now(); h.up(); }); c.on('data', m => { if (c === cur && !dead) { heard = Date.now(); h.msg(m); } }); const off = () => { if (c === cur) lost(); }; c.on('close', off); c.on('error', off);
    }
    function open() { const p = peer = new Peer({ debug: 0 }); since = Date.now(); p.on('open', () => { if (!up) dial(); }); p.on('error', e => { if (p !== peer || dead || up) return; if (e.type === 'peer-unavailable') { miss = 0; cur = null; since = Date.now(); h.away('host'); } else if (e.type !== 'webrtc') h.away('net'); }); }
    const watch = setInterval(() => {
      if (dead || !peer) return; const t = Date.now(); if (up) { tell(cur, { m: 'ping' }); if (t - heard > QUIET) lost(); return; }
      if (peer.destroyed) return open(); if (peer.disconnected) { try { peer.reconnect(); } catch { } return; }
      if (peer.open && t - since > (cur ? 9000 : 1500)) { if (cur && ++miss >= 2) h.away('blocked'); dial(); } // 상대는 있는데 길이 안 열리는 경우
    }, 1000);
    load().then(() => { if (!dead) open(); }, () => h.away('net'));
    return { send: m => tell(cur, m), close() { dead = true; clearInterval(watch); setTimeout(() => peer?.destroy(), 300); } };
  }
  /* 다른 창을 보는 동안에도 심판이 멈추지 않도록 박자는 일꾼(Worker)이 센다 */
  function beat(f, ms) { let w, t; try { w = new Worker('js/beat.js'); w.onmessage = f; w.onerror = () => { w.terminate(); t ??= setInterval(f, ms); }; w.postMessage(ms); } catch { t = setInterval(f, ms); } return () => { w?.terminate(); clearInterval(t); }; }
  return { can, host, guest, beat };
})();
