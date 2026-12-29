/* 게임과 1:1 대전 서버: node tools/serve.js → http://localhost:5180
   기본은 이 컴퓨터에서만 열린다. 같은 와이파이의 다른 기기와 대전하려면: node tools/serve.js --lan
   인터넷 호스팅에서는 npm start(--public). 포트는 호스팅이 주는 PORT를 쓴다.
   node tools/serve.js [폴더=.] [포트=5180] [--lan | --public] */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), lan = process.argv.includes('--lan'), pub = process.argv.includes('--public'), wide = lan || pub, arg = process.argv.slice(2).filter(a => !a.startsWith('--'));
const root = path.join(__dirname, '..', arg[0] || '.'), port = +arg[1] || pub && +process.env.PORT || 5180;
const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'" };
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const addrs = () => Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => `http://${a.address}:${port}`);
const duel = require('./duel-server.js')({ addr: () => lan ? addrs()[0] || null : null });
http.createServer((q, r) => {
  const u = q.url.split('?')[0]; if (u.startsWith('/vs/')) return duel(q, r);
  if (u === '/healthz') return r.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
  const f = path.join(root, u === '/' ? 'index.html' : path.normalize(u)); if (!f.startsWith(root + path.sep) || wide && !/^\/$|^\/index\.html$|^\/(js|css)\/[\w-]+\.(js|css)$/.test(u)) return r.writeHead(403).end(); // 다른 기기에는 게임 파일만 준다
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', ...SAFE }); r.end(e ? '' : b); });
}).on('clientError', (e, s) => s.destroy()).listen(port, process.env.HOST || (wide ? '0.0.0.0' : '127.0.0.1'), () => console.log(['필통 원정대: http://localhost:' + port, ...pub ? ['인터넷 공개 모드'] : lan ? ['같은 와이파이의 다른 기기: ' + addrs().join(' 또는 ')] : ['다른 기기와 대전하려면 --lan을 붙여 다시 켠다']].join('\n')));
