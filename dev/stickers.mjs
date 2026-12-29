/**
 * Writes src/data/stickers.ts, the logos that are stuck on the page of each project, and src/data/gear-logos.ts, the ones
 * that visitors can put on a card of their own, out of simple-icons (CC0):
 *   npm install --no-save simple-icons && node dev/stickers.mjs
 * With STICKERS_FROM=/some/folder it takes them from there.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const from = process.env.STICKERS_FROM ?? new URL('../node_modules/simple-icons', import.meta.url).pathname;
const data = JSON.parse(readFileSync(`${from}/data/simple-icons.json`, 'utf8'));
const list = Array.isArray(data) ? data : data.icons;
const slugOf = title => title.toLowerCase().replaceAll('+', 'plus').replaceAll('.', 'dot').replaceAll('&', 'and').normalize('NFD').replaceAll(/[\u0300-\u036F]/g, '').replaceAll(/[^a-z\d]/g, '');

/** Ours, theirs, what people call it, and another colour when theirs cannot be seen on white. */
const wanted = [
	['vue', 'vuedotjs', 'Vue'], ['nuxt', 'nuxt', 'Nuxt', '#00b874'], ['typescript', 'typescript', 'TypeScript'], ['javascript', 'javascript', 'JavaScript', '#d9b700'],
	['vite', 'vite', 'Vite'], ['vitest', 'vitest', 'Vitest', '#22a855'], ['vitepress', 'vitepress', 'VitePress'], ['firebase', 'firebase', 'Firebase'], ['sass', 'sass', 'Sass'],
	['html5', 'html5', 'HTML'], ['css', 'css', 'CSS'], ['chrome', 'googlechrome', 'Chrome'], ['gemini', 'googlegemini', 'Gemini Nano'], ['angular', 'angular', 'Angular', '#dd0031'],
	['ionic', 'ionic', 'Ionic'], ['capacitor', 'capacitor', 'Capacitor'], ['php', 'php', 'PHP'], ['spring', 'spring', 'Spring'], ['bootstrap', 'bootstrap', 'Bootstrap'],
	['cplusplus', 'cplusplus', 'C++'], ['opengl', 'opengl', 'OpenGL'], ['gitlab', 'gitlab', 'GitLab'], ['bitbucket', 'bitbucket', 'Bitbucket'],
	/* Its logo is a cup of coffee, so it goes without one */
	['java', '', 'Java', '#e76f00'],
];

const own = readFileSync(new URL('../src/data/logos.ts', import.meta.url), 'utf8');
const lines = wanted.map(([name, slug, label, color]) => {
	if (!slug) {
		return `\t${name}: { label: '${label}', color: '${color}', path: '' },`;
	}
	const icon = list.find(i => (i.slug ?? slugOf(i.title)) === slug);
	/* The newest logos are already in logos.ts, with more care than here */
	const kept = own.match(new RegExp(`^\\t${name}: '([^']+)'`, 'm'))?.[1];
	const path = kept ?? readFileSync(`${from}/icons/${slug}.svg`, 'utf8').match(/ d="([^"]+)"/)[1];
	return `\t${name}: { label: '${label}', color: '${color ?? `#${icon.hex.toLowerCase()}`}', path: '${path}' },`;
});

writeFileSync(new URL('../src/data/stickers.ts', import.meta.url), `/**
 * The stickers on the page of each project: a logo of a single colour in a 24 by 24 box, and what it is called.
 * Made by dev/stickers.mjs. Every logo belongs to its owner.
 */
export const stickers = {
${lines.join('\n')}
} as const;

export type StickerName = keyof typeof stickers;
`);

/**
 * Ours, theirs, what people call it, another colour if theirs cannot be seen, and what goes behind the holes if they are
 * part of the drawing.
 */
const gear = [
	['vue', 'vuedotjs', 'Vue'], ['react', 'react', 'React'], ['angular', 'angular', 'Angular', '#dd0031'], ['svelte', 'svelte', 'Svelte'], ['nuxt', 'nuxt', 'Nuxt'],
	['next', 'nextdotjs', 'Next.js', '#ffffff', '#131415'], ['astro', 'astro', 'Astro'], ['typescript', 'typescript', 'TypeScript', '#3178c6', '#ffffff'], ['javascript', 'javascript', 'JavaScript', '#f7df1e', '#131415'],
	['html', 'html5', 'HTML', '#e34f26', '#ffffff'], ['css', 'css', 'CSS', '#8a4fd0', '#ffffff'], ['tailwind', 'tailwindcss', 'Tailwind'],
	['node', 'nodedotjs', 'Node.js'], ['python', 'python', 'Python', '#4b8bbe'], ['java', 'openjdk', 'Java', '#f89820'], ['php', 'php', 'PHP', '#8a8fd8', '#ffffff'], ['go', 'go', 'Go'],
	['rust', 'rust', 'Rust', '#ce5a2b'], ['ruby', 'ruby', 'Ruby'], ['dotnet', 'dotnet', '.NET', '#6a3fe0', '#ffffff'], ['laravel', 'laravel', 'Laravel'], ['django', 'django', 'Django', '#44b78b'],
	['cplusplus', 'cplusplus', 'C++', '#3a8fd1', '#ffffff'], ['postgres', 'postgresql', 'PostgreSQL', '#5b86f0', '#ffffff'], ['mysql', 'mysql', 'MySQL', '#5d9bc7'], ['mongo', 'mongodb', 'MongoDB'],
	['firebase', 'firebase', 'Firebase', '#ff7a2d'], ['swift', 'swift', 'Swift', '#f05138', '#ffffff'], ['kotlin', 'kotlin', 'Kotlin'], ['flutter', 'flutter', 'Flutter', '#45b8f0'],
	['docker', 'docker', 'Docker', '#2496ed'], ['kubernetes', 'kubernetes', 'Kubernetes', '#326ce5', '#ffffff'], ['linux', 'linux', 'Linux', '#fcc624', '#131415'], ['git', 'git', 'Git', '#f03c2e', '#ffffff'],
	['figma', 'figma', 'Figma'], ['wordpress', 'wordpress', 'WordPress', '#3a93bf', '#ffffff'],
];
const pieces = gear.map(([name, slug, label, color, plate]) => {
	const icon = list.find(i => (i.slug ?? slugOf(i.title)) === slug);
	const [, path] = readFileSync(`${from}/icons/${slug}.svg`, 'utf8').match(/ d="([^"]+)"/);
	return `\t${name}: { label: '${label}', color: '${color ?? `#${icon.hex.toLowerCase()}`}',${plate ? ` plate: '${plate}',` : ''} path: '${path}' },`;
});
writeFileSync(new URL('../src/data/gear-logos.ts', import.meta.url), `/**
 * What visitors can put on a card of their own: a logo in a 24 by 24 box, its colour and what goes behind its holes.
 * Made by dev/stickers.mjs. Every logo belongs to its owner.
 */
export const gearLogos = {
${pieces.join('\n')}
} as const;

export type GearName = keyof typeof gearLogos;
`);
console.log(`${lines.length} stickers and ${pieces.length} pieces of gear`);
