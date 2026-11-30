// Jalankan: node server.js -> http://localhost:3000
// Frontend statis + proxy API ke backend pada port 5000.
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = 3000, BACKEND = { host: '127.0.0.1', port: 5000 };
const SPEC = path.join(__dirname, '..', 'backend', 'src', 'docs', 'swagger-output.json');
const MIME = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  if (req.url.startsWith('/api')) {
    const p = http.request({ ...BACKEND, path: req.url, method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    p.on('error', e => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ message: 'Backend tidak bisa dihubungi di port 5000: ' + e.message })); });
    return req.pipe(p);
  }
  if (req.url === '/__spec') return fs.readFile(SPEC, (e, d) => { res.writeHead(e ? 404 : 200, { 'Content-Type': 'application/json' }); res.end(e ? '{}' : d); });
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  const safe = !pathname.includes('..') && pathname.startsWith('/img/');
  const file = safe ? path.join(__dirname, pathname) : path.join(__dirname, 'index.html');
  fs.readFile(file, (e, d) => { res.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); res.end(e ? 'Tidak ditemukan' : d); });
}).listen(PORT, () => console.log('Frontend jalan di http://localhost:' + PORT));
