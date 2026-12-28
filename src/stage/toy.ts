import * as THREE from 'three';
import type { ToyName } from '../data/projects';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Coil, bend } from '../three/coil';
import { toGeometry } from '../three/mascot';
import type { Parts } from '../three/models/toys';
import { type View, lamps } from './workshop';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** What each toy does on its own and when it is touched. */
interface Trick {
	place: (parts: Record<string, THREE.Mesh>, group: THREE.Group) => void;
	step: (dt: number, time: number) => void;
	poke: () => void;
}

type Meshes = Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>>;

const plastic = (extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25, ...extra });

const tricks: Record<ToyName, (notify: (on: boolean) => void) => Trick> = {
	/* The switch on its mouth is the light switch of the card */
	lynx: (notify) => {
		let parts: Meshes;
		let on = false;
		let blink = 3;
		const knob = new Spring(0.2, { stiffness: 420, damping: 18 });
		const eyes = [new THREE.Mesh(), new THREE.Mesh()];
		const lid = new Spring(1, { stiffness: 500, damping: 26 });
		return {
			place(p, group) {
				parts = p as Meshes;
				eyes.forEach((eye, i) => {
					eye.geometry = parts.dot!.geometry;
					eye.material = new THREE.MeshPhysicalMaterial({ color: '#7bff5e', emissive: '#7bff5e', emissiveIntensity: 0.25, roughness: 0.3 });
					eye.position.set(i ? 0.37 : -0.37, 1.22, 0.62);
					group.add(eye);
				});
				parts.dot!.visible = false;
			},
			step(dt, time) {
				knob.target = on ? 0.2 : -0.2;
				parts.knob!.position.set(knob.step(dt), 0.62, 0.68);
				blink -= dt;
				lid.target = blink < 0.12 ? 0.08 : 1;
				if (blink < 0) {
					blink = 2 + Math.random() * 3;
				}
				lid.step(dt);
				for (const [i, eye] of eyes.entries()) {
					eye.scale.set(1, Math.max(0.06, lid.value), 1);
					eye.position.x = (i ? 0.37 : -0.37) + Math.sin(time * 0.8) * 0.045;
					(eye.material as THREE.MeshPhysicalMaterial).emissiveIntensity += ((on ? 2.4 : 0.25) - (eye.material as THREE.MeshPhysicalMaterial).emissiveIntensity) * Math.min(1, dt * 10);
				}
			},
			poke() {
				on = !on;
				sound.click();
				notify(on);
			},
		};
	},
	mail: () => {
		let parts: Meshes;
		let coil: Coil;
		let open = 0;
		const flap = new Spring(0, { stiffness: 130, damping: 9 });
		const letter = new Spring(0, { stiffness: 150, damping: 9 });
		const badge = new Spring(1, { stiffness: 300, damping: 8 });
		return {
			place(p, group) {
				parts = p as Meshes;
				coil = new Coil({ turns: 5, radius: 0.17, wire: 0.045, color: '#5ff03e', segments: 18, sides: 8 });
				group.add(coil.mesh);
			},
			step(dt, time) {
				open = Math.max(0, open - dt);
				const isOpen = open > 0;
				flap.target = isOpen ? 2.75 : 0;
				letter.target = open > 0 && flap.value > 1.4 ? 1 : 0;
				flap.step(dt);
				letter.step(dt);
				badge.step(dt);
				const f = Math.max(-0.05, flap.value + (isOpen ? 0 : Math.max(0, Math.sin(time * 1.6)) * 0.05));
				parts.flap!.position.set(0, 1.44, 0.24 - Math.min(1, f / 2.75) * 0.24);
				parts.flap!.rotation.x = -f;
				const y = 0.62 + Math.max(0, letter.value) * 1.02;
				parts.letter!.position.set(Math.sin(time * 2.1) * 0.05 * letter.value, y, 0);
				parts.letter!.rotation.set(-0.12 * letter.value, Math.sin(time * 1.7) * 0.16 * letter.value, Math.sin(time * 2.3) * 0.07 * letter.value);
				coil.mesh.visible = letter.value > 0.1;
				coil.points.forEach((v, i) => v.set(parts.letter!.position.x * (i / 15), 0.3 + (i / 15) * Math.max(0.1, y - 0.75), 0));
				const b = badge.value * (1 + Math.sin(time * 3.2) * 0.035);
				parts.badge!.scale.setScalar(Math.max(0, b));
				parts.badge!.position.set(1.08, 1.2, 0.36);
				parts.badge!.rotation.set(0, 0.2 + Math.sin(time * 1.2) * 0.3, 0);
			},
			poke() {
				open = open > 0.4 ? 0.05 : 2.6;
				badge.velocity += 9;
				sound.pop(open > 1 ? 4 : 1);
				if (open > 1) {
					setTimeout(() => sound.boing(0.45, 260), 190);
				}
			},
		};
	},
	flats: () => {
		const lights: { material: THREE.MeshPhysicalMaterial; on: boolean; level: number }[] = [];
		let next = 1;
		const antenna = new Coil({ turns: 7, radius: 0.075, wire: 0.028, color: '#ffe93b', segments: 16, sides: 7 });
		const sway = new Spring(0, { stiffness: 90, damping: 3 });
		return {
			place(p, group) {
				const window = p.window!;
				window.visible = false;
				for (const x of [0.36, -0.36]) {
					for (const y of [0.98, 1.58, 2.14]) {
						const material = plastic({ vertexColors: false, color: '#20344c', emissive: '#ffd76a', emissiveIntensity: 0, roughness: 0.2 });
						const m = new THREE.Mesh(window.geometry, material);
						m.position.set(x, y, 0.51);
						group.add(m);
						const on = Math.random() < 0.5;
						lights.push({ material, on, level: on ? 1 : 0 });
					}
				}
				group.add(antenna.mesh);
			},
			step(dt, time) {
				next -= dt;
				if (next < 0) {
					next = 0.7 + Math.random() * 1.8;
					const l = lights[Math.floor(Math.random() * lights.length)]!;
					l.on = !l.on;
				}
				for (const l of lights) {
					l.level += ((l.on ? 1 : 0) - l.level) * Math.min(1, dt * 9);
					l.material.emissiveIntensity = l.level * 1.5;
				}
				sway.step(dt);
				const s = sway.value + Math.sin(time * 1.9) * 0.06;
				antenna.points.forEach((v, i) => {
					const t = i / 15;
					v.set(-0.42 + s * t * t, 2.5 + t * 0.72, 0);
				});
			},
			poke() {
				const all = lights.some(l => !l.on);
				lights.forEach((l, i) => setTimeout(() => {
					l.on = all;
				}, i * 55));
				sway.velocity += 5;
				sound.beep();
				setTimeout(() => sound.beep(), 160);
			},
		};
	},
	nobody: () => {
		let parts: Meshes;
		const hat = new Spring(0, { stiffness: 120, damping: 8 });
		const tilt = new Spring(0, { stiffness: 120, damping: 7 });
		const slip = new Spring(0, { stiffness: 160, damping: 7 });
		let bowing = 0;
		return {
			place(p) {
				parts = p as Meshes;
			},
			step(dt, time) {
				bowing = Math.max(0, bowing - dt);
				hat.target = bowing > 0 ? 0.4 : 0;
				tilt.target = bowing > 0 ? 0.5 : 0;
				slip.target = bowing > 0 ? -0.1 : 0;
				hat.step(dt);
				tilt.step(dt);
				slip.step(dt);
				const f = (k: number, amount = 0.045) => Math.sin(time * 1.5 + k) * amount;
				parts.hat!.position.set(tilt.value * -0.5, 1.82 + hat.value + f(0), 0);
				parts.hat!.rotation.set(0.05, 0, tilt.value + f(1, 0.03));
				parts.ribbon!.position.copy(parts.hat!.position);
				parts.ribbon!.rotation.copy(parts.hat!.rotation);
				parts.glasses!.position.set(0, 1.3 + slip.value + f(0.6), 0.5);
				parts.glasses!.rotation.set(slip.value * -2, 0, f(2, 0.03));
				parts.moustache!.position.set(0, 0.93 + f(1.2), 0.6);
				parts.moustache!.rotation.z = Math.sin(time * 7) * 0.12 * Math.min(1, bowing * 2);
				parts.collar!.position.set(0, 0.42 + f(1.8, 0.03), 0.36);
				parts.bow!.position.set(0, 0.32 + f(1.9, 0.03), 0.55);
				parts.bow!.rotation.z = bowing > 0 ? Math.sin(time * 9) * 0.25 : f(3, 0.04);
			},
			poke() {
				bowing = 1.1;
				sound.pop(3);
				setTimeout(() => sound.pop(1), 1100);
			},
		};
	},
	tram: () => {
		let group: THREE.Group;
		const go = new Spring(0, { stiffness: 30, damping: 4 });
		let shake = 0;
		return {
			place(_, g) {
				group = g;
				const pole = new Coil({ turns: 4, radius: 0.12, wire: 0.03, color: '#3ea6ff', segments: 16, sides: 7 });
				pole.points.forEach((v, i) => v.set(-0.3, 1.8 + (i / 15) * 0.42, 0));
				const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.62, 4, 10), new THREE.MeshPhysicalMaterial({ color: '#17181a', roughness: 0.4 }));
				bar.rotation.x = Math.PI / 2;
				bar.position.set(-0.3, 2.26, 0);
				g.add(pole.mesh, bar);
			},
			step(dt, time) {
				go.step(dt);
				shake = Math.max(0, shake - dt);
				group.position.x += go.value * 0.4;
				group.position.y += Math.abs(Math.sin(time * 9)) * 0.018 * (0.4 + shake * 2);
			},
			poke() {
				go.velocity += 4.5;
				shake = 1;
				sound.bell();
			},
		};
	},
	calendar: () => {
		const today = new Date().getDate();
		const sheets = [sheet(), sheet()] as const;
		let day = today;
		const turn = new Spring(0, { stiffness: 46, damping: 9 });
		let turning = false;
		const W = 1.72;
		const H = 1.3;
		const top = 1.6;
		const write = () => {
			sheets[0].draw(day);
			sheets[1].draw((day % 31) + 1);
		};
		return {
			place(_, group) {
				const wire = new Coil({ turns: 13, radius: 0.085, wire: 0.026, color: '#fff05e', segments: 16, sides: 7 });
				wire.points.forEach((v, i) => v.set(-0.78 + (i / 15) * 1.56, top + 0.02, 0.16));
				group.add(sheets[1].mesh, sheets[0].mesh, wire.mesh);
				write();
			},
			step(dt) {
				turn.target = turning ? 1 : 0;
				const t = clamp(turn.step(dt), 0, 1);
				if (turning && t > 0.985) {
					turning = false;
					turn.jump(0);
					day = (day % 31) + 1;
					write();
				}
				/* The hinge goes first and the paper follows: it bends while it moves */
				sheets.forEach(({ mesh }, index) => {
					const at = mesh.geometry.attributes.position as THREE.BufferAttribute;
					const angle = index ? 0 : (turning ? t : 0) * 3.05;
					const lag = index ? 0 : Math.sin(Math.PI * (turning ? t : 0)) * 1.15;
					const rows = at.count / 2;
					let y = top;
					let z = 0.135 + (index ? 0 : 0.012);
					for (let i = 0; i < rows; i++) {
						const s = i / (rows - 1);
						if (i) {
							const a = angle - lag * s + 0.045;
							y -= Math.cos(a) * (H / (rows - 1));
							z += Math.sin(a) * (H / (rows - 1));
						}
						at.setXYZ(i * 2, -W / 2, y, z);
						at.setXYZ(i * 2 + 1, W / 2, y, z);
					}
					at.needsUpdate = true;
					mesh.geometry.computeVertexNormals();
				});
			},
			poke() {
				if (turning) {
					return;
				}
				turning = true;
				sound.page();
			},
		};
	},
};

