import { gradient, type Sdf, type Vec3 } from './sdf';

/**
 * Surface nets: one vertex per grid cell the surface crosses, then every vertex is pushed onto the
 * exact surface. Cells far from it are skipped in blocks, so a head takes milliseconds.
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
	color: Vec3 | ((x: number, y: number, z: number, normal: Vec3) => Vec3);
}

const BLOCK = 6;

/** `scene` is everything around the part, for the ambient occlusion baked in the vertex colours. */
export function mesh(part: Part, scene: Sdf = part.shape, occlusion = 0.9): MeshData {
	const { shape, cell } = part;
	const [x0, y0, z0] = [part.min[0] - cell, part.min[1] - cell, part.min[2] - cell];
	const nx = Math.ceil((part.max[0] + cell - x0) / cell) + 1;
	const ny = Math.ceil((part.max[1] + cell - y0) / cell) + 1;
	const nz = Math.ceil((part.max[2] + cell - z0) / cell) + 1;
	const stride = nx;
	const slab = nx * ny;
	const field = new Float32Array(slab * nz).fill(NaN);

	const blocks: [number, number, number][] = [];
	const half = (BLOCK * cell) / 2;
	const reach = half * Math.sqrt(3) * 1.35 + cell;
	for (let bz = 0; bz < nz - 1; bz += BLOCK) {
		for (let by = 0; by < ny - 1; by += BLOCK) {
			for (let bx = 0; bx < nx - 1; bx += BLOCK) {
				if (
					Math.abs(shape(x0 + bx * cell + half, y0 + by * cell + half, z0 + bz * cell + half)) >
					reach
				) {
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
								field[at] = shape(x0 + i * cell, y0 + j * cell, z0 + k * cell);
							}
						}
					}
				}
			}
		}
	}

	const cells = new Map<number, number>();
	const position: number[] = [];
	const corners = [
		0,
		1,
		stride,
		stride + 1,
		slab,
		slab + 1,
		slab + stride,
		slab + stride + 1,
	];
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
					for (let corner = 0; corner < 8; corner++) {
						const value = field[at + corners[corner]!]!;
						values[corner] = value;
						if (value < 0) {
							inside++;
						}
					}
					if (inside === 0 || inside === 8) {
						continue;
					}
					let sx = 0;
					let sy = 0;
					let sz = 0;
					let crossings = 0;
					for (let corner = 0; corner < 8; corner++) {
						for (let axis = 0; axis < 3; axis++) {
							const other = corner | (1 << axis);
							if (other === corner) {
								continue;
							}
							const va = values[corner]!;
							const vb = values[other]!;
							if (va < 0 === vb < 0) {
								continue;
							}
							const amount = va / (va - vb);
							sx += (corner & 1) + (axis === 0 ? amount : 0);
							sy += ((corner >> 1) & 1) + (axis === 1 ? amount : 0);
							sz += ((corner >> 2) & 1) + (axis === 2 ? amount : 0);
							crossings++;
						}
					}
					cells.set(at, position.length / 3);
					position.push(
						x0 + (i + sx / crossings) * cell,
						y0 + (j + sy / crossings) * cell,
						z0 + (k + sz / crossings) * cell,
					);
				}
			}
		}
	}

	/* One quad per grid edge the surface crosses, wound so that it faces outwards */
	const index: number[] = [];
	const quad = (at: number, toSecond: number, toThird: number, toFourth: number) => {
		const first = cells.get(at)!;
		const second = cells.get(at - toSecond);
		const third = cells.get(at - toThird);
		const fourth = cells.get(at - toFourth);
		if (second === undefined || third === undefined || fourth === undefined) {
			return;
		}
		if (field[at]! < 0) {
			index.push(first, second, third, first, third, fourth);
		} else {
			index.push(first, third, second, first, fourth, third);
		}
	};
	for (const at of cells.keys()) {
		const inside = field[at]! < 0;
		if (inside !== field[at + 1]! < 0) {
			quad(at, stride, stride + slab, slab);
		}
		if (inside !== field[at + stride]! < 0) {
			quad(at, slab, slab + 1, 1);
		}
		if (inside !== field[at + slab]! < 0) {
			quad(at, 1, 1 + stride, stride);
		}
	}

	const count = position.length / 3;
	const pos = new Float32Array(position);
	const normal = new Float32Array(count * 3);
	const color = new Float32Array(count * 3);
	const facing: [number, number, number] = [0, 0, 0];
	for (let vertex = 0; vertex < count; vertex++) {
		let x = pos[vertex * 3]!;
		let y = pos[vertex * 3 + 1]!;
		let z = pos[vertex * 3 + 2]!;
		for (let step = 0; step < 3; step++) {
			const distance = shape(x, y, z);
			const slope = Math.max(gradient(shape, x, y, z, cell * 0.3, facing), 0.4);
			const move = Math.max(-cell, Math.min(cell, distance / slope));
			x -= facing[0] * move;
			y -= facing[1] * move;
			z -= facing[2] * move;
		}
		gradient(shape, x, y, z, cell * 0.35, facing);
		let occ = 0;
		let weight = 1;
		for (let step = 1; step <= 5; step++) {
			const reachOut = 0.035 * step * step * 0.7 + 0.01;
			occ +=
				Math.max(
					reachOut -
					scene(x + facing[0] * reachOut, y + facing[1] * reachOut, z + facing[2] * reachOut),
					0,
				) * weight;
			weight *= 0.62;
		}
		const ao = Math.max(0.12, 1 - occ * 2.4 * occlusion);
		const paint = typeof part.color === 'function'
			? part.color(x, y, z, facing)
			: part.color;
		pos[vertex * 3] = x;
		pos[vertex * 3 + 1] = y;
		pos[vertex * 3 + 2] = z;
		normal[vertex * 3] = facing[0];
		normal[vertex * 3 + 1] = facing[1];
		normal[vertex * 3 + 2] = facing[2];
		/* Corners get warmer as they darken, like skin does */
		color[vertex * 3] = paint[0] * ao ** 0.8;
		color[vertex * 3 + 1] = paint[1] * ao ** 1.05;
		color[vertex * 3 + 2] = paint[2] * ao ** 1.1;
	}
	return {
		position: pos,
		normal,
		color,
		index: new Uint32Array(index),
	};
}

export function join(meshes: MeshData[]): MeshData {
	const verts = meshes.reduce((sum, mesh) => sum + mesh.position.length, 0);
	const tris = meshes.reduce((sum, mesh) => sum + mesh.index.length, 0);
	const out: MeshData = {
		position: new Float32Array(verts),
		normal: new Float32Array(verts),
		color: new Float32Array(verts),
		index: new Uint32Array(tris),
	};
	let vertex = 0;
	let corner = 0;
	for (const mesh of meshes) {
		out.position.set(mesh.position, vertex);
		out.normal.set(mesh.normal, vertex);
		out.color.set(mesh.color, vertex);
		for (let i = 0; i < mesh.index.length; i++) {
			out.index[corner + i] = mesh.index[i]! + vertex / 3;
		}
		vertex += mesh.position.length;
		corner += mesh.index.length;
	}
	return out;
}

/** '#rrggbb' to linear RGB, which is what the lights work with. */
export function linear(hex: string): Vec3 {
	const value = parseInt(hex.slice(1), 16);
	const channel = (value: number) =>
		value <= 0.04045
			? value / 12.92
			: ((value + 0.055) / 1.055) ** 2.4;
	return [
		channel(((value >> 16) & 255) / 255),
		channel(((value >> 8) & 255) / 255),
		channel((value & 255) / 255),
	];
}
