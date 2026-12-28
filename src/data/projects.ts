/**
 * The projects on the page. Changing the list only takes changing this file:
 *
 * - `main` is the main project, the big one, with its two lists.
 * - `featured` are the cards that pile up. They carry one or two 3D toys: with two, the card splits in half.
 * - `shots` are the sites made in one go, in two columns.
 * - `chest` is the chest of drawers, drawer by drawer.
 */
export type ToyName = 'lynx' | 'mail' | 'calendar' | 'flats' | 'nobody' | 'tram';
export type CardColor = 'yellow' | 'pink' | 'green' | 'blue' | 'paper';

export interface Text {
	es: string;
	en: string;
}

export interface Link {
	label: Text;
	href: string;
}

export interface Piece {
	toy: ToyName;
	/** What happens when you touch the toy. */
	play: Text;
}

export interface Project extends Piece {
	id: string;
	name: string;
	text: Text;
	color: CardColor;
	links: Link[];
	webya?: boolean;
}

export interface Twins {
	id: string;
	name: string;
	text: Text;
	color: CardColor;
	twins: (Piece & { name: string; text: Text; links: Link[] })[];
}

export interface SmallProject {
	name: string;
	year: string;
	text: Text;
	href?: string;
}

export interface Drawer {
	id: string;
	name: Text;
	items: SmallProject[];
	color: 'yellow' | 'pink' | 'green' | 'blue';
	/** Somebody sleeps in this one. */
	cat?: boolean;
}

const same = (label: string): Text => ({ es: label, en: label });
const code: Text = { es: 'Código', en: 'Code' };
const visit: Text = { es: 'Ver la web', en: 'Visit the site' };

export const main: Project & { sides: { title: Text; items: Text[] }[] } = {
	id: 'gobernansa',
	name: 'gobernança',
	text: {
		es: 'Para llevar una comunidad de vecinos sin acabar a gritos. Es el programa del despacho y la app del vecino, en uno.',
		en: 'For running a block of flats without anyone shouting. The property manager’s software and the neighbours’ app, in one.',
	},
	toy: 'flats',
	play: { es: 'Llamar al telefonillo', en: 'Ring the buzzer' },
	color: 'blue',
	sides: [
		{
			title: { es: 'El administrador', en: 'The manager' },
			items: [
				{ es: 'Pasa los recibos y lleva las cuentas', en: 'Sends the bills and keeps the books' },
				{ es: 'Convoca juntas, con sus votos y su acta firmada', en: 'Calls meetings, votes and signed minutes included' },
				{ es: 'Sigue cada avería hasta que se arregla', en: 'Follows every repair until it’s done' },
			],
		},
		{
			title: { es: 'El vecino', en: 'The neighbour' },
			items: [
				{ es: 'Avisa de una avería con una foto', en: 'Reports a problem with a photo' },
				{ es: 'Vota, o delega el voto, desde el sofá', en: 'Votes, or hands over their vote, from the sofa' },
				{ es: 'Reserva la pista sin llamar a nadie', en: 'Books the court without calling anyone' },
			],
		},
	],
	links: [
		{ label: visit, href: 'https://dmoyadev.github.io/gobernansa/' },
		{ label: code, href: 'https://github.com/dmoyadev/gobernansa' },
	],
};

export const featured: (Project | Twins)[] = [
	{
		id: 'lnx',
		name: 'lnx',
		text: {
			es: 'Mi librería de componentes para Vue. Son unas treinta piezas con los deberes hechos: se manejan con el teclado, se entienden con los lectores de pantalla y saben apagar la luz.',
			en: 'My component library for Vue. About thirty pieces that have done their homework: they work with the keyboard, get along with screen readers and know how to turn the lights off.',
		},
		toy: 'lynx',
		play: { es: 'Apagar la luz', en: 'Turn the lights off' },
		color: 'pink',
		links: [
			{ label: { es: 'Ver los componentes', en: 'See the components' }, href: 'https://lnx.dmoya.dev/' },
			{ label: same('npm'), href: 'https://www.npmjs.com/package/lnxjs-components' },
			{ label: code, href: 'https://github.com/dmoyadev/lnx' },
		],
	},
	{
		id: 'multi-extensions',
		name: 'multi-extensions',
		text: {
			es: 'Dos extensiones de Chrome para quien tiene demasiadas cuentas. Viven en el panel lateral, son gratis y no pasan tus cosas por ningún servidor.',
			en: 'Two Chrome extensions for people with too many accounts. They live in the side panel, they’re free and your stuff never goes through a server.',
		},
		color: 'yellow',
		twins: [
			{
				name: 'Multi-Inbox',
				toy: 'mail',
				play: { es: 'Abrir el sobre', en: 'Open the envelope' },
				text: {
					es: 'Todos tus correos de Gmail y Outlook en una sola lista. Los resúmenes los escribe la IA que ya trae el navegador.',
					en: 'All your Gmail and Outlook mail in a single list. The summaries come from the AI built into the browser.',
				},
				links: [
					{ label: visit, href: 'https://multi-inbox.dmoya.dev/' },
					{ label: same('Chrome Web Store'), href: 'https://chromewebstore.google.com/detail/multi-inbox-checker/lamggikmhipanjolgabkdgkkdlnhhlcd' },
				],
			},
			{
				name: 'Multi-Calendar',
				toy: 'calendar',
				play: { es: 'Pasar la hoja', en: 'Turn the page' },
				text: {
					es: 'Todos tus calendarios de Google juntos. Te busca un hueco libre y te avisa cinco minutos antes de cada cosa.',
					en: 'All your Google calendars together. It finds you a free slot and gives you a nudge five minutes before everything.',
				},
				links: [
					{ label: visit, href: 'https://multi-calendar.dmoya.dev/' },
					{ label: code, href: 'https://github.com/dmoyadev/extension-multi-calendar' },
				],
			},
		],
	},
];

