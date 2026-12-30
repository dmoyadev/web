import * as THREE from 'three';
import { CARD_RATIO, cardBack } from '../../lib/cards/cardback';
import { solids } from '../../lib/play/room';
import { isCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { lamps, type View } from '../workshop';
import { LABEL } from './label';
import type { Show } from './show';

const WIDTH = 2;
const HEIGHT = (WIDTH * LABEL.height) / LABEL.width;
const CRIMP = LABEL.crimp * HEIGHT;
const TEAR = HEIGHT / 2 - LABEL.tear * HEIGHT;
const CARD = 1.62;
/** Width of his speech bubble when he's on the rail. */
const BUBBLE = 394;
/** Seconds the light builds up after the cut, and seconds the cards fly after the bang. */
const CHARGE = 0.62;
const FLIGHT = 1.62;
const COUNT = 6;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const soft = (amount: number) => amount * amount * (3 - 2 * amount);
const TURN = Math.PI * 2;
/** Closest multiple of `step`. */
const whole = (value: number, step = TURN) => Math.round(value / step) * step;
/** Radians per unit dragged. From one side of a phone to the other is almost a full turn. */
const GRIP = 2.2;
/** Stiff while a finger holds it, a normal spring after that. */
const FIRM = { stiffness: 900, damping: 52 };
const LOOSE = { stiffness: 58, damping: 8.4 };
const ASIDE = -0.22;

const buzz = (ms: number) => {
	if (navigator.userActivation?.hasBeenActive) {
		navigator.vibrate?.(ms);
	}
};

const jag = (x: number) =>
	0.02 * Math.sin(x * 29 + 1) + 0.013 * Math.sin(x * 61) + 0.008 * Math.sin(x * 133);
/** Serrated edge. */
const zig = (x: number) => 0.03 * Math.abs(((((x * 11) % 1) + 1) % 1) - 0.5);

/** Depth of the foil: flat at the welds, full in the centre and wrinkled in between. */
function pillow(x: number, y: number) {
	const across = (1 - Math.min(1, Math.abs(x) / (WIDTH / 2)) ** 3) ** 0.62;
	const room = HEIGHT / 2 - CRIMP - Math.abs(y);
	if (room <= 0) {
		return 0.006 + 0.011 * Math.sin(x * 74) * Math.min(1, -room / 0.02);
	}
	const up = Math.sin(Math.min(1, room / 0.72) * Math.PI * 0.5) ** 0.8;
	const pleats =
		0.034 *
		Math.sin(x * 15 + Math.sin(x * 6 + y) * 2.2) *
		Math.exp(-room / 0.24) *
		Math.min(1, room / 0.05);
	const dents =
		0.014 * Math.sin(x * 4.1 + y * 3.3) * Math.sin(y * 4.7 - x * 2.2) +
		0.007 * Math.sin(x * 9 - y * 7);
	return 0.006 + 0.21 * across * up + (pleats + dents * up) * across;
}

type Part = 'body' | 'strip';

/** One side of one piece of the wrapper. Remembers the original place of each point. */
class Sheet {
	readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
	private readonly rest: Float32Array;
	private readonly at: THREE.BufferAttribute;

	constructor(
		private readonly part: Part,
		private readonly side: 1 | -1,
		material: THREE.Material,
	) {
		const nx = 132;
		const ny = part === 'body' ? 92 : 22;
		const position: number[] = [];
		const uv: number[] = [];
		const index: number[] = [];
		for (let j = 0; j <= ny; j++) {
			for (let i = 0; i <= nx; i++) {
				const x = -WIDTH / 2 + (WIDTH * i) / nx;
				const edge = TEAR + jag(x);
				const [from, to] =
					part === 'body'
						? [
							-HEIGHT / 2 - zig(x),
							edge,
						]
						: [
							edge,
							HEIGHT / 2 + zig(x),
						];
				const y = from + ((to - from) * j) / ny;
				position.push(x, y, side * pillow(x, clamp(y, -HEIGHT / 2, HEIGHT / 2)));
				uv.push(side === 1 ? x / WIDTH + 0.5 : 0.5 - x / WIDTH, clamp(y / HEIGHT + 0.5));
				if (i < nx && j < ny) {
					const corner = j * (nx + 1) + i;
					const quad = [
						corner,
						corner + 1,
						corner + nx + 1,
						corner + nx + 1,
						corner + 1,
						corner + nx + 2,
					];
					index.push(...(side === 1 ? quad : quad.toReversed()));
				}
			}
		}
		this.rest = new Float32Array(position);
		this.at = new THREE.BufferAttribute(new Float32Array(position), 3);
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', this.at);
		geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
		geometry.setIndex(index);
		geometry.computeVertexNormals();
		this.mesh = new THREE.Mesh(geometry, material);
	}

	/** `amount` is how far the tear has got (0..1) or how open the mouth is. */
	bend(amount: number, from: 1 | -1 = 1) {
		const { rest, at, side } = this;
		const front = -WIDTH / 2 + amount * (WIDTH + 0.62);
		for (let i = 0; i < rest.length; i += 3) {
			const x = rest[i]!;
			const y = rest[i + 1]!;
			const z = rest[i + 2]!;
			const edge = TEAR + jag(x);
			if (this.part === 'strip') {
				const behind = Math.max(0, (front - x * from) / 0.9);
				const angle = Math.min(1.9, behind ** 1.25 * 1.35);
				const up = y - edge;
				at.setXYZ(
					i / 3,
					x,
					edge + up * Math.cos(angle) + behind * behind * 0.09,
					z + up * Math.sin(angle) + Math.min(0.5, behind * behind * 0.16),
				);
			} else {
				const gape =
					amount *
					0.2 *
					Math.exp((y - edge) / 0.4) *
					Math.max(0, 1 - (x / (WIDTH / 2)) ** 2) ** 0.7;
				at.setXYZ(i / 3, x, y - gape * 0.25, z + side * gape);
			}
		}
		at.needsUpdate = true;
		this.mesh.geometry.computeVertexNormals();
	}
}

function roundedCard() {
	const radius = 0.095;
	const halfWidth = CARD / 2;
	const halfHeight = (CARD * CARD_RATIO) / 2;
	const shape = new THREE.Shape();
	shape
		.moveTo(-halfWidth + radius, -halfHeight)
		.lineTo(halfWidth - radius, -halfHeight)
		.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + radius)
		.lineTo(halfWidth, halfHeight - radius)
		.quadraticCurveTo(halfWidth, halfHeight, halfWidth - radius, halfHeight)
		.lineTo(-halfWidth + radius, halfHeight)
		.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - radius)
		.lineTo(-halfWidth, -halfHeight + radius)
		.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + radius, -halfHeight);
	const geometry = new THREE.ShapeGeometry(shape, 6);
	const at = geometry.attributes.position!;
	const uv = geometry.attributes.uv!;
	for (let i = 0; i < at.count; i++) {
		uv.setXY(i, at.getX(i) / CARD + 0.5, at.getY(i) / (CARD * CARD_RATIO) + 0.5);
	}
	return geometry;
}

