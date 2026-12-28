import { type Sdf, capsule, clamp, ellipsoid, lock, mirrorX, mix, smoothUnion, smoothstep, sphere, union } from '../sdf';
import { type MeshData, linear, mesh } from '../mesher';

/** The two cats of the house: an orange one and a calico. Same mould, different paint. */
export type CatKind = 'orange' | 'calico';

const ORANGE = linear('#f79a3e');
const STRIPE = linear('#cf6418');
const CREAM = linear('#fff3e2');
const BLACK = linear('#2a2321');
const TUFT = linear('#1d1513');
const INNER = linear('#f7a49c');
const NOSE = linear('#ef6d84');
export const LID: Record<CatKind, [left: string, right: string]> = { orange: ['#f79a3e', '#f79a3e'], calico: ['#fff3e2', '#f79a3e'] };

const skull = smoothUnion(0.24, ellipsoid(0, 0.08, -0.04, 0.92, 0.8, 0.8), ellipsoid(0, -0.2, 0.05, 1.02, 0.62, 0.76));
const muzzle = smoothUnion(0.1, mirrorX(ellipsoid(0.16, -0.33, 0.68, 0.24, 0.19, 0.2)), sphere(0, -0.47, 0.56, 0.2));
const nose = ellipsoid(0, -0.19, 0.9, 0.105, 0.072, 0.07);
const earBase: Sdf = (x, y, z) => {
	/* A flattened cone, hollow in front */
	const ax = Math.abs(x);
	const outer = lockEar(ax, y, z * 1.35) / 1.35;
	const hollow = lockHollow(ax, y, z * 1.35) / 1.35;
	const k = 0.05;
	const h = Math.max(k - Math.abs(outer + hollow), 0) / k;
	return Math.max(outer, -hollow) + h * h * k * 0.25;
};
const lockEar = lock([[0.46, 0.4, 0, 0.38], [0.6, 0.86, -0.02, 0.23], [0.72, 1.2, -0.04, 0.075]]);
const lockHollow = lock([[0.47, 0.56, 0.32, 0.23], [0.6, 0.88, 0.22, 0.13], [0.69, 1.12, 0.12, 0.03]]);
const tuft = mirrorX(smoothUnion(0.02, capsule([0.71, 1.15, -0.03], [0.85, 1.52, -0.06], 0.062, 0.012), capsule([0.71, 1.17, -0.03], [0.74, 1.42, -0.02], 0.045, 0.01)));

const ruff = mirrorX(smoothUnion(
	0.05,
	lock([[0.72, -0.08, 0.1, 0.26], [0.98, -0.2, 0.06, 0.14], [1.1, -0.27, 0.02, 0.03]]),
	lock([[0.66, -0.3, 0.12, 0.26], [0.92, -0.48, 0.08, 0.14], [1.02, -0.59, 0.04, 0.03]]),
));

const fur = smoothUnion(0.07, smoothUnion(0.14, skull, earBase, ruff), muzzle);

export interface CatMeshes {
	fur: MeshData;
	tufts: MeshData;
	nose: MeshData;
	kind: CatKind;
}

type Paint = (x: number, y: number, z: number) => [number, number, number];
const blend = (a: readonly [number, number, number], b: readonly [number, number, number], t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** A blob with a wavy edge, for patches that do not look like stickers. */
export const patch = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) =>
	smoothstep(0.045, -0.045, Math.hypot(x - cx, y - cy, z - cz) - r - 0.05 * Math.sin(x * 7 + y * 5) - 0.04 * Math.sin(y * 9 - z * 6 + x * 3));

const inEar = (x: number, y: number, z: number) => {
	const ax = Math.abs(x);
	return smoothstep(0.58, 0.68, y) * smoothstep(0.0, 0.07, z) * smoothstep(0.21, 0.13, Math.abs(ax - 0.49 - (y - 0.56) * 0.36)) * smoothstep(1.2, 1.04, y);
};
const cream = (x: number, y: number, z: number) => Math.max(smoothstep(0.08, -0.02, muzzle(x, y, z)), smoothstep(-0.5, -0.66, y) * 0.9);