/** One sheet of the calendar: a ribbon of paper with the day painted on it. */
function sheet() {
	const rows = 12;
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 6), 3));
	g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: rows }, (_, i) => [0, 1 - i / (rows - 1), 1, 1 - i / (rows - 1)]).flat()), 2));
	g.setIndex(Array.from({ length: rows - 1 }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat());
	const paper = document.createElement('canvas');
	paper.width = 430;
	paper.height = 325;
	const map = new THREE.CanvasTexture(paper);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 4;
	const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.75, side: THREE.DoubleSide }));
	mesh.frustumCulled = false;
	const colors = ['#ff5ed6', '#3ea6ff', '#4fd634', '#ffb31a'];
	return {
		mesh,
		draw(day: number) {
			const c = paper.getContext('2d')!;
			c.fillStyle = '#fbf6ea';
			c.fillRect(0, 0, 430, 325);
			c.fillStyle = '#17181a';
			c.font = '400 188px "Tilt Warp", sans-serif';
			c.textAlign = 'center';
			c.textBaseline = 'alphabetic';
			c.fillText(String(day), 215, 206);
			/* What there is that day, each account in its colour */
			for (let i = 0; i < 4; i++) {
				const n = (day * 7 + i * 13) % 4;
				c.fillStyle = colors[(i + day) % 4]!;
				c.beginPath();
				c.roundRect(34 + i * 93, 250, 82, 16 + (n ? 0 : 20), 8);
				c.fill();
				if (n > 1) {
					c.beginPath();
					c.roundRect(34 + i * 93, 274, 30 + n * 14, 16, 8);
					c.fill();
				}
			}
			map.needsUpdate = true;
		},
	};
}

