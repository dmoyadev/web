import * as THREE from 'three';
import { CARD_RATIO, cardBack } from '../lib/cardback';
import { solids } from '../lib/room';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { LABEL } from './label';
import type { Show } from './show';
import { type View, lamps } from './workshop';

const W = 2;
const H = (W * LABEL.h) / LABEL.w;
const CRIMP = LABEL.crimp * H;
const TEAR = H / 2 - LABEL.tear * H;
const CARD = 1.62;
/** How much of the right side of the window his speech bubble takes when he hangs from the rail. */
const BUBBLE = 394;
/** How long the light builds up once it is cut, and how long the cards fly around after the bang. */
const CHARGE = 0.62;
const FLIGHT = 1.62;
const COUNT = 6;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const soft = (t: number) => t * t * (3 - 2 * t);
const TURN = Math.PI * 2;
/** The closest whole turn, or half turn. */
const whole = (v: number, step = TURN) => Math.round(v / step) * step;
/** How much it turns for each unit the finger goes: from one side of a phone to the other, almost once around. */
const GRIP = 2.2;
/** With a finger on it, it goes where the finger goes. Once let go, it is a spring again. */
const FIRM = { stiffness: 900, damping: 52 };
const LOOSE = { stiffness: 58, damping: 8.4 };
/** On the table it rests a bit to one side. */
const ASIDE = -0.22;

/** Phones that can, tremble a little. */
const buzz = (ms: number) => {
	if (navigator.userActivation?.hasBeenActive) {
		navigator.vibrate?.(ms);
	}
};

/** Nobody tears in a straight line. */
const jag = (x: number) => 0.02 * Math.sin(x * 29 + 1) + 0.013 * Math.sin(x * 61) + 0.008 * Math.sin(x * 133);
/** The little teeth at both ends. */
const zig = (x: number) => 0.03 * Math.abs(((x * 11) % 1 + 1) % 1 - 0.5);

/** How far each point of the foil is from the middle: flat at the welds, full in the centre and wrinkled in between. */
function pillow(x: number, y: number) {
	const across = (1 - Math.min(1, Math.abs(x) / (W / 2)) ** 3) ** 0.62;
	const room = H / 2 - CRIMP - Math.abs(y);
	if (room <= 0) {
		return 0.006 + 0.011 * Math.sin(x * 74) * Math.min(1, -room / 0.02);
	}
	const up = Math.sin(Math.min(1, room / 0.72) * Math.PI * 0.5) ** 0.8;
	const pleats = 0.034 * Math.sin(x * 15 + Math.sin(x * 6 + y) * 2.2) * Math.exp(-room / 0.24) * Math.min(1, room / 0.05);
	const dents = 0.014 * Math.sin(x * 4.1 + y * 3.3) * Math.sin(y * 4.7 - x * 2.2) + 0.007 * Math.sin(x * 9 - y * 7);
	return 0.006 + 0.21 * across * up + (pleats + dents * up) * across;
}

type Part = 'body' | 'strip';

/** One side of one piece of the wrapper: a grid that remembers where each point was when it left the factory. */
class Sheet {
	readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
	private readonly rest: Float32Array;
	private readonly at: THREE.BufferAttribute;

	constructor(private readonly part: Part, private readonly side: 1 | -1, material: THREE.Material) {
		const nx = 132;
		const ny = part === 'body' ? 92 : 22;
		const position: number[] = [];
		const uv: number[] = [];
		const index: number[] = [];
		for (let j = 0; j <= ny; j++) {
			for (let i = 0; i <= nx; i++) {
				const x = -W / 2 + (W * i) / nx;
				const edge = TEAR + jag(x);
				const [from, to] = part === 'body' ? [-H / 2 - zig(x), edge] : [edge, H / 2 + zig(x)];
				const y = from + ((to - from) * j) / ny;
				position.push(x, y, side * pillow(x, clamp(y, -H / 2, H / 2)));
				uv.push(side === 1 ? x / W + 0.5 : 0.5 - x / W, clamp(y / H + 0.5));
				if (i < nx && j < ny) {
					const a = j * (nx + 1) + i;
					const quad = [a, a + 1, a + nx + 1, a + nx + 1, a + 1, a + nx + 2];
					index.push(...(side === 1 ? quad : quad.toReversed()));
				}
			}
		}
		this.rest = new Float32Array(position);
		this.at = new THREE.BufferAttribute(new Float32Array(position), 3);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', this.at);
		g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
		g.setIndex(index);
		g.computeVertexNormals();
		this.mesh = new THREE.Mesh(g, material);
	}

