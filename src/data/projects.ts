/**
 * Every project, in a few words: what goes on the cards and in the drawers. What their pages tell is in pages.ts, which is
 * only brought when somebody opens one. Changing the order or adding a project takes changing these two files.
 *
 * - `main` is the main project, the big one, with its two lists.
 * - `featured` are the cards that pile up. They carry one or two 3D toys: with two, the card splits in half.
 * - `shots` are the sites made in one go, in two columns.
 * - `chest` is the chest of drawers, drawer by drawer.
 */
export type ToyName = 'lynx' | 'mail' | 'calendar' | 'flats' | 'nobody' | 'tram' | 'mic' | 'coins' | 'bricks' | 'tent';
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

export interface Project extends Partial<Piece> {
	/** The last part of its address as well. */
	id: string;
	name: Text;
	/** What it is, in one go. */
	text: Text;
	color: CardColor;
	year: string;
	/** Made with webya.es. */
	webya?: boolean;
}

export type Star = Project & Piece;

export interface Twins {
	id: string;
	text: Text;
	color: CardColor;
	twins: [Star, Star];
}

export interface Drawer {
	id: string;
	name: Text;
	items: Project[];
	color: CardColor;
	/** Somebody sleeps in this one. */
	cat?: boolean;
}

const same = (name: string): Text => ({ es: name, en: name });

export const main: Star & { sides: { title: Text; items: Text[] }[] } = {
	id: 'gobernansa',
	name: same('gobernança'),
	year: '2026',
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
};

export const featured: (Star | Twins)[] = [
	{
		id: 'lnx',
		name: same('lnx'),
		year: '2024',
		text: {
			es: 'Mi librería de componentes para Vue. Treinta piezas que se manejan con el teclado, se entienden con los lectores de pantalla y saben apagar la luz.',
			en: 'My component library for Vue. Thirty pieces that work with the keyboard, get along with screen readers and know how to turn the lights off.',
		},
		toy: 'lynx',
		play: { es: 'Apagar la luz', en: 'Turn the lights off' },
		color: 'paper',
	},
	{
		id: 'multi-extensions',
		text: {
			es: 'Dos extensiones de Chrome para quien tiene demasiadas cuentas. Son gratis y no pasan tus cosas por ningún servidor.',
			en: 'Two Chrome extensions for people with too many accounts. They’re free and your stuff never goes through a server.',
		},
		color: 'yellow',
		twins: [
			{
				id: 'multi-inbox',
				name: same('Multi-Inbox'),
				year: '2026',
				toy: 'mail',
				play: { es: 'Abrir el sobre', en: 'Open the envelope' },
				text: { es: 'Todos tus correos de Gmail y Outlook en una sola lista, al lado de lo que estés haciendo.', en: 'All your Gmail and Outlook mail in a single list, right next to whatever you’re doing.' },
				color: 'yellow',
			},
			{
				id: 'multi-calendar',
				name: same('Multi-Calendar'),
				year: '2026',
				toy: 'calendar',
				play: { es: 'Pasar la hoja', en: 'Turn the page' },
				text: { es: 'Todos tus calendarios de Google juntos. Te busca un hueco libre y te avisa a tiempo.', en: 'All your Google calendars together. It finds you a free slot and gives you a nudge in time.' },
				color: 'blue',
			},
		],
	},
];

export const shots: Star[] = [
	{
		id: 'tranvia-de-jaen',
		name: { es: 'Tranvía de Jaén', en: 'Jaén tram' },
		year: '2026',
		text: {
			es: 'Horarios, paradas y precios, y si hay servicio ahora mismo. Pensada para abrirla con prisa y con mala cobertura.',
			en: 'Times, stops and fares, and whether it’s running right now. Made for opening in a hurry with bad signal.',
		},
		toy: 'tram',
		play: { es: 'Tocar la campana', en: 'Ring the bell' },
		color: 'green',
		webya: true,
	},
	{
		id: 'even-ross',
		name: same('Even Ross'),
		year: '2026',
		text: {
			es: 'Una empresa que dirige Nadie. Nadie le atenderá, Nadie vende más barato y Nadie ha pasado su proceso de selección.',
			en: 'A company run by Nobody. Nobody will answer your call, Nobody has lower prices and Nobody has made it through the hiring process.',
		},
		toy: 'nobody',
		play: { es: 'Saludar a Nadie', en: 'Wave at Nobody' },
		color: 'pink',
	},
];

