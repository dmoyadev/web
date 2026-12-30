import { ratio } from '../../motion/feel';
import { Spring } from '../../motion/spring';
import { Coil, POINTS } from '../../three/coil';

/** Loose springs around the name, like in the header of github.com/dmoyadev. */
export interface BitSpec {
	/** As a fraction of the width of the section and of the height down to the bottom of the name. */
	x: number;
	y: number;
	angle: number;
	turns: number;
	size: number;
	color: string;
	/** Negative is behind the page, positive in front. Also the parallax. */
	depth: number;
}

const YELLOW = '#fff05e';
const PINK = '#ff5ed6';
const GREEN = '#7bff5e';
const BLUE = '#5ebaff';

const wide: BitSpec[] = [
	{
		x: 0.052,
		y: 0.335,
		angle: 24,
		turns: 5,
		size: 1.1,
		color: BLUE,
		depth: 0.05,
	},
	{
		x: 0.135,
		y: 0.603,
		angle: -52,
		turns: 4,
		size: 0.8,
		color: PINK,
		depth: -0.04,
	},
	{
		x: 0.05,
		y: 0.8,
		angle: 78,
		turns: 6,
		size: 1,
		color: GREEN,
		depth: 0.03,
	},
	{
		x: 0.165,
		y: 0.235,
		angle: -14,
		turns: 4,
		size: 0.7,
		color: YELLOW,
		depth: -0.05,
	},
	{
		x: 0.2,
		y: 0.86,
		angle: -38,
		turns: 5,
		size: 0.95,
		color: YELLOW,
		depth: 0.04,
	},
	{
		x: 0.272,
		y: 0.193,
		angle: 62,
		turns: 5,
		size: 0.75,
		color: GREEN,
		depth: -0.04,
	},
	{
		x: 0.42,
		y: 0.268,
		angle: -28,
		turns: 5,
		size: 0.95,
		color: BLUE,
		depth: 0.04,
	},
	{
		x: 0.53,
		y: 0.3,
		angle: 40,
		turns: 4,
		size: 0.72,
		color: YELLOW,
		depth: -0.05,
	},
	{
		x: 0.955,
		y: 0.402,
		angle: -30,
		turns: 5,
		size: 1.15,
		color: YELLOW,
		depth: 0.05,
	},
	{
		x: 0.86,
		y: 0.66,
		angle: 48,
		turns: 4,
		size: 0.8,
		color: GREEN,
		depth: -0.05,
	},
	{
		x: 0.965,
		y: 0.8,
		angle: 8,
		turns: 6,
		size: 1.05,
		color: PINK,
		depth: 0.03,
	},
	{
		x: 0.862,
		y: 0.251,
		angle: 84,
		turns: 4,
		size: 0.7,
		color: PINK,
		depth: -0.05,
	},
	{
		x: 0.8,
		y: 0.9,
		angle: 64,
		turns: 5,
		size: 0.9,
		color: BLUE,
		depth: 0.04,
	},
];

