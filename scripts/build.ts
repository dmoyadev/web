/**
 * Builds the bundle and prerenders one HTML per page and language.
 * npm run build: relative paths, works from any folder
 * BASE=/ npm run build: for the root of a domain (the domain is in seo.ts)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { all } from '../src/data/projects';
import { homePath, projectPath } from '../src/lib/routing/paths';
import { LANGS, head, llms, projectHead, robots, sitemap } from './seo';

const base = process.env.BASE ?? './';
const run = (...args: string[]) => execFileSync('npx', ['vite', 'build', ...args], { stdio: 'inherit' });

run('--emptyOutDir');
run('--ssr', 'src/entries/server.ts', '--outDir', '.ssr', '--emptyOutDir', '--logLevel', 'error');
const { render, renderLost, renderProject } = await import(pathToFileURL('.ssr/server.js').href) as typeof import('../src/entries/server');

/** Preload only the main two. The latin-ext ones load on demand. */
const fonts = readdirSync('dist/assets').filter(f => /^(tilt-warp|recursive)-[\w-]{8}\.woff2$/.test(f));

const shared = (up: string) => [
	...fonts.map(f => `<link rel="preload" href="${up}assets/${f}" as="font" type="font/woff2" crossorigin>`),
	`<link rel="icon" href="${up}favicon.ico" sizes="32x32">`,
	`<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">`,
	`<link rel="apple-touch-icon" href="${up}img/icon-180.png">`,
];

function write(template: string, path: string, attributes: string, tags: (up: string) => string[], app: string) {
	const up = base === './' ? '../'.repeat(path.split('/').length - 1) || './' : base;
	const page = template
		.replaceAll('"./assets/', `"${up}assets/`)
		.replace('<html lang="es"', `<html ${attributes}`)
		.replace(/<title>.*?<\/title>\n<!--head-->/, () => [...tags(up), ...shared(up)].join('\n'));
	/* Asset URLs come out as /assets/..., srcset included. Make them relative */
	const body = app.replace(/(?<=["\s])\/(?=assets\/|404\.html|proyectos\/|en\/|#|")/g, up);
	mkdirSync(`dist/${path}`, { recursive: true });
	writeFileSync(`dist/${path}index.html`, page.replace('<!--app-->', () => body));
}

const home = readFileSync('dist/index.html', 'utf8');
const project = readFileSync('dist/project.html', 'utf8');
rmSync('dist/project.html');
/* Vite copies the whole public folder */
rmSync('dist/README.md');
for (const lang of LANGS) {
	write(home, homePath(lang), `lang="${lang}"`, up => head(lang, up), await render(lang));
	for (const { id } of all) {
		write(project, projectPath(lang, id), `lang="${lang}" data-project="${id}"`, up => projectHead(lang, id, up), await renderProject(lang, id));
	}
}

const lost = readFileSync('dist/404.html', 'utf8');
const lostApp = await renderLost();
writeFileSync('dist/404.html', lost.replace('<!--head-->', shared(base).join('\n')).replace('<!--app-->', () => lostApp));

writeFileSync('dist/sitemap.xml', sitemap());
writeFileSync('dist/robots.txt', robots());
writeFileSync('dist/llms.txt', llms(readFileSync('dist/llms.txt', 'utf8')));
rmSync('.ssr', { recursive: true });
console.log(`\nDone: dist/ (es and en, with ${all.length} projects in each, and 404)`);
