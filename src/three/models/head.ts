import { type Sdf, box, capsule, chain, clamp, cylinder, ellipsoid, gradient, mirrorX, mix, rotate, smoothIntersect, smoothSubtract, smoothUnion, smoothstep, sphere, torus, union } from '../sdf';
import { type MeshData, join, linear, mesh } from '../mesher';

/**
 * Dani, in formulas. One unit is half a head.
 * x: right as you look at him, y: up, z: towards you.
 */
const SKIN = linear('#eeae8b');
const BLUSH = linear('#f08a76');
const HAIR = linear('#1f1514');
const HAIR_LIGHT = linear('#3a2823');
const BROW = linear('#231714');

/* ---------- Skin ---------- */

const skull = ellipsoid(0, 0.24, -0.06, 0.92, 0.9, 0.92);
/** A square jaw with the corners well rounded */
const jaw = box(0, -0.36, 0.06, 0.8, 0.62, 0.74, 0.52);
const cheeks = mirrorX(sphere(0.4, -0.26, 0.44, 0.38));
const chin = ellipsoid(0, -0.84, 0.42, 0.34, 0.18, 0.26);
const face = smoothUnion(0.26, skull, jaw, cheeks, chin);

const nose = smoothUnion(
	0.07,
	ellipsoid(0, -0.15, 0.99, 0.15, 0.125, 0.14),
	mirrorX(ellipsoid(0.115, -0.175, 0.9, 0.075, 0.07, 0.09)),
	capsule([0, 0.16, 0.84], [0, -0.08, 0.95], 0.06, 0.09),
);

const ear = mirrorX(smoothSubtract(
	0.06,
	rotate(ellipsoid(0.97, -0.04, -0.06, 0.1, 0.235, 0.165), [0.97, -0.04, -0.06], 0.12, -0.35, -0.1),
	rotate(ellipsoid(1.06, -0.02, 0.0, 0.07, 0.14, 0.09), [1.06, -0.02, 0.0], 0.12, -0.35, -0.1),
));

/** Shallow sockets, so the eyes sit in the face instead of on it. */
const sockets = mirrorX(ellipsoid(0.36, 0.13, 1.0, 0.24, 0.28, 0.17));

export const faceShape: Sdf = smoothUnion(0.07, smoothSubtract(0.14, face, sockets), nose);
export const skinShape: Sdf = smoothUnion(0.06, faceShape, ear);

/* ---------- Hair ---------- */

/**
 * Short sides that fade into the skin. They are part of the skin mesh and the colour is painted in the shader,
 * so the hairline stays sharp whatever the size of the triangles. HAIRLINE_GLSL is this same function.
 */
const cap = ellipsoid(0, 0.3, -0.1, 0.97, 0.94, 0.955);
const hairline = (x: number, z: number) => {
	const ax = Math.abs(x);
	const front = 0.72 - 0.12 * smoothstep(0.2, 0.6, ax) - 0.78 * smoothstep(0.66, 0.93, ax);
	const nape = -0.5 + 0.1 * ax;
	return mix(nape, front, smoothstep(-0.3, 0.16, z));
};
export const HAIRLINE_GLSL = /* glsl */`
	float hairline(vec3 p) {
		float ax = abs(p.x);
		float front = 0.72 - 0.12 * smoothstep(0.2, 0.6, ax) - 0.78 * smoothstep(0.66, 0.93, ax);
		return mix(-0.5 + 0.1 * ax, front, smoothstep(-0.3, 0.16, p.z));
	}
`;
const shaved = smoothIntersect(0.1, cap, (x, y, z) => (hairline(x, z) - 0.03 - y) * 0.7);
export const scalpShape: Sdf = smoothUnion(0.05, skinShape, shaved);

