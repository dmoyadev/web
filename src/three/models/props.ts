import { linear } from '../mesher';
import {
	box,
	capsule,
	cylinder,
	ellipsoid,
	extrude,
	lock,
	mirrorX,
	mix,
	rotate,
	type Sdf,
	smoothstep,
	smoothUnion,
	sphere,
	subtract,
	union,
} from '../sdf';
import { type Parts, sculpt } from './toys';

/** Models for the cards and the camp. */
const YELLOW = '#ffe93b';
const WOOD = linear('#8a5a34');
const BARK = linear('#5b3820');
const CUT = linear('#e3b27c');
/* Colours of the San Bartolomé scout group, a bit brighter to be seen by the fire */
const GREEN = linear('#12603f');
const RED = linear('#d3222f');

type Rgb = readonly [number, number, number];
const blend = (from: Rgb, to: Rgb, amount: number): [number, number, number] => [
	mix(from[0], to[0], amount),
	mix(from[1], to[1], amount),
	mix(from[2], to[2], amount),
];

/**
 * Scout neckerchief, in head units: a red strand and a green one twisted together, the ring and the
 * two ends.
 */
const PITCH = 0.7;

/**
 * Two strands around a curve. Returns the distance to them and which one is closest: above 0 the
 * red, below the green.
 */
function rope(points: readonly (readonly [number, number, number, number])[], thin = 1) {
	const last = points.length - 1;
	const spans = Array.from({ length: last }, (_, i) =>
		[0, 1, 2, 3].map((axis) => {
			const p1 = points[i]![axis]!;
			const p2 = points[i + 1]![axis]!;
			const p0 = i ? points[i - 1]![axis]! : 2 * p1 - p2;
			const p3 = i < last - 1 ? points[i + 2]![axis]! : 2 * p2 - p1;
			return [
				p1,
				(p2 - p0) / 2,
				(2 * p0 - 5 * p1 + 4 * p2 - p3) / 2,
				(3 * p1 - p0 - 3 * p2 + p3) / 2,
			] as const;
		}),
	);
	const spot = [0, 0, 0, 0];
	const slope = [0, 0, 0, 0];
	const curve = [0, 0, 0, 0];
	const look = (along: number) => {
		const i = Math.min(last - 1, Math.max(0, Math.floor(along)));
		const amount = along - i;
		spans[i]!.forEach((span, axis) => {
			spot[axis] = span[0] + amount * (span[1] + amount * (span[2] + amount * span[3]));
			slope[axis] = span[1] + amount * (2 * span[2] + amount * 3 * span[3]);
			curve[axis] = 2 * span[2] + 6 * span[3] * amount;
		});
	};
	/* Length of the curve up to each point */
	const STEPS = 16;
	const long = [0];
	const probes = Array.from({ length: last * STEPS + 1 }, (_, step) => {
		look(step / STEPS);
		return [...spot];
	});
	for (let j = 1; j < probes.length; j++) {
		const before = probes[j - 1]!;
		const after = probes[j]!;
		const length = Math.hypot(
			after[0]! - before[0]!,
			after[1]! - before[1]!,
			after[2]! - before[2]!,
		);
		long.push(long[j - 1]! + length);
	}
	return (x: number, y: number, z: number) => {
		let near = Infinity;
		let along = 0;
		for (let j = 0; j < probes.length; j += 4) {
			const probe = probes[j]!;
			const far = (x - probe[0]!) ** 2 + (y - probe[1]!) ** 2 + (z - probe[2]!) ** 2;
			if (far < near) {
				near = far;
				along = j / STEPS;
			}
		}
		for (let step = 0; step < 4; step++) {
			look(along);
			const [px, py, pz] = [x - spot[0]!, y - spot[1]!, z - spot[2]!];
			const speed = slope[0]! ** 2 + slope[1]! ** 2 + slope[2]! ** 2;
			const bend = Math.max(speed * 0.3, speed - px * curve[0]! - py * curve[1]! - pz * curve[2]!);
			const move = (px * slope[0]! + py * slope[1]! + pz * slope[2]!) / bend;
			along = Math.min(last, Math.max(0, along + move));
		}
		look(along);
		const [qx, qy, qz] = [x - spot[0]!, y - spot[1]!, z - spot[2]!];
		const length = Math.hypot(slope[0]!, slope[1]!, slope[2]!);
		const [tx, ty, tz] = [slope[0]! / length, slope[1]! / length, slope[2]! / length];
		/* Angle around the curve, from the vertical */
		const flat = Math.hypot(tx, tz) || 1e-6;
		const up = (-tx * ty * qx + flat * flat * qy - ty * tz * qz) / flat;
		const side = (tz * qx - tx * qz) / flat;
		const at = Math.min(long.length - 2, Math.floor(along * STEPS));
		const travelled = long[at]! + (long[at + 1]! - long[at]!) * (along * STEPS - at);
		const strand = Math.sin(Math.atan2(side, up) + (travelled * Math.PI * 2) / PITCH);
		return [
			Math.hypot(qx, qy, qz / thin) -
			Math.max(0.01, spot[3]!) +
			0.022 * (1 - smoothstep(0, 0.8, Math.abs(strand))),
			strand,
		] as const;
	};
}
const arm = rope([
	[0.05, -1.62, 0.7, 0.1],
	[0.26, -1.4, 0.68, 0.155],
	[0.52, -1.14, 0.5, 0.17],
	[0.7, -0.95, 0.16, 0.165],
	[0.66, -0.87, -0.2, 0.15],
	[0.4, -0.82, -0.47, 0.135],
	[0, -0.8, -0.56, 0.125],
]);
const end = rope(
	[
		[0.05, -1.72, 0.7, 0.09],
		[0.11, -1.94, 0.72, 0.14],
		[0.17, -2.24, 0.7, 0.15],
		[0.24, -2.48, 0.66, 0.1],
		[0.27, -2.64, 0.64, 0.012],
	],
	0.6,
);

