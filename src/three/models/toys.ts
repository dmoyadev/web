import { linear, mesh, type MeshData } from '../mesher';
import {
	box,
	capsule,
	chain,
	cylinder,
	ellipsoid,
	extrude,
	intersect,
	lock,
	mirrorX,
	rotate,
	type Sdf,
	smoothstep,
	smoothUnion,
	sphere,
	subtract,
	torus,
	union,
} from '../sdf';
import { buildCat } from './cat';

/** Toys of the project cards. About 2 units wide, sitting on y = 0. */
export type Parts = Record<string, MeshData>;

const INK = '#17181a';
const PAPER = '#fbf6ea';
const YELLOW = '#ffe93b';
const PINK = '#ff4fcf';
const GREEN = '#5ff03e';
const BLUE = '#3ea6ff';
/** The one in the icon of Multi-Inbox. */
const MAIL = '#0058f2';

export interface PartSpec {
	shape: Sdf;
	min: [number, number, number];
	max: [number, number, number];
	color: string | ((x: number, y: number, z: number) => readonly [number, number, number]);
	cell?: number;
	/** Modelled at the origin and placed later, so the rest of the toy shouldn't cast shade on it. */
	loose?: boolean;
}

export function sculpt(parts: Record<string, PartSpec>, quality: number, scene?: Sdf): Parts {
	const all =
		scene ??
		union(
			...Object.values(parts)
				.filter((part) => !part.loose)
				.map((part) => part.shape),
		);
	return Object.fromEntries(
		Object.entries(parts).map(([name, part]) => {
			const color = part.color;
			return [
				name,
				mesh(
					{
						shape: part.shape,
						min: part.min,
						max: part.max,
						cell: (part.cell ?? 0.045) / quality,
						color: typeof color === 'string'
							? linear(color)
							: (color as never),
					},
					part.loose ? part.shape : all,
				),
			];
		}),
	);
}

/** Rounded corners where two edges meet, in 2D or in 3D. */
const smax = (first: number, second: number, blend: number) => {
	const overlap = Math.max(blend - Math.abs(first - second), 0) / blend;
	return Math.max(first, second) + overlap * overlap * blend * 0.25;
};
/** Rectangle with round corners. */
const plate =
	(cx: number, cy: number, hx: number, hy: number, radius: number) => (x: number, y: number) => {
		const qx = Math.abs(x - cx) - hx + radius;
		const qy = Math.abs(y - cy) - hy + radius;
		return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
	};

/**
 * lnx: a switch, with the lynx of its docs peeking over it. The head is the one of the cats with
 * another coat, and it's separate.
 */
export function lynx(quality: number): Parts {
	const bar = extrude(plate(0, 0.5, 1.2, 0.5, 0.5), 0, 0.36, 0.17);
	const hole = extrude(plate(0, 0.5, 0.94, 0.3, 0.3), 0.4, 0.16, 0.05);
	const floor = extrude(plate(0, 0.5, 0.965, 0.325, 0.325), 0.22, 0.04, 0.02);
	/* Three toes each, with the last bit over the edge */
	const paw = mirrorX(
		smoothUnion(
			0.07,
			ellipsoid(0.66, 1.05, 0.12, 0.25, 0.17, 0.3),
			...[-0.15, 0, 0.15].map((x, i) =>
				ellipsoid(0.66 + x, i === 1 ? 0.985 : 0.995, i === 1 ? 0.37 : 0.34, 0.088, 0.13, 0.13),
			),
		),
	);
	const { fur, nose, tufts } = buildCat(quality * 0.92, 'lynx');
	return {
		...sculpt(
			{
				bar: {
					shape: subtract(bar, hole),
					min: [-1.26, -0.05, -0.42],
					max: [1.26, 1.05, 0.42],
					color: BLUE,
					cell: 0.04,
				},
				floor: {
					shape: floor,
					min: [-1, 0.14, 0.16],
					max: [1, 0.86, 0.28],
					color: '#ffffff',
					cell: 0.05,
				},
				knob: {
					loose: true,
					shape: ellipsoid(0, 0, 0, 0.25, 0.25, 0.17),
					min: [-0.28, -0.28, -0.2],
					max: [0.28, 0.28, 0.2],
					color: '#ffffff',
					cell: 0.034,
				},
				paws: {
					shape: paw,
					min: [-0.96, 0.8, -0.2],
					max: [0.96, 1.26, 0.52],
					color: (_, y, z) => linear(z > 0.2 || y < 1 ? '#fff3e2' : '#f0934a'),
					cell: 0.032,
				},
			},
			quality,
			union(bar, paw),
		),
		fur,
		nose,
		tufts,
	};
}

