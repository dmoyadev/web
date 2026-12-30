import type { GearName } from './generated/gear-logos';
import type { LogoName } from './generated/logos';
import type { Text } from './projects';

/**
 * In order. Six per pack, the last one of each is the special one. `guest` is the one that visitors
 * make.
 */
export type CardId =
	| 'typescript'
	| 'vitest'
	| 'server'
	| 'nuxt'
	| 'vue'
	| 'dani'
	| 'css'
	| 'apps'
	| 'degree'
	| 'tongues'
	| 'scouts'
	| 'cats'
	| 'guest';
export type Suit = 'screen' | 'code' | 'server' | 'pocket' | 'street' | 'spring';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legend';
const STAR = 'm6 .3 1.700 3.700 4 .5-3 2.700.8 4L6 9.200 2.500 11.200l.8-4-3-2.700 4-.5z';
/** Rarity icons, 12 by 12. */
export const SIGNS: Record<Rarity, string> = {
	common: 'M6 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
	uncommon: 'M6 .8 11.200 6 6 11.200.8 6z',
	rare: STAR,
	legend: STAR,
};

export interface Attack {
	cost: number;
	name: Text;
	text: Text;
	hit?: Text;
}

export interface Card {
	id: CardId;
	suit: Suit;
	rarity: Rarity;
	stage: Text;
	from?: Text;
	name: Text;
	/** Ten life points per year since these, added up. */
	born?: number[];
	life?: Text;
	line: Text;
	combo?: LogoName[];
	/** Only for the guest: what they picked, and the width of their name in average letters. */
	gear?: GearName[];
	wide?: number;
	attacks: [Attack, Attack];
	weak: Text;
	tough: Text;
	flee: number;
	story: Text;
	/** Credit for the logo, when its licence asks for it. */
	credit?: Text;
}

const same = (text: string): Text => ({ es: text, en: text });
const basic: Text = { es: 'Básica', en: 'Basic' };
const level = (number: number): Text => ({ es: `Nivel ${number}`, en: `Stage ${number}` });

export const PACK = 6;

