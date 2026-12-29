/**
 * What machines read about the page: the tags in its head, the structured data, the sitemap and the rest. People only see
 * a bit of it, when they look for the page or somebody sends them the link.
 */
import { pages } from '../src/data/pages';
import { all, find } from '../src/data/projects';
import { type Lang, dictionaries } from '../src/i18n';
import { homePath, projectPath } from '../src/lib/paths';

/** Where the page will live. Search engines and chats want whole addresses, so this is the only place that has to know it. */
export const site = (process.env.SITE_URL ?? 'https://dmoya.dev').replace(/\/$/, '');

export const LANGS: Lang[] = ['es', 'en'];
const address: Record<Lang, string> = { es: `${site}/${homePath('es')}`, en: `${site}/${homePath('en')}` };
const projectAddress = (lang: Lang, id: string) => `${site}/${projectPath(lang, id)}`;
const locale: Record<Lang, string> = { es: 'es_ES', en: 'en_GB' };
const today = new Date().toISOString().slice(0, 10);
const other = (lang: Lang): Lang => (lang === 'es' ? 'en' : 'es');
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Each language with its address. Whoever speaks neither of them gets the English one. */
const versionsOf = (at: (lang: Lang) => string) => [...LANGS.map(lang => [lang, at(lang)] as const), ['x-default', at('en')] as const];

/** Who he is and what this page is, in the words of schema.org. Both languages talk about the same person and the same site. */
function facts(lang: Lang) {
	const { meta } = dictionaries[lang];
	const spanish = lang === 'es';
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebSite',
				'@id': `${site}/#web`,
				'url': `${site}/`,
				'name': 'dmoyadev',
				'alternateName': ['Dani Moya', 'dmoya.dev'],
				'inLanguage': LANGS,
				'publisher': { '@id': `${site}/#dani` },
			},
			{
				'@type': 'ProfilePage',
				'@id': `${address[lang]}#page`,
				'url': address[lang],
				'name': meta.title,
				'description': meta.description,
				'inLanguage': lang,
				'dateModified': today,
				'isPartOf': { '@id': `${site}/#web` },
				'mainEntity': { '@id': `${site}/#dani` },
				'primaryImageOfPage': { '@type': 'ImageObject', 'url': `${site}/img/og-${lang}.jpg`, 'width': 1200, 'height': 630 },
			},
			{
				'@type': 'Person',
				'@id': `${site}/#dani`,
				'name': 'Dani Moya',
				'alternateName': ['Daniel Moya Leiva', 'dmoyadev'],
				'url': `${site}/`,
				'image': `${site}/img/icon-512.png`,
				'description': spanish ? 'Ingeniero de software en Jaén, especializado en frontend y en Vue.' : 'Software engineer from Jaén, Spain, who specialises in frontend and Vue.',
				'jobTitle': spanish ? 'Ingeniero de software' : 'Software engineer',
				'worksFor': { '@type': 'Organization', 'name': 'Quiktrak' },
				'address': { '@type': 'PostalAddress', 'addressLocality': 'Jaén', 'addressCountry': 'ES' },
				'alumniOf': { '@type': 'CollegeOrUniversity', 'name': 'Universidad de Jaén' },
				'knowsAbout': spanish
					? ['Ingeniería de software', 'Desarrollo frontend', 'Vue.js', 'Nuxt', 'TypeScript', 'Accesibilidad web']
					: ['Software engineering', 'Frontend development', 'Vue.js', 'Nuxt', 'TypeScript', 'Web accessibility'],
				'knowsLanguage': ['es', 'en', 'fr', 'de'],
				'seeks': { '@type': 'Demand', 'name': spanish ? 'Encargos de desarrollo web y charlas' : 'Web development projects and talks' },
				'sameAs': ['https://github.com/dmoyadev', 'https://www.linkedin.com/in/dmoyadev/'],
			},
		],
	};
}

/** The same for the page of a project: what it is, who made it and where it is inside the site. */
function projectFacts(lang: Lang, id: string) {
	const page = pages[id]!;
	const { name, year } = find(id)!;
	const url = projectAddress(lang, id);
	const step = (position: number, name: string, item: string) => ({ '@type': 'ListItem', position, name, item });
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebPage',
				'@id': `${url}#page`,
				url,
				'name': page.title[lang],
				'description': page.lead[lang],
				'inLanguage': lang,
				'dateModified': today,
				'isPartOf': { '@id': `${site}/#web` },
				'primaryImageOfPage': { '@type': 'ImageObject', 'url': projectPicture(lang, id), 'width': 1200, 'height': 630 },
				'mainEntity': {
					'@type': 'CreativeWork',
					'@id': `${projectAddress('es', id)}#project`,
					'name': name[lang],
					'headline': page.kind[lang],
					'description': page.lead[lang],
					'dateCreated': year.slice(0, 4),
					'creator': { '@type': 'Person', '@id': `${site}/#dani`, 'name': 'Dani Moya', 'url': `${site}/` },
					...(page.links.length ? { sameAs: page.links.map(l => l.href) } : {}),
				},
			},
			{
				'@type': 'BreadcrumbList',
				'itemListElement': [
					step(1, 'Dani Moya', address[lang]),
					step(2, dictionaries[lang].header.projects, `${address[lang]}#proyectos`),
					step(3, name[lang], url),
				],
			},
		],
	};
}

