/**
 * Signed distance functions: every 3D thing on this site is a formula, not a downloaded model.
 * Negative inside, positive outside, zero on the surface. mesher.ts turns them into triangles.
 */
export type Vec3 = readonly [number, number, number];
export type Sdf = (x: number, y: number, z: number) => number;

const { abs, max, min, sqrt, hypot, cos, sin } = Math;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
	const t = clamp((v - a) / (b - a), 0, 1);
	return t * t * (3 - 2 * t);
};

/* ---------- Shapes ---------- */

export const sphere = (cx: number, cy: number, cz: number, r: number): Sdf => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;

/** Not an exact distance, but close enough near the surface, which is where it is meshed. */
export const ellipsoid = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Sdf => (x, y, z) => {
	const px = x - cx;
	const py = y - cy;
	const pz = z - cz;
	const k0 = hypot(px / rx, py / ry, pz / rz);
	const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
	return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Box with rounded edges. Half sizes include the rounding. */
export const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, r = 0): Sdf => (x, y, z) => {
	const qx = abs(x - cx) - hx + r;
	const qy = abs(y - cy) - hy + r;
	const qz = abs(z - cz) - hz + r;
	return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

/** Capsule from a to b. With two radii it tapers. */
export const capsule = (a: Vec3, b: Vec3, r1: number, r2 = r1): Sdf => {
	const bx = b[0] - a[0];
	const by = b[1] - a[1];
	const bz = b[2] - a[2];
	const len2 = bx * bx + by * by + bz * bz || 1e-9;
	return (x, y, z) => {
		const px = x - a[0];
		const py = y - a[1];
		const pz = z - a[2];
		const h = clamp((px * bx + py * by + pz * bz) / len2, 0, 1);
		return hypot(px - bx * h, py - by * h, pz - bz * h) - (r1 + (r2 - r1) * h);
	};
};

/** Chain of tapered capsules through a list of [x, y, z, r]. */
export const chain = (points: ReadonlyArray<readonly [number, number, number, number]>, k = 0): Sdf => {
	const links = points.slice(1).map((p, i) => {
		const q = points[i]!;
		return capsule([q[0], q[1], q[2]], [p[0], p[1], p[2]], q[3], p[3]);
	});
	return k > 0 ? smoothUnion(k, ...links) : union(...links);
};

/**
 * A tapered sausage along a smooth curve through a list of [x, y, z, r]. It looks for the closest point of the curve
 * itself, not of a polyline, so there are no joints to be seen.
 */
export const lock = (points: ReadonlyArray<readonly [number, number, number, number]>): Sdf => {
	const n = points.length - 1;
	const at = (i: number, axis: number) => points[i]![axis]!;
	/* Catmull-Rom: four cubics (x, y, z and r) for each span */
	const spans = Array.from({ length: n }, (_, i) => [0, 1, 2, 3].map((axis) => {
		const p1 = at(i, axis);
		const p2 = at(i + 1, axis);
		const p0 = i > 0 ? at(i - 1, axis) : 2 * p1 - p2;
		const p3 = i < n - 1 ? at(i + 2, axis) : 2 * p2 - p1;
		return [p1, (p2 - p0) / 2, (2 * p0 - 5 * p1 + 4 * p2 - p3) / 2, (3 * p1 - p0 - 3 * p2 + p3) / 2] as const;
	}));
	const c = new Float64Array(4);
	const d1 = new Float64Array(4);
	const d2 = new Float64Array(3);
	const look = (u: number, more: boolean) => {
		const i = min(n - 1, max(0, Math.floor(u)));
		const t = u - i;
		const span = spans[i]!;
		for (let k = 0; k < 4; k++) {
			const q = span[k]!;
			c[k] = q[0] + t * (q[1] + t * (q[2] + t * q[3]));
			if (more) {
				d1[k] = q[1] + t * (2 * q[2] + t * 3 * q[3]);
				if (k < 3) {
					d2[k] = 2 * q[2] + 6 * q[3] * t;
				}
			}
		}
	};
	const probes = Array.from({ length: n * 3 + 1 }, (_, i) => {
		look(i / 3, false);
		return [c[0]!, c[1]!, c[2]!, c[3]!, i / 3] as const;
	});
	const middle = [0, 1, 2].map(axis => probes.reduce((sum, p) => sum + p[axis]!, 0) / probes.length) as [number, number, number];
	const reach = max(...probes.map(p => hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]) + p[3])) + 0.02;
	return (x, y, z) => {
		const far = sqrt((x - middle[0]) ** 2 + (y - middle[1]) ** 2 + (z - middle[2]) ** 2) - reach;
		if (far > 0.35) {
			return far;
		}
		let best = Infinity;
		let u = 0;
		for (const p of probes) {
			const v = sqrt((x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2) - p[3];
			if (v < best) {
				best = v;
				u = p[4];
			}
		}
		/* Newton, towards where |p - c(u)| - r(u) stops going down */
		for (let k = 0; k < 4; k++) {
			look(u, true);
			const px = c[0]! - x, py = c[1]! - y, pz = c[2]! - z;
			const far2 = sqrt(px * px + py * py + pz * pz) + 1e-9;
			const slope = px * d1[0]! + py * d1[1]! + pz * d1[2]! - far2 * d1[3]!;
			const curve = d1[0]! ** 2 + d1[1]! ** 2 + d1[2]! ** 2 + px * d2[0]! + py * d2[1]! + pz * d2[2]!;
			const next = clamp(u - clamp(slope / max(curve, 0.02), -0.34, 0.34), 0, n);
			if (abs(next - u) < 1e-5) {
				break;
			}
			u = next;
		}
		look(u, false);
		return sqrt((x - c[0]!) ** 2 + (y - c[1]!) ** 2 + (z - c[2]!) ** 2) - c[3]!;
	};
};

