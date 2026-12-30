/** Head tags, structured data, sitemap, robots and llms.txt. */
import { pages } from '../src/data/pages';
import { all, find } from '../src/data/projects';
import { dictionaries, type Lang } from '../src/i18n';
import { homePath, projectPath } from '../src/lib/routing/paths';

/** Search engines and link previews need absolute URLs. */
export const site = (process.env.SITE_URL ?? 'https://dmoya.dev').replace(/\/$/, '');

export const LANGS: Lang[] = ['es', 'en'];
const address: Record<Lang, string> = {
	es: `${site}/${homePath('es')}`,
	en: `${site}/${homePath('en')}`,
};
const projectAddress = (lang: Lang, id: string) => `${site}/${projectPath(lang, id)}`;
const locale: Record<Lang, string> = { es: 'es_ES', en: 'en_GB' };
const today = new Date().toISOString().slice(0, 10);
const other = (lang: Lang): Lang => (lang === 'es' ? 'en' : 'es');
const escape = (text: string) =>
	text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** hreflang alternates. x-default is English. */
const versionsOf = (at: (lang: Lang) => string) => [
	...LANGS.map((lang) => [lang, at(lang)] as const),
	['x-default', at('en')] as const,
];

function facts(lang: Lang) {
	const { meta } = dictionaries[lang];
	const spanish = lang === 'es';
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebSite',
				'@id': `${site}/#web`,
				url: `${site}/`,
				name: 'dmoyadev',
				alternateName: ['Dani Moya', 'dmoya.dev'],
				inLanguage: LANGS,
				publisher: { '@id': `${site}/#dani` },
			},
			{
				'@type': 'ProfilePage',
				'@id': `${address[lang]}#page`,
				url: address[lang],
				name: meta.title,
				description: meta.description,
				inLanguage: lang,
				dateModified: today,
				isPartOf: { '@id': `${site}/#web` },
				mainEntity: { '@id': `${site}/#dani` },
				primaryImageOfPage: {
					'@type': 'ImageObject',
					url: `${site}/img/og-${lang}.jpg`,
					width: 1200,
					height: 630,
				},
			},
			{
				'@type': 'Person',
				'@id': `${site}/#dani`,
				name: 'Dani Moya',
				alternateName: ['Daniel Moya Leiva', 'dmoyadev'],
				url: `${site}/`,
				image: `${site}/img/icon-512.png`,
				description: spanish
					? 'Ingeniero de software de Jaén, especializado en frontend y en Vue.'
					: 'Software engineer from Jaén, Spain, who specialises in frontend and Vue.',
				jobTitle: spanish
					? 'Ingeniero de software'
					: 'Software engineer',
				worksFor: { '@type': 'Organization', name: 'Quiktrak' },
				address: {
					'@type': 'PostalAddress',
					addressLocality: 'Jaén',
					addressCountry: 'ES',
				},
				alumniOf: {
					'@type': 'CollegeOrUniversity',
					name: 'Universidad de Jaén',
				},
				knowsAbout: spanish
					? [
						'Ingeniería de software',
						'Desarrollo frontend',
						'Vue.js',
						'Nuxt',
						'TypeScript',
						'Accesibilidad web',
					]
					: [
						'Software engineering',
						'Frontend development',
						'Vue.js',
						'Nuxt',
						'TypeScript',
						'Web accessibility',
					],
				knowsLanguage: ['es', 'en', 'fr', 'de'],
				seeks: {
					'@type': 'Demand',
					name: spanish
						? 'Encargos de desarrollo web y charlas'
						: 'Web development projects and talks',
				},
				sameAs: [
					'https://github.com/dmoyadev',
					'https://www.linkedin.com/in/dmoyadev/',
				],
			},
		],
	};
}

function projectFacts(lang: Lang, id: string) {
	const page = pages[id]!;
	const { name, year } = find(id)!;
	const url = projectAddress(lang, id);
	const step = (position: number, name: string, item: string) => ({
		'@type': 'ListItem',
		position,
		name,
		item,
	});
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebPage',
				'@id': `${url}#page`,
				url,
				name: page.title[lang],
				description: page.lead[lang],
				inLanguage: lang,
				dateModified: today,
				isPartOf: { '@id': `${site}/#web` },
				primaryImageOfPage: {
					'@type': 'ImageObject',
					url: projectPicture(lang, id),
					width: 1200,
					height: 630,
				},
				mainEntity: {
					'@type': 'CreativeWork',
					'@id': `${projectAddress('es', id)}#project`,
					name: name[lang],
					headline: page.kind[lang],
					description: page.lead[lang],
					dateCreated: year.slice(0, 4),
					creator: {
						'@type': 'Person',
						'@id': `${site}/#dani`,
						name: 'Dani Moya',
						url: `${site}/`,
					},
					...(page.links.length
						? {
							sameAs: page.links.map((link) => link.href),
						}
						: {}),
				},
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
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
	share: {
		type: 'website' | 'article';
		title: string;
		text: string;
		picture: string;
		alt: string;
	};
	facts: object;
}