/**
 * Multi-Inbox: its icon, inflated. The letter is separate so it can jump, and it's centred at the
 * origin.
 */
export function mail(quality: number): Parts {
	/* Distance to the mouth of the envelope, a V with a round tip. Negative is envelope */
	const mouth = (x: number, y: number) => (y - 0.55 - 0.66 * (Math.hypot(x, 0.06) - 0.06)) / 1.2;
	/* Distance to the seams: negative is the bottom fold, positive the ones on the sides */
	const seam = (x: number, y: number) => (Math.abs(x) - 0.95) * 0.826 + y * 0.564;
	const outline = plate(0, 0.76, 1.12, 0.76, 0.17);
	const back = subtract(
		extrude(outline, 0, 0.28, 0.1),
		/* Room for the letters. The front wall ends at the mouth */
		box(0, 1.16, 0.01, 0.99, 1, 0.135, 0.05),
		(x, y, z) => Math.max(-mouth(x, y) - 0.05, 0.02 - z),
	);
	const inside = plate(0, 0.76, 1.03, 0.67, 0.1);
	const side = extrude(
		(x, y) => smax(smax(inside(x, y), mouth(x, y), 0.04), 0.03 - seam(x, y), 0.03),
		0.24,
		0.11,
		0.075,
	);
	const bottom = extrude(
		(x, y) => smax(smax(inside(x, y), mouth(x, y), 0.04), seam(x, y) + 0.03, 0.03),
		0.24,
		0.13,
		0.085,
	);
	const paper = extrude(plate(0, 0, 0.9, 0.86, 0.2), 0, 0.03, 0.02);
	const frame = plate(0, 0, 0.895, 0.855, 0.215);
	const rim = extrude((x, y) => Math.abs(frame(x, y)) - 0.056, 0, 0.056, 0.05);
	const tick = chain([
		[-0.29, 0.26, 0.055, 0.072],
		[-0.09, 0.06, 0.055, 0.072],
		[0.37, 0.54, 0.055, 0.072],
	]);
	return sculpt(
		{
			back: {
				shape: back,
				min: [-1.18, -0.06, -0.32],
				max: [1.18, 1.58, 0.32],
				color: '#ffffff',
				cell: 0.042,
			},
			folds: {
				shape: union(side, bottom),
				min: [-1.1, 0.03, 0.12],
				max: [1.1, 1.36, 0.42],
				color: MAIL,
				cell: 0.03,
			},
			paper: {
				loose: true,
				shape: paper,
				min: [-0.94, -0.9, -0.05],
				max: [0.94, 0.9, 0.05],
				color: '#ffffff',
				cell: 0.05,
			},
			rim: {
				loose: true,
				shape: rim,
				min: [-1, -0.96, -0.08],
				max: [1, 0.96, 0.08],
				color: '#ffffff',
				cell: 0.03,
			},
			tick: {
				loose: true,
				shape: tick,
				min: [-0.4, -0.05, -0.04],
				max: [0.48, 0.65, 0.15],
				color: MAIL,
				cell: 0.026,
			},
		},
		quality,
		union(back, side, bottom),
	);
}

