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

	constructor(
		public value: number,
		public config: SpringConfig,
	) {
		this.target = value;
	}

	step(dt: number) {
		const { stiffness, damping, mass = 1, own } = this.config;
		const pull = own ? stiffness : stiffness * ratio.stiffness;
		const friction = own ? damping : damping * ratio.damping;
		const weight = own ? mass : mass * ratio.mass;
		const slices = Math.max(1, Math.ceil(dt / 0.005));
		const slice = dt / slices;
		for (let i = 0; i < slices; i++) {
			const force = pull * (this.target - this.value) - friction * this.velocity;
			this.velocity += (force / weight) * slice;
			this.value += this.velocity * slice;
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
