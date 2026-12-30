import * as THREE from 'three';

/** Springs that rain at the end of the page and pile up. Circles with Verlet physics. */
interface Body {
	x: number;
	y: number;
	px: number;
	py: number;
	radius: number;
	angle: number;
	turn: number;
	tilt: number;
	wait: number;
	color: number;
	slot: number;
}

export const TINTS = ['#fff05e', '#ff5ed6', '#7bff5e', '#5ebaff'];

/** Plain triangles, so ninety of them cost one draw call per colour. */
export function spring(turns = 4.2, radius = 0.82, wire = 0.25, length = 1.9) {
	const steps = Math.round(turns * 15);
	const sides = 7;
	const position: number[] = [];
	const normal: number[] = [];
	const index: number[] = [];
	const at = (progress: number) => {
		const angle = progress * turns * Math.PI * 2;
		return new THREE.Vector3(
			Math.cos(angle) * radius,
			(progress - 0.5) * length,
			Math.sin(angle) * radius,
		);
	};
	for (let i = 0; i <= steps; i++) {
		const progress = i / steps;
		const centre = at(progress);
		const along = at(progress + 0.001)
			.sub(at(progress - 0.001))
			.normalize();
		const out = new THREE.Vector3(centre.x, 0, centre.z).normalize();
		const side = along.clone().cross(out).normalize();
		const round = i === 0 || i === steps ? 0.55 : 1;
		for (let j = 0; j <= sides; j++) {
			const angle = (j / sides) * Math.PI * 2;
			const facing = out
				.clone()
				.multiplyScalar(Math.cos(angle))
				.addScaledVector(side, Math.sin(angle));
			position.push(
				centre.x + facing.x * wire * round,
				centre.y + facing.y * wire * round,
				centre.z + facing.z * wire * round,
			);
			normal.push(facing.x, facing.y, facing.z);
			if (i < steps && j < sides) {
				const corner = i * (sides + 1) + j;
				index.push(
					corner,
					corner + 1,
					corner + sides + 1,
					corner + sides + 1,
					corner + 1,
					corner + sides + 2,
				);
			}
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
	geometry.setIndex(index);
	return geometry;
}

export class Pile {
	readonly group = new THREE.Group();
	private bodies: Body[] = [];
	private readonly meshes: THREE.InstancedMesh[];
	private readonly matrix = new THREE.Matrix4();
	private readonly quaternion = new THREE.Quaternion();
	private readonly euler = new THREE.Euler();
	private readonly position = new THREE.Vector3();
	private readonly scale = new THREE.Vector3();
	private width = 1;
	private floor = 1;
	private rained = false;
	private still = 0;

	constructor() {
		const geometry = spring();
		this.meshes = TINTS.map((color) => {
			const mesh = new THREE.InstancedMesh(
				geometry,
				new THREE.MeshPhysicalMaterial({
					color,
					roughness: 0.3,
					clearcoat: 0.5,
					clearcoatRoughness: 0.25,
					emissive: color,
					emissiveIntensity: 0.2,
					side: THREE.DoubleSide,
				}),
				40,
			);
			mesh.frustumCulled = false;
			mesh.count = 0;
			this.group.add(mesh);
			return mesh;
		});
	}

	/** Page width and height of the ground. */
	resize(width: number, floor: number) {
		if (width !== this.width) {
			this.rained = false;
			this.bodies = [];
		}
		for (const body of this.bodies) {
			body.y += floor - this.floor;
			body.py += floor - this.floor;
		}
		this.width = width;
		this.floor = floor;
		this.still = 0;
	}

	/** From `top`, to both sides of `middle`. */
	rain(top: number, calm: boolean, middle = 0, reach = 0) {
		if (this.rained) {
			return;
		}
		this.rained = true;
		const small = this.width < 700;
		const count = small
			? Math.round(this.width / 9.5)
			: Math.min(100, Math.round(this.width / 19));
		const counts = [0, 0, 0, 0];
		this.bodies = Array.from({ length: count }, (_, i) => {
			const color = i % 4;
			const radius = (small ? 11 : 16.5) * (0.82 + Math.random() * 0.4);
			let x = radius + Math.random() * (this.width - radius * 2);
			if (Math.abs(x - middle) < reach + radius) {
				x =
					middle < this.width * 0.75 && x > middle
						? middle + reach + radius
						: middle - reach - radius - Math.random() * reach;
			}
			const y = calm
				? this.floor - radius - Math.random() * 60
				: top - 40 - Math.random() * 260;
			return {
				x,
				y,
				px: x + (Math.random() - 0.5) * 3,
				py: y,
				radius,
				angle: Math.random() * 6,
				turn: 0,
				tilt: Math.random() * 6,
				wait: calm
					? 0
					: Math.random() * 1.6,
				color,
				slot: counts[color]!++,
			};
		});
		this.meshes.forEach((mesh, i) => {
			mesh.count = counts[i]!;
		});
		this.still = 0;
		if (calm) {
			for (let i = 0; i < 200; i++) {
				this.step(1 / 60);
			}
		}
	}

	get active() {
		return this.rained;
	}

	get ground() {
		return this.floor;
	}

	push(x: number, y: number, vx: number, vy: number, reach = 74) {
		for (const body of this.bodies) {
			const dx = body.x - x;
			const dy = body.y - y;
			const distance = Math.hypot(dx, dy);
			if (distance < reach) {
				const strength = (1 - distance / reach) * 0.016;
				body.px -= (vx * 0.5 + (dx / (distance || 1)) * 160) * strength;
				body.py -= (vy * 0.5 + (dy / (distance || 1)) * 160 - 60) * strength;
				this.still = 0;
			}
		}
	}

	burst(x: number, y: number, power: number, reach = 170) {
		let hit = 0;
		for (const body of this.bodies) {
			const dx = body.x - x;
			const dy = body.y - y;
			const distance = Math.hypot(dx, dy);
			if (distance < reach) {
				const strength = (1 - distance / reach) * power;
				body.px -= (dx / (distance || 1)) * 7 * strength;
				body.py += 17 * strength;
				body.turn += (Math.random() - 0.5) * strength;
				hit++;
			}
		}
		this.still = 0;
		return hit;
	}

	step(dt: number) {
		if (!this.rained || this.still > 1.2) {
			return;
		}
		const { bodies, width, floor } = this;
		const steps = 2;
		const slice = Math.min(dt, 1 / 40) / steps;
		let moving = 0;
		for (let step = 0; step < steps; step++) {
			for (const body of bodies) {
				if (body.wait > 0) {
					body.wait -= slice;
					continue;
				}
				const vx = (body.x - body.px) * 0.996;
				const vy = (body.y - body.py) * 0.998;
				body.px = body.x;
				body.py = body.y;
				body.x += vx;
				body.y += vy + 2300 * slice * slice;
			}
			for (let pass = 0; pass < 3; pass++) {
				for (let i = 0; i < bodies.length; i++) {
					const body = bodies[i]!;
					if (body.wait > 0) {
						continue;
					}
					for (let j = i + 1; j < bodies.length; j++) {
						const other = bodies[j]!;
						const dx = other.x - body.x;
						const dy = other.y - body.y;
						const min = body.radius + other.radius;
						if (Math.abs(dx) > min || Math.abs(dy) > min || other.wait > 0) {
							continue;
						}
						const d2 = dx * dx + dy * dy;
						if (d2 < min * min) {
							const distance = Math.sqrt(d2) || 0.01;
							const push = ((min - distance) / distance) * 0.5;
							body.x -= dx * push;
							body.y -= dy * push;
							other.x += dx * push;
							other.y += dy * push;
						}
					}
					if (body.y > floor - body.radius) {
						const fall = body.y - body.py;
						body.y = floor - body.radius;
						if (pass === 0) {
							body.py = body.y + fall * 0.42;
							body.px += (body.x - body.px) * 0.12;
						}
					}
					if (body.x < body.radius) {
						body.x = body.radius;
					} else if (body.x > width - body.radius) {
						body.x = width - body.radius;
					}
				}
			}
		}
		for (const body of bodies) {
			const vx = body.x - body.px;
			body.turn += (vx / body.radius - body.turn) * 0.25;
			body.angle += body.turn * 2;
			body.tilt += body.turn * 0.8;
			moving = Math.max(moving, Math.hypot(vx, body.y - body.py), body.wait > 0 ? 9 : 0);
		}
		this.still = moving < 0.09 ? this.still + dt : 0;
	}

	/** The offsets turn page pixels into stage units. */
	write(offsetX: number, offsetY: number) {
		for (const body of this.bodies) {
			this.position.set(body.x + offsetX, offsetY - body.y, 40);
			this.euler.set(0.5 + Math.sin(body.tilt) * 0.5, body.tilt, -body.angle);
			this.quaternion.setFromEuler(this.euler);
			const size = body.radius * 0.98;
			this.matrix.compose(this.position, this.quaternion, this.scale.set(size, size, size));
			this.meshes[body.color]!.setMatrixAt(body.slot, this.matrix);
		}
		for (const mesh of this.meshes) {
			mesh.instanceMatrix.needsUpdate = true;
		}
	}
}
