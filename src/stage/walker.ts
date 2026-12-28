import * as THREE from 'three';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Coil, bend } from '../three/coil';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Where it can stand: the middle of each tread, in pixels of the page. */
export interface Tread {
	x: number;
	y: number;
}

/**
 * The spring that goes down the stairs, one end after the other, as they do. It follows whoever is reading: down when
 * the page goes down and, with a bit more effort, back up.
 */
export class Walker {
	readonly coil = new Coil({ turns: 10, radius: 30, wire: 3, color: '#ff5ed6', segments: 30, sides: 9 });
	private treads: Tread[] = [];
	private at = 0;
	private wanted = 0;
	private flip: { from: number; to: number; t: number; length: number } | null = null;
	private forced: { to: number; time: number } | null = null;
	private radius = 30;
	private readonly sway = new Spring(0, { stiffness: 120, damping: 5 });
	private readonly squash = new Spring(1, { stiffness: 260, damping: 9 });
	private readonly a = new THREE.Vector3();
	private readonly b = new THREE.Vector3();
	private readonly c = new THREE.Vector3();
	private readonly d = new THREE.Vector3();
	/** The middle of the spring, in pixels of the page. */
	readonly place = { x: 0, y: 0, r: 30 };

	constructor() {
		this.coil.mesh.visible = false;
	}

	layout(treads: Tread[], room: number) {
		this.treads = treads;
		this.radius = Math.max(9, Math.min(34, room * 0.36));
		this.coil.uniforms.uRadius.value = this.radius;
		this.coil.uniforms.uWire.value = this.radius * 0.1;
		this.at = Math.min(this.at, treads.length - 1);
		this.place.r = this.radius;
	}

	/** From the first tread to the last, and the page between the two. */
	get span() {
		const first = this.treads[0];
		const last = this.treads[this.treads.length - 1];
		return first && last ? { top: first.y - this.radius * 5, bottom: last.y + this.radius } : null;
	}

	push() {
		const last = this.treads.length - 1;
		this.forced = { to: this.wanted >= last ? 0 : last, time: 3.4 };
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
		treads.forEach((t, i) => {
			if (t.y < reading) {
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
			this.flip = { from: this.at, to: this.at + (down ? 1 : -1), t: 0, length: (down ? 0.6 : 0.78) / (far > 2 ? 1.9 : far > 1 ? 1.35 : 1) };
		}
		if (this.flip) {
			this.flip.t += dt / this.flip.length;
			if (this.flip.t >= 1) {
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

	/** Everything is worked out with y going up, and turned over at the end. */
	private pose() {
		const { a, b, c, d, radius: r, coil } = this;
		const h = r * 2.15;
		const up = (i: number) => ({ x: this.treads[i]!.x, y: -this.treads[i]!.y });
		if (!this.flip) {
			const p = up(this.at);
			const s = h * Math.max(0.55, this.squash.value);
			const lean = this.sway.value * r * 0.22;
			a.set(p.x, p.y + r * 0.1, 0);
			b.set(p.x, p.y + s * 0.4, 0);
			c.set(p.x + lean * 0.5, p.y + s * 0.7, 0);
			d.set(p.x + lean, p.y + s, 0);
			bend(coil.points, a, b, c, d);
			this.place.x = p.x;
			this.place.y = -(p.y + s / 2);
			return;
		}
		const { from, to, t } = this.flip;
		const p = up(from);
		const q = up(to);
		const left = q.x < p.x ? 1 : -1;
		const lift = r * 1.9 + Math.max(0, q.y - p.y) * 0.25;
		const far = Math.hypot(q.x - p.x, q.y - p.y);
		if (t < 0.5) {
			/* The top end goes first: over, and down onto the next tread */
			const v = ease(t * 2);
			const angle = Math.PI / 2 + Math.PI * v * left;
			const x = mix(p.x, q.x, v);
			const y = mix(p.y + h, q.y, v ** 1.7) + Math.sin(Math.PI * v) * lift;
			const reach = mix(h * 0.34, far * 0.42 + r, v);
			a.set(p.x, p.y + r * 0.1, 0);
			b.set(p.x, p.y + reach, 0);
			d.set(x, y, 0);
			c.set(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach, 0);
		} else {
			/* And then the other one, which has to catch up */
			const v = ease((t - 0.5) * 2);
			const angle = -Math.PI / 2 + Math.PI * v * left;
			const x = mix(p.x, q.x, v);
			const y = mix(p.y, q.y + h, v ** 1.35) + Math.sin(Math.PI * v) * lift * 1.1;
			const reach = mix(far * 0.42 + r, h * 0.34, v);
			a.set(x, y, 0);
			b.set(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach, 0);
			d.set(q.x, q.y + r * 0.1, 0);
			c.set(q.x, q.y + reach, 0);
		}
		bend(coil.points, a, b, c, d);
		this.place.x = (a.x + d.x) / 2;
		this.place.y = -((a.y + d.y) / 2 + h * 0.4);
	}
}
