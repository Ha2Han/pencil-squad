/* 로컬 미리보기: node tools/serve.js → http://localhost:5180
   인터넷에는 GitHub Pages처럼 파일만 보여 주는 곳에 올리면 된다. 이 파일은 필요 없다. */
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', process.argv[2] || '.'), port = +process.argv[3] || 5180;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : path.normalize(u)); if (!f.startsWith(root + path.sep)) return r.writeHead(403).end(); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : b); }); }).listen(port, '127.0.0.1');
