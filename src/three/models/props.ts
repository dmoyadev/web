import { type Sdf, box, capsule, cylinder, ellipsoid, extrude, lock, mirrorX, mix, rotate, smoothUnion, smoothstep, sphere, subtract, union } from '../sdf';
import { linear } from '../mesher';
import { type Parts, sculpt } from './toys';

/** Everything that is not a toy: what the cards show, and what there is at the camp. */
const YELLOW = '#ffe93b';
const WOOD = linear('#8a5a34');
const BARK = linear('#5b3820');
const CUT = linear('#e3b27c');
/* The colours of the San Bartolomé scout group, bottle green and red, a bit brighter so they can be seen by the fire */
const GREEN = linear('#12603f');
const RED = linear('#d3222f');

type Rgb = readonly [number, number, number];
const blend = (a: Rgb, b: Rgb, t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * The neckerchief of his scout group: a red triangle and a green one rolled up together, so the two colours go round each
 * other like in a rope. It is modelled around his neck, in the units of his head, with the roll, the ring that holds it
 * and the two ends.
 */
const PITCH = 0.7;

/** Two strands that go round a curve. Tells the distance to them, and which one is closest: above 0 the red, below the green. */
function rope(points: readonly (readonly [number, number, number, number])[], thin = 1) {
	const n = points.length - 1;
	const spans = Array.from({ length: n }, (_, i) => [0, 1, 2, 3].map((axis) => {
		const p1 = points[i]![axis]!;
		const p2 = points[i + 1]![axis]!;
		const p0 = i ? points[i - 1]![axis]! : 2 * p1 - p2;
		const p3 = i < n - 1 ? points[i + 2]![axis]! : 2 * p2 - p1;
		return [p1, (p2 - p0) / 2, (2 * p0 - 5 * p1 + 4 * p2 - p3) / 2, (3 * p1 - p0 - 3 * p2 + p3) / 2] as const;
	}));
	const c = [0, 0, 0, 0];
	const d = [0, 0, 0, 0];
	const e = [0, 0, 0, 0];
	const look = (u: number) => {
		const i = Math.min(n - 1, Math.max(0, Math.floor(u)));
		const t = u - i;
		spans[i]!.forEach((s, axis) => {
			c[axis] = s[0] + t * (s[1] + t * (s[2] + t * s[3]));
			d[axis] = s[1] + t * (2 * s[2] + t * 3 * s[3]);
			e[axis] = 2 * s[2] + 6 * s[3] * t;
		});
	};
	/* How long the curve is up to each point */
	const STEPS = 16;
	const long = [0];
	const probes = Array.from({ length: n * STEPS + 1 }, (_, j) => {
		look(j / STEPS);
		return [...c];
	});
	for (let j = 1; j < probes.length; j++) {
		const [a, b] = [probes[j - 1]!, probes[j]!];
		long.push(long[j - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!));
	}
	return (x: number, y: number, z: number) => {
		let near = Infinity;
		let u = 0;
		for (let j = 0; j < probes.length; j += 4) {
			const q = probes[j]!;
			const far = (x - q[0]!) ** 2 + (y - q[1]!) ** 2 + (z - q[2]!) ** 2;
			if (far < near) {
				near = far;
				u = j / STEPS;
			}
		}
		for (let k = 0; k < 4; k++) {
			look(u);
			const [px, py, pz] = [x - c[0]!, y - c[1]!, z - c[2]!];
			const speed = d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2;
			const slope = Math.max(speed * 0.3, speed - px * e[0]! - py * e[1]! - pz * e[2]!);
			u = Math.min(n, Math.max(0, u + (px * d[0]! + py * d[1]! + pz * d[2]!) / slope));
		}
		look(u);
		const [qx, qy, qz] = [x - c[0]!, y - c[1]!, z - c[2]!];
		const l = Math.hypot(d[0]!, d[1]!, d[2]!);
		const [tx, ty, tz] = [d[0]! / l, d[1]! / l, d[2]! / l];
		/* The angle around the curve, measured from the vertical */
		const flat = Math.hypot(tx, tz) || 1e-6;
		const up = (-tx * ty * qx + flat * flat * qy - ty * tz * qz) / flat;
		const side = (tz * qx - tx * qz) / flat;
		const j = Math.min(long.length - 2, Math.floor(u * STEPS));
		const s = long[j]! + (long[j + 1]! - long[j]!) * (u * STEPS - j);
		const strand = Math.sin(Math.atan2(side, up) + (s * Math.PI * 2) / PITCH);
		return [Math.hypot(qx, qy, qz / thin) - Math.max(0.01, c[3]!) + 0.022 * (1 - smoothstep(0, 0.8, Math.abs(strand))), strand] as const;
	};
}
const arm = rope([[0.05, -1.62, 0.7, 0.1], [0.26, -1.4, 0.68, 0.155], [0.52, -1.14, 0.5, 0.17], [0.7, -0.95, 0.16, 0.165], [0.66, -0.87, -0.2, 0.15], [0.4, -0.82, -0.47, 0.135], [0, -0.8, -0.56, 0.125]]);
const end = rope([[0.05, -1.72, 0.7, 0.09], [0.11, -1.94, 0.72, 0.14], [0.17, -2.24, 0.7, 0.15], [0.24, -2.48, 0.66, 0.1], [0.27, -2.64, 0.64, 0.012]], 0.6);

export function scarf(q: number): Parts {
	const cloth: Sdf = (x, y, z) => Math.min(arm(Math.abs(x), y, z)[0], end(Math.abs(x), y, z)[0]) * 0.8;
	const ring = cylinder('y', [0, -1.67, 0.7], 0.165, 0.115, 0.05);
	return sculpt({
		cloth: {
			shape: cloth,
			min: [-0.95, -2.7, -0.78],
			max: [0.95, -0.6, 0.94],
			cell: 0.021,
			color: (x, y, z) => {
				const a = arm(Math.abs(x), y, z);
				const b = end(Math.abs(x), y, z);
				/* Not mirrored: the colour that is on top on one side is below on the other one */
				return blend(GREEN, RED, smoothstep(-0.14, 0.14, (a[0] < b[0] ? a : b)[1] * (x < 0 ? -1 : 1)));
			},
		},
		ring: { shape: ring, min: [-0.2, -1.82, 0.5], max: [0.2, -1.52, 0.9], color: '#d9d3c4', cell: 0.024 },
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