interface Page {
	title: string;
	description: string;
	at: (lang: Lang) => string;
	/** What people see when somebody sends them the link. */
	share: { type: 'website' | 'article'; title: string; text: string; picture: string; alt: string };
	facts: object;
}

/** `up` is the way from the page to the root of the site. */
function tags(lang: Lang, up: string, { title, description, at, share, facts }: Page) {
	const [t, d, st, sd, alt] = [title, description, share.title, share.text, share.alt].map(escape);
	return [
		`<title>${t}</title>`,
		`<meta name="description" content="${d}">`,
		`<meta name="author" content="Dani Moya">`,
		`<meta name="robots" content="max-image-preview:large">`,
		`<link rel="canonical" href="${at(lang)}">`,
		...versionsOf(at).map(([code, url]) => `<link rel="alternate" hreflang="${code}" href="${url}">`),
		`<meta property="og:type" content="${share.type}">`,
		`<meta property="og:site_name" content="dmoyadev">`,
		`<meta property="og:url" content="${at(lang)}">`,
		`<meta property="og:locale" content="${locale[lang]}">`,
		`<meta property="og:locale:alternate" content="${locale[other(lang)]}">`,
		`<meta property="og:title" content="${st}">`,
		`<meta property="og:description" content="${sd}">`,
		`<meta property="og:image" content="${share.picture}">`,
		`<meta property="og:image:type" content="image/jpeg">`,
		`<meta property="og:image:width" content="1200">`,
		`<meta property="og:image:height" content="630">`,
		`<meta property="og:image:alt" content="${alt}">`,
		`<meta name="twitter:card" content="summary_large_image">`,
		`<meta name="twitter:title" content="${st}">`,
		`<meta name="twitter:description" content="${sd}">`,
		`<meta name="twitter:image" content="${share.picture}">`,
		`<meta name="twitter:image:alt" content="${alt}">`,
		`<link rel="manifest" href="${up}site.webmanifest">`,
		`<link rel="author" href="${up}humans.txt" type="text/plain">`,
		`<script type="application/ld+json">${JSON.stringify(facts).replaceAll('<', '\\u003c')}</script>`,
	];
}

export function head(lang: Lang, up: string) {
	const { meta } = dictionaries[lang];
	return tags(lang, up, {
		title: meta.title,
		description: meta.description,
		at: to => address[to],
		/* Who he is, and that is it */
		share: { type: 'website', title: `Dani Moya · ${meta.job}`, text: meta.share, picture: `${site}/img/og-${lang}.jpg`, alt: meta.card },
		facts: facts(lang),
	});
}

/** A few projects have a name in each language, and so they have two pictures. */
export const projectPicture = (lang: Lang, id: string) => `${site}/img/og/${id}${lang === 'en' && find(id)!.name.en !== find(id)!.name.es ? '-en' : ''}.jpg`;

export function projectHead(lang: Lang, id: string, up: string) {
	const page = pages[id]!;
	const name = find(id)!.name[lang];
	return tags(lang, up, {
		title: `${page.title[lang]} · Dani Moya`,
		description: page.lead[lang],
		at: to => projectAddress(to, id),
		share: { type: 'article', title: page.title[lang], text: page.lead[lang], picture: projectPicture(lang, id), alt: lang === 'es' ? `${name}, un proyecto de Dani Moya` : `${name}, a project by Dani Moya` },
		facts: projectFacts(lang, id),
	});
}

export function sitemap() {
	const places = [(lang: Lang) => address[lang], ...all.map(({ id }) => (lang: Lang) => projectAddress(lang, id))];
	const entries = places.flatMap((at) => {
		const alternates = versionsOf(at).map(([code, url]) => `\t\t<xhtml:link rel="alternate" hreflang="${code}" href="${url}"/>\n`).join('');
		return LANGS.map(lang => `\t<url>\n\t\t<loc>${at(lang)}</loc>\n\t\t<lastmod>${today}</lastmod>\n${alternates}\t</url>\n`);
	});
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('')}</urlset>\n`;
}

export const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;

/** The assistants that read this one may not know where it came from, so its links have to be whole. */
export function llms(text: string) {
	const list = all.map(({ id, name, text }) => `- [${name.es}](${projectAddress('es', id)}): ${text.es} [${name.en}, in English](${projectAddress('en', id)}): ${text.en}`);
	return text.replace('<!--projects-->', list.join('\n')).replaceAll('](./', `](${site}/`);
}
