import {defineConfig} from 'vite';
// Portable static bundle: can be hosted below a path rather than only at /.
export default defineConfig({base:'./',build:{rollupOptions:{input:{index:'index.html',spoke:'spoke.html'}}}});
