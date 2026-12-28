/**
 * Builds the site: the bundle, and one HTML per language with everything already written in it, so it can be read
 * before (or without) running any JavaScript.
 *
 *   npm run build                                      a build that works from any folder, for previews
 *   SITE_URL=https://example.com BASE=/ npm run build  the real thing, with canonical links and a sitemap
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

type Lang = 'es' | 'en';
const site = process.env.SITE_URL?.replace(/\/$/, '');
const run = (...args: string[]) => execFileSync('npx', ['vite', 'build', ...args], { stdio: 'inherit' });

run('--emptyOutDir');
run('--ssr', 'src/server.ts', '--outDir', '.ssr', '--emptyOutDir', '--logLevel', 'error');
const { render, renderLost, dictionaries } = await import(pathToFileURL('.ssr/server.js').href) as typeof import('../src/server');

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const fonts = readdirSync('dist/assets').filter(f => /^(tilt-warp|recursive).*\.woff2$/.test(f));

const person = {
	'@context': 'https://schema.org',
	'@type': 'Person',
	'name': 'Daniel Moya Leiva',
	'alternateName': ['Dani Moya', 'dmoyadev'],
	'jobTitle': 'Software Engineer',
	'worksFor': { '@type': 'Organization', 'name': 'Quiktrak' },
	'address': { '@type': 'PostalAddress', 'addressLocality': 'Jaén', 'addressCountry': 'ES' },
	'alumniOf': { '@type': 'CollegeOrUniversity', 'name': 'Universidad de Jaén' },
	'knowsAbout': ['Software engineering', 'Frontend development', 'Vue.js', 'Nuxt', 'TypeScript', 'Web accessibility'],
	'knowsLanguage': ['es', 'en', 'fr', 'de'],
	'sameAs': ['https://github.com/dmoyadev', 'https://www.linkedin.com/in/dmoyadev/', 'https://buymeacoffee.com/dmoyadev'],
	...(site ? { url: `${site}/` } : {}),
};

function head(lang: Lang, up: string) {
	const { meta } = dictionaries[lang];
	const image = `${site ? `${site}/` : up}img/og-${lang}.jpg`;
	const own = lang === 'es' ? '/' : '/en/';
	return [
		`<meta name="description" content="${escape(meta.description)}">`,
		...(site
			? [
					`<link rel="canonical" href="${site}${own}">`,
					`<link rel="alternate" hreflang="es" href="${site}/">`,
					`<link rel="alternate" hreflang="en" href="${site}/en/">`,
					`<link rel="alternate" hreflang="x-default" href="${site}/">`,
					`<meta property="og:url" content="${site}${own}">`,
				]
			: []),
		`<meta property="og:type" content="website">`,
		`<meta property="og:title" content="${escape(meta.title)}">`,
		`<meta property="og:description" content="${escape(meta.description)}">`,
		`<meta property="og:locale" content="${lang === 'es' ? 'es_ES' : 'en_GB'}">`,
		`<meta property="og:image" content="${image}">`,
		`<meta property="og:image:width" content="1200">`,
		`<meta property="og:image:height" content="630">`,
		`<meta property="og:image:alt" content="${escape(meta.image)}">`,
		`<meta name="twitter:card" content="summary_large_image">`,
		...shared(up),
		`<link rel="manifest" href="${up}site.webmanifest">`,
		`<script type="application/ld+json">${JSON.stringify(person).replaceAll('<', '\\u003c')}</script>`,
	].join('\n');
}

const shared = (up: string) => [
	...fonts.map(f => `<link rel="preload" href="${up}assets/${f}" as="font" type="font/woff2" crossorigin>`),
	`<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">`,
	`<link rel="icon" href="${up}img/icon-32.png" sizes="32x32" type="image/png">`,
	`<link rel="apple-touch-icon" href="${up}img/icon-180.png">`,
];

const template = readFileSync('dist/index.html', 'utf8');
for (const lang of ['es', 'en'] as const) {
	const base = process.env.BASE ?? './';
	const up = base === './' && lang === 'en' ? '../' : base;
	const page = template
		.replaceAll('"./assets/', `"${up}assets/`)
		.replace('<html lang="es"', `<html lang="${lang}"`)
		.replace(/<title>.*?<\/title>/, `<title>${escape(dictionaries[lang].meta.title)}</title>`)
		.replace('<!--head-->', () => head(lang, up));
	/* The server does not know where it will live, so its images start with a slash */
	const app = (await render(lang)).replaceAll('"/assets/', `"${up}assets/`);
	const folder = lang === 'es' ? 'dist' : 'dist/en';
	mkdirSync(folder, { recursive: true });
	writeFileSync(`${folder}/index.html`, page.replace('<!--app-->', () => app));
}

const lost = readFileSync('dist/404.html', 'utf8');
const lostApp = await renderLost();
writeFileSync('dist/404.html', lost.replace('<!--head-->', shared(process.env.BASE ?? './').join('\n')).replace('<!--app-->', () => lostApp));

if (site) {
	const alternates = `<xhtml:link rel="alternate" hreflang="es" href="${site}/"/><xhtml:link rel="alternate" hreflang="en" href="${site}/en/"/>`;
	writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n<url><loc>${site}/</loc>${alternates}</url>\n<url><loc>${site}/en/</loc>${alternates}</url>\n</urlset>\n`);
}
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`);
rmSync('.ssr', { recursive: true });
console.log('\nDone: dist/ (es, en and 404)');
