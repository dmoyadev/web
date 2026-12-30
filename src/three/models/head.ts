import { join, linear, mesh, type MeshData } from '../mesher';
import {
	box,
	capsule,
	chain,
	clamp,
	cylinder,
	ellipsoid,
	gradient,
	lock,
	mirrorX,
	mix,
	rotate,
	type Sdf,
	smoothIntersect,
	smoothstep,
	smoothSubtract,
	smoothUnion,
	sphere,
	torus,
	union,
} from '../sdf';

/**
 * My head as a cartoon. One unit is half a head. x: right as you look at it, y: up, z: towards you.
 */
export const SKIN_COLOR = '#f3b791';
const SKIN = linear(SKIN_COLOR);
const BLUSH = linear('#f5857c');
const HAIR = linear('#2b1b17');
const HAIR_LIGHT = linear('#55382c');
const BROW = linear('#2c1b16');

/* Skin */

const skull = ellipsoid(0, 0.2, -0.08, 0.98, 0.92, 0.94);
const jaw = box(0, -0.28, 0.03, 0.87, 0.56, 0.78, 0.54);
const cheeks = mirrorX(sphere(0.42, -0.3, 0.42, 0.42));
const chin = ellipsoid(0, -0.66, 0.3, 0.42, 0.3, 0.44);
const face = smoothUnion(0.34, skull, jaw, cheeks, chin);
const nose = ellipsoid(0, -0.17, 0.98, 0.145, 0.112, 0.125);

const ear = mirrorX(
	smoothSubtract(
		0.07,
		rotate(ellipsoid(1.0, -0.06, -0.04, 0.12, 0.23, 0.17), [1.0, -0.06, -0.04], 0.08, -0.3, -0.12),
		rotate(ellipsoid(1.1, -0.04, 0.03, 0.08, 0.13, 0.09), [1.1, -0.04, 0.03], 0.08, -0.3, -0.12),
	),
);

export const faceShape: Sdf = smoothUnion(0.05, face, nose);
export const skinShape: Sdf = smoothUnion(0.06, faceShape, ear);

/* Hair */

/**
 * The short sides are painted by the skin shader with this function, so the edge stays sharp
 * whatever the size of the triangles.
 */
export const HAIRLINE_GLSL = /* glsl */ `
	float hairline(vec3 p) {
		float ax = abs(p.x);
		float front = 0.74 - 0.1 * smoothstep(0.3, 0.72, ax) - 0.74 * smoothstep(0.7, 0.9, ax);
		return mix(-0.42 + 0.1 * ax, front, smoothstep(-0.18, 0.2, p.z));
	}
`;

/**
 * Quiff: three scoops that start on the right as you look at it, sweep across and curl up at the
 * end.
 */
const scoops = smoothUnion(
	0.1,
	lock([
		[0.7, 0.7, 0.52, 0.17],
		[0.34, 0.92, 0.76, 0.27],
		[-0.14, 1.04, 0.76, 0.31],
		[-0.58, 1.2, 0.6, 0.24],
		[-0.86, 1.5, 0.44, 0.09],
	]),
	lock([
		[0.86, 0.82, 0.12, 0.2],
		[0.56, 1.14, 0.3, 0.31],
		[0.06, 1.36, 0.34, 0.35],
		[-0.42, 1.52, 0.24, 0.25],
		[-0.68, 1.84, 0.1, 0.09],
	]),
	lock([
		[0.86, 0.8, -0.32, 0.24],
		[0.48, 1.2, -0.24, 0.37],
		[-0.06, 1.34, -0.24, 0.4],
		[-0.6, 1.24, -0.22, 0.3],
		[-1.02, 1.36, -0.24, 0.1],
	]),
	lock([
		[-0.5, 0.86, 0.6, 0.2],
		[-0.78, 0.86, 0.34, 0.21],
		[-1.02, 0.98, 0.08, 0.09],
	]),
);
/** Fills the back, so the scoops grow out of something. */
const crown = ellipsoid(0, 0.66, -0.34, 0.94, 0.56, 0.74);
export const hairShape: Sdf = smoothUnion(0.12, scoops, crown);

/* Brows */

export const browShape: Sdf = (x, y, z) => {
	/* x grows outwards. A fat bar with a bit of an arch */
	const amount = clamp((x + 0.21) / 0.44, 0, 1);
	const arch = 0.05 * Math.sin(amount * Math.PI * 0.86) - 0.05 * amount;
	const depth = -0.16 * amount * amount;
	const thick = mix(0.088, 0.064, amount);
	const px = x - clamp(x, -0.21, 0.23);
	return (Math.hypot(px, y - arch, (z - depth) * 1.25) - thick) * 0.8;
};

/* Headphones */

