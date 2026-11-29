// Test-only Fanzloud setup for the Office navigation browser driver.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const assets = new Map([
  ['/', ['isolated.html', 'text/html']],
  ['/assets/isolated.js', ['isolated.js', 'text/javascript']],
  ['/assets/candidate.js', ['candidate.js', 'text/javascript']],
  ['/assets/p0.css', ['p0.css', 'text/css']],
  ['/favicon.ico', ['favicon.ico', 'image/x-icon']],
]);

export function observeChild(child) {
  let error;
  child.on('error', cause => { error = cause; });
  const closed = new Promise(resolve => child.once('close', (code, signal) => {
    resolve({ code, signal, error });
  }));
  return {
    closed,
    async stop(signal = 'SIGTERM') {
      child.kill(signal);
      if (!await Promise.race([closed, delay(2000, null, { ref: false })])) {
        child.kill('SIGKILL');
      }
      return closed;
    },
  };
}

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

async function close(server) {
  if (!server.listening) return;
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

export async function startFanzloud({ binary, web, scratch }) {
  let unavailable = false;
  const upstream = [];
  const server = createServer(async (req, res) => {
    if (binary) upstream.push({ method: req.method, path: req.url });
    if (req.method === 'GET' && req.url === '/api/v1/session') {
      const value = unavailable ? { error: 'synthetic_unavailable' } : { authenticated: false, csrf_token: '' };
      const body = JSON.stringify(value);
      res.writeHead(unavailable ? 503 : 200, {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        Connection: 'close',
      });
      res.end(body);
      return;
    }
    const asset = !binary && req.method === 'GET' && assets.get(req.url);
    if (!asset) {
      res.writeHead(404).end();
      return;
    }
    try {
      const [file, type] = asset;
      const body = await readFile(join(web, file));
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(body);
    } catch {
      res.writeHead(500).end();
    }
  });
  let rust;
  async function stop() {
    const results = await Promise.allSettled([rust?.stop('SIGINT'), close(server)]);
    for (const result of results) {
      if (result.status === 'rejected') throw result.reason;
    }
    return results[0].value;
  }
  try {
    const upstreamPort = await listen(server);
    let origin = `http://127.0.0.1:${upstreamPort}`;
    let binarySha256;
    if (binary) {
      binarySha256 = createHash('sha256').update(await readFile(binary)).digest('hex');
      // Isolated mode requires an explicit port. Release a loopback reservation
      // immediately before launch and validate the served bytes before use.
      const reservation = createServer();
      const port = await listen(reservation);
      await close(reservation);
      origin = `http://127.0.0.1:${port}`;
      const process = spawn(binary, [], {
        env: {
          PATH: '/usr/bin:/bin',
          CODEBOX_MODE: 'isolated',
          CODEBOX_PUBLIC_ORIGIN: 'https://localhost',
          CODEBOX_ISOLATED_STORE: join(scratch, 'submissions.sqlite'),
          CODEBOX_LISTEN_ADDRESS: `127.0.0.1:${port}`,
          CODEBOX_AGENT_PLATFORM_ADDRESS: `127.0.0.1:${upstreamPort}`,
        },
        stdio: ['ignore', 'ignore', 'inherit'],
      });
      rust = observeChild(process);
      await once(process, 'spawn');
      let root;
      for (let attempt = 0; attempt < 80 && !root; attempt++) {
        assert.equal(process.exitCode, null, 'Fanzloud terminated during startup');
        try {
          root = await fetch(origin + '/', { signal: AbortSignal.timeout(500) });
        } catch {
          await delay(25);
        }
      }
      assert(root, 'Fanzloud did not bind its loopback port');
      for (const [path, [file]] of assets) {
        const response = path === '/' ? root : await fetch(origin + path, { signal: AbortSignal.timeout(1500) });
        assert.equal(response.status, 200, path);
        assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin', path);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', path);
        assert.match(response.headers.get('content-security-policy') || '', /connect-src 'self'/, path);
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(join(web, file)), path);
      }
      assert.equal(process.exitCode, null, 'Fanzloud terminated before browser launch');
    }
    return {
      origin, binarySha256, upstream, stop,
      setUnavailable() { unavailable = true; },
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
