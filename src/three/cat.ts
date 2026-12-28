import * as THREE from 'three';
import { makeEye, makeLook } from './eye';
import { toGeometry } from './mascot';
import { type CatKind, type CatMeshes, EYES } from './models/cat';
import { Spring } from '../motion/spring';

/** The coat of a cat. Black fur has to stay black, so the calico takes much less shine than the orange one. */
export const furry = (kind: CatKind) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.7, sheen: kind === 'calico' ? 0.06 : 0.4, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffd9a8'), envMapIntensity: 0.85, specularIntensity: kind === 'calico' ? 0.4 : 1 });

/** The head of one of the cats. It follows the pointer, blinks and lets you pet it. */
export class Cat {
	readonly group = new THREE.Group();
	private readonly tufts: THREE.Mesh;
	private readonly awake = { value: 1 };
	private readonly look = makeLook();
	private readonly lid = { value: 0 };
	private readonly open = new Spring(0, { stiffness: 200, damping: 22 });
	private readonly pupil = new Spring(2, { stiffness: 90, damping: 14 });
	private readonly gx = new Spring(0, { stiffness: 260, damping: 24 });
	private readonly gy = new Spring(0, { stiffness: 260, damping: 24 });
	private blinkAt = 2;
	private blink = 0;
	private meow = 0;
	private asleep = false;

	constructor(meshes: CatMeshes) {
		const isWild = meshes.kind === 'lynx';
		const coat = furry(meshes.kind);
		/* A bit of light of its own, like his face */
		coat.onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.16 * uAwake;').replace('#include <common>', '#include <common>\nuniform float uAwake;');
			shader.uniforms.uAwake = this.awake;
		};
		const fur = new THREE.Mesh(toGeometry(meshes.fur), coat);
		const nose = new THREE.Mesh(toGeometry(meshes.nose), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8 }));
		this.tufts = new THREE.Mesh(toGeometry(meshes.tufts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
		this.tufts.visible = isWild;
		this.group.add(fur, this.tufts, nose);
		this.look.uArc.value = -1;
		const { lid: skin, line: closed, iris } = EYES[meshes.kind];
		for (const side of [-1, 1] as const) {
			const eye = makeEye({ side, look: this.look, lid: this.lid, skin, line: closed, iris, cat: true, liner: isWild });
			eye.scale.set(isWild ? 0.245 : 0.225, isWild ? 0.265 : 0.25, 0.09);
			eye.position.set(side * 0.385, 0.1, 0.735);
			eye.rotation.set(-0.06, side * 0.42, side * -0.06);
			this.group.add(eye);
		}
		/* The mouth of every cat ever drawn */
		const line = new THREE.MeshStandardMaterial({ color: '#4a1f1a', roughness: 0.5 });
		const white = new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: 0.4 });
		for (const side of [-1, 1]) {
			const path = new THREE.CatmullRomCurve3([
				new THREE.Vector3(0, -0.24, 0.925),
				new THREE.Vector3(0, -0.31, 0.905),
				new THREE.Vector3(side * 0.055, -0.375, 0.9),
				new THREE.Vector3(side * 0.15, -0.395, 0.895),
				new THREE.Vector3(side * 0.24, -0.355, 0.865),
			]);
			this.group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 14, 0.016, 6), line));
			if (isWild) {
				/* The line of the eye goes on a bit, outwards and up */
				const flick = new THREE.CatmullRomCurve3([
					new THREE.Vector3(side * 0.575, 0.13, 0.665),
					new THREE.Vector3(side * 0.67, 0.19, 0.61),
					new THREE.Vector3(side * 0.75, 0.29, 0.52),
				]);
				const tip = new THREE.Mesh(new THREE.TubeGeometry(flick, 8, 0.019, 6), new THREE.MeshStandardMaterial({ color: '#1c110e', roughness: 0.6 }));
				this.group.add(tip);
			}
			for (let i = 0; i < 2; i++) {
				const y = -0.28 - i * 0.1;
				const whisker = new THREE.CatmullRomCurve3([
					new THREE.Vector3(side * 0.32, y, 0.8),
					new THREE.Vector3(side * 0.66, y + 0.05 - i * 0.03, 0.86),
					new THREE.Vector3(side * 1.08, y + 0.06 - i * 0.1, 0.72),
				]);
				this.group.add(new THREE.Mesh(new THREE.TubeGeometry(whisker, 10, 0.011, 5), white));
			}
		}
	}

	/** Tufts on the ears, only for whoever has earned the lynx eyes. */
	lynx(on: boolean) {
		this.tufts.visible = on;
	}

	gaze(x: number, y: number) {
		this.gx.target = Math.max(-1, Math.min(1, x));
		this.gy.target = Math.max(-1, Math.min(1, y));
	}

	glow(amount: number) {
		this.look.uGlow.value = amount * 1.15;
		this.awake.value = 1 - amount;
	}

	/** Eyes shut from the start. */
	nap() {
		this.asleep = true;
		this.open.jump(1);
		this.look.uArc.value = 1;
	}

	sleep(on: boolean) {
		this.asleep = on;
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
		this.open.target = this.meow > 0 || this.asleep ? 1 : 0;
		this.pupil.target = Math.abs(this.gx.velocity) > 1.5 ? 3 : 2;
		this.open.step(dt);
		this.pupil.step(dt);
		this.gx.step(dt);
		this.gy.step(dt);
		this.look.uGaze.value.set(this.gx.value, this.gy.value);
		this.look.uPupil.value = this.pupil.value;
		this.lid.value = Math.min(1, Math.max(this.open.value, calm ? 0 : Math.sin(this.blink * Math.PI)));
	}
}
