import * as THREE from 'three';
import { isCalm } from '../motion/calm';
import { onFrame } from '../motion/frame';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Coil, bend } from '../three/coil';
import { type View, lamps } from './workshop';

/** Pixels in a unit, so that the coils are of the same size as in the rest of the toys. */
const UNIT = 60;
const V = THREE.Vector3;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A part of the console. The page says where it goes, and the springs move it from there. In pixels and degrees. */
class Part {
	readonly x = new Spring(0, { stiffness: 120, damping: 7 });
	readonly y = new Spring(0, { stiffness: 120, damping: 7 });
	readonly turn = new Spring(0, { stiffness: 100, damping: 6 });
	/** Its middle and its size, as the page has them. */
	readonly box = { x: 0, y: 0, w: 1, h: 1 };

	constructor(readonly el: HTMLElement) {}

	measure() {
		const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = this.el;
		Object.assign(this.box, { x: x + w / 2, y: y + h / 2, w, h });
	}

	step(dt: number) {
		this.x.step(dt);
		this.y.step(dt);
		this.turn.step(dt);
	}

	/** One of its points on the screen, measured from its middle. */
	at(dx: number, dy: number) {
		const a = (this.turn.value * Math.PI) / 180;
		return { x: this.box.x + this.x.value + dx * Math.cos(a) - dy * Math.sin(a), y: this.box.y + this.y.value + dx * Math.sin(a) + dy * Math.cos(a) };
	}

	paint(sway = 0, lean = 0) {
		this.el.style.transform = `translate(${this.x.value.toFixed(2)}px, ${(this.y.value + sway).toFixed(2)}px) rotate(${(this.turn.value + lean).toFixed(3)}deg)`;
	}
}

export type Place = 'away' | 'over' | 'in' | 'hand';
const COLORS = ['#ff5ed6', '#fff05e', '#5ebaff', '#7bff5e'];

