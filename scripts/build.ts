/**
 * Builds the site: the bundle, and one HTML per language with everything already written in it, so it can be read
 * before (or without) running any JavaScript.
 *
 *   npm run build           works from any folder, for previews
 *   BASE=/ npm run build    the real thing, for the root of a domain. The domain itself is in seo.ts
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { LANGS, head, robots, site, sitemap } from './seo';

const base = process.env.BASE ?? './';
const run = (...args: string[]) => execFileSync('npx', ['vite', 'build', ...args], { stdio: 'inherit' });

run('--emptyOutDir');
run('--ssr', 'src/server.ts', '--outDir', '.ssr', '--emptyOutDir', '--logLevel', 'error');
const { render, renderLost } = await import(pathToFileURL('.ssr/server.js').href) as typeof import('../src/server');

const fonts = readdirSync('dist/assets').filter(f => /^(tilt-warp|recursive).*\.woff2$/.test(f));

const shared = (up: string) => [
	...fonts.map(f => `<link rel="preload" href="${up}assets/${f}" as="font" type="font/woff2" crossorigin>`),
	`<link rel="icon" href="${up}favicon.ico" sizes="32x32">`,
	`<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">`,
	`<link rel="apple-touch-icon" href="${up}img/icon-180.png">`,
];

const template = readFileSync('dist/index.html', 'utf8');
for (const lang of LANGS) {
	const up = base === './' && lang === 'en' ? '../' : base;
	const page = template
		.replaceAll('"./assets/', `"${up}assets/`)
		.replace('<html lang="es"', `<html lang="${lang}"`)
		.replace(/<title>.*?<\/title>\n<!--head-->/, () => [...head(lang, up), ...shared(up)].join('\n'));
	/* The server does not know where it will live, so its files start with a slash. In a srcset there are several, one after another */
	const app = (await render(lang)).replace(/(?<=["\s])\/(?=assets\/|404\.html)/g, up);
	const folder = lang === 'es' ? 'dist' : 'dist/en';
	mkdirSync(folder, { recursive: true });
	writeFileSync(`${folder}/index.html`, page.replace('<!--app-->', () => app));
}

const lost = readFileSync('dist/404.html', 'utf8');
const lostApp = await renderLost();
writeFileSync('dist/404.html', lost.replace('<!--head-->', shared(base).join('\n')).replace('<!--app-->', () => lostApp));

writeFileSync('dist/sitemap.xml', sitemap());
writeFileSync('dist/robots.txt', robots());
/* The assistants that read this one may not know where it came from, so its links have to be whole */
writeFileSync('dist/llms.txt', readFileSync('dist/llms.txt', 'utf8').replaceAll('](./', `](${site}/`));
rmSync('.ssr', { recursive: true });
console.log('\nDone: dist/ (es, en and 404)');
