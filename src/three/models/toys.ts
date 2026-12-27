import { type Sdf, box, capsule, chain, cylinder, ellipsoid, intersect, mirrorX, rotate, smoothSubtract, smoothUnion, smoothstep, sphere, subtract, torus, union } from '../sdf';
import { type MeshData, linear, mesh } from '../mesher';

/**
 * The toys of the project cards. All of them ride on a spring, like the ones in playgrounds.
 * Units: a toy is about 2 wide, and it sits on y = 0.
 */
export type Parts = Record<string, MeshData>;

const INK = '#17181a';
const PAPER = '#fbf6ea';
const YELLOW = '#ffe93b';
const PINK = '#ff4fcf';
const GREEN = '#5ff03e';
const BLUE = '#3ea6ff';

interface PartSpec {
	shape: Sdf;
	min: [number, number, number];
	max: [number, number, number];
	color: string | ((x: number, y: number, z: number) => readonly [number, number, number]);
	cell?: number;
	/** Modelled at the origin and placed later, so the rest of the toy must not cast shade on it. */
	loose?: boolean;
}

function sculpt(parts: Record<string, PartSpec>, quality: number, scene?: Sdf): Parts {
	const all = scene ?? union(...Object.values(parts).filter(p => !p.loose).map(p => p.shape));
	return Object.fromEntries(Object.entries(parts).map(([name, p]) => {
		const color = p.color;
		return [name, mesh({ shape: p.shape, min: p.min, max: p.max, cell: (p.cell ?? 0.045) / quality, color: typeof color === 'string' ? linear(color) : color as never }, p.loose ? p.shape : all)];
	}));
}

/** lnx: a component with the ears of a lynx. The eyes are radio buttons and the mouth is a switch. */
export function lynx(q: number): Parts {
	const block = box(0, 0.95, 0, 0.98, 0.86, 0.62, 0.24);
	const ears = mirrorX(chain([[0.62, 1.7, 0, 0.3], [0.76, 2.1, 0, 0.16], [0.84, 2.36, 0, 0.04]], 0.08));
	const screen = box(0, 0.95, 0.66, 0.8, 0.66, 0.1, 0.16);
	const body = subtract(smoothUnion(0.08, block, ears), screen);
	const glass = box(0, 0.95, 0.5, 0.78, 0.64, 0.08, 0.05);
	const tufts = mirrorX(smoothUnion(0.02, capsule([0.835, 2.28, 0], [0.98, 2.7, -0.02], 0.055, 0.012), capsule([0.835, 2.3, 0], [0.87, 2.58, 0], 0.04, 0.01)));
	const slot = smoothSubtract(0.02, box(0, 0.62, 0.6, 0.42, 0.17, 0.09, 0.085), box(0, 0.62, 0.7, 0.34, 0.1, 0.08, 0.05));
	const rings = mirrorX(torus('z', [0.37, 1.22, 0.6], 0.19, 0.05));
	return sculpt({
		body: { shape: body, min: [-1.05, 0, -0.7], max: [1.05, 2.45, 0.7], color: PINK },
		glass: { shape: glass, min: [-0.85, 0.25, 0.38], max: [0.85, 1.65, 0.62], color: INK, cell: 0.05 },
		tufts: { shape: tufts, min: [-1.05, 2.18, -0.1], max: [1.05, 2.78, 0.1], color: INK, cell: 0.024 },
		slot: { shape: slot, min: [-0.46, 0.4, 0.48], max: [0.46, 0.84, 0.74], color: PAPER, cell: 0.024 },
		knob: { loose: true, shape: ellipsoid(0, 0, 0, 0.13, 0.13, 0.1), min: [-0.16, -0.16, -0.13], max: [0.16, 0.16, 0.13], color: YELLOW, cell: 0.024 },
		rings: { shape: rings, min: [-0.66, 0.94, 0.52], max: [0.66, 1.5, 0.7], color: PAPER, cell: 0.024 },
		dot: { loose: true, shape: sphere(0, 0, 0, 0.1), min: [-0.13, -0.13, -0.13], max: [0.13, 0.13, 0.13], color: GREEN, cell: 0.022 },
	}, q, union(body, glass, slot, rings));
}