export function scarf(quality: number): Parts {
	const cloth: Sdf = (x, y, z) =>
		Math.min(arm(Math.abs(x), y, z)[0], end(Math.abs(x), y, z)[0]) * 0.8;
	const ring = cylinder('y', [0, -1.67, 0.7], 0.165, 0.115, 0.05);
	return sculpt(
		{
			cloth: {
				shape: cloth,
				min: [-0.95, -2.7, -0.78],
				max: [0.95, -0.6, 0.94],
				cell: 0.021,
				color: (x, y, z) => {
					const armDistance = arm(Math.abs(x), y, z);
					const endDistance = end(Math.abs(x), y, z);
					/* Not mirrored: the colour on top on one side is below on the other */
					return blend(
						GREEN,
						RED,
						smoothstep(
							-0.14,
							0.14,
							(armDistance[0] < endDistance[0]
								? armDistance
								: endDistance)[1] * (x < 0 ? -1 : 1),
						),
					);
				},
			},
			ring: {
				shape: ring,
				min: [-0.2, -1.82, 0.5],
				max: [0.2, -1.52, 0.9],
				color: '#d9d3c4',
				cell: 0.024,
			},
		},
		quality,
		union(cloth, ring),
	);
}

/** Fleur-de-lis: one leaf in the middle, two that curl away and a band. */
const lisShape: Sdf = (() => {
	const flat = 1.7;
	const middle = lock([
		[0, -0.12, 0, 0.07],
		[0, 0.3, 0, 0.2],
		[0, 0.72, 0, 0.15],
		[0, 1.1, 0, 0.015],
	]);
	const side = mirrorX(
		lock([
			[0.13, -0.1, 0, 0.07],
			[0.24, 0.24, 0, 0.1],
			[0.5, 0.56, 0, 0.13],
			[0.78, 0.47, 0, 0.115],
			[0.76, 0.2, 0, 0.035],
		]),
	);
	const band = box(0, -0.17, 0, 0.33, 0.07, 0.16, 0.05);
	const foot = lock([
		[0, -0.2, 0, 0.08],
		[0, -0.45, 0, 0.115],
		[0, -0.78, 0, 0.015],
	]);
	const feet = mirrorX(
		lock([
			[0.14, -0.22, 0, 0.065],
			[0.27, -0.42, 0, 0.075],
			[0.42, -0.5, 0, 0.018],
		]),
	);
	const all = smoothUnion(0.03, middle, side, band, foot, feet);
	return (x: number, y: number, z: number) => all(x, y, z * flat) / flat;
})();

