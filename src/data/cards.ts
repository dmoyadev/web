import type { Text } from './projects';

/** The six cards in the pack. The big number on each one is a real fact. */
export type ArtName = 'dani' | 'vue' | 'degree' | 'tongues' | 'scouts' | 'cats';

export interface Card {
	id: ArtName;
	name: Text;
	kind: Text;
	/** Price in springs, as in any card game. */
	cost: number;
	color: 'yellow' | 'green' | 'blue' | 'pink' | 'night' | 'orange';
	skills: { name: Text; text: Text }[];
	figure: { value: string; label: Text };
}

const same = (text: string): Text => ({ es: text, en: text });

export const cards: Card[] = [
	{
		id: 'dani',
		name: same('Dani Moya'),
		kind: { es: 'Ingeniero de software', en: 'Software engineer' },
		cost: 5,
		color: 'yellow',
		skills: [
			{ name: { es: 'Un poco de todo', en: 'A bit of everything' }, text: { es: 'Frontend, backend, apps, bases de datos y lo que surja.', en: 'Frontend, backend, apps, databases and whatever comes up.' } },
			{ name: { es: 'Cuello elástico', en: 'Stretchy neck' }, text: { es: 'Se estira todo lo que mida la página.', en: 'Stretches as far as the page goes.' } },
		],
		figure: { value: '2018', label: { es: 'en esto desde', en: 'at it since' } },
	},
	{
		id: 'vue',
		name: same('Vue'),
		kind: { es: 'Especialidad', en: 'Speciality' },
		cost: 4,
		color: 'green',
		skills: [
			{ name: { es: 'Con papeles', en: 'Certified' }, text: { es: 'Vue Developer en 2024 y Senior Vue Developer en 2025.', en: 'Vue Developer in 2024 and Senior Vue Developer in 2025.' } },
			{ name: { es: 'Hace combo con', en: 'Combos with' }, text: { es: 'Nuxt, TypeScript, Vite, Vitest, Ionic, Node.js y PHP.', en: 'Nuxt, TypeScript, Vite, Vitest, Ionic, Node.js and PHP.' } },
		],
		figure: { value: '2', label: { es: 'certificados oficiales', en: 'official certificates' } },
	},
	{
		id: 'degree',
		name: { es: 'Informática', en: 'Computer science' },
		kind: { es: 'Carrera', en: 'Degree' },
		cost: 4,
		color: 'blue',
		skills: [
			{ name: { es: 'Universidad de Jaén', en: 'University of Jaén' }, text: { es: 'De 2014 a 2019, por la rama de ingeniería del software.', en: '2014 to 2019, on the software engineering track.' } },
			{ name: { es: 'Carta de viaje', en: 'Travel card' }, text: { es: 'Un curso entero de Erasmus en la THI, en Alemania.', en: 'A full Erasmus year at the THI, in Germany.' } },
		],
		figure: { value: '10', label: { es: 'con matrícula en el fin de grado', en: 'out of 10, with honours, for the final project' } },
	},
	{
		id: 'tongues',
		name: { es: 'Idiomas', en: 'Languages' },
		kind: { es: 'Habilidad', en: 'Skill' },
		cost: 2,
		color: 'pink',
		skills: [
			{ name: { es: 'De corrido', en: 'Fluent' }, text: { es: 'Español de Jaén e inglés, con un C2.', en: 'Spanish, the Jaén kind, and English (C2).' } },
			{ name: { es: 'Con las manos', en: 'With his hands' }, text: { es: 'Francés (A2) y alemán (A1).', en: 'French (A2) and German (A1).' } },
		],
		figure: { value: '4', label: { es: 'idiomas, unos más que otros', en: 'languages, some more than others' } },
	},
	{
		id: 'scouts',
		name: same('Scouts'),
		kind: { es: 'Voluntariado', en: 'Volunteering' },
		cost: 3,
		color: 'night',
		skills: [
			{ name: { es: 'Siempre listo', en: 'Be prepared' }, text: { es: 'Al frente del Grupo Scout San Bartolomé de 2014 a 2022.', en: 'Ran Grupo Scout San Bartolomé from 2014 to 2022.' } },
			{ name: { es: 'Norma del campamento', en: 'Campsite rule' }, text: { es: 'Deja los sitios, y el código, mejor de como los encontró.', en: 'Leaves places, and code, better than he found them.' } },
		],
		figure: { value: '+15', label: { es: 'años con pañoleta', en: 'years in a neckerchief' } },
	},
	{
		id: 'cats',
		name: { es: 'Tokyo y Río', en: 'Tokyo and Río' },
		kind: { es: 'Compañía', en: 'Company' },
		cost: 1,
		color: 'orange',
		skills: [
			{ name: { es: 'Dos por una', en: 'Two for one' }, text: { es: 'Tokyo es la calicó y Río, la naranja.', en: 'Tokyo is the calico and Río is the orange one.' } },
			{ name: { es: 'Atraco perfecto', en: 'Perfect heist' }, text: { es: 'Te levantas un segundo y la silla ya es suya.', en: 'Get up for a second and your chair is theirs.' } },
		],
		figure: { value: '0', label: { es: 'ganas de trabajar', en: 'interest in working' } },
	},
];
