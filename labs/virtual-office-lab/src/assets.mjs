// Only these files may be served by preview or packaged for Workers Static Assets.
export const assets = new Map([
  ['/', ['web/index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['web/style.css', 'text/css']],
  ['/app.mjs', ['web/app.mjs', 'text/javascript']],
  ['/scene.mjs', ['web/scene.mjs', 'text/javascript']],
  ['/navigation.mjs', ['web/navigation.mjs', 'text/javascript']],
  ['/presentation.mjs', ['src/presentation.mjs', 'text/javascript']],
  ['/vendor/three.module.js', ['node_modules/three/build/three.module.js', 'text/javascript']],
  ['/vendor/three.core.js', ['node_modules/three/build/three.core.js', 'text/javascript']],
  ['/vendor/three.LICENSE.txt', ['node_modules/three/LICENSE', 'text/plain; charset=utf-8']]
]);

export const pageHeaders = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer'
};
