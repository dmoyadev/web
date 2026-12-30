import vue from '@vitejs/plugin-vue';
import { defineConfig, type Plugin } from 'vite';

/** One HTML for all the project pages in dev. */
const projects: Plugin = {
	name: 'projects',
	configureServer(server) {
		server.middlewares.use((req, _, next) => {
			req.url = req.url?.replace(
				/^\/(?:proyectos|en\/projects)\/[\w-]+\/(?=$|\?)/,
				'/project.html',
			);
			next();
		});
	},
};

export default defineConfig(({ isSsrBuild }) => ({
	base: process.env.BASE ?? './',
	plugins: [vue(), projects],
	server: { port: 5611, strictPort: true, host: '127.0.0.1' },
	preview: { port: 5611, strictPort: true, host: '127.0.0.1' },
	worker: { format: 'es' },
	build: {
		target: 'es2022',
		assetsInlineLimit: 0,
		modulePreload: { polyfill: false },
		chunkSizeWarningLimit: 700,
		...(isSsrBuild
			? {}
			: {
				rollupOptions: {
					input: {
						index: 'index.html',
						project: 'project.html',
						lost: '404.html',
					},
				},
			}),
	},
}));
