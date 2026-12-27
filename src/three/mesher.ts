import { type Sdf, type Vec3, gradient } from './sdf';

/**
 * From formula to triangles, with "surface nets": one vertex per grid cell the surface crosses, then every vertex is
 * pushed onto the exact surface. Cells far from the surface are skipped in blocks, so a head takes milliseconds.
 */
export interface MeshData {
	position: Float32Array;
	normal: Float32Array;
	color: Float32Array;
	index: Uint32Array;
}

export interface Part {
	shape: Sdf;
	min: Vec3;
	max: Vec3;
	/** Grid cell size: smaller is smoother and heavier. */
	cell: number;
	/** Linear RGB, or a function of the point. */
	color: Vec3 | ((x: number, y: number, z: number, n: Vec3) => Vec3);
}

const BLOCK = 6;

/** `scene` is everything around the part: it darkens the corners (ambient occlusion baked in the vertex colours). */
export function mesh(part: Part, scene: Sdf = part.shape, occlusion = 0.9): MeshData {
	const { shape, cell: h } = part;
	const [x0, y0, z0] = [part.min[0] - h, part.min[1] - h, part.min[2] - h];
	const nx = Math.ceil((part.max[0] + h - x0) / h) + 1;
	const ny = Math.ceil((part.max[1] + h - y0) / h) + 1;
	const nz = Math.ceil((part.max[2] + h - z0) / h) + 1;
	const stride = nx;
	const slab = nx * ny;
	const field = new Float32Array(slab * nz).fill(NaN);

	const blocks: [number, number, number][] = [];
	const half = (BLOCK * h) / 2;
	const reach = half * Math.sqrt(3) * 1.35 + h;
	for (let bz = 0; bz < nz - 1; bz += BLOCK) {
		for (let by = 0; by < ny - 1; by += BLOCK) {
			for (let bx = 0; bx < nx - 1; bx += BLOCK) {
				if (Math.abs(shape(x0 + bx * h + half, y0 + by * h + half, z0 + bz * h + half)) > reach) {
					continue;
				}
				blocks.push([bx, by, bz]);
				const ex = Math.min(bx + BLOCK, nx - 1);
				const ey = Math.min(by + BLOCK, ny - 1);
				const ez = Math.min(bz + BLOCK, nz - 1);
				for (let k = bz; k <= ez; k++) {
					for (let j = by; j <= ey; j++) {
						for (let i = bx; i <= ex; i++) {
							const at = i + j * stride + k * slab;
							if (field[at] !== field[at]) {
								field[at] = shape(x0 + i * h, y0 + j * h, z0 + k * h);
							}
						}
					}
				}
			}
		}
	}

	const cells = new Map<number, number>();
	const position: number[] = [];
	const corners = [0, 1, stride, stride + 1, slab, slab + 1, slab + stride, slab + stride + 1];
	const values = new Float32Array(8);
	for (const [bx, by, bz] of blocks) {
		const ex = Math.min(bx + BLOCK, nx - 1);
		const ey = Math.min(by + BLOCK, ny - 1);
		const ez = Math.min(bz + BLOCK, nz - 1);
		for (let k = bz; k < ez; k++) {
			for (let j = by; j < ey; j++) {
				for (let i = bx; i < ex; i++) {
					const at = i + j * stride + k * slab;
					let inside = 0;
					for (let c = 0; c < 8; c++) {
						const v = field[at + corners[c]!]!;
						values[c] = v;
						if (v < 0) {
							inside++;
						}
					}
					if (inside === 0 || inside === 8) {
						continue;
					}
					let sx = 0, sy = 0, sz = 0, n = 0;
					for (let a = 0; a < 8; a++) {
						for (let axis = 0; axis < 3; axis++) {
							const b = a | (1 << axis);
							if (b === a) {
								continue;
							}
							const va = values[a]!, vb = values[b]!;
							if (va < 0 === vb < 0) {
								continue;
							}
							const t = va / (va - vb);
							sx += (a & 1) + (axis === 0 ? t : 0);
							sy += ((a >> 1) & 1) + (axis === 1 ? t : 0);
							sz += ((a >> 2) & 1) + (axis === 2 ? t : 0);
							n++;
						}
					}
					cells.set(at, position.length / 3);
					position.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
				}
			}
		}
	}

	/* One quad per grid edge the surface crosses, wound so that it faces outwards */
	const index: number[] = [];
	const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
		if (flip) {
			index.push(a, c, b, a, d, c);
		} else {
			index.push(a, b, c, a, c, d);
		}
	};
	for (const [at, v0] of cells) {
		const inside = field[at]! < 0;
		if (inside !== field[at + 1]! < 0) {
			const b = cells.get(at - stride), c = cells.get(at - stride - slab), d = cells.get(at - slab);
			if (b !== undefined && c !== undefined && d !== undefined) {
				quad(v0, b, c, d, !inside);
			}
		}
		if (inside !== field[at + stride]! < 0) {
			const b = cells.get(at - slab), c = cells.get(at - slab - 1), d = cells.get(at - 1);
			if (b !== undefined && c !== undefined && d !== undefined) {
				quad(v0, b, c, d, !inside);
			}
		}
		if (inside !== field[at + slab]! < 0) {
			const b = cells.get(at - 1), c = cells.get(at - 1 - stride), d = cells.get(at - stride);
			if (b !== undefined && c !== undefined && d !== undefined) {
				quad(v0, b, c, d, !inside);
			}
		}
	}

	const count = position.length / 3;
	const pos = new Float32Array(position);
	const normal = new Float32Array(count * 3);
	const color = new Float32Array(count * 3);
	const g: [number, number, number] = [0, 0, 0];
	for (let v = 0; v < count; v++) {
		let x = pos[v * 3]!, y = pos[v * 3 + 1]!, z = pos[v * 3 + 2]!;
		for (let step = 0; step < 3; step++) {
			const d = shape(x, y, z);
			const slope = Math.max(gradient(shape, x, y, z, h * 0.3, g), 0.4);
			const move = Math.max(-h, Math.min(h, d / slope));
			x -= g[0] * move;
			y -= g[1] * move;
			z -= g[2] * move;
		}
		gradient(shape, x, y, z, h * 0.35, g);
		let occ = 0;
		let weight = 1;
		for (let s = 1; s <= 5; s++) {
			const reachOut = 0.035 * s * s * 0.7 + 0.01;
			occ += Math.max(reachOut - scene(x + g[0] * reachOut, y + g[1] * reachOut, z + g[2] * reachOut), 0) * weight;
			weight *= 0.62;
		}
		const ao = Math.max(0.12, 1 - occ * 2.4 * occlusion);
		const c = typeof part.color === 'function' ? part.color(x, y, z, g) : part.color;
		pos[v * 3] = x;
		pos[v * 3 + 1] = y;
		pos[v * 3 + 2] = z;
		normal[v * 3] = g[0];
		normal[v * 3 + 1] = g[1];
		normal[v * 3 + 2] = g[2];
		/* Corners turn warmer as they darken, like skin and clay do */
		color[v * 3] = c[0] * ao ** 0.8;
		color[v * 3 + 1] = c[1] * ao ** 1.05;
		color[v * 3 + 2] = c[2] * ao ** 1.1;
	}
	return { position: pos, normal, color, index: new Uint32Array(index) };
}

export function join(meshes: MeshData[]): MeshData {
	const verts = meshes.reduce((n, m) => n + m.position.length, 0);
	const tris = meshes.reduce((n, m) => n + m.index.length, 0);
	const out: MeshData = { position: new Float32Array(verts), normal: new Float32Array(verts), color: new Float32Array(verts), index: new Uint32Array(tris) };
	let v = 0;
	let t = 0;
	for (const m of meshes) {
		out.position.set(m.position, v);
		out.normal.set(m.normal, v);
		out.color.set(m.color, v);
		for (let i = 0; i < m.index.length; i++) {
			out.index[t + i] = m.index[i]! + v / 3;
		}
		v += m.position.length;
		t += m.index.length;
	}
	return out;
}

/** '#rrggbb' to linear RGB, which is what the lights work with. */
export function linear(hex: string): Vec3 {
	const n = parseInt(hex.slice(1), 16);
	const f = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	return [f(((n >> 16) & 255) / 255), f(((n >> 8) & 255) / 255), f((n & 255) / 255)];
}
