import vue from '@vitejs/plugin-vue';
import { type Plugin, defineConfig } from 'vite';

/** In development there is a single file for the pages of all the projects. */
const projects: Plugin = {
	name: 'projects',
	configureServer(server) {
		server.middlewares.use((req, _, next) => {
			req.url = req.url?.replace(/^\/(?:proyectos|en\/projects)\/[\w-]+\/(?=$|\?)/, '/project.html');
			next();
		});
	},
};

/* Relative by default, so the build works from any folder. For a domain of its own: BASE=/ npm run build */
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
		...(isSsrBuild ? {} : { rollupOptions: { input: { index: 'index.html', project: 'project.html', lost: '404.html' } } }),
	},
}));
