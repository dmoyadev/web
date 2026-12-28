import * as THREE from 'three';
import { TINTS, spring } from './pile';

/** Springs instead of confetti. */
export class Party {
	readonly group = new THREE.Group();
	private readonly meshes: THREE.InstancedMesh[];
	private bodies: { x: number; y: number; vx: number; vy: number; r: number; a: number; b: number; va: number; vb: number }[] = [];
	private left = 0;
	private readonly m = new THREE.Matrix4();
	private readonly q = new THREE.Quaternion();
	private readonly e = new THREE.Euler();
	private readonly p = new THREE.Vector3();
	private readonly s = new THREE.Vector3();

	constructor() {
		const g = spring(3, 0.82, 0.25, 1.5);
		this.meshes = TINTS.map((color) => {
			const m = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.5, emissive: color, emissiveIntensity: 0.3, side: THREE.DoubleSide }), 24);
			m.frustumCulled = false;
			this.group.add(m);
			return m;
		});
		this.group.visible = false;
	}

	get active() {
		return this.left > 0;
	}

	stop() {
		this.left = 0;
		this.group.visible = false;
	}

	/** From a point of the window, towards everywhere. Like a fountain, if it is in the middle. */
	start(x: number, y: number, W: number, fountain = false) {
		const small = W < 700;
		this.left = 3.4;
		this.bodies = Array.from({ length: 24 * TINTS.length }, () => {
			const angle = Math.PI * (fountain ? 0.5 + (Math.random() - 0.5) * 0.95 : 0.55 + Math.random() * 0.75);
			const power = (small ? 620 : 900) * (0.55 + Math.random() * 0.95);
			return { x, y, vx: Math.cos(angle) * power * (x > W / 2 ? 1 : -1), vy: -Math.abs(Math.sin(angle)) * power * 1.05 - 160, r: (small ? 8 : 12) * (0.7 + Math.random() * 0.6), a: Math.random() * 6, b: Math.random() * 6, va: (Math.random() - 0.5) * 16, vb: (Math.random() - 0.5) * 12 };
		});
	}

	/** `vh` is what can be seen and `H` what the canvas measures. On a phone they are not the same. */
	step(dt: number, W: number, vh: number, H: number) {
		this.left -= dt;
		this.group.visible = this.left > 0;
		if (!this.group.visible) {
			return;
		}
		this.bodies.forEach((b, i) => {
			b.vy += 1350 * dt;
			b.vx *= 1 - dt * 0.7;
			b.vy *= 1 - dt * 0.35;
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			/* One bounce on the bottom edge, because they are springs */
			if (b.vy > 0 && b.y > vh - b.r && b.y < vh + 40) {
				b.vy *= -0.55;
			}
			b.a += b.va * dt;
			b.b += b.vb * dt;
			const s = b.r * Math.min(1, this.left * 1.6, (3.4 - this.left) * 9);
			this.p.set(b.x - W / 2, H / 2 - b.y, 60);
			this.q.setFromEuler(this.e.set(b.a, b.b, b.a * 0.4));
			this.meshes[i % TINTS.length]!.setMatrixAt(Math.floor(i / TINTS.length), this.m.compose(this.p, this.q, this.s.set(s, s, s)));
		});
		for (const m of this.meshes) {
			m.instanceMatrix.needsUpdate = true;
		}
	}
}