/** The quiff: locks that start on the right as you look at him, sweep across and end in tips that will not stay down. */
const swoosh = smoothUnion(
	0.035,
	chain([[0.6, 0.78, 0.5, 0.17], [0.3, 0.96, 0.68, 0.23], [-0.12, 1.08, 0.7, 0.26], [-0.48, 1.2, 0.6, 0.2], [-0.78, 1.46, 0.5, 0.03]], 0.14),
	chain([[0.78, 0.8, 0.2, 0.18], [0.56, 1.06, 0.42, 0.25], [0.14, 1.28, 0.48, 0.29], [-0.28, 1.42, 0.38, 0.2], [-0.52, 1.68, 0.26, 0.03]], 0.16),
	chain([[0.78, 0.86, -0.2, 0.2], [0.5, 1.18, 0.02, 0.3], [0.06, 1.34, 0.08, 0.32], [-0.4, 1.32, 0.06, 0.26], [-0.8, 1.42, -0.06, 0.04]], 0.18),
	chain([[-0.52, 0.86, 0.52, 0.19], [-0.74, 0.98, 0.3, 0.17], [-0.98, 1.16, 0.12, 0.03]], 0.12),
	chain([[0.7, 0.86, -0.5, 0.24], [0.24, 1.16, -0.42, 0.34], [-0.34, 1.16, -0.4, 0.3], [-0.84, 1.08, -0.4, 0.05]], 0.2),
);
/** The crown fills the back, so the locks grow out of something */
const crown = ellipsoid(0, 0.72, -0.28, 0.86, 0.5, 0.74);
export const hairShape: Sdf = smoothUnion(0.12, swoosh, crown);

/* ---------- Brows: thick and dark, as in real life ---------- */

export const browShape: Sdf = (x, y, z) => {
	/* x grows outwards. An arched bar, thicker by the nose and pointed at the temple */
	const t = clamp((x + 0.27) / 0.56, 0, 1);
	const arch = 0.062 * Math.sin(Math.min(t * 1.25, 1) * Math.PI * 0.62) - 0.12 * smoothstep(0.55, 1, t);
	const depth = -0.2 * t * t;
	const thick = mix(0.088, 0.03, smoothstep(0.25, 1.02, t));
	const px = x - clamp(x, -0.22, 0.27);
	return (Math.hypot(px, (y - arch) * 0.92, (z - depth) * 1.35) - thick) * 0.72;
};

/* ---------- Headphones ---------- */

const bandR = 1.16;
const band: Sdf = (x, y, z) => {
	/* Half a hoop, a bit taller than round, that turns into two straight arms at the ears */
	const dy = Math.max(y - 0.2, 0);
	const radial = Math.abs(Math.hypot(x, dy * 0.82) - bandR) - 0.02;
	const wide = Math.abs(z + 0.12) - 0.09;
	const low = Math.max(-0.02 - y, 0);
	return (Math.min(Math.max(radial, wide), 0) + Math.hypot(Math.max(radial, 0), Math.max(wide, 0), low) - 0.045) * 0.82;
};
const cushion = mirrorX(torus('x', [0.99, -0.05, -0.08], 0.2, 0.115));
const cup = mirrorX(cylinder('x', [1.15, -0.05, -0.08], 0.33, 0.115, 0.07));
const cupRing = mirrorX(torus('x', [1.265, -0.05, -0.08], 0.2, 0.026));
const arm = mirrorX(box(1.17, 0.16, -0.12, 0.085, 0.13, 0.13, 0.05));

/* ---------- For those who switch on the lynx eyes ---------- */

const lynxEar = mirrorX(smoothSubtract(
	0.04,
	chain([[0.66, 1.32, -0.12, 0.27], [0.86, 1.78, -0.12, 0.17], [0.98, 2.08, -0.12, 0.04]], 0.08),
	chain([[0.67, 1.42, 0.16, 0.17], [0.85, 1.76, 0.07, 0.1], [0.95, 1.99, -0.02, 0.02]], 0.08),
));
const lynxTuft = mirrorX(smoothUnion(0.02, capsule([0.975, 2.0, -0.12], [1.16, 2.44, -0.14], 0.058, 0.012), capsule([0.975, 2.02, -0.12], [1.02, 2.32, -0.1], 0.042, 0.01)));

export interface HeadMeshes {
	skin: MeshData;
	ears: MeshData;
	hair: MeshData;
	brow: MeshData;
	headphones: MeshData;
	mouth: { position: Float32Array; normal: Float32Array; index: Uint32Array };
}

export interface HeadColors {
	cup: string;
	band: string;
	ring: string;
}

/** Where the mouth is painted: a patch that hugs the face. */
export const MOUTH = { x: 0.46, top: -0.24, bottom: -0.8 } as const;