/** Cylinder along an axis, with rounded edges. h is half its length. */
export const cylinder = (axis: 'x' | 'y' | 'z', c: Vec3, r: number, h: number, round = 0): Sdf => (x, y, z) => {
	const px = x - c[0];
	const py = y - c[1];
	const pz = z - c[2];
	const radial = axis === 'x' ? hypot(py, pz) : axis === 'y' ? hypot(px, pz) : hypot(px, py);
	const along = abs(axis === 'x' ? px : axis === 'y' ? py : pz);
	const dx = radial - r + round;
	const dy = along - h + round;
	return min(max(dx, dy), 0) + hypot(max(dx, 0), max(dy, 0)) - round;
};

export const torus = (axis: 'x' | 'y' | 'z', c: Vec3, R: number, r: number): Sdf => (x, y, z) => {
	const px = x - c[0];
	const py = y - c[1];
	const pz = z - c[2];
	const radial = axis === 'x' ? hypot(py, pz) : axis === 'y' ? hypot(px, pz) : hypot(px, py);
	const along = axis === 'x' ? px : axis === 'y' ? py : pz;
	return hypot(radial - R, along) - r;
};

/** Everything on the side the normal points to is outside. */
export const plane = (nx: number, ny: number, nz: number, d: number): Sdf => {
	const l = hypot(nx, ny, nz);
	return (x, y, z) => (x * nx + y * ny + z * nz) / l - d;
};

/** 2D outline (distance function of x, y) given thickness along z, with rounded edges. */
export const extrude = (shape: (x: number, y: number) => number, cz: number, h: number, round = 0): Sdf => (x, y, z) => {
	const d = shape(x, y) + round;
	const w = abs(z - cz) - h + round;
	return min(max(d, w), 0) + hypot(max(d, 0), max(w, 0)) - round;
};

/* ---------- Combining ---------- */

export const union = (...shapes: Sdf[]): Sdf => (x, y, z) => {
	let d = Infinity;
	for (const s of shapes) {
		const v = s(x, y, z);
		if (v < d) {
			d = v;
		}
	}
	return d;
};