export function lis(quality: number): Parts {
	return sculpt(
		{
			lis: {
				shape: lisShape,
				min: [-1, -0.86, -0.2],
				max: [1, 1.18, 0.2],
				color: YELLOW,
				cell: 0.03,
			},
		},
		quality,
	);
}

/** Mortarboard. The tassel is separate because it swings. */
export function cap(quality: number): Parts {
	const board = rotate(box(0, 0.36, 0, 0.98, 0.045, 0.98, 0.04), [0, 0.36, 0], 0, Math.PI / 4, 0);
	const skull: Sdf = smoothUnion(
		0.03,
		cylinder('y', [0, 0.06, 0], 0.66, 0.26, 0.06),
		cylinder('y', [0, -0.16, 0], 0.69, 0.07, 0.04),
	);
	const button = ellipsoid(0, 0.43, 0, 0.1, 0.06, 0.1);
	return sculpt(
		{
			board: {
				shape: union(board, skull),
				min: [-1.5, -0.3, -1.5],
				max: [1.5, 0.48, 1.5],
				color: '#2b2f3a',
				cell: 0.05,
			},
			button: {
				shape: button,
				min: [-0.14, 0.36, -0.14],
				max: [0.14, 0.52, 0.14],
				color: YELLOW,
				cell: 0.025,
			},
			tassel: {
				loose: true,
				shape: smoothUnion(
					0.03,
					sphere(0, 0, 0, 0.075),
					capsule([0, -0.05, 0], [0, -0.3, 0], 0.05, 0.095),
				),
				min: [-0.13, -0.42, -0.13],
				max: [0.13, 0.1, 0.13],
				color: YELLOW,
				cell: 0.024,
			},
		},
		quality,
	);
}

/** White, painted later. */
export function balloon(quality: number): Parts {
	const body = smoothUnion(
		0.08,
		box(0, 0, 0, 0.62, 0.48, 0.2, 0.2),
		lock([
			[-0.2, -0.36, 0, 0.16],
			[-0.3, -0.58, 0, 0.09],
			[-0.42, -0.74, 0, 0.015],
		]),
	);
	return sculpt(
		{
			body: {
				shape: body,
				min: [-0.7, -0.82, -0.26],
				max: [0.7, 0.54, 0.26],
				color: '#ffffff',
				cell: 0.036,
			},
		},
		quality,
	);
}

