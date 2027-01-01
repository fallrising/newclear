import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { labDirectory } from '../src/lab.mjs';

assert.equal(Number(process.versions.node.split('.')[0]), 24, 'Use Node.js 24');
const pkg = JSON.parse(await readFile(path.join(labDirectory, 'package.json'), 'utf8'));
const lock = JSON.parse(await readFile(path.join(labDirectory, 'package-lock.json'), 'utf8'));
const upstream = JSON.parse(await readFile(path.join(labDirectory, 'upstream.lock.json'), 'utf8'));
assert.equal(pkg.dependencies.portless, '0.19.0');
assert.equal(lock.packages['node_modules/portless'].version, '0.19.0');
assert.equal(lock.packages['node_modules/portless'].integrity, 'sha512-jZA0QywbnspCb6oer17k1HGKUfzT35eWnSSWvBD7bpO9d4UQkJZ6rnjzHrmocFGC/pdi5rn4rdzPjXeDoT9Jig==');
assert.equal(upstream.package.version, lock.packages['node_modules/portless'].version);
assert.equal(upstream.package.integrity, lock.packages['node_modules/portless'].integrity);
assert.equal(upstream.package.tarball, lock.packages['node_modules/portless'].resolved);
for (const directory of ['src', 'scripts', 'test']) {
  for (const filename of await readdir(path.join(labDirectory, directory))) {
    if (filename.endsWith('.mjs')) execFileSync(process.execPath, ['--check', path.join(labDirectory, directory, filename)], { stdio: 'inherit' });
  }
}
console.log('PASS: Node24, exact dependency lock/integrity, JavaScript syntax');