/** gobernança: the windows are separate, to turn their lights on and off. */
export function flats(quality: number): Parts {
	const tower = box(0, 1.2, 0, 0.78, 1.2, 0.56, 0.16);
	const roof = box(0, 2.42, 0, 0.88, 0.1, 0.66, 0.07);
	const hut = box(0.36, 2.62, -0.08, 0.24, 0.2, 0.24, 0.05);
	const balcony = union(
		box(-0.36, 0.83, 0.6, 0.24, 0.04, 0.14, 0.03),
		box(0.36, 1.43, 0.6, 0.24, 0.04, 0.14, 0.03),
		box(-0.36, 2.03, 0.6, 0.24, 0.04, 0.14, 0.03),
	);
	const door = smoothUnion(
		0.01,
		box(0, 0.24, 0.57, 0.2, 0.26, 0.04, 0.03),
		cylinder('z', [0, 0.48, 0.57], 0.2, 0.04, 0.02),
	);
	const bushes = smoothUnion(
		0.05,
		sphere(-0.62, 0.12, 0.62, 0.2),
		sphere(-0.42, 0.08, 0.68, 0.14),
		sphere(0.6, 0.12, 0.62, 0.18),
		sphere(0.78, 0.09, 0.5, 0.15),
	);
	const holes = union(
		...[0.36, -0.36].flatMap((x) =>
			[0.98, 1.58, 2.14].map((y) => box(x, y, 0.56, 0.17, 0.19, 0.06, 0.04)),
		),
	);
	return sculpt(
		{
			body: {
				shape: subtract(tower, holes),
				min: [-0.85, -0.02, -0.62],
				max: [0.85, 2.45, 0.62],
				color: BLUE,
			},
			roof: {
				shape: union(roof, hut),
				min: [-0.95, 2.28, -0.72],
				max: [0.95, 2.86, 0.72],
				color: PAPER,
			},
			balcony: {
				shape: balcony,
				min: [-0.65, 0.75, 0.42],
				max: [0.65, 2.1, 0.78],
				color: PAPER,
				cell: 0.032,
			},
			door: {
				shape: door,
				min: [-0.24, -0.05, 0.5],
				max: [0.24, 0.72, 0.64],
				color: INK,
				cell: 0.03,
			},
			bushes: {
				shape: bushes,
				min: [-0.9, -0.12, 0.3],
				max: [1, 0.36, 0.86],
				color: GREEN,
			},
			window: {
				loose: true,
				shape: box(0, 0, 0, 0.16, 0.18, 0.03, 0.03),
				min: [-0.19, -0.21, -0.06],
				max: [0.19, 0.21, 0.06],
				color: '#ffffff',
				cell: 0.034,
			},
		},
		quality,
	);
}

/** Even Ross: a hat, glasses and a moustache with nobody inside. */
export function nobody(quality: number): Parts {
	const brim = ellipsoid(0, 0, 0, 1.0, 0.09, 0.86);
	const crown = smoothUnion(
		0.12,
		ellipsoid(0, 0.3, 0, 0.62, 0.5, 0.58),
		cylinder('y', [0, 0.14, 0], 0.62, 0.14, 0.08),
	);
	const hat = smoothUnion(
		0.07,
		brim,
		intersect(crown, (_, y) => -y),
	);
	const ribbon: Sdf = (x, y, z) =>
		Math.max(
			Math.abs(Math.hypot(x / 0.66, z / 0.62) - 1) * 0.6 - 0.035,
			Math.abs(y - 0.13) - 0.075,
		) - 0.012;
	const rims = union(
		mirrorX(torus('z', [0.33, 0, 0], 0.24, 0.045)),
		chain(
			[
				[-0.1, 0.05, 0.02, 0.035],
				[0, 0.09, 0.05, 0.035],
				[0.1, 0.05, 0.02, 0.035],
			],
			0.02,
		),
		mirrorX(capsule([0.57, 0.05, 0], [0.66, 0.06, -0.62], 0.032, 0.028)),
	);
	const knot = box(0, 0, 0.02, 0.11, 0.13, 0.1, 0.07);
	const wing = mirrorX(
		smoothUnion(
			0.05,
			box(0.34, 0, 0, 0.2, 0.2, 0.08, 0.07),
			box(0.16, 0, 0, 0.1, 0.09, 0.07, 0.05),
		),
	);
	const collar = mirrorX(
		rotate(box(0.3, -0.1, 0.1, 0.32, 0.1, 0.05, 0.03), [0.3, -0.1, 0.1], 0, 0.3, -0.35),
	);
	const moustache = mirrorX(
		chain(
			[
				[0.0, 0.01, 0, 0.07],
				[0.14, -0.025, 0.01, 0.1],
				[0.32, -0.02, -0.03, 0.075],
				[0.47, 0.09, -0.09, 0.02],
			],
			0.09,
		),
	);
	return sculpt(
		{
			hat: {
				loose: true,
				shape: hat,
				min: [-1.08, -0.12, -0.95],
				max: [1.08, 0.85, 0.95],
				color: INK,
			},
			ribbon: {
				loose: true,
				shape: ribbon,
				min: [-0.76, 0, -0.72],
				max: [0.76, 0.26, 0.72],
				color: PINK,
				cell: 0.032,
			},
			glasses: {
				loose: true,
				shape: rims,
				min: [-0.74, -0.32, -0.7],
				max: [0.74, 0.32, 0.12],
				color: INK,
				cell: 0.026,
			},
			moustache: {
				loose: true,
				shape: moustache,
				min: [-0.54, -0.18, -0.16],
				max: [0.54, 0.16, 0.16],
				color: '#3a2823',
				cell: 0.02,
			},
			bow: {
				loose: true,
				shape: union(knot, wing),
				min: [-0.6, -0.24, -0.14],
				max: [0.6, 0.24, 0.16],
				color: BLUE,
				cell: 0.03,
			},
			collar: {
				loose: true,
				shape: collar,
				min: [-0.75, -0.42, -0.2],
				max: [0.75, 0.25, 0.35],
				color: '#ffffff',
				cell: 0.03,
			},
		},
		quality,
	);
}