export function camp(quality: number): Parts {
	const log = (
		from: readonly [number, number, number],
		to: readonly [number, number, number],
	): Sdf => {
		const inside = capsule(from, to, 0.13, 0.115);
		const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
		const direction = [
			(to[0] - from[0]) / length,
			(to[1] - from[1]) / length,
			(to[2] - from[2]) / length,
		] as const;
		return (x, y, z) => {
			const along =
				(x - from[0]) * direction[0] + (y - from[1]) * direction[1] + (z - from[2]) * direction[2];
			return Math.max(inside(x, y, z), -along - 0.02, along - length - 0.02);
		};
	};
	const pile = [
		[
			[-0.72, 0.08, 0.3],
			[0.42, 0.42, -0.24],
		],
		[
			[0.74, 0.08, 0.26],
			[-0.4, 0.44, -0.2],
		],
		[
			[-0.06, 0.08, 0.78],
			[0.02, 0.5, -0.36],
		],
		[
			[-0.5, 0.08, -0.52],
			[0.3, 0.4, 0.24],
		],
		[
			[0.56, 0.08, -0.5],
			[-0.26, 0.42, 0.2],
		],
	] as const;
	const logs = union(...pile.map(([from, to]) => log(from, to)));
	const stones = union(
		...Array.from({ length: 11 }, (_, i) => {
			const angle = (i / 11) * Math.PI * 2 + 0.2;
			const radius = 0.14 + 0.05 * Math.sin(i * 5.3);
			return ellipsoid(
				Math.cos(angle) * 1.02,
				radius * 0.42,
				Math.sin(angle) * 0.98,
				radius * 1.25,
				radius,
				radius * 1.1,
			);
		}),
	);
	/* Two sheets leaning on each other, open at the front */
	const roof = extrude(
		(x, y) => Math.max(Math.abs(x) * 0.84 + (y - 1.62) * 0.54, -y),
		0,
		1.25,
		0.05,
	);
	const inside = extrude(
		(x, y) => Math.max(Math.abs(x) * 0.84 + (y - 1.5) * 0.54, -y - 1),
		0.4,
		1.3,
		0.02,
	);
	const tent = subtract(roof, inside);
	const poles = union(
		capsule([0, 1.5, 1.22], [0, 1.92, 1.24], 0.04),
		capsule([0, 1.5, -1.2], [0, 1.9, -1.24], 0.04),
		capsule([0, 1.58, -1.24], [0, 1.58, 1.24], 0.035),
	);
	const post = smoothUnion(
		0.03,
		cylinder('y', [0, 0.9, 0], 0.13, 0.92, 0.05),
		cylinder('y', [0, 1.84, 0], 0.17, 0.05, 0.03),
	);
	const canvas = linear('#f59a2e');
	const seam = linear('#fff05e');
	return sculpt(
		{
			logs: {
				shape: logs,
				min: [-0.95, -0.08, -0.72],
				max: [0.95, 0.66, 0.96],
				cell: 0.036,
				color: (x, y, z) => {
					let end = 1;
					for (const [from, to] of pile) {
						end = Math.min(
							end,
							Math.hypot(x - from[0], y - from[1], z - from[2]),
							Math.hypot(x - to[0], y - to[1], z - to[2]),
						);
					}
					return blend(
						end < 0.125 ? CUT : BARK,
						WOOD,
						end < 0.125
							? 0
							: 0.5 + 0.5 * Math.sin(x * 40 + z * 31),
					);
				},
			},
			stones: {
				shape: stones,
				min: [-1.35, -0.14, -1.3],
				max: [1.35, 0.36, 1.3],
				color: '#7d828c',
				cell: 0.04,
			},
			tent: {
				loose: true,
				shape: tent,
				min: [-1.75, -0.06, -1.36],
				max: [1.75, 1.8, 1.36],
				color: (x, _, z) =>
					blend(canvas, seam, smoothstep(1.02, 1.05, z) * smoothstep(0.02, 0.1, Math.abs(x))),
				cell: 0.05,
			},
			poles: {
				loose: true,
				shape: poles,
				min: [-0.1, 1.4, -1.34],
				max: [0.1, 2, 1.34],
				color: '#c9a06a',
				cell: 0.03,
			},
			post: {
				loose: true,
				shape: post,
				min: [-0.22, -0.06, -0.22],
				max: [0.22, 1.94, 0.22],
				color: (x, y, z) =>
					blend(WOOD, BARK, smoothstep(0.2, 0.8, Math.sin(Math.atan2(z, x) * 9 + y * 3)) * 0.7),
				cell: 0.034,
			},
		},
		quality,
	);
}
