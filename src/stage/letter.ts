import * as THREE from 'three';
import { Coil, POINTS, SLIDES, resample } from '../three/coil';
import { glyphs, toVectors } from '../three/glyphs';
import { ratio } from '../motion/feel';

/**
 * A letter made with one spring. Every control point hangs from its place in the glyph with a spring of its own and
 * pulls from its neighbours, so a tug on one side travels to the other.
 */
export class Letter {
	readonly coil: Coil;
	/** Where each point wants to be, and how far it is from there. */
	private readonly rest = Array.from({ length: POINTS }, () => new THREE.Vector3());
	private readonly glyph = Array.from({ length: POINTS }, () => new THREE.Vector3());
	private readonly bundle = Array.from({ length: POINTS }, () => new THREE.Vector3());
	private readonly u = new Float32Array(POINTS * 3);
	private readonly v = new Float32Array(POINTS * 3);
	private readonly slideV = new Float32Array(SLIDES);
	readonly turns: number;
	grab: { index: number; x: number; y: number } | null = null;
	drop = 0;
	dropV = 0;
	state: 'waiting' | 'falling' | 'landed' | 'letter' | 'leaving' = 'waiting';
	private landedFor = 0;
	size = 1;
	left = 0;
	width: number;

	constructor(readonly char: string, color: string, dense = true) {
		const g = glyphs[char]!;
		this.width = g.advance;
		const path = resample(toVectors(g.strokes[0]!, 0, 0, 1));
		let length = 0;
		path.forEach((p, i) => {
			this.glyph[i]!.copy(p);
			length += i ? p.distanceTo(path[i - 1]!) : 0;
		});
		this.turns = Math.round(length / (dense ? 0.1 : 0.128));
		this.coil = new Coil({ turns: this.turns, radius: 1, wire: 1, color, segments: dense ? 22 : 16, sides: dense ? 10 : 8 });
		const height = Math.min(0.62, length * 0.16);
		const centre = g.advance / 2;
		this.bundle.forEach((p, i) => p.set(centre, (i / (POINTS - 1)) * height, 0));
		this.coil.mesh.visible = false;
	}

	/** With `keep`, the letter springs to its new place instead of jumping. `shift` and `rise` are how much its parent has moved. */
	layout(left: number, size: number, radius: number, wire: number, keep = false, shift = 0, rise = 0) {
		if (keep) {
			for (let i = 0; i < POINTS; i++) {
				this.u[i * 3]! += shift;
				this.u[i * 3 + 1]! += rise;
			}
		}
		this.left = left;
		this.size = size;
		this.coil.uniforms.uRadius.value = radius * size;
		this.coil.uniforms.uWire.value = wire * size;
		this.pose(this.state === 'letter' ? this.glyph : this.bundle, keep);
	}

	/** Changes the shape it is pulled to. The points stay where they are, and the springs do the rest. */
	private pose(shape: THREE.Vector3[], keep = true) {
		for (let i = 0; i < POINTS; i++) {
			const from = this.rest[i]!;
			const x = this.left + shape[i]!.x * this.size;
			const y = shape[i]!.y * this.size;
			if (keep) {
				this.u[i * 3]! += from.x - x;
				this.u[i * 3 + 1]! += from.y - y;
			}
			from.set(x, y, 0);
		}
	}

	/** Falls from above, squashes against the floor and unfolds into a letter. */
	fall(height: number) {
		this.state = 'falling';
		this.drop = height;
		this.dropV = 0;
		this.coil.mesh.visible = true;
		this.u.fill(0);
		this.v.fill(0);
		this.pose(this.bundle, false);
	}

	/** Jumps from where it is, curls up in the air and unfolds again when it lands. */
	hop(speed: number) {
		if (this.state === 'letter' && !this.grab) {
			this.state = 'falling';
			this.dropV = speed;
			this.pose(this.bundle);
		}
	}

	/** Straight to its place: for people who asked for less motion, and to take over from its picture. */
	settle() {
		this.state = 'letter';
		this.coil.mesh.visible = true;
		this.drop = 0;
		this.u.fill(0);
		this.v.fill(0);
		this.pose(this.glyph, false);
		this.write();
	}

	hide() {
		this.state = 'waiting';
		this.coil.mesh.visible = false;
	}

	/** A hop, and down through the floor. */
	leave() {
		if (this.state !== 'waiting') {
			this.state = 'leaving';
			this.dropV = this.size * 5;
		}
	}

	/** Which of its points is the highest, to sit something there. */
	get summit() {
		let best = 0;
		this.glyph.forEach((p, i) => {
			if (p.y > this.glyph[best]!.y) {
				best = i;
			}
		});
		return best;
	}

	nearest(x: number, y: number) {
		let best = 0;
		let distance = Infinity;
		for (let i = 0; i < POINTS; i++) {
			const d = Math.hypot(this.rest[i]!.x + this.u[i * 3]! - x, this.rest[i]!.y + this.u[i * 3 + 1]! - y);
			if (d < distance) {
				distance = d;
				best = i;
			}
		}
		return { index: best, distance };
	}

