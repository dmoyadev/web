import * as THREE from 'three';
import { ratio } from '../../motion/feel';
import { Coil, POINTS, resample, SLIDES } from '../../three/coil';
import { glyphs, toVectors } from '../../three/glyphs';

/**
 * A letter made with one spring. Each control point is tied to its place in the glyph and to its
 * neighbours, so a tug on one side travels to the other.
 */
export class Letter {
	readonly coil: Coil;
	/** Rest position of each point, and how far it is from there. */
	private readonly rest = Array.from({ length: POINTS }, () => new THREE.Vector3());
	private readonly glyph = Array.from({ length: POINTS }, () => new THREE.Vector3());
	private readonly bundle = Array.from({ length: POINTS }, () => new THREE.Vector3());
	private readonly offsets = new Float32Array(POINTS * 3);
	private readonly speeds = new Float32Array(POINTS * 3);
	private readonly slideSpeeds = new Float32Array(SLIDES);
	readonly turns: number;
	grab: { index: number; x: number; y: number } | null = null;
	drop = 0;
	dropSpeed = 0;
	state: 'waiting' | 'falling' | 'landed' | 'letter' | 'leaving' = 'waiting';
	private landedFor = 0;
	size = 1;
	left = 0;
	width: number;

	constructor(
		readonly char: string,
		color: string,
		dense = true,
	) {
		const glyph = glyphs[char]!;
		this.width = glyph.advance;
		const path = resample(toVectors(glyph.strokes[0]!, 0, 0, 1));
		let length = 0;
		path.forEach((point, i) => {
			this.glyph[i]!.copy(point);
			length += i ? point.distanceTo(path[i - 1]!) : 0;
		});
		this.turns = Math.round(length / (dense ? 0.1 : 0.128));
		this.coil = new Coil({
			turns: this.turns,
			radius: 1,
			wire: 1,
			color,
			segments: dense ? 22 : 16,
			sides: dense ? 10 : 8,
		});
		const height = Math.min(0.62, length * 0.16);
		const centre = glyph.advance / 2;
		this.bundle.forEach((point, i) => point.set(centre, (i / (POINTS - 1)) * height, 0));
		this.coil.mesh.visible = false;
	}

	/**
	 * With `keep` it springs to the new place instead of jumping. `shift` and `rise` are how much its
	 * parent has moved.
	 */
	layout(
		left: number,
		size: number,
		radius: number,
		wire: number,
		keep = false,
		shift = 0,
		rise = 0,
	) {
		if (keep) {
			for (let i = 0; i < POINTS; i++) {
				this.offsets[i * 3]! += shift;
				this.offsets[i * 3 + 1]! += rise;
			}
		}
		this.left = left;
		this.size = size;
		this.coil.uniforms.uRadius.value = radius * size;
		this.coil.uniforms.uWire.value = wire * size;
		this.pose(this.state === 'letter' ? this.glyph : this.bundle, keep);
	}

	/** Changes the rest shape. The points follow on their own. */
	private pose(shape: THREE.Vector3[], keep = true) {
		for (let i = 0; i < POINTS; i++) {
			const from = this.rest[i]!;
			const x = this.left + shape[i]!.x * this.size;
			const y = shape[i]!.y * this.size;
			if (keep) {
				this.offsets[i * 3]! += from.x - x;
				this.offsets[i * 3 + 1]! += from.y - y;
			}
			from.set(x, y, 0);
		}
	}

	fall(height: number) {
		this.state = 'falling';
		this.drop = height;
		this.dropSpeed = 0;
		this.coil.mesh.visible = true;
		this.offsets.fill(0);
		this.speeds.fill(0);
		this.pose(this.bundle, false);
	}

	hop(speed: number) {
		if (this.state === 'letter' && !this.grab) {
			this.state = 'falling';
			this.dropSpeed = speed;
			this.pose(this.bundle);
		}
	}

	/** No animation, for reduced motion and to take over from the picture. */
	settle() {
		this.state = 'letter';
		this.coil.mesh.visible = true;
		this.drop = 0;
		this.offsets.fill(0);
		this.speeds.fill(0);
		this.pose(this.glyph, false);
		this.write();
	}

	hide() {
		this.state = 'waiting';
		this.coil.mesh.visible = false;
	}

	leave() {
		if (this.state !== 'waiting') {
			this.state = 'leaving';
			this.dropSpeed = this.size * 5;
		}
	}

	/** Highest point, to sit something there. */
	get summit() {
		let best = 0;
		this.glyph.forEach((point, i) => {
			if (point.y > this.glyph[best]!.y) {
				best = i;
			}
		});
		return best;
	}

	nearest(x: number, y: number) {
		let best = 0;
		let distance = Infinity;
		for (let i = 0; i < POINTS; i++) {
			const away = Math.hypot(
				this.rest[i]!.x + this.offsets[i * 3]! - x,
				this.rest[i]!.y + this.offsets[i * 3 + 1]! - y,
			);
			if (away < distance) {
				distance = away;
				best = i;
			}
		}
		return { index: best, distance };
	}