/** The console: a screen and two grips that hang from it on springs, and a cartridge that goes in and out. */
export class Rig implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(20, 1, 1, 400);
	readonly limit = 1_600_000;
	private readonly unit: Part;
	private readonly grips: [Part, Part];
	private readonly coils: Coil[];
	private readonly cart = { x: new Spring(0, { stiffness: 150, damping: 17 }), y: new Spring(0, { stiffness: 150, damping: 17 }), s: new Spring(1, { stiffness: 150, damping: 15 }) };
	private place: Place = 'away';
	private W = 1;
	private H = 1;
	/** How big the cartridge is in the hand, in pixels, and how much smaller in its slot. */
	private size = 1;
	private small = 1;
	private time = 0;
	private held: { part: Part; id: number; x: number; y: number } | null = null;
	private readonly cleanups: (() => void)[] = [];

	constructor(readonly canvas: HTMLCanvasElement, private readonly root: HTMLElement, parts: { unit: HTMLElement; left: HTMLElement; right: HTMLElement }, private readonly cartridge: HTMLElement) {
		this.unit = new Part(parts.unit);
		this.grips = [new Part(parts.left), new Part(parts.right)];
		this.coils = COLORS.map(color => new Coil({ turns: 5, radius: 0.27, wire: 0.085, color, segments: 26, sides: 11 }));
		this.scene.add(...this.coils.map(c => c.mesh));
		lamps(this.scene, 1);
		this.measure();
		this.listen();
		this.cleanups.push(onFrame((dt, time) => this.step(dt, time)));
	}

	measure() {
		this.W = this.root.clientWidth;
		this.H = this.root.clientHeight;
		for (const part of [this.unit, ...this.grips]) {
			part.measure();
		}
		/* In its square there is some air around the cartridge: it takes 63 parts of 100 across and 71 down */
		const wide = clamp(this.unit.box.w * 0.3, 92, 230);
		this.size = Math.round(Math.min(this.W * 1.05, this.H * 0.86, 620));
		this.small = wide / 0.627 / this.size;
		this.cartridge.style.width = this.cartridge.style.height = `${this.size}px`;
		this.put(this.place, true);
	}

	resized(w: number, h: number) {
		const far = h / UNIT / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(w / UNIT / 2, -h / UNIT / 2, far);
	}

	/** Everything comes from outside, and it takes a moment to settle. */
	arrive() {
		if (isCalm()) {
			return;
		}
		this.unit.y.jump(this.H * 0.9);
		this.unit.y.target = 0;
		this.unit.turn.jump(-7);
		this.unit.turn.target = 0;
		this.grips.forEach((grip, i) => {
			const side = i ? 1 : -1;
			grip.x.jump(side * this.W * 0.3);
			grip.y.jump(this.H);
			grip.turn.jump(side * 40);
			grip.x.target = grip.y.target = grip.turn.target = 0;
		});
	}

	/** Moves the cartridge. In the hand it goes in front of everything; in its slot, behind the screen. */
	put(place: Place, now = false) {
		const { unit, cart, size, small, H, W } = this;
		this.place = place;
		const tall = size * small * 0.7135;
		const top = unit.box.y - unit.box.h / 2;
		const [x, y, s] = {
			away: [unit.box.x, -size, small],
			over: [unit.box.x, top - tall / 2 - 12, small],
			in: [unit.box.x, top + tall * 0.1, small],
			hand: [W / 2, H / 2, 1],
		}[place] as [number, number, number];
		cart.x.target = x;
		cart.y.target = y;
		cart.s.target = s;
		cart.y.config.stiffness = place === 'in' ? 420 : 150;
		cart.y.config.damping = place === 'in' ? 30 : 17;
		this.cartridge.classList.toggle('is-front', place === 'hand');
		if (now || isCalm()) {
			cart.x.jump(x);
			cart.y.jump(y);
			cart.s.jump(s);
		}
	}

	/** Something has just hit the console. */
	knock(power = 1) {
		if (!isCalm()) {
			this.unit.y.velocity += 420 * power;
			this.grips.forEach((grip, i) => {
				grip.y.velocity += 260 * power;
				grip.turn.velocity += (i ? 1 : -1) * 90 * power;
			});
		}
	}

	/** A thumb on one of the grips: -1 is the one on the left. */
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
		const down = (e: PointerEvent) => {
			const on = e.target as Element;
			const part = [this.unit, ...this.grips].find(p => p.el.contains(on));
			if (!part || this.held || on.closest('button, a, .console__glass')) {
				return;
			}
			this.held = { part, id: e.pointerId, x: e.clientX, y: e.clientY };
			this.root.setPointerCapture(e.pointerId);
			sound.press();
		};
		const move = (e: PointerEvent) => {
			if (this.held?.id !== e.pointerId) {
				return;
			}
			const { part, x, y } = this.held;
			/* The further it goes, the harder it pulls */
			const reach = part === this.unit ? 60 : 130;
			const pull = (d: number) => reach * Math.tanh((d * 0.8) / reach);
			part.x.target = pull(e.clientX - x);
			part.y.target = pull(e.clientY - y);
			part.turn.target = part === this.unit ? 0 : pull(e.clientX - x) * 0.08;
		};
		const up = (e: PointerEvent) => {
			if (this.held?.id !== e.pointerId) {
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
		const pairs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]] as const;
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
			grip.paint(Math.sin(time * 1.3 + i * 1.9) * 4 * idle, Math.sin(time * 0.9 + i * 2.6) * 0.9 * idle);
		});
		for (const s of [cart.x, cart.y, cart.s]) {
			s.step(dt);
		}
		const inside = this.place === 'in' || this.place === 'over';
		this.cartridge.style.transform = `translate(${(cart.x.value - this.size / 2 + (inside ? unit.x.value : 0)).toFixed(2)}px, ${(cart.y.value - this.size / 2 + (this.place === 'in' ? unit.y.value : 0)).toFixed(2)}px) rotate(${(inside ? unit.turn.value : 0).toFixed(3)}deg) scale(${cart.s.value.toFixed(4)})`;
	}

	update() {
		const { unit, grips, coils, time } = this;
		const idle = isCalm() ? 0 : 1;
		const under = grips[0].box.y > unit.box.y + unit.box.h / 2;
		const [a, b, c, d] = [new V(), new V(), new V(), new V()];
		const world = (v: THREE.Vector3, p: { x: number; y: number }, z = 0) => v.set(p.x / UNIT, -p.y / UNIT, z);
		coils.forEach((coil, i) => {
			const side = i < 2 ? -1 : 1;
			const grip = grips[i < 2 ? 0 : 1];
			const k = i % 2 ? 1 : -1;
			const sway = Math.sin(time * 1.3 + (i < 2 ? 0 : 1.9)) * 4 * idle;
			/* From one edge to the other, and a bit further in on both sides so that nobody sees the ends */
			const from = under ? unit.at(side * unit.box.w * 0.25 + k * grip.box.w * 0.24, unit.box.h / 2 - 16) : unit.at(side * (unit.box.w / 2 - 14), k * unit.box.h * 0.24);
			const to = under ? grip.at(k * grip.box.w * 0.24, -grip.box.h / 2 + 16) : grip.at(-side * (grip.box.w / 2 - 14), k * grip.box.h * 0.27);
			to.y += sway;
			world(a, from, -0.4);
			world(d, to, -0.4);
			const reach = Math.max(0.3, a.distanceTo(d) * 0.36);
			b.copy(a);
			c.copy(d);
			if (under) {
				b.y -= reach;
				c.y += reach;
			} else {
				b.x += side * reach;
				c.x -= side * reach;
			}
			const long = bend(coil.points, a, b, c, d);
			/* The same wire for more length: when it is pulled it gets thinner */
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
		this.coils.forEach(c => c.dispose());
	}
}