/** Multi-Inbox: an envelope with something on a spring inside. */
export function mail(q: number): Parts {
	const outer = box(0, 0.75, 0, 1.12, 0.75, 0.24, 0.14);
	const pocket = box(0, 1.1, 0, 0.98, 0.95, 0.12, 0.05);
	const body = subtract(outer, pocket);
	const seam = union(
		capsule([-1.0, 0.16, 0.25], [-0.18, 0.78, 0.25], 0.026),
		capsule([1.0, 0.16, 0.25], [0.18, 0.78, 0.25], 0.026),
	);
	/* The flap hangs from y = 0 so it can turn on its hinge */
	const flap: Sdf = (x, y, z) => {
		const wide = 1.08 * (1 + Math.min(0, y) / 0.86);
		const d = Math.max(Math.abs(x) - wide, y - 0.02, -y - 0.86);
		return Math.max(d * 0.72, Math.abs(z) - 0.035) - 0.045;
	};
	const letter = box(0, 0, 0, 0.8, 0.52, 0.035, 0.03);
	const lines = union(box(-0.12, 0.2, 0.045, 0.52, 0.035, 0.02, 0.015), box(0.02, 0.02, 0.045, 0.64, 0.035, 0.02, 0.015), box(-0.2, -0.16, 0.045, 0.42, 0.035, 0.02, 0.015));
	const badge = cylinder('z', [0, 0, 0], 0.3, 0.09, 0.06);
	return sculpt({
		body: { shape: body, min: [-1.2, -0.05, -0.32], max: [1.2, 1.55, 0.32], color: PAPER },
		seam: { shape: seam, min: [-1.05, 0.1, 0.2], max: [1.05, 0.84, 0.3], color: '#e8dcc4', cell: 0.02 },
		flap: { loose: true, shape: flap, min: [-1.2, -0.98, -0.1], max: [1.2, 0.12, 0.1], color: '#ffd9f3', cell: 0.034 },
		letter: { loose: true, shape: union(letter, lines), min: [-0.85, -0.57, -0.06], max: [0.85, 0.57, 0.09], color: (_, __, z) => linear(z > 0.045 ? BLUE : '#ffffff'), cell: 0.034 },
		badge: { loose: true, shape: badge, min: [-0.35, -0.35, -0.14], max: [0.35, 0.35, 0.14], color: PINK, cell: 0.03 },
	}, q, union(body, seam));
}

/** gobernança: a block of flats. The windows are apart, so the lights can go on and off. */
export function flats(q: number): Parts {
	const tower = box(0, 1.2, 0, 0.78, 1.2, 0.56, 0.16);
	const roof = box(0, 2.42, 0, 0.88, 0.1, 0.66, 0.07);
	const hut = box(0.36, 2.62, -0.08, 0.24, 0.2, 0.24, 0.05);
	const balcony = union(box(-0.36, 0.83, 0.6, 0.24, 0.04, 0.14, 0.03), box(0.36, 1.43, 0.6, 0.24, 0.04, 0.14, 0.03), box(-0.36, 2.03, 0.6, 0.24, 0.04, 0.14, 0.03));
	const door = smoothUnion(0.01, box(0, 0.24, 0.57, 0.2, 0.26, 0.04, 0.03), cylinder('z', [0, 0.48, 0.57], 0.2, 0.04, 0.02));
	const bushes = smoothUnion(0.05, sphere(-0.62, 0.12, 0.62, 0.2), sphere(-0.42, 0.08, 0.68, 0.14), sphere(0.6, 0.12, 0.62, 0.18), sphere(0.78, 0.09, 0.5, 0.15));
	const holes = union(...[0.36, -0.36].flatMap(x => [0.98, 1.58, 2.14].map(y => box(x, y, 0.56, 0.17, 0.19, 0.06, 0.04))));
	return sculpt({
		body: { shape: subtract(tower, holes), min: [-0.85, -0.02, -0.62], max: [0.85, 2.45, 0.62], color: BLUE },
		roof: { shape: union(roof, hut), min: [-0.95, 2.28, -0.72], max: [0.95, 2.86, 0.72], color: PAPER },
		balcony: { shape: balcony, min: [-0.65, 0.75, 0.42], max: [0.65, 2.1, 0.78], color: PAPER, cell: 0.032 },
		door: { shape: door, min: [-0.24, -0.05, 0.5], max: [0.24, 0.72, 0.64], color: INK, cell: 0.03 },
		bushes: { shape: bushes, min: [-0.9, -0.12, 0.3], max: [1, 0.36, 0.86], color: GREEN },
		window: { loose: true, shape: box(0, 0, 0, 0.16, 0.18, 0.03, 0.03), min: [-0.19, -0.21, -0.06], max: [0.19, 0.21, 0.06], color: '#ffffff', cell: 0.034 },
	}, q);
}

