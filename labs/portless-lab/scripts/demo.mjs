import { createLab, highPort } from '../src/lab.mjs';

let lab;
let stopping;
async function finish(code) {
  if (stopping) return stopping;
  stopping = (async () => {
    try { await lab?.close(); } catch (error) { console.error(error); code = 1; }
    process.exitCode = code;
  })();
  return stopping;
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { void finish(0); });
}
try {
  lab = await createLab({ proxyPort: highPort(process.env.LAB_PROXY_PORT ?? '1355') });
  if (stopping) {
    await lab.close();
  } else {
    const web = await lab.startApp('web');
    const api = await lab.startApp('api');
    console.log('Portless 0.19.0 — HTTP loopback lab');
    console.table([web, api].map(({ url, info }) => ({ app: info.app, url, backend: `${info.host}:${info.port}` })));
    console.log('Press Ctrl+C to stop these apps and this proxy. No hosts/CA changes.');
    console.log(JSON.stringify({ ready: true, urls: [web.url, api.url], proxyPort: lab.proxyPort }));
    const ended = await Promise.race([lab.proxy.exit, web.exit, api.exit]);
    if (!stopping) throw new Error(`A demo process exited unexpectedly (code ${ended.code}, signal ${ended.signal})`);
  }
} catch (error) {
  console.error(error.message);
  await finish(1);
}
