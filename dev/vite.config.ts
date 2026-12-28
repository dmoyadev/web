import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

/* For the pages in this folder, which show one model at a time: npx vite -c dev/vite.config.ts */
export default defineConfig({ root: fileURLToPath(new URL('..', import.meta.url)), plugins: [vue()], server: { port: 5612, strictPort: true, host: '127.0.0.1' } });