/** Even Ross: whoever is wearing this is not there. */
export function nobody(q: number): Parts {
	const brim = ellipsoid(0, 0, 0, 1.0, 0.09, 0.86);
	const crown = smoothUnion(0.12, ellipsoid(0, 0.3, 0, 0.62, 0.5, 0.58), cylinder('y', [0, 0.14, 0], 0.62, 0.14, 0.08));
	const hat = smoothUnion(0.07, brim, intersect(crown, (_, y) => -y));
	const ribbon: Sdf = (x, y, z) => Math.max(Math.abs(Math.hypot(x / 0.66, z / 0.62) - 1) * 0.6 - 0.035, Math.abs(y - 0.13) - 0.075) - 0.012;
	const rims = union(mirrorX(torus('z', [0.33, 0, 0], 0.24, 0.045)), chain([[-0.1, 0.05, 0.02, 0.035], [0, 0.09, 0.05, 0.035], [0.1, 0.05, 0.02, 0.035]], 0.02), mirrorX(capsule([0.57, 0.05, 0], [0.66, 0.06, -0.62], 0.032, 0.028)));
	const knot = box(0, 0, 0.02, 0.11, 0.13, 0.1, 0.07);
	const wing = mirrorX(smoothUnion(0.05, box(0.34, 0, 0, 0.2, 0.2, 0.08, 0.07), box(0.16, 0, 0, 0.1, 0.09, 0.07, 0.05)));
	const collar = mirrorX(rotate(box(0.3, -0.1, 0.1, 0.32, 0.1, 0.05, 0.03), [0.3, -0.1, 0.1], 0, 0.3, -0.35));
	const moustache = mirrorX(chain([[0.0, 0.01, 0, 0.07], [0.14, -0.025, 0.01, 0.1], [0.32, -0.02, -0.03, 0.075], [0.47, 0.09, -0.09, 0.02]], 0.09));
	return sculpt({
		hat: { loose: true, shape: hat, min: [-1.08, -0.12, -0.95], max: [1.08, 0.85, 0.95], color: INK },
		ribbon: { loose: true, shape: ribbon, min: [-0.76, 0, -0.72], max: [0.76, 0.26, 0.72], color: PINK, cell: 0.032 },
		glasses: { loose: true, shape: rims, min: [-0.74, -0.32, -0.7], max: [0.74, 0.32, 0.12], color: INK, cell: 0.026 },
		moustache: { loose: true, shape: moustache, min: [-0.54, -0.18, -0.16], max: [0.54, 0.16, 0.16], color: '#3a2823', cell: 0.02 },
		bow: { loose: true, shape: union(knot, wing), min: [-0.6, -0.24, -0.14], max: [0.6, 0.24, 0.16], color: BLUE, cell: 0.03 },
		collar: { loose: true, shape: collar, min: [-0.75, -0.42, -0.2], max: [0.75, 0.25, 0.35], color: '#ffffff', cell: 0.03 },
	}, q);
}

/** The tram, ding ding. */
export function tram(q: number): Parts {
	const shell = box(0, 0.98, 0, 1.38, 0.74, 0.54, 0.26);
	const windows = union(
		box(-0.86, 1.16, 0.52, 0.24, 0.26, 0.1, 0.07),
		box(-0.28, 1.16, 0.52, 0.24, 0.26, 0.1, 0.07),
		box(0.86, 1.16, 0.52, 0.24, 0.26, 0.1, 0.07),
		box(-0.86, 1.16, -0.52, 0.24, 0.26, 0.1, 0.07),
		box(0, 1.16, -0.52, 0.5, 0.26, 0.1, 0.07),
		box(0.86, 1.16, -0.52, 0.24, 0.26, 0.1, 0.07),
		box(1.36, 1.18, 0, 0.12, 0.27, 0.38, 0.08),
		box(-1.36, 1.18, 0, 0.12, 0.27, 0.38, 0.08),
	);
	const door = box(0.3, 0.92, 0.52, 0.22, 0.5, 0.08, 0.05);
	const glass = box(0, 1.0, 0, 1.31, 0.67, 0.485, 0.2);
	const skirt = box(0, 0.3, 0, 1.2, 0.16, 0.44, 0.07);
	const roof = box(0, 1.74, 0, 0.95, 0.09, 0.34, 0.05);
	const wheels = union(...[-0.8, -0.35, 0.35, 0.8].map(x => cylinder('z', [x, 0.16, 0], 0.17, 0.42, 0.04)));
	const lights = union(sphere(1.35, 0.62, 0.3, 0.09), sphere(1.35, 0.62, -0.3, 0.09), sphere(-1.35, 0.62, 0.3, 0.09), sphere(-1.35, 0.62, -0.3, 0.09));
	const stripe = (y: number) => smoothstep(0.52, 0.535, y) * smoothstep(0.735, 0.72, y);
	const w = linear('#fdfaf2');
	const p = linear(PINK);
	return sculpt({
		body: { shape: subtract(shell, windows, door), min: [-1.45, 0.2, -0.6], max: [1.45, 1.78, 0.6], color: (_, y) => (stripe(y) > 0.5 ? p : w) },
		glass: { shape: glass, min: [-1.36, 0.3, -0.54], max: [1.36, 1.72, 0.54], color: '#1d2a3a', cell: 0.06 },
		skirt: { shape: union(skirt, roof, wheels), min: [-1.25, -0.04, -0.5], max: [1.25, 1.86, 0.5], color: INK },
		lights: { shape: lights, min: [-1.5, 0.5, -0.42], max: [1.5, 0.74, 0.42], color: YELLOW, cell: 0.032 },
	}, q);
}

