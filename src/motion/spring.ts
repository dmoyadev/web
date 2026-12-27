import { ratio } from './feel';

export interface SpringConfig {
	stiffness: number;
	damping: number;
	mass?: number;
	/** Springs that hold the page together (scroll, eyelids) do not follow the workshop. */
	own?: boolean;
}

/** A damped spring in one dimension. Steps are cut into slices so it never explodes after a slow frame. */
export class Spring {
	velocity = 0;
	target: number;

	constructor(public value: number, public config: SpringConfig) {
		this.target = value;
	}

	step(dt: number) {
		const { stiffness, damping, mass = 1, own } = this.config;
		const k = own ? stiffness : stiffness * ratio.k;
		const c = own ? damping : damping * ratio.c;
		const m = own ? mass : mass * ratio.m;
		const slices = Math.max(1, Math.ceil(dt / 0.005));
		const h = dt / slices;
		for (let i = 0; i < slices; i++) {
			const force = k * (this.target - this.value) - c * this.velocity;
			this.velocity += (force / m) * h;
			this.value += this.velocity * h;
		}
		return this.value;
	}

	jump(value: number) {
		this.value = value;
		this.target = value;
		this.velocity = 0;
	}

	get resting() {
		return Math.abs(this.velocity) < 0.001 && Math.abs(this.target - this.value) < 0.0005;
	}
}
