import http from 'node:http';

const port = Number(process.env.PORT);
const host = process.env.HOST;
const app = process.argv[2] ?? 'demo';
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('PORT must be an integer between 1024 and 65535');
}
if (host !== '127.0.0.1' && host !== '::1') {
  throw new Error('HOST must be a loopback address');
}
if (!/^[a-z0-9.-]+$/.test(app)) throw new Error('Invalid demo app name');

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const server = http.createServer((req, res) => {
  const info = { app, host, port, pid: process.pid, url: process.env.PORTLESS_URL ?? null, requestHost: req.headers.host };
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/health' || req.url === '/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(info));
    return;
  }
  if (req.url !== '/') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Portless lab — ${escapeHtml(app)}</title><style>body{font:18px system-ui;max-width:48rem;margin:4rem auto;padding:0 1rem;background:#111827;color:#e5e7eb}pre{padding:1rem;background:#1f2937;overflow:auto}a{color:#93c5fd}</style><h1>Portless lab: ${escapeHtml(app)}</h1><p>同一個代理入口依 hostname 找到這個服務。後端 port 可以變動。</p><pre>${escapeHtml(JSON.stringify(info, null, 2))}</pre><p><a href="/info">JSON</a> · <a href="/health">Health</a></p></html>`);
});
server.listen(port, host, () => console.log(JSON.stringify({ app, host, port, ready: true })));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