export const smin = (a: number, b: number, k: number) => {
	const h = max(k - abs(a - b), 0) / k;
	return min(a, b) - h * h * k * 0.25;
};

/** Union that melts the joint, as if both pieces were clay. */
export const smoothUnion = (k: number, ...shapes: Sdf[]): Sdf => (x, y, z) => {
	let d = shapes[0]!(x, y, z);
	for (let i = 1; i < shapes.length; i++) {
		d = smin(d, shapes[i]!(x, y, z), k);
	}
	return d;
};

export const intersect = (...shapes: Sdf[]): Sdf => (x, y, z) => {
	let d = -Infinity;
	for (const s of shapes) {
		const v = s(x, y, z);
		if (v > d) {
			d = v;
		}
	}
	return d;
};

export const smoothIntersect = (k: number, a: Sdf, b: Sdf): Sdf => (x, y, z) => -smin(-a(x, y, z), -b(x, y, z), k);

export const subtract = (a: Sdf, ...cuts: Sdf[]): Sdf => (x, y, z) => {
	let d = a(x, y, z);
	for (const c of cuts) {
		d = max(d, -c(x, y, z));
	}
	return d;
};

export const smoothSubtract = (k: number, a: Sdf, ...cuts: Sdf[]): Sdf => (x, y, z) => {
	let d = a(x, y, z);
	for (const c of cuts) {
		d = -smin(-d, c(x, y, z), k);
	}
	return d;
};

/* ---------- Changing the space ---------- */

/** Rotates a shape around c, by Euler angles in radians (applied x, then y, then z). */
export const rotate = (shape: Sdf, c: Vec3, ax: number, ay: number, az: number): Sdf => {
	const cx = cos(ax), sx = sin(ax), cy = cos(ay), sy = sin(ay), cz = cos(az), sz = sin(az);
	/* Inverse of Rz·Ry·Rx is its transpose */
	const m00 = cz * cy, m01 = sz * cy, m02 = -sy;
	const m10 = cz * sy * sx - sz * cx, m11 = sz * sy * sx + cz * cx, m12 = cy * sx;
	const m20 = cz * sy * cx + sz * sx, m21 = sz * sy * cx - cz * sx, m22 = cy * cx;
	return (x, y, z) => {
		const px = x - c[0], py = y - c[1], pz = z - c[2];
		return shape(
			c[0] + m00 * px + m01 * py + m02 * pz,
			c[1] + m10 * px + m11 * py + m12 * pz,
			c[2] + m20 * px + m21 * py + m22 * pz,
		);
	};
};

export const translate = (shape: Sdf, tx: number, ty: number, tz: number): Sdf => (x, y, z) => shape(x - tx, y - ty, z - tz);

export const scale = (shape: Sdf, s: number): Sdf => (x, y, z) => shape(x / s, y / s, z / s) * s;

/** Left and right copies of what sits on the x > 0 side. */
export const mirrorX = (shape: Sdf): Sdf => (x, y, z) => shape(abs(x), y, z);

export const grow = (shape: Sdf, r: number): Sdf => (x, y, z) => shape(x, y, z) - r;

/** Hollow shell of the given thickness. */
export const shell = (shape: Sdf, t: number): Sdf => (x, y, z) => abs(shape(x, y, z)) - t;

/** Unit gradient by central differences: the normal of the surface. */
export function gradient(shape: Sdf, x: number, y: number, z: number, e: number, out: [number, number, number]) {
	const gx = shape(x + e, y, z) - shape(x - e, y, z);
	const gy = shape(x, y + e, z) - shape(x, y - e, z);
	const gz = shape(x, y, z + e) - shape(x, y, z - e);
	const l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
	out[0] = gx / l;
	out[1] = gy / l;
	out[2] = gz / l;
	return l / (2 * e);
}
