import * as THREE from 'three';
import { isCalm } from '../../motion/calm';
import { feel } from '../../motion/feel';
import { sound } from '../../sound';
import { Coil, POINTS } from '../../three/coil';
import { toGeometry } from '../../three/mascot';
import type { Parts } from '../../three/models/toys';
import { lamps, type View } from '../workshop';

const INK = '#131415';

/** The weight in the workshop panel, which draws how it moves like a seismograph. */
export class Pendulum implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
	private readonly coil = new Coil({
		turns: 9,
		radius: 0.42,
		wire: 0.095,
		color: '#7bff5e',
		segments: 28,
		sides: 11,
	});
	private readonly ball: THREE.Mesh;
	private readonly plate: THREE.Mesh;
	private y = 0;
	private vy = 0;
	private x = 0;
	private vx = 0;
	private size = 1;
	private held: {
		x: number;
		y: number;
		id: number;
		far: number;
	} | null = null;
	private readonly trace: number[] = [];
	private clock = 0;
	private width = 1;
	private unit = 60;
	private quiet = 0;
	private readonly cleanups: (() => void)[] = [];
	line = '#7bff5e';

	constructor(
		readonly canvas: HTMLCanvasElement,
		stand: Parts,
	) {
		const shiny = new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.18,
			clearcoat: 1,
			clearcoatRoughness: 0.1,
		});
		this.ball = new THREE.Mesh(toGeometry(stand.ball!), shiny);
		this.plate = new THREE.Mesh(
			toGeometry(stand.plate!),
			new THREE.MeshPhysicalMaterial({ color: '#f6f2e7', roughness: 0.4, clearcoat: 0.4 }),
		);
		this.plate.rotation.x = Math.PI;
		this.scene.add(this.coil.mesh, this.ball, this.plate);
		lamps(this.scene, 1.2);
		const down = (event: PointerEvent) => {
			const at = this.at(event);
			if (Math.hypot(at.x - this.x, at.y - this.y) < 1.7) {
				this.held = {
					x: at.x - this.x,
					y: at.y - this.y,
					id: event.pointerId,
					far: 0,
				};
				canvas.setPointerCapture(event.pointerId);
				sound.press();
			} else {
				this.vy -= 9;
				sound.boing(0.4, 190);
			}
		};
		const move = (event: PointerEvent) => {
			if (this.held?.id === event.pointerId) {
				const at = this.at(event);
				this.x = Math.max(-1.6, Math.min(1.6, at.x - this.held.x));
				this.y = Math.max(-2.7, Math.min(1.5, at.y - this.held.y));
				this.vx = this.vy = 0;
				this.held.far = Math.max(this.held.far, Math.abs(this.y));
			}
		};
		const up = (event: PointerEvent) => {
			if (this.held?.id === event.pointerId) {
				const { far } = this.held;
				this.held = null;
				if (far > 0.25) {
					sound.boing(Math.min(1, far / 2.4), 90 + Math.sqrt(feel.stiffness / feel.mass) * 5);
				}
			}
		};
		canvas.addEventListener('pointerdown', down);
		canvas.addEventListener('pointermove', move);
		canvas.addEventListener('pointerup', up);
		canvas.addEventListener('pointercancel', up);
		this.cleanups.push(() => {
			canvas.removeEventListener('pointerdown', down);
			canvas.removeEventListener('pointermove', move);
			canvas.removeEventListener('pointerup', up);
			canvas.removeEventListener('pointercancel', up);
		});
	}

	private at(event: PointerEvent) {
		const rect = this.canvas.getBoundingClientRect();
		return {
			x: (event.clientX - rect.left - this.left) / this.unit,
			y: (rect.height * 0.5 - (event.clientY - rect.top)) / this.unit,
		};
	}

	private get left() {
		return this.width * 0.72;
	}

	resized(width: number, height: number) {
		this.width = width;
		const view = 8.2;
		this.unit = height / view;
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		/* Ball on the right, the paper runs to the left */
		this.camera.position.set(0, 0, distance);
		this.camera.setViewOffset(width, height, width / 2 - this.left, 0, width, height);
	}

	kick(power = 1) {
		this.vy -= 13 * power;
		this.quiet = 0;
	}

	update(dt: number) {
		const { stiffness, damping, mass } = feel;
		if (!this.held) {
			const slices = Math.max(1, Math.ceil(dt / 0.002));
			const slice = dt / slices;
			for (let i = 0; i < slices; i++) {
				this.vy += ((-stiffness * this.y - damping * this.vy) / mass) * slice;
				this.y += this.vy * slice;
				this.vx += ((-stiffness * 0.35 * this.x - damping * 0.6 * this.vx) / mass) * slice;
				this.x += this.vx * slice;
			}
			this.y = Math.max(-3.4, Math.min(2.2, this.y));
			this.quiet = Math.abs(this.vy) < 0.05
				? this.quiet + dt
				: 0;
			if (this.quiet > 3.4 && !isCalm()) {
				this.kick(0.75);
			}
		}
		this.clock += dt;
		while (this.clock > 1 / 90) {
			this.clock -= 1 / 90;
			this.trace.unshift(this.y);
		}
		this.trace.length = Math.min(this.trace.length, 900);
		this.size += (0.72 * Math.cbrt(mass) - this.size) * Math.min(1, dt * 9);
		const radius = this.size;
		const top = 3.7;
		const bottom = this.y + radius * 0.82;
		for (let i = 0; i < POINTS; i++) {
			const along = i / (POINTS - 1);
			this.coil.points[i]!.set(this.x * along * along, top + (bottom - top) * along, 0);
		}
		this.coil.uniforms.uWire.value = 0.05 + 0.05 * Math.sqrt(stiffness / 260);
		this.ball.position.set(this.x, this.y, 0);
		const squash = 1 + Math.max(-0.12, Math.min(0.12, -this.vy * 0.006));
		this.ball.scale.set(radius / Math.sqrt(squash), radius * squash, radius / Math.sqrt(squash));
		this.plate.position.set(0, top + 0.08, 0);
	}

	under(ctx: CanvasRenderingContext2D, width: number, height: number) {
		const ratio = width / this.width;
		const left = this.left * ratio;
		const unit = this.unit * ratio;
		const mid = height * 0.5;
		ctx.save();
		/* Paper */
		ctx.strokeStyle = 'rgba(246, 242, 231, .09)';
		ctx.lineWidth = ratio;
		const step = unit * 0.82;
		ctx.beginPath();
		for (let y = mid % step; y < height; y += step) {
			ctx.moveTo(0, y);
			ctx.lineTo(width, y);
		}
		const speed = 210 * ratio;
		const shift = isCalm()
			? 0
			: ((performance.now() / 1000) * speed) % step;
		for (let x = left - shift; x > 0; x -= step) {
			ctx.moveTo(x, 0);
			ctx.lineTo(x, height);
		}
		ctx.stroke();
		ctx.strokeStyle = 'rgba(246, 242, 231, .28)';
		ctx.setLineDash([4 * ratio, 6 * ratio]);
		ctx.beginPath();
		ctx.moveTo(0, mid);
		ctx.lineTo(width, mid);
		ctx.stroke();
		ctx.setLineDash([]);
		/* Ink */
		ctx.lineWidth = 5 * ratio;
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		const fade = ctx.createLinearGradient(0, 0, left, 0);
		fade.addColorStop(0, `${this.line}00`);
		fade.addColorStop(0.5, this.line);
		ctx.strokeStyle = fade;
		ctx.beginPath();
		for (let i = 0; i < this.trace.length; i++) {
			const x = left - (i / 90) * speed;
			const y = mid - this.trace[i]! * unit;
			if (i) {
				ctx.lineTo(x, y);
			} else {
				ctx.moveTo(x, y);
			}
			if (x < -10) {
				break;
			}
		}
		ctx.stroke();
		ctx.restore();
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
	}
}

export { INK };
