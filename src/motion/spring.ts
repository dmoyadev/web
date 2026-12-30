import { ratio } from './feel';

export interface SpringConfig {
	stiffness: number;
	damping: number;
	mass?: number;
	/** Ignores the workshop panel. */
	own?: boolean;
}

/** 1D damped spring. Long steps are cut into slices so it doesn't blow up after a slow frame. */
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