/** Half a hoop, a bit taller than round, that turns into two arms at the ears. */
const hoop =
	(radius: number, thick: number, wide: number, round: number): Sdf =>
		(x, y, z) => {
			const dy = Math.max(y - 0.14, 0);
			const bulge = 0.06 * smoothstep(0.7, 0.1, y);
			const radial = Math.abs(Math.hypot(x, dy * 0.84) - radius - bulge) - thick + round;
			const side = Math.abs(z + 0.12) - wide + round;
			const low = Math.max(-0.02 - y, 0);
			return (
				(Math.min(Math.max(radial, side), 0) +
					Math.hypot(Math.max(radial, 0), Math.max(side, 0), low) -
					round) *
					0.84
			);
		};

const TURN = 0.24;
const [turnC, turnS] = [Math.cos(TURN), Math.sin(TURN)];
/**
 * Both cups at once, each in its own space: x outwards, y up and z to the front. They look forward
 * a little.
 */
const cups =
	(shape: Sdf, sided = false): Sdf =>
		(x, y, z) => {
			const px = Math.abs(x) - 1.095;
			const pz = z + 0.07;
			const front = pz * turnC - px * turnS;
			return shape(px * turnC + pz * turnS, y + 0.05, sided && x < 0 ? -front : front);
		};

const cushion = cups(torus('x', [-0.1, 0, 0], 0.25, 0.14));
const cup = cups(cylinder('x', [0.045, 0, 0], 0.405, 0.075, 0.07));
const seam = cups(torus('x', [0.138, 0, 0], 0.326, 0.027));
/** The arms melt into the plates, flat on the outside. */
const FLAT = 0.236;
const shell = smoothIntersect(
	0.05,
	smoothUnion(
		0.2,
		hoop(1.225, 0.05, 0.185, 0.042),
		cups(cylinder('x', [0.2, 0, 0], 0.33, 0.045, 0.036)),
	),
	cups((x) => x - FLAT),
);
const lining = hoop(1.15, 0.045, 0.155, 0.04);
const groove = cups(torus('x', [FLAT - 0.004, 0, 0], 0.222, 0.011));
/** Hinges. */
const hinge: Sdf = (x, y, z) =>
	Math.max(
		hoop(1.224, 0.066, 0.2, 0.03)(x, y, z),
		Math.abs(Math.atan2((y - 0.14) * 0.84, Math.abs(x)) - 0.4) * 1.2 - 0.05,
	);
/** A d that reads well from both sides. */
const initial = cups(
	union(
		torus('x', [FLAT + 0.018, -0.038, 0.014], 0.07, 0.025),
		capsule([FLAT + 0.018, -0.04, -0.056], [FLAT + 0.018, 0.13, -0.026], 0.025),
	),
	true,
);

/* Lynx ears */

const lynxEar = mirrorX(
	smoothSubtract(
		0.04,
		chain(
			[
				[0.66, 1.32, -0.12, 0.27],
				[0.86, 1.78, -0.12, 0.17],
				[0.98, 2.08, -0.12, 0.04],
			],
			0.08,
		),
		chain(
			[
				[0.67, 1.42, 0.16, 0.17],
				[0.85, 1.76, 0.07, 0.1],
				[0.95, 1.99, -0.02, 0.02],
			],
			0.08,
		),
	),
);
const lynxTuft = mirrorX(
	smoothUnion(
		0.02,
		capsule([0.975, 2.0, -0.12], [1.16, 2.44, -0.14], 0.058, 0.012),
		capsule([0.975, 2.02, -0.12], [1.02, 2.32, -0.1], 0.042, 0.01),
	),
);

export interface HeadMeshes {
	skin: MeshData;
	ears: MeshData;
	hair: MeshData;
	brow: MeshData;
	headphones: MeshData;
	gold: MeshData;
	mouth: {
		position: Float32Array;
		normal: Float32Array;
		index: Uint32Array;
	};
}

/** Patch where the mouth is painted. */
export const MOUTH = {
	x: 0.5,
	top: -0.24,
	bottom: -0.84,
	y: -0.44,
} as const;

function mouthPatch(cols = 36, rows = 26): HeadMeshes['mouth'] {
	const position = new Float32Array((cols + 1) * (rows + 1) * 3);
	const normal = new Float32Array(position.length);
	const normalAt: [number, number, number] = [0, 0, 0];
	let vertex = 0;
	for (let j = 0; j <= rows; j++) {
		for (let i = 0; i <= cols; i++) {
			const x = mix(-MOUTH.x, MOUTH.x, i / cols);
			const y = mix(MOUTH.bottom, MOUTH.top, j / rows);
			let z = 1.5;
			for (let step = 0; step < 48; step++) {
				const distance = face(x, y, z);
				if (distance < 0.0004) {
					break;
				}
				z -= distance * 0.8;
			}
			gradient(face, x, y, z, 0.02, normalAt);
			position.set(
				[
					x + normalAt[0] * 0.006,
					y + normalAt[1] * 0.006,
					z + normalAt[2] * 0.006,
				],
				vertex,
			);
			normal.set(normalAt, vertex);
			vertex += 3;
		}
	}
	const index = new Uint32Array(cols * rows * 6);
	let corner = 0;
	for (let j = 0; j < rows; j++) {
		for (let i = 0; i < cols; i++) {
			const here = j * (cols + 1) + i;
			const below = here + cols + 1;
			index.set([here, here + 1, below, below, here + 1, below + 1], corner);
			corner += 6;
		}
	}
	return { position, normal, index };
}

