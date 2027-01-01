import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { options } from './config.mjs';

export async function exportHtml(out = 'dist/learning-dashboard-demos.html') {
  const cache = new Map();
  const modules = new Map();
  async function moduleUrl(filename) {
    const absolute = path.resolve(filename);
    if (cache.has(absolute)) return cache.get(absolute);
    let code = await readFile(absolute, 'utf8');
    if (absolute === path.resolve('web/site-info.js')) {
      code = 'export async function loadSiteInfo(){return {edition:"offline",expiresAt:null,timezone:"Asia/Singapore"};}\n';
    }
    const imports = [...code.matchAll(/from\s+(['"])(\.[^'"]+)\1/g)];
    for (const match of imports) {
      const url = await moduleUrl(path.resolve(path.dirname(absolute), match[2]));
      code = code.replace(match[0], `from ${JSON.stringify(url)}`);
    }
    const url = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
    cache.set(absolute, url);
    modules.set(path.relative('web', absolute).replaceAll(path.sep, '/'), { url, code });
    return url;
  }
  let html = await readFile('web/index.html', 'utf8');
  let css = (await Promise.all(['web/styles.css', 'web/views/sprint.css', 'web/views/garden.css'].map(file => readFile(file, 'utf8')))).join('\n');
  const font = await readFile('web/assets/study-pixels.woff');
  if (!css.includes('/assets/study-pixels.woff')) throw new Error('Expected font reference is missing.');
  css = css.replaceAll('/assets/study-pixels.woff', 'data:font/woff;base64,' + font.toString('base64'));
  const favicon = 'data:image/svg+xml;base64,' + (await readFile('web/favicon.svg')).toString('base64');
  html = html.replace('/favicon.svg', favicon).replace(/<link rel="stylesheet"[^>]+>/g, '');
  html = html.replace('</head>', `<style>${css}</style></head>`);
  const main = await moduleUrl('web/app.js');
  const entry = '<script type="module" src="/app.js"></script>';
  if (!html.includes(entry)) throw new Error('Expected application module entry is missing.');
  html = html.replace(entry, `<script type="module">import ${JSON.stringify(main)};</script>`);
  html = html.replace('設計實驗室 · 可重複使用', '離線保存版 · 三款互動示範');
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, html);
  return { file: out, bytes: Buffer.byteLength(html), modules };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = await exportHtml(options(process.argv.slice(2), { out: 'dist/learning-dashboard-demos.html' }).out);
  console.log(JSON.stringify({ file: result.file, bytes: result.bytes, modules: result.modules.size }));
}