export interface ToyOptions {
	canvas: HTMLCanvasElement;
	/** The button that listens. */
	button: HTMLElement;
	name: ToyName;
	parts: Parts;
	stand: Parts;
	coil: string;
	notify: (on: boolean) => void;
}

/** A toy on a spring. Tap it, or pull it and let go. */
export class Toy implements View {
	readonly canvas: HTMLCanvasElement;
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
	private readonly group = new THREE.Group();
	private readonly inner = new THREE.Group();
	private readonly coil: Coil;
	private readonly collar: THREE.Mesh;
	private readonly trick: Trick;
	private readonly leanX = new Spring(0, { stiffness: 95, damping: 3.6 });
	private readonly leanZ = new Spring(0, { stiffness: 95, damping: 3.6 });
	private readonly press = new Spring(0, { stiffness: 190, damping: 5.5 });
	private readonly turn = new Spring(-0.35, { stiffness: 60, damping: 9 });
	private readonly appear = new Spring(0, { stiffness: 130, damping: 10 });
	private readonly phase = Math.random() * 9;
	private held: { x: number; y: number; far: number; id: number } | null = null;
	private readonly a = new THREE.Vector3();
	private readonly b = new THREE.Vector3();
	private readonly c = new THREE.Vector3();
	private readonly d = new THREE.Vector3();
	private readonly cleanups: (() => void)[] = [];
	private readonly rest = 0.95;
	/** How many units have to fit from top to bottom. */
	private readonly view: number;