const tall: BitSpec[] = [
	{
		x: 0.1,
		y: 0.302,
		angle: 28,
		turns: 5,
		size: 1.05,
		color: BLUE,
		depth: 0.04,
	},
	{
		x: 0.3,
		y: 0.231,
		angle: -58,
		turns: 4,
		size: 0.85,
		color: GREEN,
		depth: -0.04,
	},
	{
		x: 0.93,
		y: 0.3,
		angle: -26,
		turns: 5,
		size: 1,
		color: YELLOW,
		depth: 0.04,
	},
	{
		x: 0.42,
		y: 0.42,
		angle: 74,
		turns: 4,
		size: 0.8,
		color: PINK,
		depth: -0.04,
	},
	{
		x: 0.52,
		y: 0.201,
		angle: -48,
		turns: 5,
		size: 0.85,
		color: YELLOW,
		depth: 0.05,
	},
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
	private readonly radius: number;
	/** Half its size, at any angle. */
	readonly reach: number;
	/** It doesn't fit on this screen. */
	homeless = false;
	/** Hidden for a while to make room. */
	shy = false;
	private out = false;

	constructor(
		readonly spec: BitSpec,
		readonly zoom: number,
	) {
		const size = spec.size * zoom;
		const radius = 19 * size;
		this.radius = radius;
		const wire = 5 * size;
		const length = spec.turns * 13.5 * size;
		this.coil = new Coil({
			turns: spec.turns,
			radius,
			wire,
			color: spec.color,
			segments: 26,
			sides: 10,
		});
		for (let i = 0; i < POINTS; i++) {
			this.coil.points[i]!.set(0, (i / (POINTS - 1) - 0.5) * length, 0);
		}
		this.coil.mesh.visible = false;
		this.reach = Math.max(radius, Math.hypot(radius * 0.6, length * 0.5)) + wire + 4;
		this.turn = new Spring((spec.angle * Math.PI) / 180, { stiffness: 50, damping: 5 });
	}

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
		return (
			!this.homeless &&
			Math.hypot(x - this.screenX, y - this.screenY) < 34 * this.spec.size * this.zoom + 14
		);
	}

	touches(box: {
		x: number;
		y: number;
		width: number;
		height: number;
	}) {
		const near = this.reach + (this.shy ? 14 : 4);
		return (
			this.screenX > box.x - near &&
			this.screenX < box.x + box.width + near &&
			this.screenY > box.y - near &&
			this.screenY < box.y + box.height + near
		);
	}

	jump() {
		this.length.velocity -= 14;
		this.py.velocity -= 620 * this.zoom;
		this.px.velocity += (Math.random() - 0.5) * 420 * this.zoom;
		this.turn.velocity += (Math.random() < 0.5
			? -1
			: 1) * 9;
	}

	shake(power: number) {
		this.length.velocity -= 5 * power;
		this.py.velocity -= 190 * power * this.zoom;
		this.turn.velocity += (Math.random() - 0.5) * 6 * power;
	}

	push(x: number, y: number, vx: number, vy: number) {
		const dx = this.screenX - x;
		const dy = this.screenY - y;
		const distance = Math.hypot(dx, dy);
		const reach = 90 * this.zoom + 30;
		if (distance < reach) {
			const strength = (1 - distance / reach) ** 2;
			this.px.velocity += (vx * 0.22 + (dx / (distance || 1)) * 90) * strength;
			this.py.velocity += (vy * 0.22 + (dy / (distance || 1)) * 90) * strength;
			this.turn.velocity += ((dx * vy - dy * vx) / (distance * 900 + 1)) * strength * 1.6;
			this.length.velocity -= strength * 1.2;
		}
	}

	step(dt: number, time: number, scroll: number, width: number, height: number, calm: boolean) {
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
		const {
			px,
			py,
			turn,
			length,
			scale,
			spec,
			phase,
		} = this;
		px.step(dt);
		py.step(dt);
		turn.step(dt);
		length.step(dt);
		scale.step(dt);
		const float = calm ? 0 : 1;
		this.screenX = this.homeX + px.value + Math.sin(time * 0.5 + phase) * 4 * float;
		this.screenY =
			this.homeY +
			py.value +
			Math.sin(time * 0.72 + phase * 1.7) * 6 * float -
			scroll * (1 + spec.depth);
		const mesh = this.coil.mesh;
		const size = Math.max(0, scale.value);
		mesh.visible =
			!this.homeless && size > 0.01 && this.screenY > -120 && this.screenY < height + 120;
		mesh.position.set(this.screenX - width / 2, height / 2 - this.screenY, spec.depth * 160);
		mesh.rotation.set(
			Math.sin(time * 0.6 + phase) * 0.35 * float + 0.2,
			Math.cos(time * 0.45 + phase) * 0.4 * float,
			turn.value + Math.sin(time * 0.38 + phase) * 0.12 * float,
		);
		const stretch = Math.max(
			0.45,
			length.value * (1 + 0.05 * Math.sin(time * 1.3 + phase) * float * ratio.mass),
		);
		mesh.scale.set(size, size * stretch, size);
		this.coil.uniforms.uRadius.value = this.radius * (1 - (stretch - 1) * 0.18);
	}
}
