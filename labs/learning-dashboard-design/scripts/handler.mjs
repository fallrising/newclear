// Kept self-contained so build.mjs can embed this exact implementation in a Worker.
export function createHandler(assets, info) {
  const expiry = info.expiresAt === null ? null : Date.parse(info.expiresAt);
  const headers = {
    'Cache-Control': 'private, no-store, max-age=0',
    'Pragma': 'no-cache',
    'Expires': '0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'",
    'X-Robots-Tag': 'noindex, nofollow',
  };
  const expired = '<!doctype html><html lang="zh-Hant"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>展示已結束 · 日日學</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#f3f0e9;color:#292935;font:16px/1.8 system-ui,sans-serif}main{max-width:520px;padding:35px}h1{font-size:30px}p{color:#797781}small{letter-spacing:.16em;color:#6055cf}</style><main><small>UNTIL NEXT TIME</small><h1>這座學習小花園，暫時休息了。</h1><p>一週展示期已結束。已下載的副本與原始碼仍可使用。</p></main></html>';
  return function handleRequest(request, now = Date.now()) {
    const head = request.method === 'HEAD';
    if (expiry !== null && now >= expiry) return new Response(head ? null : expired, { status: 410, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
    if (request.method !== 'GET' && !head) return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url).pathname); }
    catch { return new Response(head ? null : 'Bad request', { status: 400, headers }); }
    if (pathname === '/api/site-info') return new Response(head ? null : JSON.stringify(info), { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
    if (pathname === '/') pathname = '/index.html';
    if (!Object.hasOwn(assets, pathname)) return new Response(head ? null : '找不到這個頁面。', { status: 404, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
    const [type, encoded] = assets[pathname];
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    return new Response(head ? null : bytes, { headers: { ...headers, 'Content-Type': type } });
  };
}
