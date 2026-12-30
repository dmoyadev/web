import * as THREE from 'three';
import { spring, TINTS } from './pile';

/** Springs instead of confetti. */
export class Party {
	readonly group = new THREE.Group();
	private readonly meshes: THREE.InstancedMesh[];
	private bodies: {
		x: number;
		y: number;
		vx: number;
		vy: number;
		radius: number;
		tilt: number;
		turn: number;
		tiltSpeed: number;
		turnSpeed: number;
	}[] = [];
	private left = 0;
	private readonly matrix = new THREE.Matrix4();
	private readonly quaternion = new THREE.Quaternion();
	private readonly euler = new THREE.Euler();
	private readonly position = new THREE.Vector3();
	private readonly scale = new THREE.Vector3();

	constructor() {
		const geometry = spring(3, 0.82, 0.25, 1.5);
		this.meshes = TINTS.map((color) => {
			const mesh = new THREE.InstancedMesh(
				geometry,
				new THREE.MeshPhysicalMaterial({
					color,
					roughness: 0.3,
					clearcoat: 0.5,
					emissive: color,
					emissiveIntensity: 0.3,
					side: THREE.DoubleSide,
				}),
				24,
			);
			mesh.frustumCulled = false;
			this.group.add(mesh);
			return mesh;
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

	/** From a point of the window. `fountain` throws them upwards. */
	start(x: number, y: number, width: number, fountain = false) {
		const small = width < 700;
		this.left = 3.4;
		this.bodies = Array.from({ length: 24 * TINTS.length }, () => {
			const angle =
				Math.PI * (fountain
					? 0.5 + (Math.random() - 0.5) * 0.95
					: 0.55 + Math.random() * 0.75);
			const power = (small ? 620 : 900) * (0.55 + Math.random() * 0.95);
			return {
				x,
				y,
				vx: Math.cos(angle) * power * (x > width / 2 ? 1 : -1),
				vy: -Math.abs(Math.sin(angle)) * power * 1.05 - 160,
				radius: (small ? 8 : 12) * (0.7 + Math.random() * 0.6),
				tilt: Math.random() * 6,
				turn: Math.random() * 6,
				tiltSpeed: (Math.random() - 0.5) * 16,
				turnSpeed: (Math.random() - 0.5) * 12,
			};
		});
	}

	/**
	 * `vh` is the visible height and `H` the height of the canvas. On phones they're not the same.
	 */
	step(dt: number, width: number, vh: number, height: number) {
		this.left -= dt;
		this.group.visible = this.left > 0;
		if (!this.group.visible) {
			return;
		}
		this.bodies.forEach((body, i) => {
			body.vy += 1350 * dt;
			body.vx *= 1 - dt * 0.7;
			body.vy *= 1 - dt * 0.35;
			body.x += body.vx * dt;
			body.y += body.vy * dt;
			/* One bounce on the bottom edge */
			if (body.vy > 0 && body.y > vh - body.radius && body.y < vh + 40) {
				body.vy *= -0.55;
			}
			body.tilt += body.tiltSpeed * dt;
			body.turn += body.turnSpeed * dt;
			const size = body.radius * Math.min(1, this.left * 1.6, (3.4 - this.left) * 9);
			this.position.set(body.x - width / 2, height / 2 - body.y, 60);
			this.quaternion.setFromEuler(this.euler.set(body.tilt, body.turn, body.tilt * 0.4));
			this.meshes[i % TINTS.length]!.setMatrixAt(
				Math.floor(i / TINTS.length),
				this.matrix.compose(this.position, this.quaternion, this.scale.set(size, size, size)),
			);
		});
		for (const mesh of this.meshes) {
			mesh.instanceMatrix.needsUpdate = true;
		}
	}
}
