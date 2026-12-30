/**
 * Signed distance functions: negative inside, positive outside, zero on the surface. mesher.ts
 * turns them into triangles.
 */
export type Vec3 = readonly [number, number, number];
export type Sdf = (x: number, y: number, z: number) => number;

const {
	abs,
	max,
	min,
	sqrt,
	hypot,
	cos,
	sin,
} = Math;

export const clamp = (value: number, low: number, high: number) =>
	value < low
		? low
		: value > high
			? high
			: value;
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const smoothstep = (from: number, to: number, value: number) => {
	const amount = clamp((value - from) / (to - from), 0, 1);
	return amount * amount * (3 - 2 * amount);
};

/* Shapes */

export const sphere =
	(cx: number, cy: number, cz: number, radius: number): Sdf =>
		(x, y, z) =>
			hypot(x - cx, y - cy, z - cz) - radius;

/** Not an exact distance, but close enough near the surface. */
export const ellipsoid =
	(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Sdf =>
		(x, y, z) => {
			const px = x - cx;
			const py = y - cy;
			const pz = z - cz;
			const k0 = hypot(px / rx, py / ry, pz / rz);
			const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
			return k1 < 1e-9
				? -min(rx, ry, rz)
				: (k0 * (k0 - 1)) / k1;
		};

/** Box with rounded edges. Half sizes include the rounding. */
export const box =
	(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, radius = 0): Sdf =>
		(x, y, z) => {
			const qx = abs(x - cx) - hx + radius;
			const qy = abs(y - cy) - hy + radius;
			const qz = abs(z - cz) - hz + radius;
			return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - radius;
		};

/** Capsule from a to b. With two radii it tapers. */
export const capsule = (from: Vec3, to: Vec3, r1: number, r2 = r1): Sdf => {
	const bx = to[0] - from[0];
	const by = to[1] - from[1];
	const bz = to[2] - from[2];
	const len2 = bx * bx + by * by + bz * bz || 1e-9;
	return (x, y, z) => {
		const px = x - from[0];
		const py = y - from[1];
		const pz = z - from[2];
		const along = clamp((px * bx + py * by + pz * bz) / len2, 0, 1);
		return hypot(px - bx * along, py - by * along, pz - bz * along) - (r1 + (r2 - r1) * along);
	};
};

/** Chain of tapered capsules through a list of [x, y, z, r]. */
export const chain = (
	points: ReadonlyArray<readonly [number, number, number, number]>,
	blend = 0,
): Sdf => {
	const links = points.slice(1).map((point, i) => {
		const previous = points[i]!;
		return capsule(
			[previous[0], previous[1], previous[2]],
			[point[0], point[1], point[2]],
			previous[3],
			point[3],
		);
	});
	return blend > 0
		? smoothUnion(blend, ...links)
		: union(...links);
};

/**
 * Tapered sausage along a smooth curve through a list of [x, y, z, r]. It looks for the closest
 * point of the curve itself, not of a polyline, so there are no visible joints.
 */
export const lock = (points: ReadonlyArray<readonly [number, number, number, number]>): Sdf => {
	const last = points.length - 1;
	const at = (i: number, axis: number) => points[i]![axis]!;
	/* Catmull-Rom: four cubics (x, y, z and r) for each span */
	const spans = Array.from({ length: last }, (_, i) =>
		[0, 1, 2, 3].map((axis) => {
			const p1 = at(i, axis);
			const p2 = at(i + 1, axis);
			const p0 = i > 0 ? at(i - 1, axis) : 2 * p1 - p2;
			const p3 = i < last - 1 ? at(i + 2, axis) : 2 * p2 - p1;
			return [
				p1,
				(p2 - p0) / 2,
				(2 * p0 - 5 * p1 + 4 * p2 - p3) / 2,
				(3 * p1 - p0 - 3 * p2 + p3) / 2,
			] as const;
		}),
	);
	const spot = new Float64Array(4);
	const d1 = new Float64Array(4);
	const d2 = new Float64Array(3);
	const look = (along: number, more: boolean) => {
		const i = min(last - 1, max(0, Math.floor(along)));
		const amount = along - i;
		const span = spans[i]!;
		for (let axis = 0; axis < 4; axis++) {
			const coefficients = span[axis]!;
			spot[axis] =
				coefficients[0] +
				amount * (coefficients[1] + amount * (coefficients[2] + amount * coefficients[3]));
			if (more) {
				d1[axis] = coefficients[1] + amount * (2 * coefficients[2] + amount * 3 * coefficients[3]);
				if (axis < 3) {
					d2[axis] = 2 * coefficients[2] + 6 * coefficients[3] * amount;
				}
			}
		}
	};
	const probes = Array.from({ length: last * 3 + 1 }, (_, i) => {
		look(i / 3, false);
		return [spot[0]!, spot[1]!, spot[2]!, spot[3]!, i / 3] as const;
	});
	const middle = [0, 1, 2].map(
		(axis) => probes.reduce((sum, probe) => sum + probe[axis]!, 0) / probes.length,
	) as [number, number, number];
	const reach =
		max(
			...probes.map(
				(probe) =>
					hypot(probe[0] - middle[0], probe[1] - middle[1], probe[2] - middle[2]) + probe[3],
			),
		) + 0.02;
	return (x, y, z) => {
		const far = sqrt((x - middle[0]) ** 2 + (y - middle[1]) ** 2 + (z - middle[2]) ** 2) - reach;
		if (far > 0.35) {
			return far;
		}
		let best = Infinity;
		let along = 0;
		for (const probe of probes) {
			const distance =
				sqrt((x - probe[0]) ** 2 + (y - probe[1]) ** 2 + (z - probe[2]) ** 2) - probe[3];
			if (distance < best) {
				best = distance;
				along = probe[4];
			}
		}
		/* Newton, towards where |p - c(u)| - r(u) stops going down */
		for (let step = 0; step < 4; step++) {
			look(along, true);
			const px = spot[0]! - x;
			const py = spot[1]! - y;
			const pz = spot[2]! - z;
			const far2 = sqrt(px * px + py * py + pz * pz) + 1e-9;
			const slope = px * d1[0]! + py * d1[1]! + pz * d1[2]! - far2 * d1[3]!;
			const curve =
				d1[0]! ** 2 + d1[1]! ** 2 + d1[2]! ** 2 + px * d2[0]! + py * d2[1]! + pz * d2[2]!;
			const next = clamp(along - clamp(slope / max(curve, 0.02), -0.34, 0.34), 0, last);
			if (abs(next - along) < 1e-5) {
				break;
			}
			along = next;
		}
		look(along, false);
		return sqrt((x - spot[0]!) ** 2 + (y - spot[1]!) ** 2 + (z - spot[2]!) ** 2) - spot[3]!;
	};
};

/** Cylinder along an axis, with rounded edges. h is half its length. */
export const cylinder =
	(axis: 'x' | 'y' | 'z', centre: Vec3, radius: number, half: number, round = 0): Sdf =>
		(x, y, z) => {
			const px = x - centre[0];
			const py = y - centre[1];
			const pz = z - centre[2];
			const radial = axis === 'x'
				? hypot(py, pz)
				: axis === 'y'
					? hypot(px, pz)
					: hypot(px, py);
			const along = abs(
				axis === 'x'
					? px
					: axis === 'y'
						? py
						: pz,
			);
			const dx = radial - radius + round;
			const dy = along - half + round;
			return min(max(dx, dy), 0) + hypot(max(dx, 0), max(dy, 0)) - round;
		};

export const torus =
	(axis: 'x' | 'y' | 'z', centre: Vec3, ring: number, tube: number): Sdf =>
		(x, y, z) => {
			const px = x - centre[0];
			const py = y - centre[1];
			const pz = z - centre[2];
			const radial = axis === 'x'
				? hypot(py, pz)
				: axis === 'y'
					? hypot(px, pz)
					: hypot(px, py);
			const along = axis === 'x'
				? px
				: axis === 'y'
					? py
					: pz;
			return hypot(radial - ring, along) - tube;
		};

/** Everything on the side the normal points to is outside. */
export const plane = (nx: number, ny: number, nz: number, offset: number): Sdf => {
	const length = hypot(nx, ny, nz);
	return (x, y, z) => (x * nx + y * ny + z * nz) / length - offset;
};

/** 2D outline (distance function of x, y) given thickness along z, with rounded edges. */
export const extrude =
	(shape: (x: number, y: number) => number, cz: number, half: number, round = 0): Sdf =>
		(x, y, z) => {
			const across = shape(x, y) + round;
			const deep = abs(z - cz) - half + round;
			return min(max(across, deep), 0) + hypot(max(across, 0), max(deep, 0)) - round;
		};

/* Combining */

export const union =
	(...shapes: Sdf[]): Sdf =>
		(x, y, z) => {
			let nearest = Infinity;
			for (const shape of shapes) {
				const distance = shape(x, y, z);
				if (distance < nearest) {
					nearest = distance;
				}
			}
			return nearest;
		};

export const smin = (first: number, second: number, blend: number) => {
	const overlap = max(blend - abs(first - second), 0) / blend;
	return min(first, second) - overlap * overlap * blend * 0.25;
};

/** Union that melts the joint. */
export const smoothUnion =
	(blend: number, ...shapes: Sdf[]): Sdf =>
		(x, y, z) => {
			let distance = shapes[0]!(x, y, z);
			for (let i = 1; i < shapes.length; i++) {
				distance = smin(distance, shapes[i]!(x, y, z), blend);
			}
			return distance;
		};

export const intersect =
	(...shapes: Sdf[]): Sdf =>
		(x, y, z) => {
			let farthest = -Infinity;
			for (const shape of shapes) {
				const distance = shape(x, y, z);
				if (distance > farthest) {
					farthest = distance;
				}
			}
			return farthest;
		};

export const smoothIntersect =
	(blend: number, first: Sdf, second: Sdf): Sdf =>
		(x, y, z) =>
			-smin(-first(x, y, z), -second(x, y, z), blend);

export const subtract =
	(shape: Sdf, ...cuts: Sdf[]): Sdf =>
		(x, y, z) => {
			let distance = shape(x, y, z);
			for (const cut of cuts) {
				distance = max(distance, -cut(x, y, z));
			}
			return distance;
		};

export const smoothSubtract =
	(blend: number, shape: Sdf, ...cuts: Sdf[]): Sdf =>
		(x, y, z) => {
			let distance = shape(x, y, z);
			for (const cut of cuts) {
				distance = -smin(-distance, cut(x, y, z), blend);
			}
			return distance;
		};

/* Space */

/** Rotates a shape around c, by Euler angles in radians (applied x, then y, then z). */
export const rotate = (shape: Sdf, centre: Vec3, ax: number, ay: number, az: number): Sdf => {
	const cx = cos(ax);
	const sx = sin(ax);
	const cy = cos(ay);
	const sy = sin(ay);
	const cz = cos(az);
	const sz = sin(az);
	/* Inverse of Rz·Ry·Rx is its transpose */
	const m00 = cz * cy;
	const m01 = sz * cy;
	const m02 = -sy;
	const m10 = cz * sy * sx - sz * cx;
	const m11 = sz * sy * sx + cz * cx;
	const m12 = cy * sx;
	const m20 = cz * sy * cx + sz * sx;
	const m21 = sz * sy * cx - cz * sx;
	const m22 = cy * cx;
	return (x, y, z) => {
		const px = x - centre[0];
		const py = y - centre[1];
		const pz = z - centre[2];
		return shape(
			centre[0] + m00 * px + m01 * py + m02 * pz,
			centre[1] + m10 * px + m11 * py + m12 * pz,
			centre[2] + m20 * px + m21 * py + m22 * pz,
		);
	};
};

export const translate =
	(shape: Sdf, tx: number, ty: number, tz: number): Sdf =>
		(x, y, z) =>
			shape(x - tx, y - ty, z - tz);

export const scale =
	(shape: Sdf, scale: number): Sdf =>
		(x, y, z) =>
			shape(x / scale, y / scale, z / scale) * scale;

/** Left and right copies of what sits on the x > 0 side. */
export const mirrorX =
	(shape: Sdf): Sdf =>
		(x, y, z) =>
			shape(abs(x), y, z);

export const grow =
	(shape: Sdf, amount: number): Sdf =>
		(x, y, z) =>
			shape(x, y, z) - amount;

/** Hollow shell of the given thickness. */
export const shell =
	(shape: Sdf, thickness: number): Sdf =>
		(x, y, z) =>
			abs(shape(x, y, z)) - thickness;

/** Unit gradient by central differences: the normal of the surface. */
export function gradient(
	shape: Sdf,
	x: number,
	y: number,
	z: number,
	step: number,
	out: [number, number, number],
) {
	const gx = shape(x + step, y, z) - shape(x - step, y, z);
	const gy = shape(x, y + step, z) - shape(x, y - step, z);
	const gz = shape(x, y, z + step) - shape(x, y, z - step);
	const length = sqrt(gx * gx + gy * gy + gz * gz) || 1;
	out[0] = gx / length;
	out[1] = gy / length;
	out[2] = gz / length;
	return length / (2 * step);
}