export const cards: Card[] = [
	{
		id: 'typescript',
		suit: 'code',
		rarity: 'uncommon',
		stage: level(1),
		from: {
			es: 'Evoluciona de JavaScript',
			en: 'Evolves from JavaScript',
		},
		name: same('TypeScript'),
		born: [2012],
		line: {
			es: 'Lenguaje · Nació en 2012',
			en: 'Language · Born in 2012',
		},
		combo: ['javascript', 'vue', 'node'],
		attacks: [
			{
				cost: 1,
				name: { es: 'Píldoras', en: 'Pills' },
				text: {
					es: 'En 2025 di una charla sobre sus rincones más raros.',
					en: 'In 2025 I gave a talk about its strangest corners.',
				},
				hit: same('8 h'),
			},
			{
				cost: 3,
				name: { es: 'Línea roja', en: 'Red squiggle' },
				text: same("Type 'string' is not assignable to type 'never'."),
				hit: same('2322'),
			},
		],
		weak: same('any ×2'),
		tough: same('undefined –30'),
		flee: 1,
		story: {
			es: 'Te lleva la contraria por tu bien.',
			en: 'It only argues for your own good.',
		},
	},
	{
		id: 'vitest',
		suit: 'code',
		rarity: 'common',
		stage: basic,
		name: same('Vitest'),
		born: [2021],
		line: { es: 'Tests · Nació en 2021', en: 'Tests · Born in 2021' },
		combo: ['jest', 'cypress', 'vite'],
		attacks: [
			{
				cost: 1,
				name: { es: 'Rojo, verde, a casa', en: 'Red, green, go home' },
				text: {
					es: 'También con Jest y con Cypress, según el proyecto.',
					en: 'Jest and Cypress too, depending on the project.',
				},
			},
			{
				cost: 4,
				name: { es: 'Red de seguridad', en: 'Safety net' },
				text: {
					es: 'Los tests unitarios que añadimos a la plataforma de Europcar.',
					en: 'The unit tests we added to Europcar’s platform.',
				},
				hit: { es: '3.500', en: '3,500' },
			},
		],
		weak: { es: 'viernes ×2', en: 'Fridays ×2' },
		tough: same('refactors –30'),
		flee: 1,
		story: {
			es: 'Si está en verde, se duerme mejor.',
			en: 'When it’s green, you sleep better.',
		},
	},
	{
		id: 'server',
		suit: 'server',
		rarity: 'uncommon',
		stage: basic,
		name: { es: 'Node y PHP', en: 'Node & PHP' },
		born: [2009, 1995],
		line: {
			es: 'Servidor · De 2009 y de 1995',
			en: 'Server · From 2009 and 1995',
		},
		combo: ['mysql', 'sqlite', 'firebase'],
		attacks: [
			{
				cost: 2,
				name: { es: 'Exportar', en: 'Export' },
				text: {
					es: 'Microservicios que sacan PDF y hojas de cálculo.',
					en: 'Microservices that churn out PDFs and spreadsheets.',
				},
				hit: same('.pdf'),
			},
			{
				cost: 3,
				name: same('WebSockets'),
				text: {
					es: 'Las tareas largas van por detrás y avisan al acabar.',
					en: 'Long jobs run at the back and shout when they’re done.',
				},
				hit: same('ws://'),
			},
		],
		weak: same('CORS ×2'),
		tough: same('Safari –30'),
		flee: 3,
		story: {
			es: 'No se le ve, pero si falta se nota.',
			en: 'You never see it, until it’s gone.',
		},
		credit: {
			es: 'Logo de PHP: Colin Viebrock, CC BY-SA 4.0',
			en: 'PHP logo: Colin Viebrock, CC BY-SA 4.0',
		},
	},
	{
		id: 'nuxt',
		suit: 'screen',
		rarity: 'uncommon',
		stage: level(2),
		from: { es: 'Evoluciona de Vue', en: 'Evolves from Vue' },
		name: same('Nuxt'),
		born: [2016],
		line: {
			es: 'Framework · Nació en 2016',
			en: 'Framework · Born in 2016',
		},
		combo: ['vue', 'pinia', 'typescript'],
		attacks: [
			{
				cost: 2,
				name: { es: 'Mudanza', en: 'Moving house' },
				text: {
					es: 'Pasamos la plataforma de Europcar de Nuxt 2 a Nuxt 3.',
					en: 'We moved Europcar’s platform from Nuxt 2 to Nuxt 3.',
				},
				hit: same('+1'),
			},
			{
				cost: 3,
				name: { es: 'Lluvia de páginas', en: 'Raining pages' },
				text: {
					es: 'GeoPages, un proyecto de SEO con todas estas y alguna más.',
					en: 'GeoPages, an SEO project with this many, and a few more.',
				},
				hit: { es: '15.000', en: '15,000' },
			},
		],
		weak: { es: 'hidratación ×2', en: 'hydration ×2' },
		tough: same('F5 –30'),
		flee: 2,
		story: {
			es: 'Rutas, servidor y manías incluidas.',
			en: 'Routes, server and quirks included.',
		},
	},
	{
		id: 'vue',
		suit: 'screen',
		rarity: 'rare',
		stage: level(1),
		from: { es: 'Evoluciona de Vue 2', en: 'Evolves from Vue 2' },
		name: same('Vue'),
		born: [2014],
		line: {
			es: 'Mi especialidad · Nació en 2014',
			en: 'My speciality · Born in 2014',
		},
		combo: ['nuxt', 'pinia', 'vite'],
		attacks: [
			{
				cost: 2,
				name: { es: 'Reactividad', en: 'Reactivity' },
				text: {
					es: 'Cambias una cosa y se entera todo el mundo.',
					en: 'Change one thing and everybody finds out.',
				},
				hit: same('ref()'),
			},
			{
				cost: 4,
				name: { es: 'Con papeles', en: 'Certified' },
				text: {
					es: 'Certificado oficial en 2024, y el de senior en 2025.',
					en: 'Official certificate in 2024, and the senior one in 2025.',
				},
				hit: same('×2'),
			},
		],
		weak: same('React ×2'),
		tough: same('jQuery –30'),
		flee: 1,
		story: {
			es: 'Mi segunda lengua materna.',
			en: 'My second mother tongue.',
		},
		credit: {
			es: 'Logo de Vue: Evan You, CC BY-NC-SA 4.0',
			en: 'Vue logo: Evan You, CC BY-NC-SA 4.0',
		},
	},
	{
		id: 'dani',
		suit: 'spring',
		rarity: 'legend',
		stage: { es: 'Nivel senior', en: 'Senior stage' },
		from: {
			es: 'Evoluciona abriendo sobres',
			en: 'Evolves by opening packs',
		},
		name: same('Dani Moya'),
		born: [2018],
		line: {
			es: 'Ingeniero de software · En esto desde 2018',
			en: 'Software engineer · At it since 2018',
		},
		combo: ['react', 'angular', 'git', 'figma'],
		attacks: [
			{
				cost: 0,
				name: { es: 'Cuello elástico', en: 'Stretchy neck' },
				text: {
					es: 'Se estira todo lo que mida la página.',
					en: 'Stretches as far as the page goes.',
				},
				hit: same('100vh'),
			},
			{
				cost: 5,
				name: { es: 'Un poco de todo', en: 'A bit of everything' },
				text: {
					es: 'Frontend, backend, apps, bases de datos y lo que surja.',
					en: 'Frontend, backend, apps, databases and whatever comes up.',
				},
				hit: same('n+1'),
			},
		],
		weak: { es: 'gatas ×2', en: 'cats ×2' },
		tough: { es: 'lunes –30', en: 'Mondays –30' },
		flee: 4,
		story: {
			es: 'Tirada limitada. Solo se imprimió uno.',
			en: 'Limited edition. They only printed one.',
		},
	},
	{
		id: 'css',
		suit: 'pocket',
		rarity: 'uncommon',
		stage: basic,
		name: same('CSS'),
		born: [1996],
		line: { es: 'Estilo · Nació en 1996', en: 'Style · Born in 1996' },
		combo: ['sass', 'html5', 'figma'],
		attacks: [
			{
				cost: 1,
				name: { es: 'Centrar un div', en: 'Centre a div' },
				text: {
					es: 'A la primera. Bueno, a la segunda.',
					en: 'First try. All right, second.',
				},
				hit: same('50%'),
			},
			{
				cost: 3,
				name: { es: 'Librería propia', en: 'Homemade library' },
				text: {
					es: 'lnx, mis componentes de Vue, con temas y modo oscuro.',
					en: 'lnx, my own Vue components, with themes and dark mode.',
				},
				hit: same('×30'),
			},
		],
		weak: same('!important ×2'),
		tough: { es: 'tablas –30', en: 'tables –30' },
		flee: 1,
		story: {
			es: 'Parece fácil hasta que lo abres en otro navegador.',
			en: 'Looks easy until you open it in another browser.',
		},
	},
	{
		id: 'apps',
		suit: 'pocket',
		rarity: 'uncommon',
		stage: basic,
		name: same('Apps'),
		born: [2013, 2018],
		line: {
			es: 'Móvil · Ionic (2013) y Capacitor (2018)',
			en: 'Mobile · Ionic (2013) and Capacitor (2018)',
		},
		combo: ['vue', 'typescript', 'html5'],
		attacks: [
			{
				cost: 2,
				name: { es: 'Flota de bolsillo', en: 'Pocket fleet' },
				text: {
					es: 'La app de PandaGo para llevar vehículos, averías y papeles.',
					en: 'PandaGo’s app for vehicles, breakdowns and paperwork.',
				},
				hit: same('PWA'),
			},
			{
				cost: 3,
				name: { es: 'Marca blanca', en: 'White label' },
				text: {
					es: 'PayTKS: un código para varias marcas, idiomas y monedas.',
					en: 'PayTKS: one codebase, several brands, languages and currencies.',
				},
				hit: same('€/$'),
			},
		],
		weak: same('Safari ×2'),
		tough: { es: 'modo avión –30', en: 'flight mode –30' },
		flee: 1,
		story: {
			es: 'Cabe en el bolsillo y no pesa nada.',
			en: 'Fits in your pocket and weighs nothing.',
		},
	},
	{
		id: 'degree',
		suit: 'code',
		rarity: 'common',
		stage: basic,
		name: { es: 'Informática', en: 'Computer science' },
		life: same('50'),
		line: {
			es: 'Carrera · Universidad de Jaén, 2014-2019',
			en: 'Degree · University of Jaén, 2014-2019',
		},
		attacks: [
			{
				cost: 2,
				name: { es: 'Carta de viaje', en: 'Travel card' },
				text: {
					es: 'Un curso entero de Erasmus en la THI, en Alemania.',
					en: 'A full Erasmus year at the THI, in Germany.',
				},
				hit: { es: '+1 año', en: '+1 yr' },
			},
			{
				cost: 4,
				name: { es: 'Fin de grado', en: 'Final project' },
				text: {
					es: 'GeSCout, para llevar un grupo scout. Con matrícula.',
					en: 'GeSCout, for running a scout group. With honours.',
				},
				hit: same('10'),
			},
		],
		weak: { es: 'madrugar ×2', en: 'mornings ×2' },
		tough: { es: 'apuntes –30', en: 'old notes –30' },
		flee: 2,
		story: {
			es: 'Por la rama de ingeniería del software.',
			en: 'On the software engineering track.',
		},
	},
	{
		id: 'tongues',
		suit: 'street',
		rarity: 'common',
		stage: basic,
		name: { es: 'Idiomas', en: 'Languages' },
		life: same('40'),
		line: {
			es: 'Habilidad · Cuatro, unos más que otros',
			en: 'Skill · Four, some more than others',
		},
		attacks: [
			{
				cost: 1,
				name: { es: 'De corrido', en: 'Fluent' },
				text: {
					es: 'Español de Jaén e inglés.',
					en: 'Spanish, the Jaén kind, and English.',
				},
				hit: same('C2'),
			},
			{
				cost: 2,
				name: { es: 'Con las manos', en: 'With his hands' },
				text: {
					es: 'Francés (A2) y alemán (A1). Para un bar, sobra.',
					en: 'French (A2) and German (A1). Plenty for a bar.',
				},
				hit: same('A2'),
			},
		],
		weak: { es: 'falsos amigos ×2', en: 'false friends ×2' },
		tough: { es: 'subtítulos –30', en: 'subtitles –30' },
		flee: 1,
		story: {
			es: '«Ea» sigue sin traducción.',
			en: '“Ea” still has no translation.',
		},
	},
	{
		id: 'scouts',
		suit: 'street',
		rarity: 'rare',
		stage: basic,
		name: same('Scouts'),
		life: same('150'),
		line: {
			es: 'Voluntariado · Grupo San Bartolomé',
			en: 'Volunteering · Grupo San Bartolomé',
		},
		attacks: [
			{
				cost: 2,
				name: { es: 'Siempre listo', en: 'Be prepared' },
				text: {
					es: 'Años con pañoleta, y al frente del grupo de 2014 a 2022.',
					en: 'Years in a neckerchief, running the group from 2014 to 2022.',
				},
				hit: same('+15'),
			},
			{
				cost: 3,
				name: { es: 'Norma del campamento', en: 'Campsite rule' },
				text: {
					es: 'Deja los sitios, y el código, mejor de como los encontró.',
					en: 'Leaves places, and code, better than he found them.',
				},
			},
		],
		weak: { es: 'lluvia ×2', en: 'rain ×2' },
		tough: { es: 'mosquitos –30', en: 'mosquitoes –30' },
		flee: 0,
		story: {
			es: 'Siempre lleva cuerda, por si acaso.',
			en: 'Always carries some rope, just in case.',
		},
	},
	{
		id: 'cats',
		suit: 'street',
		rarity: 'rare',
		stage: { es: 'Básicas', en: 'Basic' },
		name: { es: 'Tokyo y Río', en: 'Tokyo and Río' },
		/* In Spain cats have seven lives. In English they get nine */
		life: { es: '7+7', en: '9+9' },
		line: {
			es: 'Compañía · Una calicó y una naranja',
			en: 'Company · One calico and one orange',
		},
		attacks: [
			{
				cost: 0,
				name: { es: 'Paseo por el teclado', en: 'Keyboard stroll' },
				text: {
					es: 'Firman el código antes que tú.',
					en: 'They sign off the code before you do.',
				},
				hit: same('ñññ6'),
			},
			{
				cost: 1,
				name: { es: 'Atraco perfecto', en: 'Perfect heist' },
				text: {
					es: 'Te levantas un segundo y la silla ya es suya.',
					en: 'Get up for a second and your chair is theirs.',
				},
			},
		],
		weak: { es: 'cajas ×2', en: 'boxes ×2' },
		tough: { es: 'órdenes –99', en: 'orders –99' },
		flee: 0,
		story: {
			es: 'No hacen nada y mandan ellas.',
			en: 'They do nothing and they’re in charge.',
		},
	},
];

export const lifeOf = (card: Card, year: number) =>
	card.born?.reduce((sum, birth) => sum + (year - birth) * 10, 0);

export const packOf = (index: number) => Math.floor(index / PACK);
