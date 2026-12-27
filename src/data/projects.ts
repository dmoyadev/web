/**
 * Los proyectos de la web. Para cambiar la lista basta con tocar este archivo:
 *
 * - `featured` son las tarjetas grandes, en el orden en que salen. Cada una lleva un juguete en 3D (`toy`), un color y
 *   sus enlaces. Si quitas una, las demás se recolocan solas.
 * - `drawer` es el cajón: una línea por proyecto.
 */
export type ToyName = 'lynx' | 'mail' | 'flats' | 'nobody' | 'tram' | 'shop';
export type CardColor = 'yellow' | 'pink' | 'green' | 'blue' | 'paper' | 'night';

export interface Text {
	es: string;
	en: string;
}

export interface Link {
	label: Text;
	href: string;
}

export interface Project {
	id: string;
	name: string;
	text: Text;
	toy: ToyName;
	/** What happens when you touch the toy. */
	play: Text;
	color: CardColor;
	links: Link[];
	webya?: boolean;
}

export interface SmallProject {
	name: string;
	year: string;
	text: Text;
	href?: string;
}

const same = (label: string): Text => ({ es: label, en: label });
const code: Text = { es: 'Código', en: 'Code' };

export const featured: Project[] = [
	{
		id: 'lnx',
		name: 'lnx',
		text: {
			es: 'Mi librería de componentes para Vue. Son unas treinta piezas con los deberes hechos: se manejan con el teclado, se entienden con los lectores de pantalla y saben apagar la luz.',
			en: 'My component library for Vue. About thirty pieces that have done their homework: they work with the keyboard, get along with screen readers and know how to turn the lights off.',
		},
		toy: 'lynx',
		play: { es: 'Apagar la luz', en: 'Turn the lights off' },
		color: 'blue',
		links: [
			{ label: { es: 'Ver los componentes', en: 'See the components' }, href: 'https://lnx.dmoya.dev/' },
			{ label: same('npm'), href: 'https://www.npmjs.com/package/lnxjs-components' },
			{ label: code, href: 'https://github.com/dmoyadev/lnx' },
		],
	},
	{
		id: 'multi-inbox',
		name: 'Multi-Inbox Checker Pro',
		text: {
			es: 'Todas tus bandejas de Gmail y Outlook en el panel lateral del navegador. Los resúmenes los escribe la IA que ya trae el navegador, así que tu correo no sale de tu ordenador.',
			en: 'All your Gmail and Outlook inboxes in the browser’s side panel. The summaries come from the AI built into the browser, so your mail never leaves your computer.',
		},
		toy: 'mail',
		play: { es: 'Abrir el sobre', en: 'Open the envelope' },
		color: 'yellow',
		links: [
			{ label: { es: 'Ver la web', en: 'Visit the site' }, href: 'https://multi-inbox.dmoya.dev/' },
			{ label: same('Chrome Web Store'), href: 'https://chromewebstore.google.com/detail/multi-inbox-checker/lamggikmhipanjolgabkdgkkdlnhhlcd' },
			{ label: code, href: 'https://github.com/dmoyadev/extension-multi-inbox' },
		],
	},
	{
		id: 'gobernansa',
		name: 'gobernança',
		text: {
			es: 'Para llevar una comunidad de vecinos sin acabar a gritos. El administrador de fincas tiene su programa y los vecinos su app, con los recibos, las juntas, las incidencias y las reservas.',
			en: 'For running a block of flats without anyone shouting. The property manager gets a proper tool and the neighbours get an app, with the bills, the meetings, the repairs and the bookings.',
		},
		toy: 'flats',
		play: { es: 'Llamar al telefonillo', en: 'Ring the buzzer' },
		color: 'pink',
		links: [
			{ label: { es: 'Ver la web', en: 'Visit the site' }, href: 'https://dmoyadev.github.io/gobernansa/' },
			{ label: code, href: 'https://github.com/dmoyadev/gobernansa' },
		],
	},
	{
		id: 'evenross',
		name: 'Even Ross',
		text: {
			es: 'Una empresa que dirige Nadie. Nadie le atenderá, Nadie vende más barato y Nadie ha superado su proceso de selección, que son cinco pruebas repartidas por internet.',
			en: 'A company run by Nobody. Nobody will answer your call, Nobody has lower prices and Nobody has made it through the hiring process, which is five puzzles scattered around the internet.',
		},
		toy: 'nobody',
		play: { es: 'Saludar a Nadie', en: 'Wave at Nobody' },
		color: 'paper',
		links: [
			{ label: { es: 'Hablar con Nadie', en: 'Talk to Nobody' }, href: 'https://evenross.com/' },
			{ label: code, href: 'https://github.com/dmoyadev/evenross' },
		],
	},
	{
		id: 'tranvia',
		name: 'Tranvía de Jaén',
		text: {
			es: 'El horario, las paradas y los precios del tranvía de Jaén, y si hay servicio ahora mismo. Pensada para abrirla con prisa y con mala cobertura.',
			en: 'Times, stops and fares for the tram in Jaén, and whether it’s running right now. Made for opening in a hurry with bad signal.',
		},
		toy: 'tram',
		play: { es: 'Tocar la campana', en: 'Ring the bell' },
		color: 'green',
		webya: true,
		links: [
			{ label: { es: 'Subir al tranvía', en: 'Hop on' }, href: 'https://tranviajaen.webya.es/' },
		],
	},
	{
		id: 'aqui-habia',
		name: 'Aquí había…',
		text: {
			es: 'Un plano de Jaén de noche. Cada luz es un comercio o un cine del centro que ya cerró, y cada uno tiene su web de homenaje.',
			en: 'A map of Jaén at night. Each light is a shop or a cinema that has closed down, and each one has its own tribute site.',
		},
		toy: 'shop',
		play: { es: 'Subir la persiana', en: 'Lift the shutter' },
		color: 'night',
		webya: true,
		links: [
			{ label: { es: 'Encender las luces', en: 'Turn on the lights' }, href: 'https://enjaenhabia.webya.es/' },
		],
	},
];