/** Aquí había…: a shop that closed. Lift the shutter. */
export function shop(q: number): Parts {
	const front = box(0, 0.95, 0, 1.12, 0.95, 0.46, 0.07);
	const inside = box(0, 0.76, 0.28, 0.86, 0.72, 0.5, 0.03);
	const cornice = box(0, 1.93, 0.03, 1.2, 0.08, 0.54, 0.04);
	const sign = box(0, 1.68, 0.5, 0.94, 0.16, 0.06, 0.05);
	const step = box(0, 0.04, 0.5, 0.94, 0.05, 0.22, 0.03);
	const awning: Sdf = (x, y, z) => {
		const t = (z - 0.44) / 0.62;
		const top = 1.5 - t * 0.36;
		const scallop = t > 0.93 ? 0.05 * Math.abs(Math.cos(x * 4.9)) : 0;
		return Math.max(Math.abs(y - top + scallop) - 0.035 - scallop, Math.abs(x) - 1.02, 0.44 - z, z - 1.06) * 0.8 - 0.012;
	};
	const shutter: Sdf = (x, y, z) => Math.max(Math.abs(z - 0.38 - 0.022 * Math.abs(Math.sin(y * 19))) - 0.025, Math.abs(x) - 0.85, Math.abs(y - 0.72) - 0.7) * 0.8;
	const shelves = union(box(0, 0.42, -0.02, 0.8, 0.03, 0.14, 0.01), box(0, 0.86, -0.02, 0.8, 0.03, 0.14, 0.01));
	const goods = union(sphere(-0.55, 0.56, 0.0, 0.12), box(-0.2, 0.57, 0, 0.1, 0.12, 0.1, 0.02), cylinder('y', [0.18, 0.56, 0], 0.09, 0.12, 0.03), sphere(0.55, 0.55, 0, 0.11), box(-0.45, 1.0, 0, 0.14, 0.11, 0.1, 0.03), cylinder('y', [0.02, 1.02, 0], 0.1, 0.13, 0.05), sphere(0.42, 0.99, 0, 0.11), box(0.66, 0.99, 0, 0.08, 0.1, 0.08, 0.02));
	const w = linear('#fffaf0');
	const p = linear(PINK);
	const palette = [YELLOW, PINK, GREEN, BLUE].map(c => linear(c));
	return sculpt({
		body: { shape: subtract(front, inside), min: [-1.2, -0.03, -0.5], max: [1.2, 1.95, 0.52], color: BLUE },
		trim: { shape: union(cornice, step), min: [-1.26, -0.04, -0.56], max: [1.26, 2.05, 0.76], color: '#fbf6ea' },
		sign: { shape: sign, min: [-1, 1.48, 0.4], max: [1, 1.88, 0.62], color: YELLOW, cell: 0.032 },
		awning: { shape: awning, min: [-1.08, 1.02, 0.4], max: [1.08, 1.6, 1.12], color: x => (Math.floor((x + 1.02) / 0.2914) % 2 ? w : p), cell: 0.03 },
		shutter: { shape: shutter, min: [-0.9, -0.02, 0.3], max: [0.9, 1.46, 0.46], color: '#c9ccd1', cell: 0.03 },
		goods: { shape: union(shelves, goods), min: [-0.88, 0.3, -0.2], max: [0.88, 1.2, 0.18], color: (x, y) => palette[Math.abs(Math.floor(x * 3.1) + Math.floor(y * 2.2)) % 4]!, cell: 0.032 },
	}, q);
}

/** The bottom of every toy: a plate and the collar where the spring grips. */
export function stand(q: number): Parts {
	return sculpt({
		plate: { loose: true, shape: smoothUnion(0.06, cylinder('y', [0, 0, 0], 0.92, 0.07, 0.05), cylinder('y', [0, 0.09, 0], 0.46, 0.07, 0.04)), min: [-1, -0.1, -1], max: [1, 0.2, 1], color: INK },
		collar: { loose: true, shape: cylinder('y', [0, 0, 0], 0.5, 0.06, 0.05), min: [-0.56, -0.1, -0.56], max: [0.56, 0.1, 0.56], color: INK },
		ball: { loose: true, shape: sphere(0, 0, 0, 1), min: [-1.1, -1.1, -1.1], max: [1.1, 1.1, 1.1], color: PINK, cell: 0.07 },
	}, q);
}
