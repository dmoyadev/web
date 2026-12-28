import { Coil, POINTS } from '../three/coil';
import { Spring } from '../motion/spring';
import { ratio } from '../motion/feel';

/** The loose springs around the name, as in the header of github.com/dmoyadev. */
export interface BitSpec {
	/** Place, as a share of the width of the section and of the height down to the foot of the name. */
	x: number;
	y: number;
	angle: number;
	turns: number;
	size: number;
	color: string;
	/** Behind (negative) or in front of the page. Also how much it lags when scrolling. */
	depth: number;
}

const Y = '#fff05e';
const P = '#ff5ed6';
const G = '#7bff5e';
const B = '#5ebaff';

const wide: BitSpec[] = [
	{ x: 0.052, y: 0.335, angle: 24, turns: 5, size: 1.1, color: B, depth: 0.05 },
	{ x: 0.135, y: 0.603, angle: -52, turns: 4, size: 0.8, color: P, depth: -0.04 },
	{ x: 0.05, y: 0.8, angle: 78, turns: 6, size: 1, color: G, depth: 0.03 },
	{ x: 0.165, y: 0.235, angle: -14, turns: 4, size: 0.7, color: Y, depth: -0.05 },
	{ x: 0.2, y: 0.86, angle: -38, turns: 5, size: 0.95, color: Y, depth: 0.04 },
	{ x: 0.272, y: 0.193, angle: 62, turns: 5, size: 0.75, color: G, depth: -0.04 },
	{ x: 0.42, y: 0.268, angle: -28, turns: 5, size: 0.95, color: B, depth: 0.04 },
	{ x: 0.53, y: 0.3, angle: 40, turns: 4, size: 0.72, color: Y, depth: -0.05 },
	{ x: 0.955, y: 0.402, angle: -30, turns: 5, size: 1.15, color: Y, depth: 0.05 },
	{ x: 0.86, y: 0.66, angle: 48, turns: 4, size: 0.8, color: G, depth: -0.05 },
	{ x: 0.965, y: 0.8, angle: 8, turns: 6, size: 1.05, color: P, depth: 0.03 },
	{ x: 0.862, y: 0.251, angle: 84, turns: 4, size: 0.7, color: P, depth: -0.05 },
	{ x: 0.8, y: 0.9, angle: 64, turns: 5, size: 0.9, color: B, depth: 0.04 },
];

const tall: BitSpec[] = [
	{ x: 0.1, y: 0.302, angle: 28, turns: 5, size: 1.05, color: B, depth: 0.04 },
	{ x: 0.3, y: 0.231, angle: -58, turns: 4, size: 0.85, color: G, depth: -0.04 },
	{ x: 0.93, y: 0.3, angle: -26, turns: 5, size: 1, color: Y, depth: 0.04 },
	{ x: 0.42, y: 0.42, angle: 74, turns: 4, size: 0.8, color: P, depth: -0.04 },
	{ x: 0.52, y: 0.201, angle: -48, turns: 5, size: 0.85, color: Y, depth: 0.05 },
];

export const scatter = (isTall: boolean) => (isTall ? tall : wide);

export class Bit {
	readonly coil: Coil;
	private readonly px = new Spring(0, { stiffness: 60, damping: 5 });
	private readonly py = new Spring(0, { stiffness: 60, damping: 5 });
	private readonly turn: Spring;
	private readonly length = new Spring(1, { stiffness: 480, damping: 8 });
	private readonly scale = new Spring(0, { stiffness: 190, damping: 11 });
	private readonly phase = Math.random() * 10;
	private delay = -1;
	private screenX = 0;
	private screenY = 0;
	private homeX = 0;
	private homeY = 0;
	private readonly r: number;
	/** Half of what it takes up, whichever way it is turned. */
	readonly reach: number;
	/** There is no room for it on this screen. */
	homeless = false;
	/** Somebody needs the place for a while. */
	shy = false;
	private out = false;