export const drawer: SmallProject[] = [
	{ name: 'GitLab MR Previewer', year: '2026', text: { es: 'Los enlaces a merge requests se vuelven tarjetas dentro de Google Chat, con su estado y sus aprobaciones.', en: 'Turns merge request links into cards inside Google Chat, with their status and approvals.' }, href: 'https://github.com/dmoyadev/extension-gitlab-mr-preview' },
	{ name: 'Bitbucket Artifact Previewer', year: '2026', text: { es: 'Abre los artefactos de una pipeline sin el baile de descargar, abrir y borrar.', en: 'Opens pipeline artifacts without the download, open and delete dance.' }, href: 'https://github.com/dmoyadev/extension-bitbucket-artifact-previewer' },
	{ name: 'güdbooks', year: '2024', text: { es: 'Para tener tus libros apuntados y no olvidar ninguna historia.', en: 'Keeps track of your books so you don’t forget a story.' }, href: 'https://github.com/dmoyadev/gudbooks' },
	{ name: 'genoma', year: '2024', text: { es: 'Tu árbol genealógico, empezando por quien tú quieras.', en: 'Your family tree, starting from whoever you like.' }, href: 'https://github.com/dmoyadev/genoma' },
	{ name: 'gas!', year: '2023', text: { es: 'Todos los repostajes de tus coches, en un solo sitio.', en: 'Every fill-up of every car, in one place.' }, href: 'https://github.com/dmoyadev/gas' },
	{ name: 'Pokédev', year: '2022', text: { es: 'Una Pokédex con Vue 3, TypeScript y la PokéAPI.', en: 'A Pokédex with Vue 3, TypeScript and the PokéAPI.' }, href: 'https://github.com/dmoyadev/pokedev' },
	{ name: 'wa-extractor', year: '2021', text: { es: 'Convierte un chat exportado de WhatsApp en una página que se lee bien.', en: 'Turns an exported WhatsApp chat into a page you can actually read.' }, href: 'https://github.com/dmoyadev/wa-extractor' },
	{ name: 'JaenRSS', year: '2019', text: { es: 'Los periódicos de Jaén en un lector limpio.', en: 'Jaén’s newspapers in a clean reader.' }, href: 'https://github.com/dmoyadev/JaenRSS' },
	{ name: 'ikamu', year: '2019', text: { es: 'Un montón de actividades cortas para montar gymkanas.', en: 'A pile of short activities for putting together scavenger hunts.' }, href: 'https://dmoyadev.github.io/ikamu/' },
	{ name: 'GeScout', year: '2019', text: { es: 'Mi trabajo de fin de grado: llevar una asociación scout desde el navegador.', en: 'My final degree project: running a scout group from the browser.' } },
	{ name: 'Los de la carrera', year: '2016', text: { es: 'Un sistema solar en OpenGL con nave y todo, una web para adoptar mascotas y una API de eventos.', en: 'From my student days: a solar system in OpenGL, spaceship included, a pet adoption site and an events API.' } },
];
