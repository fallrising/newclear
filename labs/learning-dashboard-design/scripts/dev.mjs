import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readConfig, options } from './config.mjs';
import { collectAssets } from './build.mjs';
import { createHandler } from './handler.mjs';

// Node already refuses an occupied port. Accept the explicit flag used by managed previews.
const cliArgs = process.argv.slice(2).filter(argument => argument !== '--strictPort');
const args = options(cliArgs, { port: process.env.PORT || '3000', host: process.env.HOST || '127.0.0.1', config: 'site-config.json' });
const port = Number(args.port);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('port must be an integer from 0 to 65535.');
// Invalid configuration fails startup; it must never silently disable a requested expiry.
const info = { ...await readConfig(args.config), edition: 'lab' };
const qa = await readFile('qa/responsive.html');
const server = http.createServer(async (request, response) => {
  try {
    const assets = await collectAssets();
    assets['/__qa/responsive'] = ['text/html; charset=utf-8', qa.toString('base64')];
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/__qa/export') {
      try { assets['/__qa/export'] = ['text/html; charset=utf-8', (await readFile('dist/learning-dashboard-demos.html')).toString('base64')]; }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    const result = createHandler(assets, info)(new Request(url, { method: request.method }));
    if (result.status === 200 && url.pathname === '/__qa/responsive') {
      result.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'; object-src 'none'; base-uri 'none'");
    }
    if (result.status === 200 && url.pathname === '/__qa/export') {
      // This route verifies the standalone edition without network fetches.
      result.headers.set('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    }
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    console.error('Preview request failed:', error.message);
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : 'Preview server error.');
  }
});
server.listen(port, args.host, () => console.log(`Learning Dashboard lab http://${args.host}:${server.address().port}`));
