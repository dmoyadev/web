import * as THREE from 'three';
import { isCalm } from '../../motion/calm';
import { onFrame } from '../../motion/frame';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { bend, Coil } from '../../three/coil';
import { lamps, type View } from '../workshop';

/** Pixels per unit, so the coils match the ones of the toys. */
const UNIT = 60;
const Vector3 = THREE.Vector3;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The DOM says where it goes and the springs move it from there. In pixels and degrees. */
class Part {
	readonly x = new Spring(0, { stiffness: 120, damping: 7 });
	readonly y = new Spring(0, { stiffness: 120, damping: 7 });
	readonly turn = new Spring(0, { stiffness: 100, damping: 6 });
	/** As laid out by the page. */
	readonly box = {
		x: 0,
		y: 0,
		width: 1,
		height: 1,
	};

	constructor(readonly el: HTMLElement) {}

	measure() {
		const {
			offsetLeft: x,
			offsetTop: y,
			offsetWidth: width,
			offsetHeight: height,
		} = this.el;
		Object.assign(this.box, {
			x: x + width / 2,
			y: y + height / 2,
			width,
			height,
		});
	}

	step(dt: number) {
		this.x.step(dt);
		this.y.step(dt);
		this.turn.step(dt);
	}

	/** A point of it on the screen, from its middle. */
	at(dx: number, dy: number) {
		const angle = (this.turn.value * Math.PI) / 180;
		return {
			x: this.box.x + this.x.value + dx * Math.cos(angle) - dy * Math.sin(angle),
			y: this.box.y + this.y.value + dx * Math.sin(angle) + dy * Math.cos(angle),
		};
	}

	paint(sway = 0, lean = 0) {
		this.el.style.transform = `translate(${this.x.value.toFixed(2)}px, ${(this.y.value + sway).toFixed(2)}px) rotate(${(this.turn.value + lean).toFixed(3)}deg)`;
	}
}

export type Place = 'away' | 'over' | 'in' | 'hand';
const COLORS = ['#ff5ed6', '#fff05e', '#5ebaff', '#7bff5e'];

