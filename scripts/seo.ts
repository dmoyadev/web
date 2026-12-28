/**
 * What machines read about the page: the tags in its head, the structured data, the sitemap and the rest. People only see
 * a bit of it, when they look for the page or somebody sends them the link.
 */
import { type Lang, dictionaries } from '../src/i18n';

/** Where the page will live. Search engines and chats want whole addresses, so this is the only place that has to know it. */
export const site = (process.env.SITE_URL ?? 'https://dmoya.dev').replace(/\/$/, '');

export const LANGS: Lang[] = ['es', 'en'];
const address: Record<Lang, string> = { es: `${site}/`, en: `${site}/en/` };
const locale: Record<Lang, string> = { es: 'es_ES', en: 'en_GB' };
const today = new Date().toISOString().slice(0, 10);
const other = (lang: Lang): Lang => (lang === 'es' ? 'en' : 'es');
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Each language with its address. Whoever speaks neither of them gets the English one. */
const versions = [...LANGS.map(lang => [lang, address[lang]] as const), ['x-default', address.en] as const];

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
				'sameAs': ['https://github.com/dmoyadev', 'https://www.linkedin.com/in/dmoyadev/'],
			},
		],
	};
}

/** `up` is the way from the page to the root of the site. */
export function head(lang: Lang, up: string) {
	const { meta } = dictionaries[lang];
	const title = escape(meta.title);
	const description = escape(meta.description);
	const picture = `${site}/img/og-${lang}.jpg`;
	const card = escape(meta.card);
	/* What people see when somebody sends them the link: who he is, and that is it */
	const who = escape(`Dani Moya · ${meta.job}`);
	const share = escape(meta.share);
	return [
		`<title>${title}</title>`,
		`<meta name="description" content="${description}">`,
		`<meta name="author" content="Dani Moya">`,
		`<meta name="robots" content="max-image-preview:large">`,
		`<link rel="canonical" href="${address[lang]}">`,
		...versions.map(([code, url]) => `<link rel="alternate" hreflang="${code}" href="${url}">`),
		`<meta property="og:type" content="website">`,
		`<meta property="og:site_name" content="dmoyadev">`,
		`<meta property="og:url" content="${address[lang]}">`,
		`<meta property="og:locale" content="${locale[lang]}">`,
		`<meta property="og:locale:alternate" content="${locale[other(lang)]}">`,
		`<meta property="og:title" content="${who}">`,
		`<meta property="og:description" content="${share}">`,
		`<meta property="og:image" content="${picture}">`,
		`<meta property="og:image:type" content="image/jpeg">`,
		`<meta property="og:image:width" content="1200">`,
		`<meta property="og:image:height" content="630">`,
		`<meta property="og:image:alt" content="${card}">`,
		`<meta name="twitter:card" content="summary_large_image">`,
		`<meta name="twitter:title" content="${who}">`,
		`<meta name="twitter:description" content="${share}">`,
		`<meta name="twitter:image" content="${picture}">`,
		`<meta name="twitter:image:alt" content="${card}">`,
		`<link rel="manifest" href="${up}site.webmanifest">`,
		`<link rel="author" href="${up}humans.txt" type="text/plain">`,
		`<script type="application/ld+json">${JSON.stringify(facts(lang)).replaceAll('<', '\\u003c')}</script>`,
	];
}

export function sitemap() {
	const alternates = versions.map(([code, url]) => `\t\t<xhtml:link rel="alternate" hreflang="${code}" href="${url}"/>\n`).join('');
	const pages = LANGS.map(lang => `\t<url>\n\t\t<loc>${address[lang]}</loc>\n\t\t<lastmod>${today}</lastmod>\n${alternates}\t</url>\n`).join('');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages}</urlset>\n`;
}

export const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;
