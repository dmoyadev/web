/**
 * Turns the logos in tools/assets/raw/logos into the outlines that the cards extrude: node
 * tools/assets/logos.mjs Needs npm run preview:models running (three.js reads the SVG with the
 * browser) and Playwright, like pictures.mjs.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const raw = new URL('./raw/logos/', import.meta.url);
const read = (name) => readFileSync(new URL(`${name}.svg`, raw), 'utf8');
/** A plate with letters cut out of it. The letters come out as their own layer. */
const plates = new Set(['php', 'css']);
const names = readdirSync(raw)
	.filter((file) => file.endsWith('.svg'))
	.map((file) => file.replace('.svg', ''))
	.sort();

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5612/tools/preview/mark.html');
const solids = await page.evaluate(
	async (files) => {
		const { SVGLoader } = await import('/node_modules/three/examples/jsm/loaders/SVGLoader.js');
		const area = (points) =>
			Math.abs(
				points.reduce((sum, point, i) => {
					const next = points[(i + 1) % points.length];
					return sum + point.x * next.y - point.y * next.x;
				}, 0) / 2,
			);
		const inside = (point, outline) => {
			let isInside = false;
			for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
				if (
					outline[i].y > point.y !== outline[j].y > point.y &&
					point.x <
						((outline[j].x - outline[i].x) * (point.y - outline[i].y)) /
						(outline[j].y - outline[i].y) +
						outline[i].x
				) {
					isInside = !isInside;
				}
			}
			return isInside;
		};
		/* Drops the points that change nothing */
		const thin = (points, error) => {
			const keep = [...points];
			for (let i = 0; keep.length > 3 && i < keep.length;) {
				const before = keep[(i + keep.length - 1) % keep.length];
				const point = keep[i];
				const after = keep[(i + 1) % keep.length];
				const long = Math.hypot(after.x - before.x, after.y - before.y);
				const off =
					long < 1e-6
						? 0
						: Math.abs(
							(after.x - before.x) * (before.y - point.y) -
							(before.x - point.x) * (after.y - before.y),
						) / long;
				if (off < error) {
					keep.splice(i, 1);
				} else {
					i++;
				}
			}
			return keep;
		};
		return files.map(({ name, text, plate }) => {
			const { paths, xml } = new SVGLoader().parse(text);
			const [x, y, width, height] = xml.getAttribute('viewBox').split(' ').map(Number);
			const size = Math.max(width, height);
			const out = (outline) =>
				thin(outline, size * 0.0009)
					.map((point) =>
						[
							Math.round(((point.x - x - width / 2) / size) * 2400),
							Math.round((-(point.y - y - height / 2) / size) * 2400),
						].join(' '),
					)
					.join(' ');
			let layers = paths.map((path) =>
				SVGLoader.createShapes(path).map((form) => {
					const { shape, holes } = form.extractPoints(9);
					return [shape, ...holes];
				}),
			);
			if (plate) {
				const all = layers.flat().sort((a, b) => area(b[0]) - area(a[0]));
				const [base, ...holes] = all[0];
				layers = [
					[[base]],
					holes.map((letter) => [
						letter,
						...all
							.slice(1)
							.map((shape) => shape[0])
							.filter((shape) => inside(shape[0], letter)),
					]),
				];
			}
			const drawn = layers.map((shapes) => shapes.map((shape) => shape.map(out).join('|')));
			/* Some files draw the same thing twice */
			return [
				name,
				drawn.filter((layer, i) => i === drawn.findIndex((other) => other.join() === layer.join())),
			];
		});
	},
	names.map((name) => ({ name, text: read(name), plate: plates.has(name) })),
);
/* The gradient goes along as a grid of colours, seen through the box of its first shape */
const GRID = 12;
const paints = await page.evaluate(
	async ({ files, GRID }) =>
		Object.fromEntries(
			await Promise.all(
				files.map(async ({ name, text, shape }) => {
					const img = new Image();
					img.src = `data:image/svg+xml,${encodeURIComponent(text.replace('<svg ', '<svg preserveAspectRatio="none" '))}`;
					await img.decode();
					const [width, height] = new DOMParser()
						.parseFromString(text, 'image/svg+xml')
						.documentElement.getAttribute('viewBox')
						.split(' ')
						.slice(2)
						.map(Number);
					document.body.insertAdjacentHTML('beforeend', shape);
					const box = document.body.lastElementChild.querySelector('path').getBBox();
					const canvas = Object.assign(document.createElement('canvas'), {
						width: GRID * 10,
						height: GRID * 10,
					});
					const ctx = canvas.getContext('2d');
					const zoom = [canvas.width / box.width, canvas.height / box.height];
					ctx.drawImage(img, -box.x * zoom[0], -box.y * zoom[1], width * zoom[0], height * zoom[1]);
					/* Bottom up, like the textures */
					return [
						name,
						Array.from({ length: GRID * GRID }, (_, i) => {
							const { data } = ctx.getImageData(
								(i % GRID) * 10 + 5,
								(GRID - 1 - Math.floor(i / GRID)) * 10 + 5,
								1,
								1,
							);
							return [...data.slice(0, 3)]
								.map((channel) => channel.toString(16).padStart(2, '0'))
								.join('');
						}).join(''),
					];
				}),
			),
		),
	{
		files: readdirSync(new URL('paint/', raw)).map((file) => ({
			name: file.replace('.svg', ''),
			text: readFileSync(new URL(`paint/${file}`, raw), 'utf8'),
			shape: read(file.replace('.svg', '')),
		})),
		GRID,
	},
);
await browser.close();

const flat = readdirSync(new URL('flat/', raw))
	.sort()
	.map((file) => [
		file.replace('.svg', ''),
		readFileSync(new URL(`flat/${file}`, raw), 'utf8').match(/ d="([^"]+)"/)[1],
	]);
const key = (name) => ({ nodedotjs: 'node', vuedotjs: 'vue' })[name] ?? name;
const quote = (text) => `'${text}'`;
const head = (what) => `/**
 * ${what}
 * Made by tools/assets/logos.mjs out of the official files. Every logo belongs to its owner.
 */
`;
writeFileSync(
	new URL('../../src/data/generated/logos.ts', import.meta.url),
	`${head('Logos to be drawn with a single colour, in a 24 by 24 box.')}export const logos = {
${flat.map(([name, path]) => `	${key(name)}: ${quote(path)},`).join('\n')}
} as const;

export type LogoName = keyof typeof logos;
`,
);
writeFileSync(
	new URL('../../src/data/generated/logo-outlines.ts', import.meta.url),
	`${head('Logos to be extruded: layers, made of shapes, made of an outline and its holes. They are 2400 units wide, around the 0.')}export const outlines = {
${solids.map(([name, layers]) => `	${key(name)}: [\n${layers.map((shapes) => `		[${shapes.map(quote).join(', ')}],`).join('\n')}\n	],`).join('\n')}
};

export type OutlineName = keyof typeof outlines;

/** Colours of the ones with a gradient: a square grid, from the bottom left corner. */
export const paints = {
${Object.entries(paints)
	.map(([name, grid]) => `	${key(name)}: ${quote(grid)},`)
	.join('\n')}
};
`,
);
console.log(
	solids
		.map(
			([name, layers]) =>
				`${name}: ${layers.map((layer) => `${layer.length} shapes, ${layer.join('|').split(/[ |]/).length / 2} points`).join(' / ')}`,
		)
		.join('\n'),
);
