import * as THREE from 'three';

/**
 * Letters as single strokes. x-height is 1 and the baseline is at 0. `advance` is the width without
 * side bearings.
 */
export interface Glyph {
	advance: number;
	strokes: [number, number][][];
}

const arc = (
	cx: number,
	cy: number,
	rx: number,
	ry: number,
	from: number,
	to: number,
	steps = 14,
): [number, number][] =>
	Array.from({ length: steps + 1 }, (_, i) => {
		const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
		return [
			cx + Math.cos(angle) * rx,
			cy + Math.sin(angle) * ry,
		];
	});

export const glyphs: Record<string, Glyph> = {
	d: {
		advance: 0.9,
		strokes: [
			[
				[0.84, 1.66],
				[0.84, 1.3],
				[0.84, 0.9],
				[0.84, 0.46],
				...arc(0.44, 0.46, 0.4, 0.46, 0, -90, 6).slice(1),
				...arc(0.44, 0.5, 0.42, 0.5, -90, -312, 14).slice(1),
			],
		],
	},
	a: {
		advance: 0.9,
		strokes: [
			[
				[0.84, 1.06],
				[0.84, 0.8],
				[0.84, 0.46],
				...arc(0.44, 0.46, 0.4, 0.46, 0, -90, 6).slice(1),
				...arc(0.44, 0.5, 0.42, 0.5, -90, -312, 14).slice(1),
			],
		],
	},
	n: {
		advance: 0.88,
		strokes: [
			[
				[0.03, 0],
				[0.03, 0.3],
				[0.03, 0.56],
				...arc(0.44, 0.56, 0.41, 0.44, 180, 0, 12).slice(1),
				[0.85, 0.3],
				[0.85, 0],
			],
		],
	},
	i: {
		advance: 0.3,
		strokes: [
			[
				[0.15, 0],
				[0.15, 0.5],
				[0.15, 1],
			],
		],
	},
	/* Without its dot, because a head goes there */
	'¡': {
		advance: 0.3,
		strokes: [
			[
				[0.15, -0.5],
				[0.15, 0],
				[0.15, 0.52],
			],
		],
	},
	4: {
		advance: 0.98,
		strokes: [
			[
				[0.72, 0],
				[0.72, 0.5],
				[0.72, 1.1],
				[0.72, 1.62],
				[0.6, 1.56],
				[0.32, 1.06],
				[0.06, 0.58],
				[0.1, 0.44],
				[0.4, 0.42],
				[0.98, 0.42],
			],
		],
	},
	0: {
		advance: 1,
		strokes: [
			arc(0.5, 0.81, 0.46, 0.81, 100, 455, 22),
		],
	},
	e: {
		advance: 0.92,
		strokes: [
			[
				[0.3, 0.5],
				[0.55, 0.5],
				[0.82, 0.5],
				...arc(0.46, 0.5, 0.42, 0.5, 6, 320, 16).slice(1),
			],
		],
	},
};

export const toVectors = (stroke: [number, number][], x: number, y: number, scale: number) =>
	stroke.map(([px, py]) => new THREE.Vector3(x + px * scale, y + py * scale, 0));