export const shots: Project[] = [
	{
		id: 'tranvia',
		name: 'Tranvía de Jaén',
		text: {
			es: 'Horarios, paradas y precios, y si hay servicio ahora mismo. Pensada para abrirla con prisa y con mala cobertura.',
			en: 'Times, stops and fares, and whether it’s running right now. Made for opening in a hurry with bad signal.',
		},
		toy: 'tram',
		play: { es: 'Tocar la campana', en: 'Ring the bell' },
		color: 'green',
		webya: true,
		links: [{ label: { es: 'Subir al tranvía', en: 'Hop on' }, href: 'https://tranviajaen.webya.es/' }],
	},
	{
		id: 'evenross',
		name: 'Even Ross',
		text: {
			es: 'Una empresa que dirige Nadie. Nadie le atenderá, Nadie vende más barato y Nadie ha pasado su proceso de selección.',
			en: 'A company run by Nobody. Nobody will answer your call, Nobody has lower prices and Nobody has made it through the hiring process.',
		},
		toy: 'nobody',
		play: { es: 'Saludar a Nadie', en: 'Wave at Nobody' },
		color: 'paper',
		links: [
			{ label: { es: 'Hablar con Nadie', en: 'Talk to Nobody' }, href: 'https://evenross.com/' },
			{ label: code, href: 'https://github.com/dmoyadev/evenross' },
		],
	},
];

export const chest: Drawer[] = [
	{
		id: 'work',
		name: { es: 'Herramientas de trabajo', en: 'Tools for work' },
		color: 'yellow',
		items: [
			{ name: 'GitLab MR Previewer', year: '2026', text: { es: 'Los enlaces a merge requests se vuelven tarjetas dentro de Google Chat, con su estado y sus aprobaciones.', en: 'Turns merge request links into cards inside Google Chat, with their status and approvals.' }, href: 'https://github.com/dmoyadev/extension-gitlab-mr-preview' },
			{ name: 'Bitbucket Artifact Previewer', year: '2026', text: { es: 'Abre los artefactos de una pipeline sin el baile de descargar, abrir y borrar.', en: 'Opens pipeline artifacts without the download, open and delete dance.' }, href: 'https://github.com/dmoyadev/extension-bitbucket-artifact-previewer' },
		],
	},
	{
		id: 'old',
		name: { es: 'Proyectos antiguos', en: 'Old projects' },
		color: 'pink',
		items: [
			{ name: 'güdbooks', year: '2024', text: { es: 'Para tener tus libros apuntados y no olvidar ninguna historia.', en: 'Keeps track of your books so you don’t forget a story.' }, href: 'https://github.com/dmoyadev/gudbooks' },
			{ name: 'genoma', year: '2024', text: { es: 'Tu árbol genealógico, empezando por quien tú quieras.', en: 'Your family tree, starting from whoever you like.' }, href: 'https://github.com/dmoyadev/genoma' },
			{ name: 'gas!', year: '2023', text: { es: 'Todos los repostajes de tus coches, en un solo sitio.', en: 'Every fill-up of every car, in one place.' }, href: 'https://github.com/dmoyadev/gas' },
		],
	},
	{
		id: 'degree',
		name: { es: 'El fin de carrera', en: 'The final project' },
		color: 'green',
		items: [
			{ name: 'GeScout', year: '2019', text: { es: 'Mi trabajo de fin de grado, para llevar un grupo scout desde el navegador. Le pusieron un 10 con matrícula de honor.', en: 'My final degree project, for running a scout group from the browser. It got a 10 out of 10, with honours.' } },
		],
	},
	{
		id: 'ancient',
		name: { es: 'Muy, muy antiguos', en: 'Really, really old' },
		color: 'blue',
		cat: true,
		items: [
			{ name: 'ikamu', year: '2019', text: { es: 'Un montón de actividades cortas para montar gymkanas.', en: 'A pile of short activities for putting together scavenger hunts.' }, href: 'https://dmoyadev.github.io/ikamu/' },
			{ name: 'JaenRSS', year: '2019', text: { es: 'Los periódicos de Jaén en un lector limpio.', en: 'Jaén’s newspapers in a clean reader.' }, href: 'https://github.com/dmoyadev/JaenRSS' },
			{ name: 'Los de la carrera', year: '2016', text: { es: 'Un sistema solar en OpenGL con nave y todo, una web para adoptar mascotas y una API de eventos.', en: 'From my student days: a solar system in OpenGL, spaceship included, a pet adoption site and an events API.' } },
		],
	},
];
