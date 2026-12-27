import type { Text } from './projects';

export interface Talk {
	id: string;
	/** What it says on the cartridge. The talks are in Spanish, and so are their names. */
	label: [string, string];
	title: string;
	date: string;
	text: Text;
	color: 'yellow' | 'pink' | 'green' | 'blue';
	slides?: string;
	pdf: string;
}

export const talks: Talk[] = [
	{
		id: 'slidev',
		label: ['Code First', 'Slides'],
		title: 'Code First Slides: domina Slidev',
		date: '2026-03-17',
		text: { es: 'Hacer presentaciones con Markdown y Vue, para quien prefiere programar a mover cajitas.', en: 'Making slides with Markdown and Vue, for people who would rather code than push boxes around.' },
		color: 'green',
		slides: 'https://talks.dmoya.dev/2026/code-first-slides/',
		pdf: 'https://github.com/dmoyadev/talks/blob/main/2026-03-17-code-first-slides-domina-slidev/slides.pdf',
	},
	{
		id: 'typescript',
		label: ['Píldoras', 'de TypeScript'],
		title: 'Píldoras de TypeScript avanzado',
		date: '2025-11-17',
		text: { es: 'Tipos avanzados en dosis pequeñas, de las que se tragan sin agua.', en: 'Advanced types in small doses, the kind you can swallow without water.' },
		color: 'blue',
		slides: 'https://talks.dmoya.dev/2025/pildoras-ts/',
		pdf: 'https://github.com/dmoyadev/talks/blob/main/2025-11-17-pildoras-ts/slides.pdf',
	},
	{
		id: 'vue',
		label: ['Vuenvenidos', 'a Vue'],
		title: 'Vuenvenidos a Vue',
		date: '2025-03-04',
		text: { es: 'La primera charla que daría a quien nunca ha tocado Vue. El título lo elegí yo, sí.', en: 'Where I’d start with someone who has never touched Vue. The pun works better in Spanish.' },
		color: 'pink',
		pdf: 'https://github.com/dmoyadev/talks/blob/main/2025-03-04-vuenvenidos-a-vue/slides.pdf',
	},
];
