// Publish from a dedicated build directory. Never use the checkout as an asset root.
import {mkdir, writeFile, readFile, readdir, lstat} from 'node:fs/promises';
import {assets, pageHeaders} from '../src/assets.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist-office/', root);
const files = new Map();
for (const [route, [source]] of assets) {
  files.set(route === '/' ? 'index.html' : route.slice(1), await readFile(new URL(source, root)));
}
files.set('_headers', '/*\n' + Object.entries(pageHeaders).map(([name, value]) => '  ' + name + ': ' + value).join('\n') + '\n');

async function ensureDirectory(dir) {
  await mkdir(dir, {recursive: true});
  if (!(await lstat(dir)).isDirectory()) throw new Error('Expected a real build directory');
}
async function checkContents(dir, prefix = '') {
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const name = prefix + entry.name;
    if (name === 'vendor' && entry.isDirectory()) await checkContents(new URL('vendor/', dist), 'vendor/');
    else if (!entry.isFile() || !files.has(name)) throw new Error('Unexpected entry in dist-office. Use a clean build directory.');
  }
}
await ensureDirectory(dist);
await checkContents(dist);
await ensureDirectory(new URL('vendor/', dist));
for (const [name, bytes] of files) await writeFile(new URL(name, dist), bytes);
console.log('Built ' + files.size + ' public assets in dist-office/');
