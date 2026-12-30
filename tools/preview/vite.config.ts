import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

/* npm run preview:models */
export default defineConfig({
	root: fileURLToPath(new URL('../..', import.meta.url)),
	plugins: [vue()],
	server: { port: 5612, strictPort: true, host: '127.0.0.1' },
});
