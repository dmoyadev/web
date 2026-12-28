import * as THREE from 'three';

/** Small springs that rain at the end of the page and pile up on its floor. Circles with Verlet physics. */
interface Body {
	x: number;
	y: number;
	px: number;
	py: number;
	r: number;
	angle: number;
	turn: number;
	tilt: number;
	wait: number;
	color: number;
	slot: number;
}

export const TINTS = ['#fff05e', '#ff5ed6', '#7bff5e', '#5ebaff'];

/** A spring frozen as plain triangles, so ninety of them cost one draw call per colour. */
export function spring(turns = 4.2, radius = 0.82, wire = 0.25, length = 1.9) {
	const steps = Math.round(turns * 15);
	const sides = 7;
	const position: number[] = [];
	const normal: number[] = [];
	const index: number[] = [];
	const at = (t: number) => {
		const a = t * turns * Math.PI * 2;
		return new THREE.Vector3(Math.cos(a) * radius, (t - 0.5) * length, Math.sin(a) * radius);
	};
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const c = at(t);
		const along = at(t + 0.001).sub(at(t - 0.001)).normalize();
		const out = new THREE.Vector3(c.x, 0, c.z).normalize();
		const side = along.clone().cross(out).normalize();
		const round = i === 0 || i === steps ? 0.55 : 1;
		for (let j = 0; j <= sides; j++) {
			const b = (j / sides) * Math.PI * 2;
			const n = out.clone().multiplyScalar(Math.cos(b)).addScaledVector(side, Math.sin(b));
			position.push(c.x + n.x * wire * round, c.y + n.y * wire * round, c.z + n.z * wire * round);
			normal.push(n.x, n.y, n.z);
			if (i < steps && j < sides) {
				const k = i * (sides + 1) + j;
				index.push(k, k + 1, k + sides + 1, k + sides + 1, k + 1, k + sides + 2);
			}
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
	g.setIndex(index);
	return g;
}

export class Pile {
	readonly group = new THREE.Group();
	private bodies: Body[] = [];
	private readonly meshes: THREE.InstancedMesh[];
	private readonly m = new THREE.Matrix4();
	private readonly q = new THREE.Quaternion();
	private readonly e = new THREE.Euler();
	private readonly p = new THREE.Vector3();
	private readonly s = new THREE.Vector3();
	private W = 1;
	private floor = 1;
	private rained = false;
	private still = 0;

	constructor() {
		const g = spring();
		this.meshes = TINTS.map((color) => {
			const m = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, emissive: color, emissiveIntensity: 0.2, side: THREE.DoubleSide }), 40);
			m.frustumCulled = false;
			m.count = 0;
			this.group.add(m);
			return m;
		});
	}

	/** Page width, and where the ground is. */
	resize(W: number, floor: number) {
		if (W !== this.W) {
			this.rained = false;
			this.bodies = [];
		}
		for (const b of this.bodies) {
			b.y += floor - this.floor;
			b.py += floor - this.floor;
		}
		this.W = W;
		this.floor = floor;
		this.still = 0;
	}

	/** Lets them fall from `top`, to both sides of whoever is in the middle. */
	rain(top: number, calm: boolean, middle = 0, reach = 0) {
		if (this.rained) {
			return;
		}
		this.rained = true;
		const small = this.W < 700;
		const count = small ? Math.round(this.W / 9.5) : Math.min(100, Math.round(this.W / 19));
		const counts = [0, 0, 0, 0];
		this.bodies = Array.from({ length: count }, (_, i) => {
			const color = i % 4;
			const r = (small ? 11 : 16.5) * (0.82 + Math.random() * 0.4);
			let x = r + Math.random() * (this.W - r * 2);
			if (Math.abs(x - middle) < reach + r) {
				x = middle < this.W * 0.75 && x > middle ? middle + reach + r : middle - reach - r - Math.random() * reach;
			}
			const y = calm ? this.floor - r - Math.random() * 60 : top - 40 - Math.random() * 260;
			return { x, y, px: x + (Math.random() - 0.5) * 3, py: y, r, angle: Math.random() * 6, turn: 0, tilt: Math.random() * 6, wait: calm ? 0 : Math.random() * 1.6, color, slot: counts[color]!++ };
		});
		this.meshes.forEach((m, i) => {
			m.count = counts[i]!;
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
		for (const b of this.bodies) {
			const dx = b.x - x;
			const dy = b.y - y;
			const d = Math.hypot(dx, dy);
			if (d < reach) {
				const f = (1 - d / reach) * 0.016;
				b.px -= (vx * 0.5 + (dx / (d || 1)) * 160) * f;
				b.py -= (vy * 0.5 + (dy / (d || 1)) * 160 - 60) * f;
				this.still = 0;
			}
		}
	}

	/** A bang from below. */
	burst(x: number, y: number, power: number, reach = 170) {
		let hit = 0;
		for (const b of this.bodies) {
			const dx = b.x - x;
			const dy = b.y - y;
			const d = Math.hypot(dx, dy);
			if (d < reach) {
				const f = (1 - d / reach) * power;
				b.px -= (dx / (d || 1)) * 7 * f;
				b.py += 17 * f;
				b.turn += (Math.random() - 0.5) * f;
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
		const { bodies, W, floor } = this;
		const steps = 2;
		const h = Math.min(dt, 1 / 40) / steps;
		let moving = 0;
		for (let s = 0; s < steps; s++) {
			for (const b of bodies) {
				if (b.wait > 0) {
					b.wait -= h;
					continue;
				}
				const vx = (b.x - b.px) * 0.996;
				const vy = (b.y - b.py) * 0.998;
				b.px = b.x;
				b.py = b.y;
				b.x += vx;
				b.y += vy + 2300 * h * h;
			}
			for (let pass = 0; pass < 3; pass++) {
				for (let i = 0; i < bodies.length; i++) {
					const a = bodies[i]!;
					if (a.wait > 0) {
						continue;
					}
					for (let j = i + 1; j < bodies.length; j++) {
						const b = bodies[j]!;
						const dx = b.x - a.x;
						const dy = b.y - a.y;
						const min = a.r + b.r;
						if (Math.abs(dx) > min || Math.abs(dy) > min || b.wait > 0) {
							continue;
						}
						const d2 = dx * dx + dy * dy;
						if (d2 < min * min) {
							const d = Math.sqrt(d2) || 0.01;
							const f = ((min - d) / d) * 0.5;
							a.x -= dx * f;
							a.y -= dy * f;
							b.x += dx * f;
							b.y += dy * f;
						}
					}
					if (a.y > floor - a.r) {
						const fall = a.y - a.py;
						a.y = floor - a.r;
						if (pass === 0) {
							a.py = a.y + fall * 0.42;
							a.px += (a.x - a.px) * 0.12;
						}
					}
					if (a.x < a.r) {
						a.x = a.r;
					} else if (a.x > W - a.r) {
						a.x = W - a.r;
					}
				}
			}
		}
		for (const b of bodies) {
			const vx = b.x - b.px;
			b.turn += (vx / b.r - b.turn) * 0.25;
			b.angle += b.turn * 2;
			b.tilt += b.turn * 0.8;
			moving = Math.max(moving, Math.hypot(vx, b.y - b.py), b.wait > 0 ? 9 : 0);
		}
		this.still = moving < 0.09 ? this.still + dt : 0;
	}

	/** Copies the bodies to the meshes. x and y turn page pixels into the world of the stage. */
	write(offsetX: number, offsetY: number) {
		for (const b of this.bodies) {
			this.p.set(b.x + offsetX, offsetY - b.y, 40);
			this.e.set(0.5 + Math.sin(b.tilt) * 0.5, b.tilt, -b.angle);
			this.q.setFromEuler(this.e);
			const s = b.r * 0.98;
			this.m.compose(this.p, this.q, this.s.set(s, s, s));
			this.meshes[b.color]!.setMatrixAt(b.slot, this.m);
		}
		for (const m of this.meshes) {
			m.instanceMatrix.needsUpdate = true;
		}
	}
}