	constructor(readonly spec: BitSpec, readonly zoom: number) {
		const size = spec.size * zoom;
		const radius = 19 * size;
		this.r = radius;
		const wire = 5 * size;
		const length = spec.turns * 13.5 * size;
		this.coil = new Coil({ turns: spec.turns, radius, wire, color: spec.color, segments: 26, sides: 10 });
		for (let i = 0; i < POINTS; i++) {
			this.coil.points[i]!.set(0, (i / (POINTS - 1) - 0.5) * length, 0);
		}
		this.coil.mesh.visible = false;
		this.reach = Math.max(radius, Math.hypot(radius * 0.6, length * 0.5)) + wire + 4;
		this.turn = new Spring((spec.angle * Math.PI) / 180, { stiffness: 50, damping: 5 });
	}

	/** Goes to live somewhere else. If it was already out, it springs there. */
	moveTo(x: number, y: number) {
		if (this.out) {
			this.px.value += this.homeX - x;
			this.py.value += this.homeY - y;
		}
		this.homeX = x;
		this.homeY = y;
	}

	enter(delay: number) {
		if (!this.out) {
			this.delay = delay;
		}
	}

	hit(x: number, y: number) {
		return !this.homeless && Math.hypot(x - this.screenX, y - this.screenY) < 34 * this.spec.size * this.zoom + 14;
	}

	touches(box: { x: number; y: number; w: number; h: number }) {
		const near = this.reach + (this.shy ? 14 : 4);
		return this.screenX > box.x - near && this.screenX < box.x + box.w + near && this.screenY > box.y - near && this.screenY < box.y + box.h + near;
	}

	jump() {
		this.length.velocity -= 14;
		this.py.velocity -= 620 * this.zoom;
		this.px.velocity += (Math.random() - 0.5) * 420 * this.zoom;
		this.turn.velocity += (Math.random() < 0.5 ? -1 : 1) * 9;
	}

	shake(power: number) {
		this.length.velocity -= 5 * power;
		this.py.velocity -= 190 * power * this.zoom;
		this.turn.velocity += (Math.random() - 0.5) * 6 * power;
	}

	push(x: number, y: number, vx: number, vy: number) {
		const dx = this.screenX - x;
		const dy = this.screenY - y;
		const d = Math.hypot(dx, dy);
		const reach = 90 * this.zoom + 30;
		if (d < reach) {
			const f = (1 - d / reach) ** 2;
			this.px.velocity += (vx * 0.22 + (dx / (d || 1)) * 90) * f;
			this.py.velocity += (vy * 0.22 + (dy / (d || 1)) * 90) * f;
			this.turn.velocity += ((dx * vy - dy * vx) / (d * 900 + 1)) * f * 1.6;
			this.length.velocity -= f * 1.2;
		}
	}

	step(dt: number, time: number, scroll: number, W: number, H: number, calm: boolean) {
		if (this.delay >= 0) {
			this.delay -= dt;
			if (this.delay < 0) {
				this.out = true;
			}
		}
		this.scale.target = this.out && !this.shy ? 1 : 0;
		if (calm) {
			this.scale.jump(this.scale.target);
		}
		const { px, py, turn, length, scale, spec, phase } = this;
		px.step(dt);
		py.step(dt);
		turn.step(dt);
		length.step(dt);
		scale.step(dt);
		const float = calm ? 0 : 1;
		this.screenX = this.homeX + px.value + Math.sin(time * 0.5 + phase) * 4 * float;
		this.screenY = this.homeY + py.value + Math.sin(time * 0.72 + phase * 1.7) * 6 * float - scroll * (1 + spec.depth);
		const mesh = this.coil.mesh;
		const s = Math.max(0, scale.value);
		mesh.visible = !this.homeless && s > 0.01 && this.screenY > -120 && this.screenY < H + 120;
		mesh.position.set(this.screenX - W / 2, H / 2 - this.screenY, spec.depth * 160);
		mesh.rotation.set(Math.sin(time * 0.6 + phase) * 0.35 * float + 0.2, Math.cos(time * 0.45 + phase) * 0.4 * float, turn.value + Math.sin(time * 0.38 + phase) * 0.12 * float);
		const l = Math.max(0.45, length.value * (1 + 0.05 * Math.sin(time * 1.3 + phase) * float * ratio.m));
		mesh.scale.set(s, s * l, s);
		this.coil.uniforms.uRadius.value = this.r * (1 - (l - 1) * 0.18);
	}
}
