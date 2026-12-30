import * as THREE from 'three';
import { isCalm } from '../../motion/calm';
import { onFrame } from '../../motion/frame';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { Cat } from '../../three/cat';
import { bend, Coil } from '../../three/coil';
import { type FaceName, Mascot } from '../../three/mascot';
import type { CatMeshes } from '../../three/models/cat';
import type { HeadMeshes } from '../../three/models/head';
import { studio } from '../../three/studio';
import { Letter } from '../home/letter';

const RADIUS = 0.145;
const WIDTH = 0.98 + 0.42 + 1.5 + 0.42 + 0.98;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The 404: his head as the zero and a cat on each four. With the lights off only the eyes show. */
export class Dark {
	private readonly renderer: THREE.WebGLRenderer;
	private readonly scene = new THREE.Scene();
	private readonly camera = new THREE.PerspectiveCamera(26, 1, 10, 10000);
	private readonly lights: {
		light: THREE.DirectionalLight;
		full: number;
		dark: number;
	}[] = [];
	private readonly word = new THREE.Group();
	private readonly fours = [
		new Letter('4', '#fff05e'),
		new Letter('4', '#ff5ed6'),
	] as const;
	private readonly neck = new Coil({
		turns: 5,
		radius: 1,
		wire: 1,
		color: '#5ebaff',
		segments: 24,
		sides: 10,
	});
	private mascot: Mascot | null = null;
	private cats: {
		cat: Cat;
		four: number;
		roll: Spring;
		glance: { x: number; y: number };
	}[] = [];
	private readonly x = new Spring(0, { stiffness: 150, damping: 8 });
	private readonly y = new Spring(0, { stiffness: 150, damping: 8 });
	private readonly roll = new Spring(0, { stiffness: 130, damping: 7 });
	private readonly squash = new Spring(1, { stiffness: 420, damping: 11 });
	private xh = 100;
	private size = 60;
	private home = { x: 0, y: 0 };
	private origin = { x: 0, y: 0 };
	private width = 1;
	private height = 1;
	private pointer = { x: 0, y: 0, at: -99 };
	private held: {
		dx: number;
		dy: number;
		id: number;
		far: number;
	} | null = null;
	private feeling: { face: FaceName; until: number } | null = null;
	private on = false;
	private since = 9;
	private level = 0;
	private time = 0;
	private glance = { x: 0, y: 0, next: 1 };
	private readonly point = new THREE.Vector3();
	private readonly points = [
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3(),
	] as const;
	private readonly cleanups: (() => void)[] = [];

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly box: HTMLElement,
		private readonly section: HTMLElement,
	) {
		this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
		this.renderer.toneMapping = THREE.NeutralToneMapping;
		this.renderer.setClearColor(0, 0);
		this.scene.environment = studio(this.renderer);
		for (const [color, full, dark, x, y, z] of [
			['#fff4e8', 2.2, 0, -3, 7, 9],
			['#5ebaff', 2.4, 0.2, 9, 4, -6],
			['#ff5ed6', 2.2, 0.14, -9, 2, -6],
		] as const) {
			const light = new THREE.DirectionalLight(color, dark);
			light.position.set(x, y, z);
			this.scene.add(light);
			this.lights.push({ light, full, dark });
		}
		this.scene.add(this.word, this.neck.mesh);
		for (const four of this.fours) {
			this.word.add(four.coil.mesh);
		}
		this.measure();
		for (const four of this.fours) {
			four.settle();
		}
		this.x.jump(this.home.x);
		this.y.jump(this.home.y);
		this.listen();
		this.cleanups.push(onFrame((dt) => this.update(dt)));
	}

	arrive(head: HeadMeshes, cats: CatMeshes[]) {
		this.mascot = new Mascot(head);
		this.scene.add(this.mascot.group);
		this.cats = cats.map((meshes, four) => ({
			cat: new Cat(meshes),
			four,
			roll: new Spring(0, { stiffness: 110, damping: 6 }),
			glance: { x: 0, y: 0 },
		}));
		this.word.add(...this.cats.map((sitter) => sitter.cat.group));
	}

	light(on: boolean) {
		this.on = on;
		this.since = isCalm() ? 9 : 0;
		if (on) {
			this.feel('surprised', 1.1);
			this.y.velocity += this.xh * 5;
			this.fours.forEach((four, i) => four.pluck(1 - i, 1.2));
			for (const { roll } of this.cats) {
				roll.velocity += 5;
			}
		} else {
			this.feel('curious', 1.4);
		}
	}

	private feel(face: FaceName, seconds: number) {
		this.feeling = { face, until: this.time + seconds };
	}

	measure() {
		const { canvas, camera } = this;
		const width = canvas.clientWidth || innerWidth;
		const height = canvas.clientHeight || innerHeight;
		if (width !== this.width || height !== this.height) {
			this.width = width;
			this.height = height;
			this.renderer.setPixelRatio(
				Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (width * height))),
			);
			this.renderer.setSize(width, height, false);
			const distance = height / 2 / Math.tan(((camera.fov / 2) * Math.PI) / 180);
			camera.aspect = width / height;
			camera.position.set(0, 0, distance);
			camera.near = distance * 0.3;
			camera.far = distance * 2.4;
			camera.updateProjectionMatrix();
		}
		const rect = this.box.getBoundingClientRect();
		const xh = Math.min(rect.width / (WIDTH + 0.4), rect.height / 2.85);
		this.xh = xh;
		this.size = xh * 0.6;
		/* The canvas scrolls with the page, so its own corner is the origin */
		const top = rect.top - canvas.getBoundingClientRect().top;
		const left = rect.left + (rect.width - WIDTH * xh) / 2;
		const floor = top + rect.height - xh * 0.22;
		this.origin = { x: left - width / 2, y: height / 2 - floor };
		this.word.position.set(this.origin.x, this.origin.y, 0);
		this.fours[0].layout(0, xh, RADIUS, 0.036);
		this.fours[1].layout((WIDTH - 0.98) * xh, xh, RADIUS, 0.036);
		this.home = {
			x: this.origin.x + (WIDTH / 2) * xh,
			y: this.origin.y + xh * 0.98,
		};
		this.x.target = this.home.x;
		this.y.target = this.home.y;
		this.neck.uniforms.uRadius.value = RADIUS * xh;
		this.neck.uniforms.uWire.value = 0.036 * xh;
	}

	private listen() {
		const at = (event: PointerEvent) => {
			const rect = this.canvas.getBoundingClientRect();
			return {
				x: event.clientX - rect.left - this.width / 2,
				y: this.height / 2 - (event.clientY - rect.top),
			};
		};
		const move = (event: PointerEvent) => {
			Object.assign(this.pointer, at(event), { at: this.time });
			if (this.held?.id === event.pointerId) {
				this.held.far = Math.max(
					this.held.far,
					Math.hypot(this.x.value - this.home.x, this.y.value - this.home.y) / this.size,
				);
			}
		};
		const down = (event: PointerEvent) => {
			if (event.button || (event.target as Element).closest('a, button')) {
				return;
			}
			const point = at(event);
			Object.assign(this.pointer, point, { at: this.time });
			if (Math.hypot(point.x - this.x.value, point.y - this.y.value) < this.size * 1.3) {
				this.held = {
					dx: this.x.value - point.x,
					dy: this.y.value - point.y,
					id: event.pointerId,
					far: 0,
				};
				this.squash.velocity -= 7;
				sound.press();
				if (event.pointerType !== 'touch') {
					this.section.setPointerCapture(event.pointerId);
				}
				return;
			}
			const lx = point.x - this.origin.x;
			const ly = point.y - this.origin.y;
			const petted = this.cats.find(
				({ cat }) =>
					Math.hypot(lx - cat.group.position.x, ly - cat.group.position.y) < this.xh * 0.42,
			);
			if (petted) {
				petted.cat.purr();
				petted.roll.velocity += 9;
				this.fours[petted.four]!.pluck(0.4, 1);
				sound.meow();
				return;
			}
			this.fours.forEach((four, i) => {
				const hit = four.nearest(lx, ly);
				if (hit.distance < this.xh * 0.3) {
					four.pluck(hit.index / 15, 1.1);
					four.shake((Math.random() - 0.5) * 400, 260);
					sound.pluck(2 + i * 4 + Math.round((hit.index / 15) * 3));
				}
			});
		};
		const up = (event: PointerEvent) => {
			if (this.held?.id !== event.pointerId) {
				return;
			}
			const { far } = this.held;
			this.held = null;
			sound.boing(far > 0.4 ? Math.min(1, far / 2) : 0.25, 190);
			this.feel(far > 1.4 ? 'flying' : 'happy', 1.1);
		};
		this.section.addEventListener('pointerdown', down);
		addEventListener('pointermove', move, { passive: true });
		addEventListener('pointerup', up);
		addEventListener('pointercancel', up);
		const size = new ResizeObserver(() => this.measure());
		size.observe(this.box);
		size.observe(this.canvas);
		this.cleanups.push(() => {
			this.section.removeEventListener('pointerdown', down);
			removeEventListener('pointermove', move);
			removeEventListener('pointerup', up);
			removeEventListener('pointercancel', up);
			size.disconnect();
		});
	}

	private update(dt: number) {
		this.time += dt;
		this.since += dt;
		const {
			time,
			x,
			y,
			roll,
			squash,
			size,
			xh,
			mascot,
		} = this;
		const calm = isCalm();

		/* Two sparks before it turns on */
		const since = this.since;
		const lit =
			this.on && (since > 0.42 || (since > 0.05 && since < 0.1) || (since > 0.2 && since < 0.28));
		this.level += ((lit ? 1 : 0) - this.level) * Math.min(1, dt * (lit ? 26 : 14));
		this.scene.environmentIntensity = 0.012 + this.level * 1.04;
		for (const { light, full, dark } of this.lights) {
			light.intensity = dark + (full - dark) * this.level;
		}

		for (const four of this.fours) {
			four.step(dt);
		}
		for (const { mesh } of [
			...this.fours.map((four) => four.coil),
			this.neck,
		]) {
			(mesh.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.05 + this.level * 0.25;
		}

		/* Without a recent pointer, each cat looks around on her own */
		const recent = time - this.pointer.at < 5;
		if (!recent) {
			this.glance.next -= dt;
			if (this.glance.next < 0) {
				const around = () => ({
					x: (Math.random() - 0.5) * 1.5,
					y: (Math.random() - 0.5) * 0.9,
				});
				this.glance = {
					...around(),
					next: 1.2 + Math.random() * 2.2,
				};
				for (const sitter of this.cats) {
					sitter.glance = around();
				}
			}
		}
		for (const {
			cat,
			four,
			roll: turn,
			glance,
		} of this.cats) {
			const [top, before] = [
				this.fours[four]!.coil.points[5]!,
				this.fours[four]!.coil.points[3]!,
			];
			const own = xh * 0.36;
			turn.target =
				clamp((before.x - top.x) * 0.01, -0.4, 0.4) +
				(calm
					? 0
					: Math.sin(time * 1.3 + four * 2) * 0.05);
			const angle = turn.step(dt);
			cat.group.position.set(
				top.x - Math.sin(angle) * own * 0.8 + own * 0.1,
				top.y + Math.cos(angle) * own * 0.86,
				top.z,
			);
			const cx = this.origin.x + cat.group.position.x;
			const cy = this.origin.y + cat.group.position.y;
			const gx = recent
				? clamp((this.pointer.x - cx) / (this.width * 0.24), -1, 1)
				: glance.x;
			const gy = recent
				? clamp((this.pointer.y - cy) / (this.height * 0.3), -1, 1)
				: glance.y;
			cat.gaze(gx, gy);
			cat.glow(1 - this.level);
			cat.update(dt, calm);
			cat.group.rotation.set(-gy * 0.25, gx * 0.45, angle);
			cat.group.scale.setScalar(own);
		}

		/* Head */
		const held = this.held;
		x.config.stiffness = y.config.stiffness = held ? 480 : 150;
		x.config.damping = y.config.damping = held
			? 32
			: calm
				? 24
				: 8;
		x.target = held
			? this.home.x + clamp(this.pointer.x + held.dx - this.home.x, -size * 4, size * 4)
			: this.home.x;
		y.target = held
			? this.home.y + clamp(this.pointer.y + held.dy - this.home.y, -size * 0.7, size * 3)
			: this.home.y + (calm
				? 0
				: Math.sin(time * 1.7) * size * 0.035);
		x.step(dt);
		y.step(dt);
		roll.target =
			clamp((this.home.x - x.value) / (size * 7), -0.6, 0.6) +
			(calm
				? 0
				: Math.sin(time * 1.15) * 0.04);
		roll.step(dt);
		squash.target = 1 + clamp(y.velocity / 9000, -0.12, 0.16);
		squash.step(dt);
		const chin = size * 0.62;
		const [start, startHandle, endHandle, end] = this.points;
		start.set(this.home.x, this.origin.y - RADIUS * xh * 0.4, 0);
		end.set(
			x.value + Math.sin(roll.value) * chin,
			y.value - Math.cos(roll.value) * chin,
			-size * 0.08,
		);
		const length = this.point.copy(end).sub(start).length();
		startHandle.set(start.x, start.y + length * 0.42, 0);
		endHandle.set(
			end.x + Math.sin(roll.value) * length * 0.36,
			end.y - Math.cos(roll.value) * length * 0.36,
			end.z,
		);
		bend(this.neck.points, start, startHandle, endHandle, end);
		if (mascot) {
			const lookX =
				recent || held
					? (this.pointer.x - x.value) / Math.max(200, this.width * 0.26)
					: this.glance.x;
			const lookY =
				recent || held
					? (this.pointer.y - y.value) / Math.max(180, this.height * 0.34)
					: this.glance.y;
			mascot.look(lookX, lookY);
			mascot.set(
				this.feeling && this.feeling.until > time
					? this.feeling.face
					: held
						? 'surprised'
						: this.on
							? 'happy'
							: 'curious',
			);
			mascot.glow(1 - this.level);
			mascot.update(dt, calm);
			const squashed = clamp(squash.value, 0.6, 1.5);
			mascot.group.position.set(x.value, y.value, 0);
			mascot.group.rotation.set(
				clamp(-lookY, -1, 1) * 0.2,
				clamp(lookX, -1, 1) * 0.36,
				roll.value,
				'ZYX',
			);
			mascot.group.scale.set(
				size / Math.sqrt(squashed),
				size * squashed,
				size / Math.sqrt(squashed),
			);
		}
		this.renderer.render(this.scene, this.camera);
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
		this.renderer.dispose();
	}
}
