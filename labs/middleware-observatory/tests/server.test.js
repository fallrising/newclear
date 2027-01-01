import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../scripts/serve.js';

test('local server serves static content and confines paths and methods', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'middleware-server-'));
  const base = join(directory, 'public');
  const { mkdir } = await import('node:fs/promises');
  await mkdir(base);
  await writeFile(join(base, 'index.html'), '<h1>fixture</h1>');
  await writeFile(join(directory, 'outside.txt'), 'outside fixture');
  await symlink(join(directory, 'outside.txt'), join(base, 'outside.txt'));
  const { server, url } = await startServer({ root: base, port: 0 });
  try {
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '<h1>fixture</h1>');
    assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/);
    assert.equal((await fetch(`${url}/outside.txt`)).status, 404);
    assert.equal((await fetch(`${url}/%2e%2e%2foutside.txt`)).status, 404);
    assert.equal((await fetch(`${url}/missing.js`)).status, 404);
    assert.equal((await fetch(`${url}/%E0%A4%A`)).status, 400);
    assert.equal((await fetch(url, { method: 'POST' })).status, 405);
    const head = await fetch(url, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
  } finally {
    await new Promise((accept, reject) => server.close((error) => error ? reject(error) : accept()));
    await rm(directory, { recursive: true, force: true });
  }
});
