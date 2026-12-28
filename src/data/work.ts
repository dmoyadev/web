import type { Text } from './projects';

/** The staircase, from the latest to the oldest. */
export interface Job {
	id: string;
	name: Text;
	role: Text;
	/** Year and month. Without an end, it goes on. */
	from: string;
	to?: string;
	text: Text;
	with: string;
	color: 'yellow' | 'pink' | 'green' | 'blue' | 'paper';
	/** Projects that were going on at the same time. */
	meanwhile?: { name: string; years: string; text: Text }[];
}

const same = (text: string): Text => ({ es: text, en: text });

export const jobs: Job[] = [
	{
		id: 'quiktrak',
		name: same('Quiktrak'),
		role: same('Lead Frontend Engineer'),
		from: '2026-07',
		text: {
			es: 'Llevo el frontend de su plataforma de inspecciones, auditorías, inventario y gestión de riesgos. La usan cientos de clientes en Estados Unidos, Europa y Latinoamérica.',
			en: 'I lead the frontend of their platform for inspections, audits, inventory and risk management. Hundreds of customers use it across the US, Europe and Latin America.',
		},
		with: 'AngularJS, React, Twig, PHP',
		color: 'yellow',
	},
	{
		id: 'europcar',
		name: same('Europcar Mobility Group'),
		role: same('Senior Frontend Developer'),
		from: '2023-09',
		to: '2026-07',
		text: {
			es: 'Pasamos su plataforma principal de Nuxt 2 a Nuxt 3, la reordenamos de arriba abajo y la dejamos con más de 3.500 tests nuevos. También hicimos GeoPages, con más de 15.000 páginas de contenido.',
			en: 'We moved their main platform from Nuxt 2 to Nuxt 3, tidied it from top to bottom and left it with over 3,500 new tests. We also built GeoPages, with more than 15,000 pages of content.',
		},
		with: 'Nuxt, Pinia, Vitest, Jest, Contentful',
		color: 'pink',
		meanwhile: [{ name: 'iArtistsOnTheWay', years: '2024', text: { es: 'una red social para que artistas y promotores se encuentren.', en: 'a social network where artists and promoters find each other.' } }],
	},
	{
		id: 'pandago',
		name: same('PandaGo'),
		role: same('Senior Frontend Developer'),
		from: '2022-02',
		to: '2023-09',
		text: {
			es: 'Una plataforma para gestionar flotas de vehículos, la app para llevar sus averías, revisiones y papeles, y una herramienta para el equipo comercial.',
			en: 'A platform for managing vehicle fleets, the app for their repairs, check-ups and paperwork, and a tool for the sales team.',
		},
		with: 'Nuxt, Vue 3, Ionic, React',
		color: 'green',
		meanwhile: [{ name: 'PayTKS', years: '2023', text: { es: 'una app para mandar dinero a cualquier parte, en varios idiomas, monedas y marcas.', en: 'an app for sending money anywhere, in several languages, currencies and brands.' } }],
	},
	{
		id: 'tks',
		name: same('TKS'),
		role: same('Senior Full-stack Developer'),
		from: '2018-09',
		to: '2022-02',
		text: {
			es: 'Checks, una web para inspecciones y auditorías complicadas. MuseumMate, la app de guías de museo que dirigí yo. Y unos cuantos microservicios que lo sujetaban todo por detrás.',
			en: 'Checks, a site for complicated inspections and audits. MuseumMate, the museum guide app I led. And a few microservices holding everything up from behind.',
		},
		with: 'Vue 2, AngularJS, PHP, Node.js',
		color: 'blue',
		meanwhile: [{ name: 'Buidify', years: '2020–2022', text: { es: 'para que arquitectos y constructoras pidieran y compararan precios.', en: 'for architects and builders to ask for prices and compare them.' } }],
	},
	{
		id: 'freelance',
		name: { es: 'Por mi cuenta', en: 'On my own' },
		role: { es: 'Arquitectura y diseño web', en: 'Web architecture and design' },
		from: '2017',
		text: {
			es: 'Más de 15 webs para negocios de Jaén y Granada, desde el primer boceto hasta que están en marcha.',
			en: 'More than 15 websites for businesses in Jaén and Granada, from the first sketch until they’re up and running.',
		},
		with: 'Vue, React, WordPress',
		color: 'paper',
	},
];