	/** The pointer passes by and drags the coil with it. */
	push(x: number, y: number, vx: number, vy: number, reach: number) {
		let touched = 0;
		for (let i = 0; i < POINTS; i++) {
			const px = this.rest[i]!.x + this.u[i * 3]!;
			const py = this.rest[i]!.y + this.u[i * 3 + 1]!;
			const d = Math.hypot(px - x, py - y);
			if (d < reach) {
				const f = (1 - d / reach) ** 2;
				this.v[i * 3]! += vx * f;
				this.v[i * 3 + 1]! += vy * f;
				this.v[i * 3 + 2]! += Math.hypot(vx, vy) * f * 0.5;
				touched = Math.max(touched, f);
			}
		}
		return touched;
	}

	/** A squeeze that runs along the wire from `at` (0..1), like in a slinky. */
	pluck(at: number, power: number) {
		for (let i = 0; i < SLIDES; i++) {
			const d = i / (SLIDES - 1) - at;
			this.slideV[i]! += power * d * Math.exp(-((d / 0.13) ** 2)) * 26;
		}
	}

	shake(x: number, y: number) {
		for (let i = 0; i < POINTS; i++) {
			const f = 0.5 + 0.5 * Math.sin((i / (POINTS - 1)) * Math.PI);
			this.v[i * 3]! += x * f;
			this.v[i * 3 + 1]! += y * f;
		}
	}

	step(dt: number) {
		if (this.state === 'waiting') {
			return false;
		}
		let landed = false;
		if (this.state === 'falling') {
			this.dropV -= 5200 * dt;
			this.drop += this.dropV * dt;
			if (this.drop <= 0) {
				this.drop = 0;
				this.state = 'landed';
				this.landedFor = 0;
				landed = true;
				for (let i = 0; i < POINTS; i++) {
					this.v[i * 3 + 1]! += this.dropV * 0.55 * (i / (POINTS - 1));
				}
			}
		} else if (this.state === 'leaving') {
			this.dropV -= 4200 * dt;
			this.drop += this.dropV * dt;
			if (this.drop < -this.size * 9) {
				this.hide();
				return false;
			}
		} else if (this.state === 'landed') {
			this.landedFor += dt;
			if (this.landedFor > 0.09) {
				this.state = 'letter';
				this.pose(this.glyph);
			}
		}
		const k = 105 * ratio.k;
		const c = 5.2 * ratio.c;
		const m = ratio.m;
		const link = 900 * Math.sqrt(ratio.k);
		const slices = Math.max(1, Math.ceil(dt / 0.0035));
		const h = dt / slices;
		const { u, v, rest, grab } = this;
		for (let s = 0; s < slices; s++) {
			for (let i = 0; i < POINTS; i++) {
				for (let axis = 0; axis < 3; axis++) {
					const j = i * 3 + axis;
					const before = i > 0 ? u[j - 3]! : u[j]!;
					const after = i < POINTS - 1 ? u[j + 3]! : u[j]!;
					let f = -k * u[j]! - c * v[j]! + link * (before + after - 2 * u[j]!);
					if (grab && axis < 2) {
						const near = Math.abs(i - grab.index);
						if (near < 2) {
							const goal = (axis === 0 ? grab.x - rest[grab.index]!.x : grab.y - rest[grab.index]!.y);
							f += (near ? 900 : 4200) * (goal - u[j]!) - 46 * v[j]!;
						}
					}
					v[j]! += (f / m) * h;
				}
			}
			for (let j = 0; j < u.length; j++) {
				u[j]! += v[j]! * h;
			}
		}
		/* The slinky wave: a string of masses along the wire, fixed at both ends */
		const slide = this.coil.slide;
		const w = this.slideV;
		const steps = Math.max(1, Math.ceil(dt / 0.004));
		const hs = dt / steps;
		for (let s = 0; s < steps; s++) {
			for (let i = 1; i < SLIDES - 1; i++) {
				w[i]! += (5200 * (slide[i - 1]! + slide[i + 1]! - 2 * slide[i]!) - 14 * slide[i]! - 3.4 * w[i]!) * hs;
			}
			for (let i = 1; i < SLIDES - 1; i++) {
				slide[i] = Math.max(-0.12, Math.min(0.12, slide[i]! + w[i]! * hs));
			}
		}
		this.write();
		return landed;
	}

	private write() {
		const { u, rest, coil, drop } = this;
		for (let i = 0; i < POINTS; i++) {
			coil.points[i]!.set(rest[i]!.x + u[i * 3]!, rest[i]!.y + u[i * 3 + 1]! + drop, u[i * 3 + 2]!);
		}
	}

	/** How stretched it is right now, in x-heights. */
	get strain() {
		let most = 0;
		for (let i = 0; i < POINTS; i++) {
			most = Math.max(most, Math.hypot(this.u[i * 3]!, this.u[i * 3 + 1]!));
		}
		return most / this.size;
	}
}