export function tram(quality: number): Parts {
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
	const wheels = union(
		...[-0.8, -0.35, 0.35, 0.8].map((x) => cylinder('z', [x, 0.16, 0], 0.17, 0.42, 0.04)),
	);
	const lights = union(
		sphere(1.35, 0.62, 0.3, 0.09),
		sphere(1.35, 0.62, -0.3, 0.09),
		sphere(-1.35, 0.62, 0.3, 0.09),
		sphere(-1.35, 0.62, -0.3, 0.09),
	);
	const stripe = (y: number) => smoothstep(0.52, 0.535, y) * smoothstep(0.735, 0.72, y);
	const white = linear('#fdfaf2');
	const pink = linear(PINK);
	return sculpt(
		{
			body: {
				shape: subtract(shell, windows, door),
				min: [-1.45, 0.2, -0.6],
				max: [1.45, 1.78, 0.6],
				color: (_, y) =>
					stripe(y) > 0.5
						? pink
						: white,
			},
			glass: {
				shape: glass,
				min: [-1.36, 0.3, -0.54],
				max: [1.36, 1.72, 0.54],
				color: '#1d2a3a',
				cell: 0.06,
			},
			skirt: {
				shape: union(skirt, roof, wheels),
				min: [-1.25, -0.04, -0.5],
				max: [1.25, 1.86, 0.5],
				color: INK,
			},
			lights: {
				shape: lights,
				min: [-1.5, 0.5, -0.42],
				max: [1.5, 0.74, 0.42],
				color: YELLOW,
				cell: 0.032,
			},
		},
		quality,
	);
}

/** Multi-Calendar: the sheets are separate because they turn. */
export function calendar(quality: number): Parts {
	const back = box(0, 0.86, -0.06, 0.98, 0.86, 0.16, 0.13);
	const foot = box(0, 0.12, 0.02, 1.08, 0.13, 0.42, 0.1);
	const bar = box(0, 1.62, -0.02, 0.98, 0.14, 0.2, 0.1);
	return sculpt(
		{
			body: {
				shape: smoothUnion(0.05, back, foot),
				min: [-1.15, -0.05, -0.48],
				max: [1.15, 1.8, 0.5],
				color: BLUE,
			},
			bar: {
				shape: bar,
				min: [-1.05, 1.42, -0.28],
				max: [1.05, 1.82, 0.24],
				color: PINK,
			},
		},
		quality,
		union(back, foot, bar),
	);
}

/** iArtistsOnTheWay. */
export function mic(quality: number): Parts {
	const HEAD = 2.2;
	const weave = (x: number, y: number, z: number) => {
		const round = Math.atan2(z, x);
		const tall = Math.asin(Math.max(-1, Math.min(1, (y - HEAD) / Math.hypot(x, y - HEAD, z))));
		return Math.sin(round * 13 + tall * 13) * Math.sin(round * 13 - tall * 13);
	};
	const ball = sphere(0, HEAD, 0, 0.66);
	const net: Sdf = (x, y, z) => ball(x, y, z) + 0.022 * smoothstep(0.1, 0.5, weave(x, y, z));
	const body = smoothUnion(
		0.05,
		capsule([0, 0.24, 0], [0, 1.5, 0], 0.25, 0.4),
		cylinder('y', [0, 1.58, 0], 0.44, 0.1, 0.05),
	);
	const [light, dark] = [linear('#e4e7ec'), linear('#6b717c')];
	return sculpt(
		{
			head: {
				shape: net,
				min: [-0.72, 1.5, -0.72],
				max: [0.72, 2.9, 0.72],
				cell: 0.03,
				color: (x, y, z) =>
					weave(x, y, z) > 0.32
						? dark
						: light,
			},
			belt: {
				shape: torus('y', [0, HEAD, 0], 0.655, 0.06),
				min: [-0.76, 2.1, -0.76],
				max: [0.76, 2.3, 0.76],
				color: YELLOW,
				cell: 0.03,
			},
			body: {
				shape: body,
				min: [-0.5, -0.05, -0.5],
				max: [0.5, 1.72, 0.5],
				color: INK,
			},
			button: {
				shape: box(0, 1.08, 0.35, 0.09, 0.16, 0.08, 0.05),
				min: [-0.14, 0.88, 0.24],
				max: [0.14, 1.28, 0.48],
				color: PINK,
				cell: 0.026,
			},
		},
		quality,
	);
}

