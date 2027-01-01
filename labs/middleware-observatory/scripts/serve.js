import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRoot = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

export async function startServer({ port = 4173, root = defaultRoot } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT 必須是 0–65535 的整數。');
  const base = await realpath(root);
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'");
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }); response.end('Method not allowed'); return;
    }
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const requested = resolve(base, `.${pathname === '/' ? '/index.html' : pathname}`);
      const resolved = await realpath(requested);
      const local = relative(base, resolved);
      if (local === '..' || local.startsWith(`..${sep}`) || !(await stat(resolved)).isFile()) {
        response.writeHead(404); response.end('Not found'); return;
      }
      const body = await readFile(resolved);
      response.writeHead(200, { 'Content-Type': types[extname(resolved)] || 'application/octet-stream', 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      const status = error instanceof URIError ? 400 : ['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : 500;
      response.writeHead(status); response.end(status === 500 ? 'Server error' : 'Not found');
    }
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', accept);
  });
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, url } = await startServer({ port: Number(process.env.PORT ?? 4173) });
  console.log(`Middleware Observatory: ${url} (loopback only)`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
