import { type Sdf, capsule, chain, clamp, ellipsoid, mirrorX, mix, smoothUnion, smoothstep, sphere, union } from '../sdf';
import { type MeshData, linear, mesh } from '../mesher';

/** An orange cat. Look at the tips of the ears: it is a very ordinary cat, honest. */
const FUR = linear('#f79a3e');
const STRIPE = linear('#c55a17');
const CREAM = linear('#fff0dc');
const TUFT = linear('#1d1513');
const INNER = linear('#f59a94');
const NOSE = linear('#e5617a');

const skull = smoothUnion(0.2, ellipsoid(0, 0.06, 0, 0.88, 0.8, 0.8), ellipsoid(0, -0.2, 0.05, 0.98, 0.6, 0.76));
const ruff = mirrorX(smoothUnion(
	0.07,
	chain([[0.7, -0.1, 0.08, 0.3], [0.98, -0.24, 0.04, 0.15], [1.2, -0.36, 0, 0.02]], 0.12),
	chain([[0.66, -0.3, 0.1, 0.3], [0.92, -0.52, 0.05, 0.15], [1.08, -0.72, 0, 0.02]], 0.12),
	chain([[0.5, -0.48, 0.12, 0.26], [0.66, -0.74, 0.08, 0.13], [0.72, -0.95, 0.04, 0.02]], 0.12),
));
const muzzle = smoothUnion(0.08, mirrorX(sphere(0.17, -0.31, 0.68, 0.23)), sphere(0, -0.46, 0.58, 0.18));
const nose = ellipsoid(0, -0.15, 0.9, 0.1, 0.07, 0.07);
const earBase: Sdf = (x, y, z) => {
	/* A flattened cone, hollow in front */
	const ax = Math.abs(x);
	const outer = chain([[0.43, 0.48, 0, 0.35], [0.58, 0.92, -0.02, 0.2], [0.69, 1.22, -0.04, 0.045]], 0.08);
	const hollow = chain([[0.45, 0.6, 0.3, 0.2], [0.58, 0.92, 0.2, 0.115], [0.67, 1.13, 0.1, 0.02]], 0.08);
	const zz = z * 1.35;
	return Math.max(outer(ax, y, zz) / 1.35, -hollow(ax, y, zz) / 1.35);
};
const tuft = mirrorX(smoothUnion(0.02, capsule([0.685, 1.15, -0.03], [0.82, 1.52, -0.06], 0.062, 0.012), capsule([0.685, 1.17, -0.03], [0.71, 1.42, -0.02], 0.045, 0.01)));

const body = smoothUnion(0.12, skull, ruff, earBase);
const fur = smoothUnion(0.05, body, muzzle);

export interface CatMeshes {
	fur: MeshData;
	tufts: MeshData;
	nose: MeshData;
}

export function buildCat(quality = 1): CatMeshes {
	const scene = union(fur, tuft, nose);
	return {
		fur: mesh({
			shape: fur,
			min: [-1.25, -1, -0.95],
			max: [1.25, 1.4, 1],
			cell: 0.046 / quality,
			color: (x, y, z) => {
				const ax = Math.abs(x);
				let c = FUR;
				const cream = Math.max(
					smoothstep(0.07, -0.02, muzzle(x, y, z)),
					smoothstep(-0.5, -0.68, y) * 0.9,
				);
				/* Forehead and cheek stripes */
				const front = smoothstep(-0.2, 0.2, z);
				const m = Math.max(
					smoothstep(0.055, 0.03, Math.abs(ax - 0.17 - (y - 0.5) * 0.2)) * smoothstep(0.3, 0.38, y) * smoothstep(0.86, 0.7, y),
					smoothstep(0.05, 0.028, ax) * smoothstep(0.36, 0.44, y),
					smoothstep(0.05, 0.028, Math.abs(y + 0.02 + (ax - 0.8) * 0.35)) * smoothstep(0.7, 0.8, ax),
					smoothstep(0.05, 0.028, Math.abs(y + 0.24 + (ax - 0.8) * 0.45)) * smoothstep(0.72, 0.82, ax),
				) * front;
				const back = smoothstep(0.25, 0.6, Math.sin(y * 14)) * smoothstep(-0.1, -0.5, z);
				const s = clamp(Math.max(m, back), 0, 1);
				c = [mix(c[0], STRIPE[0], s), mix(c[1], STRIPE[1], s), mix(c[2], STRIPE[2], s)];
				c = [mix(c[0], CREAM[0], cream), mix(c[1], CREAM[1], cream), mix(c[2], CREAM[2], cream)];
				const inner = smoothstep(0.62, 0.72, y) * smoothstep(-0.02, 0.06, z) * smoothstep(0.22, 0.13, Math.abs(ax - 0.45 - (y - 0.56) * 0.36)) * smoothstep(1.2, 1.05, y);
				return [mix(c[0], INNER[0], inner), mix(c[1], INNER[1], inner), mix(c[2], INNER[2], inner)];
			},
		}, scene),
		tufts: mesh({ shape: tuft, min: [-0.95, 1.02, -0.15], max: [0.95, 1.62, 0.1], cell: 0.022 / quality, color: TUFT }),
		nose: mesh({ shape: nose, min: [-0.14, -0.26, 0.8], max: [0.14, -0.05, 1], cell: 0.018 / quality, color: NOSE }),
	};
}
