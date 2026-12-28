/**
 * Turns the logos in dev/raw/logos into the outlines that the cards extrude: node dev/logos.mjs
 * It needs the dev pages running (npx vite -c dev/vite.config.ts), because three.js reads the SVG with the browser,
 * and Playwright, like pictures.mjs.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const raw = new URL('./raw/logos/', import.meta.url);
const read = name => readFileSync(new URL(`${name}.svg`, raw), 'utf8');
/** The ones that are a plate with letters cut out of it. The letters come out as a layer of their own. */
const plates = new Set(['php', 'css']);
const names = readdirSync(raw).filter(f => f.endsWith('.svg')).map(f => f.replace('.svg', '')).sort();

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5612/dev/mark.html');
const solids = await page.evaluate(async (files) => {
	const { SVGLoader } = await import('/node_modules/three/examples/jsm/loaders/SVGLoader.js');
	const area = p => Math.abs(p.reduce((sum, a, i) => sum + a.x * p[(i + 1) % p.length].y - a.y * p[(i + 1) % p.length].x, 0) / 2);
	const inside = (q, p) => {
		let is = false;
		for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
			if ((p[i].y > q.y) !== (p[j].y > q.y) && q.x < ((p[j].x - p[i].x) * (q.y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) {
				is = !is;
			}
		}
		return is;
	};
	/* Points that change nothing go away */
	const thin = (p, error) => {
		const keep = [...p];
		for (let i = 0; keep.length > 3 && i < keep.length;) {
			const a = keep[(i + keep.length - 1) % keep.length];
			const b = keep[i];
			const c = keep[(i + 1) % keep.length];
			const long = Math.hypot(c.x - a.x, c.y - a.y);
			const off = long < 1e-6 ? 0 : Math.abs((c.x - a.x) * (a.y - b.y) - (a.x - b.x) * (c.y - a.y)) / long;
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
		const [x, y, w, h] = xml.getAttribute('viewBox').split(' ').map(Number);
		const size = Math.max(w, h);
		const out = p => thin(p, size * 0.0009).map(q => [Math.round(((q.x - x - w / 2) / size) * 2400), Math.round((-(q.y - y - h / 2) / size) * 2400)].join(' ')).join(' ');
		let layers = paths.map(path => SVGLoader.createShapes(path).map((s) => {
			const { shape, holes } = s.extractPoints(9);
			return [shape, ...holes];
		}));
		if (plate) {
			const all = layers.flat().sort((a, b) => area(b[0]) - area(a[0]));
			const [base, ...holes] = all[0];
			layers = [[[base]], holes.map(letter => [letter, ...all.slice(1).map(s => s[0]).filter(s => inside(s[0], letter))])];
		}
		const drawn = layers.map(shapes => shapes.map(s => s.map(out).join('|')));
		/* Some files draw the same thing twice */
		return [name, drawn.filter((l, i) => i === drawn.findIndex(m => m.join() === l.join()))];
	});
}, names.map(name => ({ name, text: read(name), plate: plates.has(name) })));
/* The one with a gradient takes it along as a grid of colours, seen through the box of its first shape */
const GRID = 12;
const paints = await page.evaluate(async ({ files, GRID }) => Object.fromEntries(await Promise.all(files.map(async ({ name, text, shape }) => {
	const img = new Image();
	img.src = `data:image/svg+xml,${encodeURIComponent(text.replace('<svg ', '<svg preserveAspectRatio="none" '))}`;
	await img.decode();
	const [w, h] = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement.getAttribute('viewBox').split(' ').slice(2).map(Number);
	document.body.insertAdjacentHTML('beforeend', shape);
	const box = document.body.lastElementChild.querySelector('path').getBBox();
	const canvas = Object.assign(document.createElement('canvas'), { width: GRID * 10, height: GRID * 10 });
	const c = canvas.getContext('2d');
	const zoom = [canvas.width / box.width, canvas.height / box.height];
	c.drawImage(img, -box.x * zoom[0], -box.y * zoom[1], w * zoom[0], h * zoom[1]);
	/* From the bottom up, like the textures */
	return [name, Array.from({ length: GRID * GRID }, (_, i) => {
		const { data } = c.getImageData((i % GRID) * 10 + 5, (GRID - 1 - Math.floor(i / GRID)) * 10 + 5, 1, 1);
		return [...data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('');
	}).join('')];
}))), { files: readdirSync(new URL('paint/', raw)).map(f => ({ name: f.replace('.svg', ''), text: readFileSync(new URL(`paint/${f}`, raw), 'utf8'), shape: read(f.replace('.svg', '')) })), GRID });
await browser.close();

const flat = readdirSync(new URL('flat/', raw)).sort().map(f => [f.replace('.svg', ''), readFileSync(new URL(`flat/${f}`, raw), 'utf8').match(/ d="([^"]+)"/)[1]]);
const key = name => ({ nodedotjs: 'node', vuedotjs: 'vue' })[name] ?? name;
const quote = s => `'${s}'`;
const head = what => `/**
 * ${what}
 * Made by dev/logos.mjs out of the official files. Every logo belongs to its owner.
 */
`;
writeFileSync(new URL('../src/data/logos.ts', import.meta.url), `${head('Logos to be drawn with a single colour, in a 24 by 24 box.')}export const logos = {
${flat.map(([name, d]) => `	${key(name)}: ${quote(d)},`).join('\n')}
} as const;

export type LogoName = keyof typeof logos;
`);
writeFileSync(new URL('../src/three/models/logos.ts', import.meta.url), `${head('Logos to be extruded: layers, made of shapes, made of an outline and its holes. They are 2400 units wide, around the 0.')}export const outlines = {
${solids.map(([name, layers]) => `	${key(name)}: [\n${layers.map(shapes => `		[${shapes.map(quote).join(', ')}],`).join('\n')}\n	],`).join('\n')}
};

export type OutlineName = keyof typeof outlines;

/** Colours of the ones with a gradient: a square grid, from the bottom left corner. */
export const paints = {
${Object.entries(paints).map(([name, grid]) => `	${key(name)}: ${quote(grid)},`).join('\n')}
};
`);
console.log(solids.map(([name, layers]) => `${name}: ${layers.map(s => `${s.length} shapes, ${s.join('|').split(/[ |]/).length / 2} points`).join(' / ')}`).join('\n'));