/** `up` is the relative path to the root of the site. */
function tags(lang: Lang, up: string, {
	title,
	description,
	at,
	share,
	facts,
}: Page) {
	const [pageTitle, pageDescription, shareTitle, shareText, alt] = [
		title,
		description,
		share.title,
		share.text,
		share.alt,
	].map(escape);
	return [
		`<title>${pageTitle}</title>`,
		`<meta name="description" content="${pageDescription}">`,
		'<meta name="author" content="Dani Moya">',
		'<meta name="robots" content="max-image-preview:large">',
		`<link rel="canonical" href="${at(lang)}">`,
		...versionsOf(at).map(
			([code, url]) => `<link rel="alternate" hreflang="${code}" href="${url}">`,
		),
		`<meta property="og:type" content="${share.type}">`,
		'<meta property="og:site_name" content="dmoyadev">',
		`<meta property="og:url" content="${at(lang)}">`,
		`<meta property="og:locale" content="${locale[lang]}">`,
		`<meta property="og:locale:alternate" content="${locale[other(lang)]}">`,
		`<meta property="og:title" content="${shareTitle}">`,
		`<meta property="og:description" content="${shareText}">`,
		`<meta property="og:image" content="${share.picture}">`,
		'<meta property="og:image:type" content="image/jpeg">',
		'<meta property="og:image:width" content="1200">',
		'<meta property="og:image:height" content="630">',
		`<meta property="og:image:alt" content="${alt}">`,
		'<meta name="twitter:card" content="summary_large_image">',
		`<meta name="twitter:title" content="${shareTitle}">`,
		`<meta name="twitter:description" content="${shareText}">`,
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
		at: (to) => address[to],
		share: {
			type: 'website',
			title: `Dani Moya · ${meta.job}`,
			text: meta.share,
			picture: `${site}/img/og-${lang}.jpg`,
			alt: meta.card,
		},
		facts: facts(lang),
	});
}

/** Some projects have a translated name, so they get one picture per language. */
export function projectPicture(lang: Lang, id: string) {
	const { name } = find(id)!;
	const suffix = lang === 'en' && name.en !== name.es ? '-en' : '';
	return `${site}/img/og/${id}${suffix}.jpg`;
}

export function projectHead(lang: Lang, id: string, up: string) {
	const page = pages[id]!;
	const name = find(id)!.name[lang];
	return tags(lang, up, {
		title: `${page.title[lang]} · Dani Moya`,
		description: page.lead[lang],
		at: (to) => projectAddress(to, id),
		share: {
			type: 'article',
			title: page.title[lang],
			text: page.lead[lang],
			picture: projectPicture(lang, id),
			alt: lang === 'es'
				? `${name}, un proyecto de Dani Moya`
				: `${name}, a project by Dani Moya`,
		},
		facts: projectFacts(lang, id),
	});
}

export function sitemap() {
	const places = [
		(lang: Lang) => address[lang],
		...all.map(
			({ id }) =>
				(lang: Lang) =>
					projectAddress(lang, id),
		),
	];
	const entries = places.flatMap((at) => {
		const alternates = versionsOf(at)
			.map(([code, url]) => `\t\t<xhtml:link rel="alternate" hreflang="${code}" href="${url}"/>\n`)
			.join('');
		return LANGS.map(
			(lang) =>
				`\t<url>\n\t\t<loc>${at(lang)}</loc>\n\t\t<lastmod>${today}</lastmod>\n${alternates}\t</url>\n`,
		);
	});
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('')}</urlset>\n`;
}

export const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;

/** llms.txt may be read on its own, so its links are absolute. */
export function llms(text: string) {
	const list = all.map(
		({ id, name, text }) =>
			`- [${name.es}](${projectAddress('es', id)}): ${text.es} [${name.en}, in English](${projectAddress('en', id)}): ${text.en}`,
	);
	return text.replace('<!--projects-->', list.join('\n')).replaceAll('](./', `](${site}/`);
}