	push(x: number, y: number, vx: number, vy: number, reach: number) {
		let touched = 0;
		for (let i = 0; i < POINTS; i++) {
			const px = this.rest[i]!.x + this.offsets[i * 3]!;
			const py = this.rest[i]!.y + this.offsets[i * 3 + 1]!;
			const away = Math.hypot(px - x, py - y);
			if (away < reach) {
				const strength = (1 - away / reach) ** 2;
				this.speeds[i * 3]! += vx * strength;
				this.speeds[i * 3 + 1]! += vy * strength;
				this.speeds[i * 3 + 2]! += Math.hypot(vx, vy) * strength * 0.5;
				touched = Math.max(touched, strength);
			}
		}
		return touched;
	}

	/** A pulse along the wire from `at` (0..1). */
	pluck(at: number, power: number) {
		for (let i = 0; i < SLIDES; i++) {
			const away = i / (SLIDES - 1) - at;
			this.slideSpeeds[i]! += power * away * Math.exp(-((away / 0.13) ** 2)) * 26;
		}
	}

	shake(x: number, y: number) {
		for (let i = 0; i < POINTS; i++) {
			const strength = 0.5 + 0.5 * Math.sin((i / (POINTS - 1)) * Math.PI);
			this.speeds[i * 3]! += x * strength;
			this.speeds[i * 3 + 1]! += y * strength;
		}
	}

	step(dt: number) {
		if (this.state === 'waiting') {
			return false;
		}
		let landed = false;
		if (this.state === 'falling') {
			this.dropSpeed -= 5200 * dt;
			this.drop += this.dropSpeed * dt;
			if (this.drop <= 0) {
				this.drop = 0;
				this.state = 'landed';
				this.landedFor = 0;
				landed = true;
				for (let i = 0; i < POINTS; i++) {
					this.speeds[i * 3 + 1]! += this.dropSpeed * 0.55 * (i / (POINTS - 1));
				}
			}
		} else if (this.state === 'leaving') {
			this.dropSpeed -= 4200 * dt;
			this.drop += this.dropSpeed * dt;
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
		const stiffness = 105 * ratio.stiffness;
		const damping = 5.2 * ratio.damping;
		const mass = ratio.mass;
		const link = 900 * Math.sqrt(ratio.stiffness);
		const slices = Math.max(1, Math.ceil(dt / 0.0035));
		const slice = dt / slices;
		const {
			offsets,
			speeds,
			rest,
			grab,
		} = this;
		for (let pass = 0; pass < slices; pass++) {
			for (let i = 0; i < POINTS; i++) {
				for (let axis = 0; axis < 3; axis++) {
					const at = i * 3 + axis;
					const before = i > 0 ? offsets[at - 3]! : offsets[at]!;
					const after = i < POINTS - 1 ? offsets[at + 3]! : offsets[at]!;
					let force =
						-stiffness * offsets[at]! -
						damping * speeds[at]! +
						link * (before + after - 2 * offsets[at]!);
					if (grab && axis < 2) {
						const near = Math.abs(i - grab.index);
						if (near < 2) {
							const goal = axis === 0
								? grab.x - rest[grab.index]!.x
								: grab.y - rest[grab.index]!.y;
							force += (near ? 900 : 4200) * (goal - offsets[at]!) - 46 * speeds[at]!;
						}
					}
					speeds[at]! += (force / mass) * slice;
				}
			}
			for (let at = 0; at < offsets.length; at++) {
				offsets[at]! += speeds[at]! * slice;
			}
		}
		/* Slinky wave: a string of masses along the wire, fixed at both ends */
		const slide = this.coil.slide;
		const slideSpeeds = this.slideSpeeds;
		const steps = Math.max(1, Math.ceil(dt / 0.004));
		const hs = dt / steps;
		for (let pass = 0; pass < steps; pass++) {
			for (let i = 1; i < SLIDES - 1; i++) {
				slideSpeeds[i]! +=
					(5200 * (slide[i - 1]! + slide[i + 1]! - 2 * slide[i]!) -
						14 * slide[i]! -
						3.4 * slideSpeeds[i]!) *
						hs;
			}
			for (let i = 1; i < SLIDES - 1; i++) {
				slide[i] = Math.max(-0.12, Math.min(0.12, slide[i]! + slideSpeeds[i]! * hs));
			}
		}
		this.write();
		return landed;
	}

	private write() {
		const {
			offsets,
			rest,
			coil,
			drop,
		} = this;
		for (let i = 0; i < POINTS; i++) {
			coil.points[i]!.set(
				rest[i]!.x + offsets[i * 3]!,
				rest[i]!.y + offsets[i * 3 + 1]! + drop,
				offsets[i * 3 + 2]!,
			);
		}
	}

	/** Current stretch, in x-heights. */
	get strain() {
		let most = 0;
		for (let i = 0; i < POINTS; i++) {
			most = Math.max(most, Math.hypot(this.offsets[i * 3]!, this.offsets[i * 3 + 1]!));
		}
		return most / this.size;
	}
}