export function buildHead(quality = 1): HeadMeshes {
	const scene = union(skinShape, hairShape);
	const skin = mesh(
		{
			shape: skinShape,
			min: [-1.2, -1.05, -1.2],
			max: [1.2, 1.3, 1.2],
			cell: 0.042 / quality,
			color: (x, y, z) => {
				const cheek =
					smoothstep(1.25, 0.55, Math.hypot((Math.abs(x) - 0.62) / 0.2, (y + 0.3) / 0.14)) *
					(z > 0 ? 0.62 : 0);
				const tip =
					smoothstep(1.3, 0.3, Math.hypot(x / 0.16, (y + 0.17) / 0.12)) *
					smoothstep(0.92, 1.04, z) *
					0.45;
				const earTint = smoothstep(1.0, 1.1, Math.abs(x)) * 0.35;
				const amount = clamp(cheek + tip + earTint, 0, 0.8);
				return [
					mix(SKIN[0], BLUSH[0], amount),
					mix(SKIN[1], BLUSH[1], amount),
					mix(SKIN[2], BLUSH[2], amount),
				];
			},
		},
		scene,
		0.55,
	);
	const hair = mesh(
		{
			shape: hairShape,
			min: [-1.2, 0.02, -1.2],
			max: [1.2, 2.0, 1.15],
			cell: 0.042 / quality,
			color: (_x, y) => {
				const amount = smoothstep(0.7, 1.75, y);
				return [
					mix(HAIR[0], HAIR_LIGHT[0], amount),
					mix(HAIR[1], HAIR_LIGHT[1], amount),
					mix(HAIR[2], HAIR_LIGHT[2], amount),
				];
			},
		},
		scene,
		0.7,
	);
	const brow = mesh({
		shape: browShape,
		min: [-0.32, -0.16, -0.3],
		max: [0.32, 0.16, 0.14],
		cell: 0.022 / quality,
		color: BROW,
	});
	const GOLD = linear('#f4bd45');
	const grey = linear('#777a82');
	const dark = linear('#474a51');
	const sand = linear('#e8cfb4');
	const phones = union(shell, lining, cushion, cup, seam);
	const headphones = join([
		mesh(
			{
				shape: shell,
				min: [-1.5, -0.42, -0.5],
				max: [1.5, 1.85, 0.36],
				cell: 0.036 / quality,
				color: grey,
			},
			phones,
		),
		mesh(
			{
				shape: lining,
				min: [-1.28, -0.15, -0.32],
				max: [1.28, 1.72, 0.08],
				cell: 0.036 / quality,
				color: sand,
			},
			phones,
		),
		mesh(
			{
				shape: cushion,
				min: [-1.3, -0.46, -0.52],
				max: [1.3, 0.36, 0.4],
				cell: 0.042 / quality,
				color: dark,
			},
			phones,
		),
		mesh(
			{
				shape: cup,
				min: [-1.42, -0.48, -0.54],
				max: [1.42, 0.38, 0.42],
				cell: 0.04 / quality,
				color: grey,
			},
			phones,
		),
		mesh(
			{
				shape: seam,
				min: [-1.42, -0.42, -0.48],
				max: [1.42, 0.32, 0.36],
				cell: 0.026 / quality,
				color: sand,
			},
			phones,
		),
		mesh({
			shape: groove,
			min: [-1.5, -0.3, -0.36],
			max: [1.5, 0.2, 0.3],
			cell: 0.013 / quality,
			color: dark,
		}),
	]);
	const gold = join([
		mesh({
			shape: hinge,
			min: [-1.34, 0.45, -0.36],
			max: [1.34, 0.95, 0.12],
			cell: 0.026 / quality,
			color: GOLD,
		}),
		mesh({
			shape: initial,
			min: [-1.5, -0.22, -0.2],
			max: [1.5, 0.14, 0.2],
			cell: 0.014 / quality,
			color: GOLD,
		}),
	]);
	const pink = linear('#ff5ed6');
	const ears = join([
		mesh({
			shape: lynxEar,
			min: [-1.12, 1.0, -0.42],
			max: [1.12, 2.14, 0.2],
			cell: 0.036 / quality,
			color: (_x, _y, z) => (z > -0.02 ? pink : grey),
		}),
		mesh({
			shape: lynxTuft,
			min: [-1.22, 1.9, -0.24],
			max: [1.22, 2.5, 0],
			cell: 0.026 / quality,
			color: linear('#17181a'),
		}),
	]);
	return {
		skin,
		ears,
		hair,
		brow,
		headphones,
		gold,
		mouth: mouthPatch(),
	};
}