/** PayTKS: the big one has a currency on each side. */
export function coins(quality: number): Parts {
	const flat = (
		[
			[0.04, 0.16, 0],
			[-0.07, 0.45, 0.04],
			[0.05, 0.74, -0.03],
		] as const
	).map((centre) => cylinder('y', centre, 0.82, 0.13, 0.05));
	/* Ridges on the edge */
	const ridges = (x: number, z: number) => 0.012 * Math.cos(Math.atan2(z, x) * 40);
	const pile: Sdf = (x, y, z) => union(...flat)(x, y, z) + ridges(x, z);
	const rim: Sdf = (x, y, z) => cylinder('z', [0, 0, 0], 0.98, 0.14, 0.06)(x, y, z) + ridges(x, y);
	const coin = subtract(
		rim,
		cylinder('z', [0, 0, 0.17], 0.8, 0.07, 0.02),
		cylinder('z', [0, 0, -0.17], 0.8, 0.07, 0.02),
	);
	const line = (from: [number, number], to: [number, number]) =>
		capsule([...from, 0], [...to, 0], 0.062);
	const curve = (points: [number, number][]) =>
		lock(points.map(([x, y]) => [x, y, 0, 0.07] as const));
	const arc = (from: number, to: number, radius: number) =>
		Array.from({ length: 9 }, (_, i): [number, number] => {
			const angle = ((from + ((to - from) * i) / 8) * Math.PI) / 180;
			return [
				Math.cos(angle) * radius + 0.06,
				Math.sin(angle) * radius,
			];
		});
	const glyphs = {
		euro: union(
			curve(arc(48, 312, 0.42)),
			line([-0.52, 0.1], [0.12, 0.1]),
			line([-0.52, -0.1], [0.06, -0.1]),
		),
		dollar: union(
			curve([
				[0.27, 0.24],
				[0.12, 0.37],
				[-0.12, 0.36],
				[-0.27, 0.2],
				[-0.14, 0.05],
				[0.12, -0.05],
				[0.28, -0.2],
				[0.13, -0.36],
				[-0.12, -0.37],
				[-0.28, -0.24],
			]),
			line([0, 0.54], [0, -0.54]),
		),
		yen: union(
			line([-0.32, 0.46], [0, 0.04]),
			line([0.32, 0.46], [0, 0.04]),
			line([0, 0.04], [0, -0.48]),
			line([-0.26, -0.06], [0.26, -0.06]),
			line([-0.26, -0.25], [0.26, -0.25]),
		),
		pound: union(
			curve([
				[0.3, 0.28],
				[0.17, 0.44],
				[-0.05, 0.4],
				[-0.13, 0.16],
				[-0.09, -0.14],
				[-0.13, -0.32],
				[-0.29, -0.43],
			]),
			line([-0.28, -0.43], [0.32, -0.43]),
			line([-0.3, 0], [0.14, 0]),
		),
	};
	const mark = (shape: Sdf): PartSpec => ({
		loose: true,
		shape,
		min: [-0.66, -0.66, -0.1],
		max: [0.66, 0.66, 0.1],
		color: '#8a5a00',
		cell: 0.028,
	});
	return sculpt(
		{
			pile: {
				shape: pile,
				min: [-0.96, -0.02, -0.92],
				max: [0.96, 0.92, 0.92],
				color: (_, y) => linear(y > 0.31 && y < 0.6 ? '#e9ecf0' : '#ffc928'),
				cell: 0.036,
			},
			coin: {
				loose: true,
				shape: coin,
				min: [-1.04, -1.04, -0.2],
				max: [1.04, 1.04, 0.2],
				color: '#ffc928',
				cell: 0.036,
			},
			euro: mark(glyphs.euro),
			dollar: mark(glyphs.dollar),
			yen: mark(glyphs.yen),
			pound: mark(glyphs.pound),
		},
		quality,
	);
}

