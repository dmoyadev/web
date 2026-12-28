import { type Sdf, capsule, clamp, ellipsoid, lock, mirrorX, mix, smoothUnion, smoothstep, sphere, union } from '../sdf';
import { type MeshData, linear, mesh } from '../mesher';

/** The two cats of the house: Río, the orange one, and Tokyo, the calico. Same mould, each one with her own coat. */
export type CatKind = 'orange' | 'calico';

const ORANGE = linear('#f3983c');
const STRIPE = linear('#8a3f12');
const PALE = linear('#ffcf94');
const CREAM = linear('#fff3e2');
const BLACK = linear('#221c1b');
const TAWNY = linear('#c98a4e');
const TUFT = linear('#1d1513');
const INNER: Record<CatKind, readonly [number, number, number]> = { orange: linear('#f7a49c'), calico: linear('#dd9484') };
const NOSE = linear('#ef6d84');

/** What the eyes have to know about the coat around them: the lid, the line that closes it and the two sides of the iris. */
export const EYES: Record<CatKind, { lid: string; line?: string; iris: [dark: string, light: string] }> = {
	orange: { lid: '#f3983c', iris: ['#7d7f1b', '#efdc62'] },
	calico: { lid: '#4a3f3b', line: '#ffc089', iris: ['#5f8a2c', '#d9ec7c'] },
};

const skull = smoothUnion(0.26, ellipsoid(0, 0.1, -0.04, 0.93, 0.8, 0.8), ellipsoid(0, -0.17, 0.05, 0.98, 0.62, 0.76));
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

/* Short hair: only a hint of fluff on the cheeks */
const ruff = mirrorX(lock([[0.68, -0.2, 0.1, 0.28], [0.9, -0.34, 0.06, 0.15], [1.0, -0.42, 0.02, 0.035]]));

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
/** How far down the forehead something is: 0 over the nose, 1 between the ears. */
const brow = (y: number) => clamp((y - 0.2) / 0.62, 0, 1);

const paints: Record<CatKind, Paint> = {
	/** Río: ginger all over, with her forehead lined, pale rims around the eyes and white only where she drinks. */
	orange(x, y, z) {
		const ax = Math.abs(x);
		const front = smoothstep(-0.2, 0.2, z);
		/* The lines come down from between the ears and squeeze together over the nose */
		const line = (at: number, wide: number, low: number, high: number) =>
			smoothstep(wide, wide * 0.62, Math.abs((at ? ax : x) - at * (0.5 + 0.6 * brow(y)) - 0.016 * Math.sin(y * 12 + at * 40))) * smoothstep(low, low + 0.09, y) * smoothstep(high, high - 0.12, y);
		const cheek = (from: number, at: number) => smoothstep(0.056, 0.03, Math.abs(y - at + (ax - from) * 0.42)) * smoothstep(from, from + 0.07, ax);
		const lines = Math.max(line(0, 0.052, 0.34, 1), line(0.16, 0.058, 0.25, 0.94), line(0.33, 0.052, 0.42, 0.88), cheek(0.64, 0.06), cheek(0.68, -0.17)) * front;
		const rings = smoothstep(0.25, 0.6, Math.sin(y * 13)) * smoothstep(-0.1, -0.5, z);
		/* Darker down the nose, paler around the eyes */
		let c = blend(ORANGE, STRIPE, smoothstep(0.15, 0.05, ax) * smoothstep(0.34, 0.16, y) * front * 0.42);
		c = blend(c, PALE, smoothstep(1.32, 0.86, Math.hypot((ax - 0.35) / 0.3, (y - 0.13) / 0.34)) * smoothstep(0.86, 0.42, ax) * front * 0.72);
		c = blend(c, STRIPE, Math.max(lines, rings));
		const mouth = smoothstep(0.08, -0.02, muzzle(x, y, z));
		c = blend(c, PALE, mouth * 0.75);
		return blend(c, CREAM, Math.max(mouth * smoothstep(-0.23, -0.33, y), smoothstep(-0.52, -0.68, y) * 0.85));
	},
	/** Tokyo: black, with an orange brow that flares up the forehead, a speckled cheek and white from the nose down. */
	calico(x, y, z) {
		const front = smoothstep(-0.15, 0.25, z);
		const ragged = 0.022 * Math.sin(y * 27 + x * 9) + 0.016 * Math.sin(x * 33 - y * 11);
		const speck = smoothstep(-0.05, 0.5, Math.sin(x * 21 + y * 9 + 1) * Math.sin(y * 25 - x * 8) + 0.4 * Math.sin(x * 37 - y * 31));
		let c = blend(BLACK, TAWNY, speck * patch(x, y, z, 0.76, -0.02, 0.44, 0.36) * 0.9);
		c = blend(c, TAWNY, speck * patch(x, y, z, 0.02, 0.92, 0.1, 0.24) * 0.6);
		/* The ear on that side is orange at the back and round the edge */
		c = blend(c, ORANGE, patch(x, y, z, 0.8, 0.98, -0.12, 0.32));
		/* The brow, over one eye, and the flame that comes out of it */
		c = blend(c, ORANGE, smoothstep(1.12, 0.86, Math.hypot((x + 0.42) / 0.42, (y - 0.44 - 0.1 * (x + 0.42)) / 0.16) + ragged * 3) * front);
		const up = clamp((y - 0.12) / 0.62, 0, 1);
		c = blend(c, ORANGE, smoothstep(0.03, -0.03, Math.abs(x + 0.07 - up * 0.24) - 0.12 * (1 - up) ** 0.6 + ragged) * smoothstep(0.08, 0.16, y) * smoothstep(0.76, 0.7, y) * front);
		/* White: a wedge that starts between the eyes and opens up until it takes the whole chin */
		const t = clamp((0.13 - y) / 0.6, 0, 1);
		const wedge = Math.abs(x + 0.05) - (0.015 + 1.2 * t * t) * (x > -0.05 ? 0.86 : 1) + ragged + smoothstep(0.08, 0.2, y);
		const nape = smoothstep(-0.4, -0.58, z) * smoothstep(0.4, 0.2, y);
		return blend(c, CREAM, Math.max(smoothstep(0.03, -0.03, wedge) * smoothstep(-0.35, 0.1, z), smoothstep(0.02, -0.04, muzzle(x, y, z)) * smoothstep(-0.12, -0.2, y), smoothstep(-0.46, -0.58, y), nape));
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
			color: (x, y, z) => blend(paint(x, y, z), INNER[kind], inEar(x, y, z)),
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
			/* Black shoulders and hips, a white middle with orange in it, white paws and a black tail */
			let c = blend(CREAM, BLACK, patch(x, y, z, -0.42, 0.9, 0, 0.55));
			c = blend(c, ORANGE, patch(x, y, z, 0.02, 1.12, 0.05, 0.24));
			c = blend(c, ORANGE, patch(x, y, z, 0.5, 0.82, 0.56, 0.25));
			c = blend(c, BLACK, patch(x, y, z, 1.22, 0.66, 0.3, 0.62));
			c = blend(c, ORANGE, patch(x, y, z, 1.4, 0.62, 0.62, 0.2));
			c = blend(c, BLACK, smoothstep(0.06, 0.015, tail(x, y, z)));
			return blend(c, CREAM, smoothstep(0.05, 0.01, paw(x, y, z)));
		},
	}, body, 0.7);
}
