import * as THREE from 'three';
import { makeEye, makeLook } from './eye';
import { toGeometry } from './mascot';
import type { CatMeshes } from './models/cat';
import { Spring } from '../motion/spring';

/** The cat that keeps the opening mark company. */
export class Cat {
	readonly group = new THREE.Group();
	private readonly look = makeLook();
	private readonly lid = { value: 0 };
	private readonly open = new Spring(0, { stiffness: 200, damping: 22 });
	private readonly pupil = new Spring(1.7, { stiffness: 90, damping: 14 });
	private readonly gx = new Spring(0, { stiffness: 260, damping: 24 });
	private readonly gy = new Spring(0, { stiffness: 260, damping: 24 });
	private blinkAt = 2;
	private blink = 0;
	private meow = 0;

	constructor(meshes: CatMeshes) {
		const fur = new THREE.Mesh(toGeometry(meshes.fur), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd9a8') }));
		const tufts = new THREE.Mesh(toGeometry(meshes.tufts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
		const nose = new THREE.Mesh(toGeometry(meshes.nose), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.8 }));
		this.group.add(fur, tufts, nose);
		for (const side of [-1, 1] as const) {
			const eye = makeEye({ side, look: this.look, lid: this.lid, skin: '#f79a3e', iris: '#c8f04a' });
			eye.scale.set(0.205, 0.235, 0.12);
			eye.position.set(side * 0.37, 0.12, 0.68);
			eye.rotation.y = side * 0.4;
			eye.rotation.z = side * -0.1;
			this.group.add(eye);
		}
		/* The mouth of every cat ever drawn */
		const line = new THREE.MeshStandardMaterial({ color: '#3a1512', roughness: 0.5 });
		for (const side of [-1, 1]) {
			const path = new THREE.CatmullRomCurve3([
				new THREE.Vector3(0, -0.21, 0.915),
				new THREE.Vector3(0, -0.29, 0.9),
				new THREE.Vector3(side * 0.05, -0.355, 0.9),
				new THREE.Vector3(side * 0.15, -0.38, 0.9),
				new THREE.Vector3(side * 0.25, -0.345, 0.865),
			]);
			this.group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 14, 0.013, 6), line));
			for (let i = 0; i < 3; i++) {
				const y = -0.26 - i * 0.085;
				const whisker = new THREE.CatmullRomCurve3([
					new THREE.Vector3(side * 0.3, y, 0.8),
					new THREE.Vector3(side * 0.62, y + 0.04 - i * 0.03, 0.86),
					new THREE.Vector3(side * 1.02, y + 0.06 - i * 0.09, 0.74),
				]);
				this.group.add(new THREE.Mesh(new THREE.TubeGeometry(whisker, 10, 0.0085, 5), new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: 0.4 })));
			}
		}
	}

	gaze(x: number, y: number) {
		this.gx.target = Math.max(-1, Math.min(1, x));
		this.gy.target = Math.max(-1, Math.min(1, y));
	}

	glow(amount: number) {
		this.look.uGlow.value = amount * 1.15;
	}

	/** Eyes shut, happy. */
	purr(seconds = 1.2) {
		this.meow = seconds;
	}

	update(dt: number, calm = false) {
		this.blinkAt -= dt;
		if (this.blinkAt < 0) {
			this.blink = 1;
			this.blinkAt = 2.5 + Math.random() * 4;
		}
		this.blink = Math.max(0, this.blink - dt * 5);
		this.meow = Math.max(0, this.meow - dt);
		this.open.target = this.meow > 0 ? 1 : 0;
		this.pupil.target = Math.abs(this.gx.velocity) > 1.5 ? 2.6 : 1.7;
		this.open.step(dt);
		this.pupil.step(dt);
		this.gx.step(dt);
		this.gy.step(dt);
		this.look.uGaze.value.set(this.gx.value, this.gy.value);
		this.look.uPupil.value = this.pupil.value;
		this.lid.value = Math.min(1, Math.max(this.open.value, calm ? 0 : Math.sin(this.blink * Math.PI)));
	}
}