	constructor({ canvas, button, name, parts, stand, coil, notify }: ToyOptions) {
		this.canvas = canvas;
		lamps(this.scene, name === 'nobody' ? 1.6 : 0.8);
		const make = (from: Parts) => Object.fromEntries(Object.entries(from).map(([key, data]) => [key, new THREE.Mesh(toGeometry(data), plastic(key === 'glass' || key === 'glasses' || key === 'hat' ? { roughness: 0.2, clearcoat: 1 } : {}))])) as Meshes;
		const meshes = make(parts);
		const base = make({ plate: stand.plate!, collar: stand.collar! });
		this.inner.add(...Object.values(meshes));
		this.group.add(this.inner);
		this.collar = base.collar!;
		this.coil = new Coil({ turns: 3.6, radius: 0.36, wire: 0.088, color: coil, segments: 34, sides: 12 });
		this.scene.add(this.group, base.plate!, base.collar!, this.coil.mesh);
		const fit = { lynx: 0.98, mail: 1.04, calendar: 1.04, flats: 0.84, nobody: 1.02, tram: 0.92 }[name];
		this.view = { lynx: 4.7, mail: 3.9, calendar: 3.9, flats: 4.75, nobody: 4.55, tram: 3.9 }[name];
		this.inner.scale.setScalar(fit);
		this.trick = tricks[name](notify);
		this.trick.place(meshes, this.inner);
		if (isCalm()) {
			this.appear.jump(1);
		}
		this.appear.target = 1;
		this.listen(button);
	}

