import { type Sdf, box, capsule, cylinder, ellipsoid, extrude, lock, mirrorX, mix, rotate, smoothUnion, smoothstep, sphere, subtract, torus, union } from '../sdf';
import { linear } from '../mesher';
import { type Parts, sculpt } from './toys';

/** Everything that is not a toy: what the cards show, and what there is at the camp. */
const YELLOW = '#ffe93b';
const WOOD = linear('#8a5a34');
const BARK = linear('#5b3820');
const CUT = linear('#e3b27c');
/* The colours of the San Bartolomé scout group, bottle green and brick red, a bit brighter so they can be seen by the fire */
const GREEN = linear('#17734a');
const RED = linear('#cf3527');

type Rgb = readonly [number, number, number];
const blend = (a: Rgb, b: Rgb, t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * The neckerchief of his scout group: green with a red stripe. It is modelled around his neck, in the units of his
 * head, with the rolled part, the ring that holds it and the two ends.
 */
const roll = mirrorX(lock([[0, -1.2, 0.6, 0.15], [0.42, -1.06, 0.5, 0.175], [0.7, -0.9, 0.08, 0.16], [0.5, -0.82, -0.4, 0.13], [0, -0.8, -0.56, 0.12]]));
const endFlat = lock([[0.03, -1.28, 0, 0.075], [0.17, -1.52, 0, 0.17], [0.34, -1.84, 0, 0.15], [0.43, -2.06, 0, 0.02]]);
const ends = mirrorX((x, y, z) => Math.max(endFlat(x, y, 0), Math.abs(z - 0.66 + (x - 0.1) * 0.12 - 0.03 * Math.sin(y * 7)) - 0.035) * 0.8 - 0.015);

export function scarf(q: number): Parts {
	const cloth = smoothUnion(0.05, roll, ends);
	const ring = torus('y', [0, -1.27, 0.65], 0.105, 0.062);
	return sculpt({
		cloth: {
			shape: cloth,
			min: [-0.95, -2.16, -0.78],
			max: [0.95, -0.62, 0.86],
			cell: 0.024,
			color: (x, y, z) => {
				/* The stripe goes along the lower side of the roll, and then down the outer side of both ends */
				const under = smoothstep(-0.04, -0.14, (roll(x, y + 0.01, z) - roll(x, y - 0.01, z)) / 0.02);
				const outer = smoothstep(0.028, 0.044, (Math.abs(x) - 0.03) * 0.89 + (y + 1.28) * 0.456);
				return blend(GREEN, RED, roll(x, y, z) < ends(x, y, z) ? under : outer);
			},
		},
		ring: { shape: ring, min: [-0.2, -1.36, 0.46], max: [0.2, -1.18, 0.84], color: '#b9793f', cell: 0.02 },
	}, q, union(cloth, ring));
}

/** A fleur-de-lis drawn from scratch: one leaf in the middle, two that curl away and a band to hold them. */
const lisShape: Sdf = (() => {
	const flat = 1.7;
	const middle = lock([[0, -0.12, 0, 0.07], [0, 0.3, 0, 0.2], [0, 0.72, 0, 0.15], [0, 1.1, 0, 0.015]]);
	const side = mirrorX(lock([[0.13, -0.1, 0, 0.07], [0.24, 0.24, 0, 0.1], [0.5, 0.56, 0, 0.13], [0.78, 0.47, 0, 0.115], [0.76, 0.2, 0, 0.035]]));
	const band = box(0, -0.17, 0, 0.33, 0.07, 0.16, 0.05);
	const foot = lock([[0, -0.2, 0, 0.08], [0, -0.45, 0, 0.115], [0, -0.78, 0, 0.015]]);
	const feet = mirrorX(lock([[0.14, -0.22, 0, 0.065], [0.27, -0.42, 0, 0.075], [0.42, -0.5, 0, 0.018]]));
	const all = smoothUnion(0.03, middle, side, band, foot, feet);
	return (x: number, y: number, z: number) => all(x, y, z * flat) / flat;
})();

export function lis(q: number): Parts {
	return sculpt({ lis: { shape: lisShape, min: [-1, -0.86, -0.2], max: [1, 1.18, 0.2], color: YELLOW, cell: 0.03 } }, q);
}

/** A mortarboard, for the degree. The tassel is apart, because it swings. */
export function cap(q: number): Parts {
	const board = rotate(box(0, 0.36, 0, 0.98, 0.045, 0.98, 0.04), [0, 0.36, 0], 0, Math.PI / 4, 0);
	const skull: Sdf = smoothUnion(0.03, cylinder('y', [0, 0.06, 0], 0.66, 0.26, 0.06), cylinder('y', [0, -0.16, 0], 0.69, 0.07, 0.04));
	const button = ellipsoid(0, 0.43, 0, 0.1, 0.06, 0.1);
	return sculpt({
		board: { shape: union(board, skull), min: [-1.5, -0.3, -1.5], max: [1.5, 0.48, 1.5], color: '#2b2f3a', cell: 0.05 },
		button: { shape: button, min: [-0.14, 0.36, -0.14], max: [0.14, 0.52, 0.14], color: YELLOW, cell: 0.025 },
		tassel: { loose: true, shape: smoothUnion(0.03, sphere(0, 0, 0, 0.075), capsule([0, -0.05, 0], [0, -0.3, 0], 0.05, 0.095)), min: [-0.13, -0.42, -0.13], max: [0.13, 0.1, 0.13], color: YELLOW, cell: 0.024 },
	}, q);
}

/** A speech bubble. White, to be painted later. */
export function balloon(q: number): Parts {
	const body = smoothUnion(0.08, box(0, 0, 0, 0.62, 0.48, 0.2, 0.2), lock([[-0.2, -0.36, 0, 0.16], [-0.3, -0.58, 0, 0.09], [-0.42, -0.74, 0, 0.015]]));
	return sculpt({ body: { shape: body, min: [-0.7, -0.82, -0.26], max: [0.7, 0.54, 0.26], color: '#ffffff', cell: 0.036 } }, q);
}

/** The camp: logs in a ring of stones, a tent and a post to hang things from. */
export function camp(q: number): Parts {
	const log = (a: readonly [number, number, number], b: readonly [number, number, number]): Sdf => {
		const inside = capsule(a, b, 0.13, 0.115);
		const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
		const n = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l] as const;
		return (x, y, z) => {
			const along = (x - a[0]) * n[0] + (y - a[1]) * n[1] + (z - a[2]) * n[2];
			return Math.max(inside(x, y, z), -along - 0.02, along - l - 0.02);
		};
	};
	const pile = [
		[[-0.72, 0.08, 0.3], [0.42, 0.42, -0.24]],
		[[0.74, 0.08, 0.26], [-0.4, 0.44, -0.2]],
		[[-0.06, 0.08, 0.78], [0.02, 0.5, -0.36]],
		[[-0.5, 0.08, -0.52], [0.3, 0.4, 0.24]],
		[[0.56, 0.08, -0.5], [-0.26, 0.42, 0.2]],
	] as const;
	const logs = union(...pile.map(([a, b]) => log(a, b)));
	const stones = union(...Array.from({ length: 11 }, (_, i) => {
		const a = (i / 11) * Math.PI * 2 + 0.2;
		const r = 0.14 + 0.05 * Math.sin(i * 5.3);
		return ellipsoid(Math.cos(a) * 1.02, r * 0.42, Math.sin(a) * 0.98, r * 1.25, r, r * 1.1);
	}));
	/* Two sheets of canvas leaning on each other, open at the front */
	const roof = extrude((x, y) => Math.max(Math.abs(x) * 0.84 + (y - 1.62) * 0.54, -y) , 0, 1.25, 0.05);
	const inside = extrude((x, y) => Math.max(Math.abs(x) * 0.84 + (y - 1.5) * 0.54, -y - 1), 0.4, 1.3, 0.02);
	const tent = subtract(roof, inside);
	const poles = union(capsule([0, 1.5, 1.22], [0, 1.92, 1.24], 0.04), capsule([0, 1.5, -1.2], [0, 1.9, -1.24], 0.04), capsule([0, 1.58, -1.24], [0, 1.58, 1.24], 0.035));
	const post = smoothUnion(0.03, cylinder('y', [0, 0.9, 0], 0.13, 0.92, 0.05), cylinder('y', [0, 1.84, 0], 0.17, 0.05, 0.03));
	const canvas = linear('#f59a2e');
	const seam = linear('#fff05e');
	return sculpt({
		logs: {
			shape: logs,
			min: [-0.95, -0.08, -0.72],
			max: [0.95, 0.66, 0.96],
			cell: 0.036,
			color: (x, y, z) => {
				let end = 1;
				for (const [a, b] of pile) {
					end = Math.min(end, Math.hypot(x - a[0], y - a[1], z - a[2]), Math.hypot(x - b[0], y - b[1], z - b[2]));
				}
				return blend(end < 0.125 ? CUT : BARK, WOOD, end < 0.125 ? 0 : 0.5 + 0.5 * Math.sin(x * 40 + z * 31));
			},
		},
		stones: { shape: stones, min: [-1.35, -0.14, -1.3], max: [1.35, 0.36, 1.3], color: '#7d828c', cell: 0.04 },
		tent: { loose: true, shape: tent, min: [-1.75, -0.06, -1.36], max: [1.75, 1.8, 1.36], color: (x, _, z) => blend(canvas, seam, smoothstep(1.02, 1.05, z) * smoothstep(0.02, 0.1, Math.abs(x))), cell: 0.05 },
		poles: { loose: true, shape: poles, min: [-0.1, 1.4, -1.34], max: [0.1, 2, 1.34], color: '#c9a06a', cell: 0.03 },
		post: { loose: true, shape: post, min: [-0.22, -0.06, -0.22], max: [0.22, 1.94, 0.22], color: (x, y, z) => blend(WOOD, BARK, smoothstep(0.2, 0.8, Math.sin(Math.atan2(z, x) * 9 + y * 3)) * 0.7), cell: 0.034 },
	}, q);
}
