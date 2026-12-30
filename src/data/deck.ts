import { says } from './slides';

/** Only the URLs, the images load when a talk is played. */
const files = import.meta.glob<string>('../assets/slides/*.webp', {
	eager: true,
	query: '?url',
	import: 'default',
});

export interface Slide {
	url: string;
	/** Everything it says. */
	text: string;
}

export function slidesOf(talk: string): Slide[] {
	return Object.keys(files)
		.filter((name) => name.includes(`/${talk}-`))
		.sort()
		.map((name, i) => ({ url: files[name]!, text: says[talk]?.[i] ?? '' }));
}