	resized(w: number, h: number) {
		const view = Math.max(this.view, 3.3 / (w / h));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		const middle = this.view / 2 - 0.36;
		this.camera.position.set(0, middle + distance * 0.17, distance);
		this.camera.lookAt(0, middle, 0);
	}

	private listen(button: HTMLElement) {
		const down = (e: PointerEvent) => {
			if (e.button) {
				return;
			}
			this.held = { x: e.clientX, y: e.clientY, far: 0, id: e.pointerId };
			this.press.velocity -= 2.4;
			if (e.pointerType === 'mouse') {
				button.setPointerCapture(e.pointerId);
			}
		};
		const move = (e: PointerEvent) => {
			const r = button.getBoundingClientRect();
			if (this.held && e.pointerId === this.held.id) {
				const dx = e.clientX - this.held.x;
				const dy = e.clientY - this.held.y;
				this.held.far = Math.max(this.held.far, Math.hypot(dx, dy));
				this.leanX.target = clamp(dx / r.width, -0.5, 0.5) * 3.4;
				this.leanZ.target = clamp(dy / r.height, -0.5, 0.5) * 1.8;
				this.press.target = clamp(dy / r.height, -0.4, 0.4) * -1.6;
			} else if (e.pointerType === 'mouse') {
				this.turn.target = -0.35 + ((e.clientX - r.left) / r.width - 0.5) * 1.1;
			}
		};
		const up = (e: PointerEvent) => {
			if (!this.held || e.pointerId !== this.held.id) {
				return;
			}
			const { far } = this.held;
			this.held = null;
			this.leanX.target = this.leanZ.target = this.press.target = 0;
			if (far > 24) {
				sound.boing(Math.min(1, far / 170), 170);
			}
		};
		const leave = () => {
			this.turn.target = -0.35;
		};
		const click = () => this.poke();
		button.addEventListener('pointerdown', down);
		button.addEventListener('pointermove', move);
		button.addEventListener('pointerup', up);
		button.addEventListener('pointercancel', up);
		button.addEventListener('pointerleave', leave);
		button.addEventListener('click', click);
		this.cleanups.push(() => {
			button.removeEventListener('pointerdown', down);
			button.removeEventListener('pointermove', move);
			button.removeEventListener('pointerup', up);
			button.removeEventListener('pointercancel', up);
			button.removeEventListener('pointerleave', leave);
			button.removeEventListener('click', click);
		});
	}

	poke() {
		this.press.velocity -= 5;
		this.leanX.velocity += (Math.random() - 0.5) * 5;
		this.trick.poke();
	}

	update(dt: number, time: number) {
		const { leanX, leanZ, press, turn, appear, phase, rest } = this;
		const calm = isCalm();
		if (!this.held && !calm) {
			leanX.target = Math.sin(time * 1.05 + phase) * 0.09;
		}
		for (const s of [leanX, leanZ, press, turn, appear]) {
			s.step(dt);
		}
		const x = leanX.value;
		const z = leanZ.value;
		const y = rest + clamp(press.value, -0.55, 1.2) + (calm ? 0 : Math.sin(time * 1.5 + phase) * 0.03) - (x * x + z * z) * 0.12;
		const s = Math.max(0.001, appear.value);
		this.group.position.set(x * 0.85, y * s + 0.08, z * 0.7);
		this.group.rotation.set(z * 0.42, turn.value, -x * 0.46, 'ZXY');
		this.group.scale.setScalar(s);
		this.inner.position.set(0, 0, 0);
		this.collar.position.copy(this.group.position);
		this.collar.rotation.copy(this.group.rotation);
		this.collar.scale.setScalar(s);
		this.a.set(0, 0.12, 0);
		this.d.copy(this.group.position);
		this.d.y -= 0.02;
		const lift = (this.d.y - 0.12) * 0.42;
		this.b.set(0, 0.12 + lift, 0);
		this.c.set(this.d.x - Math.sin(-this.group.rotation.z) * lift, this.d.y - Math.cos(this.group.rotation.z) * lift, this.d.z - Math.sin(this.group.rotation.x) * lift);
		bend(this.coil.points, this.a, this.b, this.c, this.d);
		this.trick.step(dt, time);
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				(o.material as THREE.Material).dispose();
			}
		});
		this.coil.dispose();
	}
}