export interface PackEvents {
	pick: () => void;
	touch: () => void;
	start: () => void;
	bang: () => void;
	open: () => void;
}

/**
 * Booster pack. On the table it can only be picked up. On the big stage it turns, gets cut along
 * the top and explodes.
 */
export class Pack implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(20, 1, 0.1, 80);
	limit: number | undefined;
	private readonly labels: THREE.CanvasTexture[];
	private readonly group = new THREE.Group();
	private readonly strip = new THREE.Group();
	private readonly body: Sheet[];
	private readonly top: Sheet[];
	private readonly deck: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
	private show: Show | null = null;
	private state: 'falling' | 'sealed' | 'cutting' | 'off' | 'gone' = 'falling';
	/** How far the cut has got, and how far the finger wants it to get. */
	private progress = 0;
	private goal = 0;
	private drawn = -1;
	private from: 1 | -1 = 1;
	private auto = false;
	private clock = 0;
	private banged = false;
	private y = 5;
	private vy = 0;
	private width = 1;
	private height = 1;
	private readonly mid = { x: 0, y: 0 };
	private ppu = 100;
	/** Near the line it takes a moment to tell a cut from a turn. */
	private held: {
		id: number;
		x: number;
		y: number;
		does: 'wait' | 'cut' | 'turn';
		on: boolean;
		way: boolean;
		far: number;
		yaw: number;
		pitch: number;
		last: { x: number; y: number; at: number };
		vx: number;
		vy: number;
	} | null = null;
	/** Side that was up, to notice when it changes. */
	private side = 0;
	private ripped = 0;
	private knock = 3;
	private readonly fly = {
		x: 0,
		y: 0,
		z: 0,
		vx: 0,
		vy: 0,
		spin: 0,
		turn: 0,
	};
	private readonly turnX = new Spring(0, LOOSE);
	private readonly turnY = new Spring(-0.3, LOOSE);
	private readonly turnZ = new Spring(0, { stiffness: 190, damping: 6 });
	private readonly squash = new Spring(1, { stiffness: 260, damping: 9 });
	private readonly mouth = new Spring(0, { stiffness: 150, damping: 10 });
	/** Distance to its place while it changes stage, in units and in size. */
	private readonly shiftX = new Spring(0, { stiffness: 70, damping: 12 });
	private readonly shiftY = new Spring(0, { stiffness: 70, damping: 12 });
	private readonly shiftS = new Spring(1, { stiffness: 70, damping: 12 });
	private was: { x: number; y: number; ppu: number } | null = null;
	/** In canvas pixels. */
	pile = { x: 0, y: 0, width: 200 };
	private cleanups: (() => void)[] = [];
	private dirty = true;
	private then: (() => void) | null = null;

	constructor(
		public canvas: HTMLCanvasElement,
		front: HTMLCanvasElement,
		back: HTMLCanvasElement,
		private readonly tell: PackEvents,
	) {
		this.labels = [front, back].map((label) => {
			const texture = new THREE.CanvasTexture(label);
			texture.colorSpace = THREE.SRGBColorSpace;
			texture.anisotropy = 8;
			return texture;
		});
		const [face, reverse] = this.labels.map((map) => {
			const material = new THREE.MeshPhysicalMaterial({
				map,
				metalness: 0.32,
				roughness: 0.36,
				clearcoat: 0.42,
				clearcoatRoughness: 0.16,
				envMapIntensity: 0.62,
				iridescence: 0.55,
				iridescenceIOR: 1.7,
				side: THREE.DoubleSide,
				emissive: '#ffffff',
				emissiveMap: map,
				emissiveIntensity: 0.16,
			});
			material.iridescenceThicknessMinimum = 180;
			material.iridescenceThicknessMaximum = 460;
			/* Bare foil on the inside */
			material.onBeforeCompile = (shader) => {
				shader.fragmentShader = shader.fragmentShader
					.replace(
						'#include <map_fragment>',
						'#include <map_fragment>\nif (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.32, 0.35, 0.4); }',
					)
					.replace(
						'#include <emissivemap_fragment>',
						'#include <emissivemap_fragment>\nif (!gl_FrontFacing) { totalEmissiveRadiance *= 0.0; }',
					);
			};
			return material;
		});
		this.body = [
			new Sheet('body', 1, face!),
			new Sheet('body', -1, reverse!),
		];
		this.top = [
			new Sheet('strip', 1, face!),
			new Sheet('strip', -1, reverse!),
		];
		this.group.add(...this.body.map((sheet) => sheet.mesh), this.strip);
		this.strip.add(...this.top.map((sheet) => sheet.mesh));

		const picture = new Image();
		const texture = new THREE.Texture(picture);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.anisotropy = 8;
		picture.onload = () => {
			texture.needsUpdate = true;
		};
		picture.src = cardBack;
		const shape = roundedCard();
		const print = new THREE.MeshStandardMaterial({
			map: texture,
			roughness: 0.5,
			emissive: '#ffffff',
			emissiveMap: texture,
			emissiveIntensity: 0.35,
			side: THREE.DoubleSide,
		});
		for (let i = 0; i < COUNT; i++) {
			const card = new THREE.Mesh(shape, print);
			card.visible = false;
			this.deck.push(card);
		}
		this.scene.add(this.group, ...this.deck);
		lamps(this.scene, 1.1);
		if (isCalm()) {
			this.y = 0;
			this.state = 'sealed';
		}
		this.listen();
	}

	move(canvas: HTMLCanvasElement, show: Show | null) {
		if (this.state !== 'gone' && show) {
			const rect = this.canvas.getBoundingClientRect();
			this.was = {
				x: rect.left + this.mid.x,
				y: rect.top + this.mid.y + (this.y < 0.01 ? 0 : -this.y * this.ppu),
				ppu: this.ppu,
			};
		}
		this.deafen();
		if (this.show) {
			this.scene.remove(this.show.group);
			this.group.remove(this.show.seam);
		}
		this.canvas = canvas;
		this.show = show;
		this.limit = show ? 2.4e6 : undefined;
		if (show) {
			this.scene.add(show.group);
			show.seam.position.set(0, TEAR, 0.2);
			this.group.add(show.seam);
			if (this.state === 'falling' && this.was) {
				this.state = 'sealed';
				this.y = this.vy = 0;
			}
			/* Always lands ready to be cut */
			this.ahead();
		} else {
			for (const spring of [this.shiftX, this.shiftY]) {
				spring.jump(0);
			}
			this.shiftS.jump(1);
			this.turnX.jump(0);
			this.turnY.jump(ASIDE);
		}
		this.dirty = true;
		this.listen();
	}

	resized(width: number, height: number) {
		this.width = width;
		this.height = height;
		if (this.show) {
			this.ppu = Math.min(height * 0.54, 610, width * 0.72 * (HEIGHT / WIDTH)) / HEIGHT;
			this.mid.x = width / 2;
			this.mid.y = height * 0.485;
		} else {
			this.ppu =
				Math.min(height * 0.76, 590, innerHeight * 0.68, width * 0.74 * (HEIGHT / WIDTH)) / HEIGHT;
			/*
			 * Leaves room for the speech bubble if both fit. On low windows it hangs higher, so all of it
			 * is in view
			 */
			const half = (WIDTH / 2) * this.ppu;
			const over =
				this.canvas.getBoundingClientRect().left + width / 2 + half - (innerWidth - BUBBLE);
			this.mid.x =
				width / 2 - (innerWidth >= 960 && over > 0 && width / 2 - half - over > 24
					? over
					: 0);
			this.mid.y = Math.min(height / 2, innerHeight / 2 + 36);
		}
		const distance = height / this.ppu / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(0, 0, distance);
		this.camera.far = distance + 20;
		this.camera.setViewOffset(
			width,
			height,
			width / 2 - this.mid.x,
			height / 2 - this.mid.y,
			width,
			height,
		);
		this.show?.resized(width, height, this.mid, this.ppu, this.canvas.width / width);
		if (this.was) {
			this.shiftX.value = (this.was.x - this.mid.x) / this.ppu;
			this.shiftY.value = (this.mid.y - this.was.y) / this.ppu;
			this.shiftS.value = this.was.ppu / this.ppu;
			this.was = null;
		}
		this.dirty = true;
	}

	/** With some margin, because it never stops moving. */
	private readonly where = () => {
		if (this.state === 'gone' || this.show) {
			return null;
		}
		const rect = this.canvas.getBoundingClientRect();
		const x = rect.left + this.mid.x;
		const y = rect.top + this.mid.y;
		const halfWidth = (WIDTH / 2 + 0.05) * this.ppu;
		const halfHeight = (HEIGHT / 2 + 0.05) * this.ppu;
		return {
			left: x - halfWidth,
			right: x + halfWidth,
			top: y - halfHeight,
			bottom: y + halfHeight,
		};
	};

	private listen() {
		solids.add(this.where);
		this.cleanups.push(() => solids.delete(this.where));
		const { canvas } = this;
		const at = (event: PointerEvent) => {
			const rect = canvas.getBoundingClientRect();
			return {
				x: (event.clientX - rect.left - this.mid.x) / this.ppu,
				y: (this.mid.y - (event.clientY - rect.top)) / this.ppu,
			};
		};
		const down = (event: PointerEvent) => {
			const point = at(event);
			const over = Math.abs(point.x) < WIDTH / 2 + 0.3 && Math.abs(point.y) < HEIGHT / 2 + 0.3;
			/* It can be caught in the air */
			const closed =
				this.state === 'sealed' ||
				this.state === 'cutting' ||
				(this.state === 'falling' && !this.show);
			if (event.button || this.held || this.auto || !closed || (!this.show && !over)) {
				return;
			}
			const near =
				Boolean(this.show) &&
				this.faces &&
				Math.abs(point.y - TEAR) < (event.pointerType === 'touch' ? 0.36 : 0.44);
			this.held = {
				id: event.pointerId,
				x: point.x,
				y: point.y,
				does: near ? 'wait' : 'turn',
				on: !this.progress,
				way: false,
				far: 0,
				yaw: this.turnY.value,
				pitch: this.turnX.value,
				last: { ...point, at: event.timeStamp },
				vx: 0,
				vy: 0,
			};
			if (!near) {
				this.grip();
			}
			this.squash.velocity -= over ? 1.6 : 0;
			canvas.setPointerCapture(event.pointerId);
			sound.press();
		};
		const move = (event: PointerEvent) => {
			const point = at(event);
			const { held } = this;
			if (held?.id === event.pointerId) {
				const [dx, dy] = [point.x - held.x, point.y - held.y];
				const dt = Math.max(1, event.timeStamp - held.last.at) / 1000;
				held.far = Math.max(held.far, Math.hypot(dx, dy));
				held.vx = mix(held.vx, (point.x - held.last.x) / dt, 0.45);
				held.vy = mix(held.vy, (point.y - held.last.y) / dt, 0.45);
				held.last = { ...point, at: event.timeStamp };
				if (held.does === 'wait' && held.far > 0.05) {
					held.does = Math.abs(dx) > Math.abs(dy)
						? 'cut'
						: 'turn';
					if (held.does === 'cut') {
						this.ahead();
					} else {
						this.grip();
					}
				}
				if (held.does === 'cut') {
					this.follow(point.x);
				} else if (held.does === 'turn') {
					/* Upside down, left is right */
					this.turnY.target = held.yaw + dx * GRIP * (Math.cos(held.pitch) < 0
						? -1
						: 1);
					/* On the page, vertical drags are for scrolling */
					this.turnX.target = this.show
						? held.pitch - dy * GRIP
						: clamp(-dy * 0.5, -0.5, 0.5);
				}
			} else if (event.pointerType === 'mouse' && this.state === 'sealed') {
				const side = whole(this.turnY.target, Math.PI);
				this.turnY.target = side + clamp(point.x / 3, -1, 1) * 0.5;
				this.turnX.target = whole(this.turnX.target) + clamp(-point.y / 3, -1, 1) * 0.26;
			}
		};
		const up = (event: PointerEvent) => {
			const { held } = this;
			if (held?.id !== event.pointerId) {
				return;
			}
			this.held = null;
			this.turnX.config = this.turnY.config = LOOSE;
			if (held.far < 0.07 && event.type === 'pointerup') {
				this.settle();
				if (this.show) {
					this.turnZ.velocity += 2.6;
					this.tell.touch();
				} else {
					this.tell.pick();
				}
			} else if (held.does === 'turn') {
				/* Keeps the speed it was thrown at */
				const late = event.type !== 'pointerup' || event.timeStamp - held.last.at > 90;
				const over = Math.cos(held.pitch) < 0
					? -1
					: 1;
				const spin = late
					? 0
					: clamp(held.vx * GRIP * over, -24, 24);
				const tip = late || !this.show
					? 0
					: clamp(-held.vy * GRIP, -24, 24);
				this.turnY.velocity = spin;
				this.turnX.velocity = tip;
				this.settle(spin * 0.27, tip * 0.27);
				if (Math.hypot(spin, tip) > 9) {
					sound.whoosh();
				} else {
					sound.boing(Math.min(1, held.far / 2), 200);
				}
			}
		};
		const leave = (event: PointerEvent) => {
			if (!this.held && !this.show && event.pointerType === 'mouse') {
				this.settle();
			}
		};
		const pairs = [
			['pointerdown', down],
			['pointermove', move],
			['pointerup', up],
			['pointercancel', up],
			['pointerleave', leave],
		] as const;
		for (const [name, run] of pairs) {
			canvas.addEventListener(name, run);
		}
		this.cleanups.push(() => pairs.forEach(([name, run]) => canvas.removeEventListener(name, run)));
	}

	private get faces() {
		return Math.cos(this.turnY.value) * Math.cos(this.turnX.value) > 0.4;
	}

	private grip() {
		this.turnX.config = this.turnY.config = FIRM;
		this.turnX.jump(this.turnX.value);
		this.turnY.jump(this.turnY.value);
	}

	/**
	 * Always ends up on one of its two sides, the right way up. `spin` and `tip` are how far it would
	 * still go.
	 */
	private settle(spin = 0, tip = 0) {
		const aside = this.show ? 0 : ASIDE;
		this.turnY.target = whole(this.turnY.target + spin - aside, Math.PI) + aside;
		this.turnX.target = whole(this.turnX.target + tip);
	}

	private ahead() {
		this.turnX.config = this.turnY.config = LOOSE;
		this.turnX.target = whole(this.turnX.target);
		this.turnY.target = whole(this.turnY.target);
	}

	private deafen() {
		for (const run of this.cleanups) {
			run();
		}
		this.cleanups = [];
		this.held = null;
	}

	private follow(x: number) {
		const held = this.held!;
		if (!this.progress && !held.way) {
			if (Math.abs(x - held.x) < 0.05) {
				return;
			}
			held.way = true;
			this.from = x > held.x ? 1 : -1;
		}
		const where = clamp((x * this.from + WIDTH / 2 + 0.04) / WIDTH);
		/* If it was left half way, it has to be picked up from there */
		held.on ||= Math.abs(where - this.progress) < 0.16;
		if (held.on && where > this.goal) {
			this.goal = where;
			if (this.state === 'sealed') {
				this.state = 'cutting';
				this.tell.start();
			}
		}
	}

	private rip(to: number) {
		this.progress = Math.min(1, to);
		const front = this.from * (-WIDTH / 2 + this.progress * WIDTH);
		const group = this.group;
		if (this.show && Math.random() < 0.9) {
			this.show.spark(
				group.position.x + front,
				group.position.y + TEAR,
				0.3,
				2 + Math.floor((this.progress - this.ripped) * 40),
				1.5,
				0.3,
			);
		}
		if (this.progress - this.ripped > 0.07) {
			sound.rip(this.progress - this.ripped);
			sound.spark(this.progress);
			buzz(6);
			this.ripped = this.progress;
			this.turnZ.velocity += (Math.random() - 0.5) * 1.2;
		}
		if (this.progress > 0.93) {
			this.comeOff();
		}
	}

	open() {
		if (this.state === 'falling') {
			this.then ??= () => this.open();
			return;
		}
		if (this.state === 'sealed') {
			this.state = 'cutting';
			this.tell.start();
		}
		this.ahead();
		this.auto = this.state === 'cutting';
	}

	private comeOff() {
		this.progress = this.goal = 1;
		this.state = 'off';
		this.clock = 0;
		this.banged = false;
		this.held = null;
		this.mouth.target = 1;
		this.squash.velocity += 2.4;
		Object.assign(this.fly, {
			x: 0,
			y: 0,
			z: 0,
			vx: 1.7 * this.from,
			vy: 3.4,
			spin: 0,
			turn: -3.4 * this.from,
		});
		sound.rip(0.5);
		sound.charge(CHARGE);
		buzz(18);
	}

	refill(then?: () => void) {
		this.state = 'falling';
		this.progress = this.goal = this.ripped = 0;
		this.auto = this.banged = false;
		this.drawn = -1;
		this.y = this.height / this.ppu / 2 + HEIGHT;
		this.vy = 0;
		this.mouth.jump(0);
		this.turnX.jump(0);
		this.turnY.jump(0);
		this.turnZ.jump((Math.random() - 0.5) * 0.5);
		this.turnZ.target = 0;
		this.squash.jump(1);
		this.strip.position.set(0, 0, 0);
		this.strip.rotation.set(0, 0, 0);
		this.strip.visible = true;
		this.then = then ?? null;
		this.dirty = true;
	}

	vanish() {
		this.state = 'gone';
		this.group.visible = false;
		this.deck.forEach((card) => {
			card.visible = false;
		});
		this.dirty = true;
	}

	/** Canvas pixels to scene units. */
	at(x: number, y: number) {
		return {
			x: (x - this.mid.x) / this.ppu,
			y: (this.mid.y - y) / this.ppu,
		};
	}

	/** The line to cut, in canvas pixels. */
	get line() {
		return {
			x: this.mid.x,
			y: this.mid.y - TEAR * this.ppu,
			width: WIDTH * this.ppu,
		};
	}

	get spent() {
		return this.state === 'off' || this.state === 'gone';
	}

	reprint() {
		for (const label of this.labels) {
			label.needsUpdate = true;
		}
		this.dirty = true;
	}

	under(ctx: CanvasRenderingContext2D, width: number) {
		if (this.state === 'gone' || this.show) {
			return;
		}
		/* Shadow on the table */
		const scale = width / this.width;
		const high = clamp(this.y / 3);
		const x = this.mid.x * scale;
		const y = (this.mid.y + (HEIGHT / 2) * this.ppu * 1.03) * scale;
		const radius = WIDTH * 0.62 * this.ppu * scale * (1 - high * 0.4);
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(1, 0.13);
		const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
		shade.addColorStop(0, `rgb(19 20 21 / ${0.34 * (1 - high)})`);
		shade.addColorStop(1, 'rgb(19 20 21 / 0)');
		ctx.fillStyle = shade;
		ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
		ctx.restore();
	}

	private juggle(time: number) {
		const half = {
			x: this.width / this.ppu / 2,
			y: this.height / this.ppu / 2,
		};
		const wide = clamp(half.x - CARD * 0.36, 0.5, 2.5);
		const tall = clamp(half.y - CARD * 0.75, 0.6, 1.55);
		const full = this.pile.width / (CARD * this.ppu);
		this.deck.forEach((card, i) => {
			const out = clamp((time - i * 0.04) / 0.5);
			const back = soft(clamp((time - 0.98 - i * 0.035) / 0.42));
			const angle = (i / COUNT) * Math.PI * 2 + 1.2 + time * 2.9;
			const eased = 1 - (1 - out) ** 3;
			const ring = {
				x: Math.cos(angle) * wide,
				y: 0.1 + Math.sin(angle) * tall,
				z: 0.5 + Math.sin(angle * 2) * 0.35,
			};
			const start = { x: 0, y: TEAR - CARD * 0.35, z: 0 };
			const end = {
				x: (this.pile.x - this.mid.x) / this.ppu,
				y: (this.mid.y - this.pile.y) / this.ppu,
				z: (COUNT - i) * 0.004,
			};
			card.visible = time > i * 0.04 || i === 0;
			card.position.set(
				mix(mix(start.x, ring.x, eased), end.x, back),
				mix(mix(start.y, ring.y, eased) + Math.sin(eased * Math.PI) * 0.5, end.y, back),
				mix(mix(start.z, ring.z, eased), end.z, back),
			);
			const spin = (time * 8 + i * 1.1) * eased;
			const whole = Math.round(((0.98 + i * 0.035 + 0.42) * 8 + i * 1.1) / Math.PI) * Math.PI;
			card.rotation.set(
				Math.sin(time * 5 + i) * 0.35 * eased * (1 - back),
				mix(spin, whole, back),
				(angle * 0.5 - 0.8) * eased * (1 - back) * 0.35,
			);
			card.scale.setScalar(mix(mix(0.62, 0.66, eased), full, back));
		});
	}

	update(dt: number, time: number) {
		const { show } = this;
		if (show) {
			show.step(dt, time, { width: this.width, height: this.height });
		}
		if (this.state === 'gone') {
			const was = this.dirty;
			this.dirty = false;
			if (show) {
				show.power = Math.max(0, show.power - dt * 0.9);
			}
			return was || Boolean(show);
		}
		const calm = isCalm();
		this.clock += dt;
		const {
			turnX,
			turnY,
			turnZ,
			squash,
			mouth,
			shiftX,
			shiftY,
			shiftS,
			group,
			strip,
			fly,
		} = this;

		if (this.state === 'falling') {
			this.vy -= 26 * dt;
			this.y += this.vy * dt;
			if (this.y < 0) {
				this.y = 0;
				if (this.vy < -3) {
					sound.thud();
					squash.velocity -= 5;
					this.vy *= -0.24;
					show?.spark(0, -HEIGHT / 2, 0.3, 26, 2.6, 0.25);
				} else {
					this.vy = 0;
					this.state = 'sealed';
					this.then?.();
					this.then = null;
				}
			}
		}
		if (this.state === 'cutting') {
			if (this.auto) {
				this.goal = Math.min(1, this.goal + dt * 1.25);
			}
			if (this.goal > this.progress + 0.001) {
				this.rip(
					this.progress +
					Math.min((this.goal - this.progress) * Math.min(1, dt * 20), dt * 5.5) +
					1e-4,
				);
			}
		}

		this.knock -= dt;
		if (this.knock < 0 && !calm && this.state === 'sealed' && !this.held) {
			this.knock = 2.6 + Math.random() * 3;
			turnZ.velocity += (Math.random() < 0.5
				? -1
				: 1) * 1.7;
			squash.velocity += 0.9;
		}
		const off = this.state === 'off';
		const charge = off ? clamp(this.clock / CHARGE) : 0;
		if (off) {
			this.ahead();
			if (!this.banged) {
				turnZ.velocity += (Math.random() - 0.5) * 9 * charge;
			}
		}
		for (const spring of [
			turnX,
			turnY,
			turnZ,
			squash,
			mouth,
			shiftX,
			shiftY,
			shiftS,
		]) {
			spring.step(dt);
		}
		/* A tick for every side that goes by */
		const side = whole(turnY.value, Math.PI) + whole(turnX.value, Math.PI);
		if (side !== this.side) {
			this.side = side;
			if (this.state === 'sealed') {
				buzz(5);
			}
		}

		if (off && charge >= 1 && !this.banged) {
			this.banged = true;
			sound.burst();
			buzz(45);
			if (show) {
				show.boom();
				show.spark(0, TEAR, 0.4, 150, 5.4, 0.35);
				show.party.start(this.mid.x, this.mid.y - TEAR * this.ppu, this.width, true);
			}
			this.tell.bang();
		}
		const after = this.banged ? this.clock - CHARGE : 0;
		let slide = 0;
		if (off) {
			slide = after ** 2 * 15 - Math.sin(Math.min(1, after / 0.16) * Math.PI) * 0.12;
			fly.vy -= 8.5 * dt;
			fly.x += fly.vx * dt;
			fly.y += fly.vy * dt;
			fly.z += 1.4 * dt;
			fly.spin += fly.turn * dt;
			strip.position.set(fly.x, fly.y + Math.max(0, slide), fly.z);
			strip.rotation.z = fly.spin;
			strip.rotation.x = -fly.y * 0.4;
		}
		if (show) {
			show.power = this.banged
				? Math.max(0, 1 - after * 1.3)
				: charge * 0.9 + (this.state === 'cutting'
					? this.progress * 0.22
					: 0);
			const uniforms = show.seam.material.uniforms;
			const ahead = this.faces;
			uniforms.uFrom!.value = this.from;
			uniforms.uFront!.value = this.from * (-1 + this.progress * 2);
			uniforms.uPower!.value =
				ahead && this.state !== 'sealed' && this.state !== 'falling'
					? (0.95 + 0.12 * Math.sin(time * 31)) * Math.max(0, 1 - after * 5)
					: 0;
			uniforms.uOpen!.value = charge;
			uniforms.uGuide!.value =
				this.state === 'sealed' && ahead && !this.held && Math.abs(shiftS.value - 1) < 0.05
					? ((time % 2.3) / 1.35) * 2.5 - 1.25
					: -9;
			show.seam.visible = true;
		}

		const float = calm || this.state === 'falling' ? 0 : 1;
		const y = this.y + Math.sin(time * 1.5) * 0.035 * float * (off ? 0 : 1);
		group.position.set(shiftX.value, y + shiftY.value - slide, 0);
		group.rotation.set(
			turnX.value + Math.sin(time * 0.9) * 0.03 * float - after * 0.9,
			turnY.value + Math.sin(time * 0.7) * 0.06 * float,
			turnZ.value * 0.4 + after * 0.25 * this.from,
		);
		const squashed = squash.value;
		const big = shiftS.value * (1 + charge * 0.09);
		group.scale.set(big / Math.sqrt(squashed), big * squashed, big);

		if (off && after > 0) {
			this.juggle(after);
			if (after > FLIGHT) {
				this.vanish();
				this.tell.open();
				return true;
			}
		} else {
			const [first] = this.deck;
			first!.visible = this.state === 'cutting' || off;
			first!.position.set(group.position.x, group.position.y - 0.17, 0);
			first!.rotation.copy(group.rotation);
			first!.scale.setScalar(big);
		}
		group.visible = true;

		if (Math.abs(this.progress - this.drawn) > 0.002) {
			this.drawn = this.progress;
			this.top.forEach((sheet) => sheet.bend(this.progress, this.from));
		}
		if (mouth.value > 0.001 || mouth.target > 0) {
			this.body.forEach((sheet) => sheet.bend(mouth.value));
		} else if (this.dirty) {
			this.body.forEach((sheet) => sheet.bend(0));
		}
		this.dirty = false;
		return true;
	}

	dispose() {
		this.deafen();
		this.show?.dispose();
		this.scene.traverse((object) => {
			if (object instanceof THREE.Mesh) {
				object.geometry.dispose();
				(object.material as THREE.Material).dispose();
			}
		});
		for (const label of this.labels) {
			label.dispose();
		}
	}
}