export const chest: Drawer[] = [
	{
		id: 'work',
		name: { es: 'Herramientas de trabajo', en: 'Tools for work' },
		color: 'yellow',
		items: [
			{ id: 'gitlab-mr-previewer', name: same('GitLab MR Previewer'), year: '2026', color: 'yellow', text: { es: 'Los enlaces a merge requests se vuelven tarjetas dentro de Google Chat, con su estado y sus aprobaciones.', en: 'Turns merge request links into cards inside Google Chat, with their status and approvals.' } },
			{ id: 'bitbucket-artifact-previewer', name: same('Bitbucket Artifact Previewer'), year: '2026', color: 'blue', text: { es: 'Abre los artefactos de una pipeline sin el baile de descargar, abrir y borrar.', en: 'Opens pipeline artifacts without the download, open and delete dance.' } },
		],
	},
	{
		id: 'side',
		name: { es: 'Proyectos en paralelo', en: 'Side projects' },
		color: 'paper',
		items: [
			{ id: 'iartistsontheway', name: same('iArtistsOnTheWay'), year: '2024', color: 'pink', toy: 'mic', play: { es: 'Probar el micro', en: 'Test the mic' }, text: { es: 'Una red social para que artistas y promotores se encuentren.', en: 'A social network where artists and promoters find each other.' } },
			{ id: 'paytks', name: same('PayTKS'), year: '2023', color: 'green', toy: 'coins', play: { es: 'Cambiar de moneda', en: 'Change currency' }, text: { es: 'Una app para mandar dinero a cualquier parte, en varios idiomas, monedas y marcas.', en: 'An app for sending money anywhere, in several languages, currencies and brands.' } },
			{ id: 'buidify', name: same('Buidify'), year: '2020', color: 'paper', toy: 'bricks', play: { es: 'Poner otro ladrillo', en: 'Lay another brick' }, text: { es: 'Para que arquitectos y constructoras pidan precios y los comparen.', en: 'For architects and builders to ask for prices and compare them.' } },
		],
	},
	{
		id: 'old',
		name: { es: 'Proyectos antiguos', en: 'Old projects' },
		color: 'pink',
		items: [
			{ id: 'gudbooks', name: same('güdbooks'), year: '2024', color: 'yellow', text: { es: 'Para tener tus libros apuntados y no olvidar ninguna historia.', en: 'Keeps track of your books so you don’t forget a story.' } },
			{ id: 'genoma', name: same('genoma'), year: '2024', color: 'blue', text: { es: 'Tu árbol genealógico, empezando por quien tú quieras.', en: 'Your family tree, starting from whoever you like.' } },
			{ id: 'gas', name: same('gas!'), year: '2023', color: 'green', text: { es: 'Todos los repostajes de tus coches, en un solo sitio.', en: 'Every fill-up of every car, in one place.' } },
		],
	},
	{
		id: 'degree',
		name: { es: 'El fin de carrera', en: 'The final project' },
		color: 'green',
		items: [
			{ id: 'gescout', name: same('GeScout'), year: '2019', color: 'green', toy: 'tent', play: { es: 'Encender el farol', en: 'Light the lantern' }, text: { es: 'Para llevar un grupo scout desde el navegador. Le pusieron un 10 con matrícula de honor.', en: 'For running a scout group from the browser. It got a 10 out of 10, with honours.' } },
		],
	},
	{
		id: 'ancient',
		name: { es: 'Muy, muy antiguos', en: 'Really, really old' },
		color: 'blue',
		cat: true,
		items: [
			{ id: 'ikamu', name: same('ikamu'), year: '2019', color: 'pink', text: { es: 'Un montón de actividades cortas para montar gymkanas.', en: 'A pile of short activities for putting together scavenger hunts.' } },
			{ id: 'jaenrss', name: same('JaenRSS'), year: '2019', color: 'yellow', text: { es: 'Los periódicos de Jaén en un lector limpio.', en: 'Jaén’s newspapers in a clean reader.' } },
			{ id: 'api-eventos', name: { es: 'API de eventos', en: 'Events API' }, year: '2018', color: 'paper', text: { es: 'El motor de una web de eventos, con su lista de espera. De la carrera.', en: 'The engine of an events site, waiting list included. From my student days.' } },
			{ id: 'animal-adoption', name: same('Animal Adoption'), year: '2017', color: 'yellow', text: { es: 'Una web para adoptar perros y gatos. También de la carrera.', en: 'A site for adopting dogs and cats. Also from my student days.' } },
			{ id: 'sistema-solar', name: { es: 'Sistema solar', en: 'Solar system' }, year: '2016', color: 'blue', text: { es: 'Un sistema solar en OpenGL que se recorre en nave. Y se puede volar en pedazos.', en: 'A solar system in OpenGL that you fly through. And that you can blow to bits.' } },
		],
	},
];

/** All of them, in the order they go by when you jump from one page to the next. */
export const all: Project[] = [main, ...featured.flatMap(p => ('twins' in p ? p.twins : [p])), ...shots, ...chest.flatMap(d => d.items)];

export const find = (id: string) => all.find(p => p.id === id);