/** Buidify: whole bricks and the halves for the ends. The stage stacks them. */
export function bricks(quality: number): Parts {
	/* Dent on the face */
	const brick = (half: number) =>
		subtract(box(0, 0, 0, half, 0.24, 0.42, 0.07), box(0, 0, 0.45, half - 0.13, 0.11, 0.07, 0.05));
	return sculpt(
		{
			whole: {
				loose: true,
				shape: brick(0.56),
				min: [-0.6, -0.28, -0.46],
				max: [0.6, 0.28, 0.46],
				color: '#ffffff',
				cell: 0.036,
			},
			half: {
				loose: true,
				shape: brick(0.26),
				min: [-0.3, -0.28, -0.46],
				max: [0.3, 0.28, 0.46],
				color: '#ffffff',
				cell: 0.036,
			},
			mortar: {
				loose: true,
				shape: box(0, 0, 0, 1.08, 0.05, 0.34, 0.04),
				min: [-1.14, -0.1, -0.4],
				max: [1.14, 0.1, 0.4],
				color: PAPER,
				cell: 0.05,
			},
		},
		quality,
	);
}

/** GeScout. */
export function tent(quality: number): Parts {
	/* Two sheets leaning on each other, open at the front */
	const roof = extrude(
		(x, y) => Math.max(Math.abs(x) * 0.84 + (y - 1.86) * 0.54, 0.16 - y),
		0,
		0.98,
		0.05,
	);
	const inside = extrude(
		(x, y) => Math.max(Math.abs(x) * 0.84 + (y - 1.72) * 0.54, 0.1 - y),
		0.24,
		0.98,
		0.02,
	);
	const cloth = subtract(roof, inside);
	const poles = union(
		capsule([0, 1.7, 0.94], [0, 2.86, 0.94], 0.045),
		capsule([0, 1.7, -0.92], [0, 2.02, -0.96], 0.045),
	);
	const ground = smoothUnion(
		0.12,
		cylinder('y', [0, 0.08, 0], 1.5, 0.09, 0.08),
		ellipsoid(1.24, 0.16, 0.36, 0.2, 0.17, 0.19),
		ellipsoid(-1.24, 0.14, 0.12, 0.18, 0.14, 0.17),
	);
	const pegs = mirrorX(capsule([1.12, 0.1, 0.82], [1.18, 0.33, 0.84], 0.04));
	const [canvas, seam] = [linear('#ff8f2e'), linear(YELLOW)];
	return sculpt(
		{
			cloth: {
				shape: cloth,
				min: [-1.3, 0.08, -1.1],
				max: [1.3, 2, 1.1],
				cell: 0.042,
				color: (x, _, z) =>
					z > 0.86 && Math.abs(x) > 0.05
						? seam
						: canvas,
			},
			poles: {
				shape: union(poles, pegs),
				min: [-1.34, 0.02, -1.06],
				max: [1.34, 2.94, 1.08],
				color: '#c9a06a',
				cell: 0.032,
			},
			ground: {
				shape: ground,
				min: [-1.58, -0.06, -1.58],
				max: [1.58, 0.4, 1.58],
				color: '#2f9e44',
				cell: 0.05,
			},
			lamp: {
				loose: true,
				shape: smoothUnion(
					0.03,
					cylinder('y', [0, 0, 0], 0.13, 0.15, 0.05),
					sphere(0, 0.03, 0, 0.17),
				),
				min: [-0.22, -0.2, -0.22],
				max: [0.22, 0.24, 0.22],
				color: '#ffffff',
				cell: 0.03,
			},
		},
		quality,
		union(cloth, poles, ground),
	);
}

/** Base of every toy: a plate, and the collar for the spring. */
export function stand(quality: number): Parts {
	return sculpt(
		{
			plate: {
				loose: true,
				shape: smoothUnion(
					0.06,
					cylinder('y', [0, 0, 0], 0.92, 0.07, 0.05),
					cylinder('y', [0, 0.09, 0], 0.46, 0.07, 0.04),
				),
				min: [-1, -0.1, -1],
				max: [1, 0.2, 1],
				color: INK,
			},
			collar: {
				loose: true,
				shape: cylinder('y', [0, 0, 0], 0.5, 0.06, 0.05),
				min: [-0.56, -0.1, -0.56],
				max: [0.56, 0.1, 0.56],
				color: INK,
			},
			ball: {
				loose: true,
				shape: sphere(0, 0, 0, 1),
				min: [-1.1, -1.1, -1.1],
				max: [1.1, 1.1, 1.1],
				color: PINK,
				cell: 0.07,
			},
		},
		quality,
	);
}
