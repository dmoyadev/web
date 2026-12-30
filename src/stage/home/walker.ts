import * as THREE from 'three';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { bend, Coil } from '../../three/coil';

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const ease = (amount: number) => amount * amount * (3 - 2 * amount);

/** Middle of a step, in page pixels. */
export interface Tread {
	x: number;
	y: number;
}

/** The slinky on the stairs. It follows the scroll, down and back up. */
export class Walker {
	readonly coil = new Coil({
		turns: 10,
		radius: 30,
		wire: 3,
		color: '#ff5ed6',
		segments: 30,
		sides: 9,
	});
	private treads: Tread[] = [];
	private at = 0;
	private wanted = 0;
	private flip: {
		from: number;
		to: number;
		progress: number;
		length: number;
	} | null = null;
	private forced: { to: number; time: number } | null = null;
	private radius = 30;
	private readonly sway = new Spring(0, { stiffness: 120, damping: 5 });
	private readonly squash = new Spring(1, { stiffness: 260, damping: 9 });
	private readonly start = new THREE.Vector3();
	private readonly startHandle = new THREE.Vector3();
	private readonly endHandle = new THREE.Vector3();
	private readonly end = new THREE.Vector3();
	/** In page pixels. */
	readonly place = { x: 0, y: 0, radius: 30 };

	constructor() {
		this.coil.mesh.visible = false;
	}

	layout(treads: Tread[], room: number) {
		this.treads = treads;
		this.radius = Math.max(9, Math.min(34, room * 0.36));
		this.coil.uniforms.uRadius.value = this.radius;
		this.coil.uniforms.uWire.value = this.radius * 0.1;
		this.at = Math.min(this.at, treads.length - 1);
		this.place.radius = this.radius;
	}

	get span() {
		const first = this.treads[0];
		const last = this.treads[this.treads.length - 1];
		return first && last
			? {
				top: first.y - this.radius * 5,
				bottom: last.y + this.radius,
			}
			: null;
	}

	push() {
		const last = this.treads.length - 1;
		this.forced = {
			to: this.wanted >= last ? 0 : last,
			time: 3.4,
		};
		this.squash.velocity -= 7;
		this.sway.velocity += 5;
		sound.boing(0.3, 260);
	}

	step(dt: number, reading: number, calm: boolean) {
		const { treads } = this;
		if (!treads.length) {
			return;
		}
		this.wanted = 0;
		treads.forEach((tread, i) => {
			if (tread.y < reading) {
				this.wanted = i;
			}
		});
		if (this.forced && (this.forced.time -= dt) < 0) {
			this.forced = null;
		}
		const goal = this.forced?.to ?? this.wanted;
		if (calm) {
			this.at = goal;
			this.flip = null;
		} else if (!this.flip && goal !== this.at) {
			const down = goal > this.at;
			const far = Math.abs(goal - this.at);
			this.flip = {
				from: this.at,
				to: this.at + (down ? 1 : -1),
				progress: 0,
				length: (down ? 0.6 : 0.78) / (far > 2
					? 1.9
					: far > 1
						? 1.35
						: 1),
			};
		}
		if (this.flip) {
			this.flip.progress += dt / this.flip.length;
			if (this.flip.progress >= 1) {
				this.at = this.flip.to;
				if (this.forced) {
					sound.slinky(this.at);
				}
				this.flip = null;
				this.squash.velocity -= 3.4;
				this.sway.velocity += (Math.random() - 0.5) * 4;
			}
		}
		this.sway.target = calm ? 0 : this.sway.target;
		this.sway.step(dt);
		this.squash.step(dt);
		this.pose();
	}

	/** y goes up here, and gets flipped at the end. */
	private pose() {
		const {
			start,
			startHandle,
			endHandle,
			end,
			radius,
			coil,
		} = this;
		const height = radius * 2.15;
		const up = (i: number) => ({ x: this.treads[i]!.x, y: -this.treads[i]!.y });
		if (!this.flip) {
			const foot = up(this.at);
			const tall = height * Math.max(0.55, this.squash.value);
			const lean = this.sway.value * radius * 0.22;
			start.set(foot.x, foot.y + radius * 0.1, 0);
			startHandle.set(foot.x, foot.y + tall * 0.4, 0);
			endHandle.set(foot.x + lean * 0.5, foot.y + tall * 0.7, 0);
			end.set(foot.x + lean, foot.y + tall, 0);
			bend(coil.points, start, startHandle, endHandle, end);
			this.place.x = foot.x;
			this.place.y = -(foot.y + tall / 2);
			return;
		}
		const { from, to, progress } = this.flip;
		const here = up(from);
		const there = up(to);
		const left = there.x < here.x ? 1 : -1;
		const lift = radius * 1.9 + Math.max(0, there.y - here.y) * 0.25;
		const far = Math.hypot(there.x - here.x, there.y - here.y);
		if (progress < 0.5) {
			/* The top end goes first, over and onto the next step */
			const amount = ease(progress * 2);
			const angle = Math.PI / 2 + Math.PI * amount * left;
			const x = mix(here.x, there.x, amount);
			const y = mix(here.y + height, there.y, amount ** 1.7) + Math.sin(Math.PI * amount) * lift;
			const reach = mix(height * 0.34, far * 0.42 + radius, amount);
			start.set(here.x, here.y + radius * 0.1, 0);
			startHandle.set(here.x, here.y + reach, 0);
			end.set(x, y, 0);
			endHandle.set(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach, 0);
		} else {
			/* Then the other one catches up */
			const amount = ease((progress - 0.5) * 2);
			const angle = -Math.PI / 2 + Math.PI * amount * left;
			const x = mix(here.x, there.x, amount);
			const y =
				mix(here.y, there.y + height, amount ** 1.35) + Math.sin(Math.PI * amount) * lift * 1.1;
			const reach = mix(far * 0.42 + radius, height * 0.34, amount);
			start.set(x, y, 0);
			startHandle.set(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach, 0);
			end.set(there.x, there.y + radius * 0.1, 0);
			endHandle.set(there.x, there.y + reach, 0);
		}
		bend(coil.points, start, startHandle, endHandle, end);
		this.place.x = (start.x + end.x) / 2;
		this.place.y = -((start.y + end.y) / 2 + height * 0.4);
	}
}