function mouthPatch(cols = 36, rows = 26): HeadMeshes['mouth'] {
	const position = new Float32Array((cols + 1) * (rows + 1) * 3);
	const normal = new Float32Array(position.length);
	const n: [number, number, number] = [0, 0, 0];
	let v = 0;
	for (let j = 0; j <= rows; j++) {
		for (let i = 0; i <= cols; i++) {
			const x = mix(-MOUTH.x, MOUTH.x, i / cols);
			const y = mix(MOUTH.bottom, MOUTH.top, j / rows);
			let z = 1.5;
			for (let step = 0; step < 48; step++) {
				const d = faceShape(x, y, z);
				if (d < 0.0004) {
					break;
				}
				z -= d * 0.8;
			}
			gradient(faceShape, x, y, z, 0.02, n);
			position.set([x + n[0] * 0.006, y + n[1] * 0.006, z + n[2] * 0.006], v);
			normal.set(n, v);
			v += 3;
		}
	}
	const index = new Uint32Array(cols * rows * 6);
	let k = 0;
	for (let j = 0; j < rows; j++) {
		for (let i = 0; i < cols; i++) {
			const a = j * (cols + 1) + i;
			const b = a + cols + 1;
			index.set([a, a + 1, b, b, a + 1, b + 1], k);
			k += 6;
		}
	}
	return { position, normal, index };
}

export function buildHead(quality = 1, colors: HeadColors = { cup: '#fff05e', band: '#34383c', ring: '#ff5ed6' }): HeadMeshes {
	const scene = union(scalpShape, hairShape);
	const skin = mesh({
		shape: scalpShape,
		min: [-1.2, -1.15, -1.15],
		max: [1.2, 1.25, 1.25],
		cell: 0.04 / quality,
		color: (x, y, z) => {
			const cheek = Math.exp(-(((Math.abs(x) - 0.52) / 0.19) ** 2) - ((y + 0.27) / 0.14) ** 2) * (z > 0 ? 0.6 : 0);
			const tip = Math.exp(-((x / 0.17) ** 2) - ((y + 0.16) / 0.13) ** 2) * smoothstep(0.88, 1.05, z) * 0.45;
			const earTint = smoothstep(0.96, 1.08, Math.abs(x)) * 0.35;
			const t = clamp(cheek + tip + earTint, 0, 0.8);
			return [mix(SKIN[0], BLUSH[0], t), mix(SKIN[1], BLUSH[1], t), mix(SKIN[2], BLUSH[2], t)];
		},
	}, scene);
	const hair = mesh({
		shape: hairShape,
		min: [-1.15, 0.1, -1.15],
		max: [1.15, 1.8, 1.1],
		cell: 0.038 / quality,
		color: (_x, y) => {
			const t = smoothstep(0.7, 1.5, y);
			return [mix(HAIR[0], HAIR_LIGHT[0], t), mix(HAIR[1], HAIR_LIGHT[1], t), mix(HAIR[2], HAIR_LIGHT[2], t)];
		},
	}, scene);
	const brow = mesh({ shape: browShape, min: [-0.36, -0.2, -0.32], max: [0.36, 0.2, 0.16], cell: 0.022 / quality, color: BROW });
	const cupC = linear(colors.cup);
	const bandC = linear(colors.band);
	const ringC = linear(colors.ring);
	const phones = union(band, cushion, cup, arm);
	const headphones = join([
		mesh({ shape: union(band, arm), min: [-1.4, -0.15, -0.35], max: [1.4, 1.8, 0.15], cell: 0.034 / quality, color: bandC }, phones),
		mesh({ shape: cushion, min: [-1.2, -0.4, -0.45], max: [1.2, 0.3, 0.3], cell: 0.04 / quality, color: bandC }, phones),
		mesh({ shape: cup, min: [-1.35, -0.45, -0.48], max: [1.35, 0.35, 0.32], cell: 0.036 / quality, color: cupC }, phones),
		mesh({ shape: cupRing, min: [-1.35, -0.4, -0.45], max: [1.35, 0.3, 0.3], cell: 0.02 / quality, color: ringC }, phones),
	]);
	const ears = join([
		mesh({ shape: lynxEar, min: [-1.12, 1.0, -0.42], max: [1.12, 2.14, 0.2], cell: 0.036 / quality, color: (_x, _y, z) => (z > -0.02 ? ringC : cupC) }),
		mesh({ shape: lynxTuft, min: [-1.22, 1.9, -0.24], max: [1.22, 2.5, 0], cell: 0.026 / quality, color: linear('#17181a') }),
	]);
	return { skin, ears, hair, brow, headphones, mouth: mouthPatch() };
}
