import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

/* Relative by default, so the build works from any folder. For a domain of its own: BASE=/ npm run build */
export default defineConfig(({ isSsrBuild }) => ({
	base: process.env.BASE ?? './',
	plugins: [vue()],
	server: { port: 5611, strictPort: true, host: '127.0.0.1' },
	preview: { port: 5611, strictPort: true, host: '127.0.0.1' },
	worker: { format: 'es' },
	build: {
		target: 'es2022',
		assetsInlineLimit: 0,
		modulePreload: { polyfill: false },
		chunkSizeWarningLimit: 700,
		...(isSsrBuild ? {} : { rollupOptions: { input: { index: 'index.html', lost: '404.html' } } }),
	},
}));
