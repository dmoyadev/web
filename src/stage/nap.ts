import * as THREE from 'three';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Cat } from '../three/cat';
import { toGeometry } from '../three/mascot';
import type { MeshData } from '../three/mesher';
import type { CatMeshes } from '../three/models/cat';
import { type View, lamps } from './workshop';

/** A cat curled up in a drawer. She breathes, and opens one eye if you insist. */
export class Nap implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
	private readonly body: THREE.Mesh;
	private readonly cat: Cat;
	private readonly all = new THREE.Group();
	private readonly lift = new Spring(0, { stiffness: 90, damping: 9 });
	private readonly squash = new Spring(1, { stiffness: 240, damping: 9 });
	private awake = 0;

	constructor(readonly canvas: HTMLCanvasElement, body: MeshData, head: CatMeshes) {
		const fur = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.72, sheen: 0.4, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffd9a8'), emissive: '#ffffff', emissiveIntensity: 0 });
		this.body = new THREE.Mesh(toGeometry(body), fur);
		this.cat = new Cat(head);
		this.cat.group.scale.setScalar(0.6);
		this.cat.nap();
		this.all.add(this.body, this.cat.group);
		this.all.rotation.y = 0.12;
		this.scene.add(this.all);
		lamps(this.scene, 0.7);
	}

	resized(w: number, h: number) {
		const view = Math.max(1.9, 3.5 / (w / h));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(0.1, 0.62 + distance * 0.2, distance);
		this.camera.lookAt(0.1, 0.62, 0);
	}

	/** Somebody opens the drawer: one ear moves, and that is all. */
	stir() {
		this.squash.velocity -= 1.6;
	}

	pet() {
		this.awake = this.awake > 0.4 ? 0.2 : 2.6;
		this.squash.velocity -= 3.2;
		sound.purr();
		if (this.awake > 1) {
			sound.meow();
		}
	}

	update(dt: number, time: number) {
		this.awake = Math.max(0, this.awake - dt);
		const up = this.awake > 0;
		this.lift.target = up ? 1 : 0;
		const l = this.lift.step(dt);
		const breath = isCalm() ? 0 : Math.sin(time * 1.5);
		const s = this.squash.step(dt);
		this.body.scale.set(1 + breath * 0.008 + (1 - s) * 0.12, s * (1 + breath * 0.022), 1 + breath * 0.012);
		this.cat.sleep(!up);
		this.cat.gaze(0.2, 0.4);
		this.cat.group.position.set(-0.85, 0.57 + breath * 0.012 + l * 0.2, 0.65);
		this.cat.group.rotation.set(0.16 - l * 0.2, -0.12 + l * 0.18, 0.2 - l * 0.16);
		this.cat.update(dt, isCalm());
	}

	dispose() {
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				(o.material as THREE.Material).dispose();
			}
		});
	}
}
