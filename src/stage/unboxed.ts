import * as THREE from 'three';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Coil } from '../three/coil';
import { Mascot } from '../three/mascot';
import type { HeadMeshes } from '../three/models/head';
import { type View, lamps } from './workshop';

export const PARTS = ['hair', 'headphones', 'brows', 'eyes', 'spring'] as const;
export type PartName = (typeof PARTS)[number];

/** Dani taken apart, as on the back of the box. The pieces float away as you scroll and go back to their place. */
export class Unboxed implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(22, 1, 0.1, 80);
	private readonly mascot: Mascot;
	private readonly coil = new Coil({ turns: 7, radius: 0.3, wire: 0.075, color: '#5ebaff', segments: 30, sides: 11 });
	private readonly holder = new THREE.Group();
	private readonly spread = new Spring(0, { stiffness: 70, damping: 10 });
	private readonly pops = Object.fromEntries(PARTS.map(p => [p, new Spring(0, { stiffness: 260, damping: 9 })])) as Record<PartName, Spring>;
	private readonly turn = new Spring(0, { stiffness: 50, damping: 9 });
	private readonly nod = new Spring(0, { stiffness: 50, damping: 9 });
	private readonly points = Object.fromEntries(PARTS.map(p => [p, new THREE.Vector3()])) as Record<PartName, THREE.Vector3>;
	private readonly v = new THREE.Vector3();
	private held: { x: number; from: number; id: number } | null = null;
	private yaw = 0;
	private readonly cleanups: (() => void)[] = [];
	private w = 1;
	private h = 1;
	/** 0 in one piece, 1 all over the place. */
	amount = 0;
	active: PartName | null = null;
	/** Called on every frame with the place of each part, in CSS pixels. */
	onPlace: ((at: Record<PartName, { x: number; y: number }>) => void) | null = null;

	constructor(readonly canvas: HTMLCanvasElement, meshes: HeadMeshes) {
		this.mascot = new Mascot(meshes);
		this.holder.add(this.mascot.group, this.coil.mesh);
		this.scene.add(this.holder);
		lamps(this.scene, 0.9);
		const move = (e: PointerEvent) => {
			const r = canvas.getBoundingClientRect();
			if (this.held && e.pointerId === this.held.id) {
				this.yaw = this.held.from + ((e.clientX - this.held.x) / r.width) * 5;
			} else if (e.pointerType === 'mouse') {
				this.mascot.look((e.clientX - r.left - r.width / 2) / (r.width * 0.5), (r.top + r.height * 0.55 - e.clientY) / (r.height * 0.5));
			}
		};
		const down = (e: PointerEvent) => {
			this.held = { x: e.clientX, from: this.yaw, id: e.pointerId };
			this.mascot.set('surprised');
			sound.press();
		};
		const up = (e: PointerEvent) => {
			if (this.held?.id === e.pointerId) {
				if (Math.abs(this.yaw - this.held.from) > 0.35) {
					sound.boing(0.35, 200);
				}
				this.held = null;
				this.yaw = 0;
				this.mascot.set('happy');
			}
		};
		addEventListener('pointermove', move, { passive: true });
		canvas.addEventListener('pointerdown', down);
		addEventListener('pointerup', up);
		addEventListener('pointercancel', up);
		this.cleanups.push(() => {
			removeEventListener('pointermove', move);
			canvas.removeEventListener('pointerdown', down);
			removeEventListener('pointerup', up);
			removeEventListener('pointercancel', up);
		});
	}

	resized(w: number, h: number) {
		this.w = w;
		this.h = h;
		const view = Math.max(8.4, 4.4 / (w / h));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(0, 0.7 + distance * 0.06, distance);
		this.camera.lookAt(0, 0.7, 0);
	}

	pop(part: PartName | null) {
		if (part && part !== this.active) {
			this.pops[part].velocity += 3;
			sound.pop(PARTS.indexOf(part));
			if (part === 'eyes') {
				this.mascot.set('surprised');
			} else if (part === 'brows') {
				this.mascot.set('curious');
			}
		}
		if (!part && this.active) {
			this.mascot.set('calm');
		}
		this.active = part;
	}

	update(dt: number, time: number) {
		const { spread, pops, mascot, holder, turn, nod } = this;
		const calm = isCalm();
		spread.target = this.amount;
		const e = spread.step(dt);
		const float = (k: number) => (calm ? 0 : Math.sin(time * 1.2 + k) * 0.05 * Math.max(0, e));
		const pop = {} as Record<PartName, number>;
		for (const p of PARTS) {
			pops[p].target = this.active === p ? 1 : 0;
			pop[p] = pops[p].step(dt);
		}
		turn.target = this.yaw + (this.held || calm ? 0 : Math.sin(time * 0.45) * 0.42);
		nod.target = 0.02;
		turn.step(dt);
		nod.step(dt);
		mascot.update(dt, calm);
		mascot.parts.hair.position.set(0, 1.0 * e + float(1) + pop.hair * 0.22, 0);
		mascot.phones.position.set(0, 2.15 * e + float(2) + pop.headphones * 0.22, 0);
		mascot.parts.brows.position.set(0, 0.16 * e + pop.brows * 0.1 * e, 0.62 * e + pop.brows * 0.3 * e + float(3));
		mascot.parts.eyes.position.set(0, 0, 0.42 * e + pop.eyes * 0.4 * e + float(4));
		holder.rotation.set(nod.value, turn.value, 0);
		const top = -0.86 - 0.42 * e;
		const length = 1.55 + pop.spring * 0.35 + float(5) * 2;
		this.coil.points.forEach((v, i) => v.set(0, top - (i / 15) * length, 0));
		const jaw = mascot.group;
		jaw.position.y = pop.spring * 0.12;

		if (this.onPlace) {
			const at = {} as Record<PartName, { x: number; y: number }>;
			this.points.hair.set(-0.1, 1.35 + mascot.parts.hair.position.y, 0.3);
			this.points.headphones.set(0.95, 0.9 + mascot.phones.position.y, 0);
			this.points.brows.set(-0.5, 0.5 + mascot.parts.brows.position.y, 0.9 + mascot.parts.brows.position.z);
			this.points.eyes.set(0.42, 0.12, 0.95 + mascot.parts.eyes.position.z);
			this.points.spring.set(-0.2, top - length * 0.55, 0.2);
			for (const p of PARTS) {
				this.v.copy(this.points[p]).applyMatrix4(holder.matrixWorld).project(this.camera);
				at[p] = { x: (this.v.x * 0.5 + 0.5) * this.w, y: (0.5 - this.v.y * 0.5) * this.h };
			}
			this.onPlace(at);
		}
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
	}
}