const paints: Record<CatKind, Paint> = {
	orange(x, y, z) {
		const ax = Math.abs(x);
		/* Forehead and cheek stripes, and rings on the back */
		const front = smoothstep(-0.2, 0.2, z);
		const m = Math.max(
			smoothstep(0.06, 0.035, Math.abs(ax - 0.17 - (y - 0.5) * 0.2)) * smoothstep(0.4, 0.46, y) * smoothstep(0.86, 0.74, y),
			smoothstep(0.055, 0.032, ax) * smoothstep(0.44, 0.5, y),
			smoothstep(0.055, 0.032, Math.abs(y + 0.06 + (ax - 0.8) * 0.35)) * smoothstep(0.78, 0.86, ax),
			smoothstep(0.055, 0.032, Math.abs(y + 0.28 + (ax - 0.8) * 0.45)) * smoothstep(0.76, 0.84, ax),
		) * front;
		const back = smoothstep(0.25, 0.6, Math.sin(y * 13)) * smoothstep(-0.1, -0.5, z);
		return blend(blend(ORANGE, STRIPE, clamp(Math.max(m, back), 0, 1)), CREAM, cream(x, y, z));
	},
	calico(x, y, z) {
		/* White, with a black patch over one ear and an orange one over the other eye */
		let c = blend(CREAM, BLACK, patch(x, y, z, -0.76, 0.78, 0.05, 0.62));
		c = blend(c, ORANGE, patch(x, y, z, 0.64, 0.46, 0.3, 0.62));
		c = blend(c, ORANGE, patch(x, y, z, 0.7, 1.0, 0, 0.42));
		c = blend(c, ORANGE, patch(x, y, z, -0.5, -0.1, -0.7, 0.45));
		c = blend(c, BLACK, patch(x, y, z, 0.5, 0.3, -0.62, 0.42));
		c = blend(c, BLACK, patch(x, y, z, 0.86, 1.02, -0.1, 0.2));
		/* The blaze up the middle, and a clean face */
		return blend(c, CREAM, Math.max(smoothstep(0.17, 0.12, Math.abs(x - 0.03 * Math.sin(y * 8)) + Math.max(0, y - 0.3) * 0.28) * smoothstep(-0.1, 0.3, z), cream(x, y, z)));
	},
};

export function buildCat(quality = 1, kind: CatKind = 'orange'): CatMeshes {
	const scene = union(fur, tuft, nose);
	const paint = paints[kind];
	return {
		kind,
		fur: mesh({
			shape: fur,
			min: [-1.24, -0.95, -0.95],
			max: [1.24, 1.35, 1],
			cell: 0.036 / quality,
			color: (x, y, z) => blend(paint(x, y, z), INNER, inEar(x, y, z)),
		}, scene, 0.6),
		tufts: mesh({ shape: tuft, min: [-0.97, 1.02, -0.15], max: [0.97, 1.62, 0.1], cell: 0.022 / quality, color: TUFT }),
		nose: mesh({ shape: nose, min: [-0.14, -0.3, 0.8], max: [0.14, -0.09, 1], cell: 0.018 / quality, color: NOSE }),
	};
}

/** The rest of the calico, curled up. The head goes apart, so it can wake up and look at you. */
export function buildCurl(quality = 1): MeshData {
	const back = smoothUnion(0.3, ellipsoid(0.12, 0.52, -0.1, 1.24, 0.62, 0.84), ellipsoid(0.86, 0.46, 0.3, 0.6, 0.5, 0.6), ellipsoid(-0.62, 0.36, 0.1, 0.62, 0.42, 0.66));
	const tail = lock([[1.32, 0.3, 0.2, 0.17], [1.16, 0.18, 0.82, 0.19], [0.56, 0.17, 1.06, 0.2], [-0.04, 0.17, 1.08, 0.2], [-0.52, 0.2, 1.02, 0.17]]);
	const paw = smoothUnion(0.05, ellipsoid(-0.98, 0.14, 0.86, 0.26, 0.15, 0.3), ellipsoid(-0.5, 0.13, 0.88, 0.24, 0.14, 0.26));
	const body = smoothUnion(0.05, back, tail, paw);
	return mesh({
		shape: body,
		min: [-1.4, -0.06, -1.05],
		max: [1.6, 1.25, 1.35],
		cell: 0.046 / quality,
		color: (x, y, z) => {
			let c = blend(CREAM, ORANGE, patch(x, y, z, 0.1, 1.08, 0.1, 0.52));
			c = blend(c, BLACK, patch(x, y, z, 1.0, 0.86, 0.1, 0.46));
			c = blend(c, BLACK, patch(x, y, z, -0.6, 0.92, -0.4, 0.4));
			c = blend(c, ORANGE, patch(x, y, z, 1.3, 0.2, 0.86, 0.36));
			const along = smoothstep(0.03, -0.02, tail(x, y, z));
			const ring = smoothstep(-0.1, 0.1, Math.sin(x * 9 + 0.6));
			return blend(c, x < -0.1 ? BLACK : blend(ORANGE, BLACK, ring), along);
		},
	}, body, 0.7);
}