	/** `amount` is how far the tear has got (0..1) or how open the mouth is. */
	bend(amount: number, from: 1 | -1 = 1) {
		const { rest, at, side } = this;
		const front = -W / 2 + amount * (W + 0.62);
		for (let i = 0; i < rest.length; i += 3) {
			const x = rest[i]!;
			const y = rest[i + 1]!;
			const z = rest[i + 2]!;
			const edge = TEAR + jag(x);
			if (this.part === 'strip') {
				const behind = Math.max(0, (front - x * from) / 0.9);
				const angle = Math.min(1.9, behind ** 1.25 * 1.35);
				const up = y - edge;
				at.setXYZ(i / 3, x, edge + up * Math.cos(angle) + behind * behind * 0.09, z + up * Math.sin(angle) + Math.min(0.5, behind * behind * 0.16));
			} else {
				const gape = amount * 0.2 * Math.exp((y - edge) / 0.4) * Math.max(0, 1 - (x / (W / 2)) ** 2) ** 0.7;
				at.setXYZ(i / 3, x, y - gape * 0.25, z + side * gape);
			}
		}
		at.needsUpdate = true;
		this.mesh.geometry.computeVertexNormals();
	}
}

function roundedCard() {
	const r = 0.095;
	const w = CARD / 2;
	const h = (CARD * CARD_RATIO) / 2;
	const shape = new THREE.Shape();
	shape.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
	const g = new THREE.ShapeGeometry(shape, 6);
	const at = g.attributes.position!;
	const uv = g.attributes.uv!;
	for (let i = 0; i < at.count; i++) {
		uv.setXY(i, at.getX(i) / CARD + 0.5, at.getY(i) / (CARD * CARD_RATIO) + 0.5);
	}
	return g;
}

export interface PackEvents {
	/** Somebody wants it, from the table. */
	pick: () => void;
	/** Somebody has touched it without cutting it. */
	touch: () => void;
	/** Somebody has started to cut. */
	start: () => void;
	/** The bang. */
	bang: () => void;
	/** The cards are in a pile, exactly where they were asked to be. */
	open: () => void;
}

