import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const names = ['index.html', 'styles.css', 'favicon.svg', 'src', 'docs'];
for (const file of await readdir(root)) if (file.endsWith('.md')) names.push(file);
for (const file of names) await cp(join(root, file), join(output, file), { recursive: true });
console.log(`Built ${names.length} static entries in dist/; no external runtime assets.`);