/** A screen, two grips that hang from it on springs, and a cartridge. */
export class Rig implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(20, 1, 1, 400);
	readonly limit = 1_600_000;
	private readonly unit: Part;
	private readonly grips: [Part, Part];
	private readonly coils: Coil[];
	private readonly cart = {
		x: new Spring(0, { stiffness: 150, damping: 17 }),
		y: new Spring(0, { stiffness: 150, damping: 17 }),
		scale: new Spring(1, { stiffness: 150, damping: 15 }),
	};
	private place: Place = 'away';
	private width = 1;
	private height = 1;
	/** Cartridge in the hand, in pixels, and how much smaller it is in its slot. */
	private size = 1;
	private small = 1;
	private time = 0;
	private held: {
		part: Part;
		id: number;
		x: number;
		y: number;
	} | null = null;
	private readonly cleanups: (() => void)[] = [];

	constructor(
		readonly canvas: HTMLCanvasElement,
		private readonly root: HTMLElement,
		parts: { unit: HTMLElement; left: HTMLElement; right: HTMLElement },
		private readonly cartridge: HTMLElement,
	) {
		this.unit = new Part(parts.unit);
		this.grips = [
			new Part(parts.left),
			new Part(parts.right),
		];
		this.coils = COLORS.map(
			(color) =>
				new Coil({
					turns: 5,
					radius: 0.27,
					wire: 0.085,
					color,
					segments: 26,
					sides: 11,
				}),
		);
		this.scene.add(...this.coils.map((coil) => coil.mesh));
		lamps(this.scene, 1);
		this.measure();
		this.listen();
		this.cleanups.push(onFrame((dt, time) => this.step(dt, time)));
	}

	measure() {
		this.width = this.root.clientWidth;
		this.height = this.root.clientHeight;
		for (const part of [this.unit, ...this.grips]) {
			part.measure();
		}
		/* The cartridge takes 63% of its square across and 71% down */
		const wide = clamp(this.unit.box.width * 0.3, 92, 230);
		this.size = Math.round(Math.min(this.width * 1.05, this.height * 0.86, 620));
		this.small = wide / 0.627 / this.size;
		this.cartridge.style.width = this.cartridge.style.height = `${this.size}px`;
		this.put(this.place, true);
	}

	resized(width: number, height: number) {
		const far = height / UNIT / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(width / UNIT / 2, -height / UNIT / 2, far);
	}

	arrive() {
		if (isCalm()) {
			return;
		}
		this.unit.y.jump(this.height * 0.9);
		this.unit.y.target = 0;
		this.unit.turn.jump(-7);
		this.unit.turn.target = 0;
		this.grips.forEach((grip, i) => {
			const side = i ? 1 : -1;
			grip.x.jump(side * this.width * 0.3);
			grip.y.jump(this.height);
			grip.turn.jump(side * 40);
			grip.x.target = grip.y.target = grip.turn.target = 0;
		});
	}

	/** In the hand it goes in front of everything. In its slot, behind the screen. */
	put(place: Place, now = false) {
		const {
			unit,
			cart,
			size,
			small,
			height,
			width,
		} = this;
		this.place = place;
		const tall = size * small * 0.7135;
		const top = unit.box.y - unit.box.height / 2;
		const [x, y, scale] = {
			away: [unit.box.x, -size, small],
			over: [
				unit.box.x,
				top - tall / 2 - 12,
				small,
			],
			in: [unit.box.x, top + tall * 0.1, small],
			hand: [width / 2, height / 2, 1],
		}[place] as [number, number, number];
		cart.x.target = x;
		cart.y.target = y;
		cart.scale.target = scale;
		cart.y.config.stiffness = place === 'in' ? 420 : 150;
		cart.y.config.damping = place === 'in' ? 30 : 17;
		this.cartridge.classList.toggle('is-front', place === 'hand');
		if (now || isCalm()) {
			cart.x.jump(x);
			cart.y.jump(y);
			cart.scale.jump(scale);
		}
	}

	knock(power = 1) {
		if (!isCalm()) {
			this.unit.y.velocity += 420 * power;
			this.grips.forEach((grip, i) => {
				grip.y.velocity += 260 * power;
				grip.turn.velocity += (i ? 1 : -1) * 90 * power;
			});
		}
	}

	/** -1 is the left one. */
	press(side: number) {
		if (!isCalm()) {
			const grip = this.grips[side > 0 ? 1 : 0]!;
			grip.y.velocity += 190;
			grip.turn.velocity += side * 70;
			this.unit.x.velocity += side * 50;
			this.unit.turn.velocity += side * 9;
		}
	}

	private listen() {
		const down = (event: PointerEvent) => {
			const on = event.target as Element;
			const part = [this.unit, ...this.grips].find((candidate) => candidate.el.contains(on));
			if (!part || this.held || on.closest('button, a, .console__glass')) {
				return;
			}
			this.held = {
				part,
				id: event.pointerId,
				x: event.clientX,
				y: event.clientY,
			};
			this.root.setPointerCapture(event.pointerId);
			sound.press();
		};
		const move = (event: PointerEvent) => {
			if (this.held?.id !== event.pointerId) {
				return;
			}
			const { part, x, y } = this.held;
			/* The further it goes, the harder it pulls */
			const reach = part === this.unit ? 60 : 130;
			const pull = (distance: number) => reach * Math.tanh((distance * 0.8) / reach);
			part.x.target = pull(event.clientX - x);
			part.y.target = pull(event.clientY - y);
			part.turn.target = part === this.unit
				? 0
				: pull(event.clientX - x) * 0.08;
		};
		const up = (event: PointerEvent) => {
			if (this.held?.id !== event.pointerId) {
				return;
			}
			const { part } = this.held;
			this.held = null;
			const far = Math.hypot(part.x.target, part.y.target);
			part.x.target = part.y.target = part.turn.target = 0;
			if (far > 14) {
				sound.boing(Math.min(1, far / 130), 160);
			}
		};
		const pairs = [
			['pointerdown', down],
			['pointermove', move],
			['pointerup', up],
			['pointercancel', up],
		] as const;
		for (const [name, run] of pairs) {
			this.root.addEventListener(name, run);
			this.cleanups.push(() => this.root.removeEventListener(name, run));
		}
	}

	private step(dt: number, time: number) {
		this.time = time;
		const idle = isCalm() ? 0 : 1;
		const { unit, grips, cart } = this;
		unit.step(dt);
		unit.paint();
		grips.forEach((grip, i) => {
			grip.step(dt);
			grip.paint(
				Math.sin(time * 1.3 + i * 1.9) * 4 * idle,
				Math.sin(time * 0.9 + i * 2.6) * 0.9 * idle,
			);
		});
		for (const spring of [cart.x, cart.y, cart.scale]) {
			spring.step(dt);
		}
		const inside = this.place === 'in' || this.place === 'over';
		this.cartridge.style.transform = `translate(${(cart.x.value - this.size / 2 + (inside ? unit.x.value : 0)).toFixed(2)}px, ${(cart.y.value - this.size / 2 + (this.place === 'in' ? unit.y.value : 0)).toFixed(2)}px) rotate(${(inside ? unit.turn.value : 0).toFixed(3)}deg) scale(${cart.scale.value.toFixed(4)})`;
	}

	update() {
		const { unit, grips, coils, time } = this;
		const idle = isCalm() ? 0 : 1;
		const under = grips[0].box.y > unit.box.y + unit.box.height / 2;
		const [start, startHandle, endHandle, end] = [
			new Vector3(),
			new Vector3(),
			new Vector3(),
			new Vector3(),
		];
		const world = (vector: THREE.Vector3, point: { x: number; y: number }, z = 0) =>
			vector.set(point.x / UNIT, -point.y / UNIT, z);
		coils.forEach((coil, i) => {
			const side = i < 2 ? -1 : 1;
			const grip = grips[i < 2 ? 0 : 1];
			const sign = i % 2 ? 1 : -1;
			const sway = Math.sin(time * 1.3 + (i < 2 ? 0 : 1.9)) * 4 * idle;
			/* From edge to edge, and a bit further in to hide the ends */
			const from = under
				? unit.at(
					side * unit.box.width * 0.25 + sign * grip.box.width * 0.24,
					unit.box.height / 2 - 16,
				)
				: unit.at(side * (unit.box.width / 2 - 14), sign * unit.box.height * 0.24);
			const to = under
				? grip.at(sign * grip.box.width * 0.24, -grip.box.height / 2 + 16)
				: grip.at(-side * (grip.box.width / 2 - 14), sign * grip.box.height * 0.27);
			to.y += sway;
			world(start, from, -0.4);
			world(end, to, -0.4);
			const reach = Math.max(0.3, start.distanceTo(end) * 0.36);
			startHandle.copy(start);
			endHandle.copy(end);
			if (under) {
				startHandle.y -= reach;
				endHandle.y += reach;
			} else {
				startHandle.x += side * reach;
				endHandle.x -= side * reach;
			}
			const long = bend(coil.points, start, startHandle, endHandle, end);
			/* Same wire for more length, so it gets thinner */
			const pull = clamp(long / 1.5, 0.75, 2.6);
			coil.uniforms.uWire.value = 0.088 / Math.sqrt(pull);
			coil.uniforms.uRadius.value = 0.28 / pull ** 0.22;
		});
		return true;
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
		this.coils.forEach((coil) => coil.dispose());
	}
}