/**
 * A booster pack. On the table it only wants to be picked up. On the big stage it turns with your finger, it is cut along
 * the top and it goes off like a firework.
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
	private w = 1;
	private h = 1;
	/** Where its middle is. */
	private readonly mid = { x: 0, y: 0 };
	private ppu = 100;
	/** What a finger is doing. Next to the line it takes a moment to tell whether it wants to cut or to turn it. */
	private held: { id: number; x: number; y: number; does: 'wait' | 'cut' | 'turn'; on: boolean; way: boolean; far: number; yaw: number; pitch: number; last: { x: number; y: number; at: number }; vx: number; vy: number } | null = null;
	/** Which side was up, to notice when it goes by. */
	private side = 0;
	private ripped = 0;
	private knock = 3;
	private readonly fly = { x: 0, y: 0, z: 0, vx: 0, vy: 0, spin: 0, turn: 0 };
	private readonly turnX = new Spring(0, LOOSE);
	private readonly turnY = new Spring(-0.3, LOOSE);
	private readonly turnZ = new Spring(0, { stiffness: 190, damping: 6 });
	private readonly squash = new Spring(1, { stiffness: 260, damping: 9 });
	private readonly mouth = new Spring(0, { stiffness: 150, damping: 10 });
	/** How far it still is from its place when it changes stage, in units and in size. */
	private readonly shiftX = new Spring(0, { stiffness: 70, damping: 12 });
	private readonly shiftY = new Spring(0, { stiffness: 70, damping: 12 });
	private readonly shiftS = new Spring(1, { stiffness: 70, damping: 12 });
	private was: { x: number; y: number; ppu: number } | null = null;
	/** Where the pile has to end up, in pixels of the canvas. */
	pile = { x: 0, y: 0, w: 200 };
	private cleanups: (() => void)[] = [];
	private dirty = true;
	private then: (() => void) | null = null;

	constructor(public canvas: HTMLCanvasElement, front: HTMLCanvasElement, back: HTMLCanvasElement, private readonly tell: PackEvents) {
		this.labels = [front, back].map((label) => {
			const t = new THREE.CanvasTexture(label);
			t.colorSpace = THREE.SRGBColorSpace;
			t.anisotropy = 8;
			return t;
		});
		const [face, reverse] = this.labels.map((map) => {
			const m = new THREE.MeshPhysicalMaterial({ map, metalness: 0.32, roughness: 0.36, clearcoat: 0.42, clearcoatRoughness: 0.16, envMapIntensity: 0.62, iridescence: 0.55, iridescenceIOR: 1.7, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.16 });
			m.iridescenceThicknessMinimum = 180;
			m.iridescenceThicknessMaximum = 460;
			/* Bare foil on the inside */
			m.onBeforeCompile = (shader) => {
				shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.32, 0.35, 0.4); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (!gl_FrontFacing) { totalEmissiveRadiance *= 0.0; }');
			};
			return m;
		});
		this.body = [new Sheet('body', 1, face!), new Sheet('body', -1, reverse!)];
		this.top = [new Sheet('strip', 1, face!), new Sheet('strip', -1, reverse!)];
		this.group.add(...this.body.map(s => s.mesh), this.strip);
		this.strip.add(...this.top.map(s => s.mesh));

		const picture = new Image();
		const texture = new THREE.Texture(picture);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.anisotropy = 8;
		picture.onload = () => {
			texture.needsUpdate = true;
		};
		picture.src = cardBack;
		const shape = roundedCard();
		const print = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.35, side: THREE.DoubleSide });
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

	/** Goes from the page to the big stage, or the other way round. It starts from wherever it was. */
	move(canvas: HTMLCanvasElement, show: Show | null) {
		if (this.state !== 'gone' && show) {
			const r = this.canvas.getBoundingClientRect();
			this.was = { x: r.left + this.mid.x, y: r.top + this.mid.y + (this.y < 0.01 ? 0 : -this.y * this.ppu), ppu: this.ppu };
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
			/* Even if it was lying on its face, it arrives ready to be cut */
			this.ahead();
		} else {
			for (const s of [this.shiftX, this.shiftY]) {
				s.jump(0);
			}
			this.shiftS.jump(1);
			this.turnX.jump(0);
			this.turnY.jump(ASIDE);
		}
		this.dirty = true;
		this.listen();
	}

	resized(w: number, h: number) {
		this.w = w;
		this.h = h;
		if (this.show) {
			this.ppu = Math.min(h * 0.54, 610, w * 0.72 * (H / W)) / H;
			this.mid.x = w / 2;
			this.mid.y = h * 0.485;
		} else {
			this.ppu = Math.min(h * 0.76, 590, innerHeight * 0.68, w * 0.74 * (H / W)) / H;
			/* It steps aside for Dani's speech bubble if there is room for both, and in low windows it hangs higher, so that all
			   of it is in sight when the menu brings somebody here */
			const half = (W / 2) * this.ppu;
			const over = this.canvas.getBoundingClientRect().left + w / 2 + half - (innerWidth - BUBBLE);
			this.mid.x = w / 2 - (innerWidth >= 960 && over > 0 && w / 2 - half - over > 24 ? over : 0);
			this.mid.y = Math.min(h / 2, innerHeight / 2 + 36);
		}
		const distance = h / this.ppu / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(0, 0, distance);
		this.camera.far = distance + 20;
		this.camera.setViewOffset(w, h, w / 2 - this.mid.x, h / 2 - this.mid.y, w, h);
		this.show?.resized(w, h, this.mid, this.ppu, this.canvas.width / w);
		if (this.was) {
			this.shiftX.value = (this.was.x - this.mid.x) / this.ppu;
			this.shiftY.value = (this.mid.y - this.was.y) / this.ppu;
			this.shiftS.value = this.was.ppu / this.ppu;
			this.was = null;
		}
		this.dirty = true;
	}

	/** The part of the window it takes, with some air around it because it never stops moving. */
	private readonly where = () => {
		if (this.state === 'gone' || this.show) {
			return null;
		}
		const r = this.canvas.getBoundingClientRect();
		const x = r.left + this.mid.x;
		const y = r.top + this.mid.y;
		const w = (W / 2 + 0.05) * this.ppu;
		const h = (H / 2 + 0.05) * this.ppu;
		return { left: x - w, right: x + w, top: y - h, bottom: y + h };
	};

	private listen() {
		solids.add(this.where);
		this.cleanups.push(() => solids.delete(this.where));
		const { canvas } = this;
		const at = (e: PointerEvent) => {
			const r = canvas.getBoundingClientRect();
			return { x: (e.clientX - r.left - this.mid.x) / this.ppu, y: (this.mid.y - (e.clientY - r.top)) / this.ppu };
		};
		const down = (e: PointerEvent) => {
			const p = at(e);
			const over = Math.abs(p.x) < W / 2 + 0.3 && Math.abs(p.y) < H / 2 + 0.3;
			/* From the table it can be caught in the air */
			const closed = this.state === 'sealed' || this.state === 'cutting' || (this.state === 'falling' && !this.show);
			if (e.button || this.held || this.auto || !closed || (!this.show && !over)) {
				return;
			}
			const near = Boolean(this.show) && this.faces && Math.abs(p.y - TEAR) < (e.pointerType === 'touch' ? 0.36 : 0.44);
			this.held = { id: e.pointerId, x: p.x, y: p.y, does: near ? 'wait' : 'turn', on: !this.progress, way: false, far: 0, yaw: this.turnY.value, pitch: this.turnX.value, last: { ...p, at: e.timeStamp }, vx: 0, vy: 0 };
			if (!near) {
				this.grip();
			}
			this.squash.velocity -= over ? 1.6 : 0;
			canvas.setPointerCapture(e.pointerId);
			sound.press();
		};
		const move = (e: PointerEvent) => {
			const p = at(e);
			const { held } = this;
			if (held?.id === e.pointerId) {
				const [dx, dy] = [p.x - held.x, p.y - held.y];
				const dt = Math.max(1, e.timeStamp - held.last.at) / 1000;
				held.far = Math.max(held.far, Math.hypot(dx, dy));
				held.vx = mix(held.vx, (p.x - held.last.x) / dt, 0.45);
				held.vy = mix(held.vy, (p.y - held.last.y) / dt, 0.45);
				held.last = { ...p, at: e.timeStamp };
				if (held.does === 'wait' && held.far > 0.05) {
					held.does = Math.abs(dx) > Math.abs(dy) ? 'cut' : 'turn';
					if (held.does === 'cut') {
						this.ahead();
					} else {
						this.grip();
					}
				}
				if (held.does === 'cut') {
					this.follow(p.x);
				} else if (held.does === 'turn') {
					/* Head over heels, left is right */
					this.turnY.target = held.yaw + dx * GRIP * (Math.cos(held.pitch) < 0 ? -1 : 1);
					/* On the page, up and down is for the page */
					this.turnX.target = this.show ? held.pitch - dy * GRIP : clamp(-dy * 0.5, -0.5, 0.5);
				}
			} else if (e.pointerType === 'mouse' && this.state === 'sealed') {
				/* Whichever side is up, it leans towards the pointer */
				const side = whole(this.turnY.target, Math.PI);
				this.turnY.target = side + clamp(p.x / 3, -1, 1) * 0.5;
				this.turnX.target = whole(this.turnX.target) + clamp(-p.y / 3, -1, 1) * 0.26;
			}
		};
		const up = (e: PointerEvent) => {
			const { held } = this;
			if (held?.id !== e.pointerId) {
				return;
			}
			this.held = null;
			this.turnX.config = this.turnY.config = LOOSE;
			if (held.far < 0.07 && e.type === 'pointerup') {
				this.settle();
				if (this.show) {
					this.turnZ.velocity += 2.6;
					this.tell.touch();
				} else {
					this.tell.pick();
				}
			} else if (held.does === 'turn') {
				/* It goes on turning for as long as it was thrown */
				const late = e.type !== 'pointerup' || e.timeStamp - held.last.at > 90;
				const over = Math.cos(held.pitch) < 0 ? -1 : 1;
				const spin = late ? 0 : clamp(held.vx * GRIP * over, -24, 24);
				const tip = late || !this.show ? 0 : clamp(-held.vy * GRIP, -24, 24);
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
		const leave = (e: PointerEvent) => {
			if (!this.held && !this.show && e.pointerType === 'mouse') {
				this.settle();
			}
		};
		const pairs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave]] as const;
		for (const [name, run] of pairs) {
			canvas.addEventListener(name, run);
		}
		this.cleanups.push(() => pairs.forEach(([name, run]) => canvas.removeEventListener(name, run)));
	}

	/** Whether it is looking this way and the right way up. */
	private get faces() {
		return Math.cos(this.turnY.value) * Math.cos(this.turnX.value) > 0.4;
	}

	private grip() {
		this.turnX.config = this.turnY.config = FIRM;
		this.turnX.jump(this.turnX.value);
		this.turnY.jump(this.turnY.value);
	}

	/** It always ends up showing one of its two sides, the right way up. `spin` and `tip` are how far it would still go. */
	private settle(spin = 0, tip = 0) {
		const aside = this.show ? 0 : ASIDE;
		this.turnY.target = whole(this.turnY.target + spin - aside, Math.PI) + aside;
		this.turnX.target = whole(this.turnX.target + tip);
	}

	/** Looks ahead, by the shortest way. */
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

	/** The cut goes wherever the finger goes, from the side it came in. */
	private follow(x: number) {
		const held = this.held!;
		if (!this.progress && !held.way) {
			if (Math.abs(x - held.x) < 0.05) {
				return;
			}
			held.way = true;
			this.from = x > held.x ? 1 : -1;
		}
		const where = clamp((x * this.from + W / 2 + 0.04) / W);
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
		const front = this.from * (-W / 2 + this.progress * W);
		const g = this.group;
		if (this.show && Math.random() < 0.9) {
			this.show.spark(g.position.x + front, g.position.y + TEAR, 0.3, 2 + Math.floor((this.progress - this.ripped) * 40), 1.5, 0.3);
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

	/** Cuts it on its own, for whoever cannot or does not want to. */
	open() {
		if (this.state === 'falling') {
			/* Whoever is in a hurry gets it open as soon as it lands */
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
		Object.assign(this.fly, { x: 0, y: 0, z: 0, vx: 1.7 * this.from, vy: 3.4, spin: 0, turn: -3.4 * this.from });
		sound.rip(0.5);
		sound.charge(CHARGE);
		buzz(18);
	}

	/** A new one, from above. */
	refill(then?: () => void) {
		this.state = 'falling';
		this.progress = this.goal = this.ripped = 0;
		this.auto = this.banged = false;
		this.drawn = -1;
		this.y = this.h / this.ppu / 2 + H;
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

	/** Out of sight, with nothing left to open. */
	vanish() {
		this.state = 'gone';
		this.group.visible = false;
		this.deck.forEach((card) => {
			card.visible = false;
		});
		this.dirty = true;
	}

	/** From pixels of the canvas to the units of the scene. */
	at(x: number, y: number) {
		return { x: (x - this.mid.x) / this.ppu, y: (this.mid.y - y) / this.ppu };
	}

	/** Where the line to cut is, in pixels of the canvas. */
	get line() {
		return { x: this.mid.x, y: this.mid.y - TEAR * this.ppu, w: W * this.ppu };
	}

	/** Too late to put it back in the box. */
	get spent() {
		return this.state === 'off' || this.state === 'gone';
	}

	/** Something printed on it has changed. */
	reprint() {
		for (const label of this.labels) {
			label.needsUpdate = true;
		}
		this.dirty = true;
	}

	under(c: CanvasRenderingContext2D, w: number) {
		if (this.state === 'gone' || this.show) {
			return;
		}
		/* The shade it leaves on the table */
		const s = w / this.w;
		const high = clamp(this.y / 3);
		const x = this.mid.x * s;
		const y = (this.mid.y + (H / 2) * this.ppu * 1.03) * s;
		const r = W * 0.62 * this.ppu * s * (1 - high * 0.4);
		c.save();
		c.translate(x, y);
		c.scale(1, 0.13);
		const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
		g.addColorStop(0, `rgb(19 20 21 / ${0.34 * (1 - high)})`);
		g.addColorStop(1, 'rgb(19 20 21 / 0)');
		c.fillStyle = g;
		c.fillRect(-r, -r, r * 2, r * 2);
		c.restore();
	}

	/** The cards leave through the hole, go round once and fall into a pile. */
	private juggle(t: number) {
		const half = { x: this.w / this.ppu / 2, y: this.h / this.ppu / 2 };
		const wide = clamp(half.x - CARD * 0.36, 0.5, 2.5);
		const tall = clamp(half.y - CARD * 0.75, 0.6, 1.55);
		const full = this.pile.w / (CARD * this.ppu);
		this.deck.forEach((card, i) => {
			const out = clamp((t - i * 0.04) / 0.5);
			const back = soft(clamp((t - 0.98 - i * 0.035) / 0.42));
			const a = (i / COUNT) * Math.PI * 2 + 1.2 + t * 2.9;
			const e = 1 - (1 - out) ** 3;
			const ring = { x: Math.cos(a) * wide, y: 0.1 + Math.sin(a) * tall, z: 0.5 + Math.sin(a * 2) * 0.35 };
			const start = { x: 0, y: TEAR - CARD * 0.35, z: 0 };
			const end = { x: (this.pile.x - this.mid.x) / this.ppu, y: (this.mid.y - this.pile.y) / this.ppu, z: (COUNT - i) * 0.004 };
			card.visible = t > i * 0.04 || i === 0;
			card.position.set(mix(mix(start.x, ring.x, e), end.x, back), mix(mix(start.y, ring.y, e) + Math.sin(e * Math.PI) * 0.5, end.y, back), mix(mix(start.z, ring.z, e), end.z, back));
			const spin = (t * 8 + i * 1.1) * e;
			const whole = Math.round(((0.98 + i * 0.035 + 0.42) * 8 + i * 1.1) / Math.PI) * Math.PI;
			card.rotation.set(Math.sin(t * 5 + i) * 0.35 * e * (1 - back), mix(spin, whole, back), (a * 0.5 - 0.8) * e * (1 - back) * 0.35);
			card.scale.setScalar(mix(mix(0.62, 0.66, e), full, back));
		});
	}

	update(dt: number, time: number) {
		const { show } = this;
		if (show) {
			show.step(dt, time, { w: this.w, h: this.h });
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
		const { turnX, turnY, turnZ, squash, mouth, shiftX, shiftY, shiftS, group, strip, fly } = this;

		if (this.state === 'falling') {
			this.vy -= 26 * dt;
			this.y += this.vy * dt;
			if (this.y < 0) {
				this.y = 0;
				if (this.vy < -3) {
					sound.thud();
					squash.velocity -= 5;
					this.vy *= -0.24;
					show?.spark(0, -H / 2, 0.3, 26, 2.6, 0.25);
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
				this.rip(this.progress + Math.min((this.goal - this.progress) * Math.min(1, dt * 20), dt * 5.5) + 1e-4);
			}
		}

		/* Somebody inside is getting impatient */
		this.knock -= dt;
		if (this.knock < 0 && !calm && this.state === 'sealed' && !this.held) {
			this.knock = 2.6 + Math.random() * 3;
			turnZ.velocity += (Math.random() < 0.5 ? -1 : 1) * 1.7;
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
		for (const s of [turnX, turnY, turnZ, squash, mouth, shiftX, shiftY, shiftS]) {
			s.step(dt);
		}
		/* Every time a side goes by, a tick */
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
				show.party.start(this.mid.x, this.mid.y - TEAR * this.ppu, this.w, true);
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
			show.power = this.banged ? Math.max(0, 1 - after * 1.3) : charge * 0.9 + (this.state === 'cutting' ? this.progress * 0.22 : 0);
			const u = show.seam.material.uniforms;
			const ahead = this.faces;
			u.uFrom!.value = this.from;
			u.uFront!.value = this.from * (-1 + this.progress * 2);
			u.uPower!.value = ahead && this.state !== 'sealed' && this.state !== 'falling' ? (0.95 + 0.12 * Math.sin(time * 31)) * Math.max(0, 1 - after * 5) : 0;
			u.uOpen!.value = charge;
			u.uGuide!.value = this.state === 'sealed' && ahead && !this.held && Math.abs(shiftS.value - 1) < 0.05 ? ((time % 2.3) / 1.35) * 2.5 - 1.25 : -9;
			show.seam.visible = true;
		}

		const float = calm || this.state === 'falling' ? 0 : 1;
		const y = this.y + Math.sin(time * 1.5) * 0.035 * float * (off ? 0 : 1);
		group.position.set(shiftX.value, y + shiftY.value - slide, 0);
		group.rotation.set(turnX.value + Math.sin(time * 0.9) * 0.03 * float - after * 0.9, turnY.value + Math.sin(time * 0.7) * 0.06 * float, turnZ.value * 0.4 + after * 0.25 * this.from);
		const s = squash.value;
		const big = shiftS.value * (1 + charge * 0.09);
		group.scale.set(big / Math.sqrt(s), big * s, big);

		if (off && after > 0) {
			this.juggle(after);
			if (after > FLIGHT) {
				this.vanish();
				this.tell.open();
				return true;
			}
		} else {
			/* Waiting inside, a bit sunk so they do not show */
			const [first] = this.deck;
			first!.visible = this.state === 'cutting' || off;
			first!.position.set(group.position.x, group.position.y - 0.17, 0);
			first!.rotation.copy(group.rotation);
			first!.scale.setScalar(big);
		}
		group.visible = true;

		if (Math.abs(this.progress - this.drawn) > 0.002) {
			this.drawn = this.progress;
			this.top.forEach(t => t.bend(this.progress, this.from));
		}
		if (mouth.value > 0.001 || mouth.target > 0) {
			this.body.forEach(b => b.bend(mouth.value));
		} else if (this.dirty) {
			this.body.forEach(b => b.bend(0));
		}
		this.dirty = false;
		return true;
	}

	dispose() {
		this.deafen();
		this.show?.dispose();
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				o.geometry.dispose();
				(o.material as THREE.Material).dispose();
			}
		});
		for (const label of this.labels) {
			label.dispose();
		}
	}
}
