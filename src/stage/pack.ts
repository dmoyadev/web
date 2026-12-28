import * as THREE from 'three';
import { CARD_RATIO, cardBack } from '../lib/cardback';
import { solids } from '../lib/room';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { LABEL } from './label';
import { type View, lamps } from './workshop';

const W = 2;
const H = (W * LABEL.h) / LABEL.w;
const CRIMP = LABEL.crimp * H;
const TEAR = H / 2 - LABEL.tear * H;
const CARD = 1.62;
/** How much of the right side of the window his speech bubble takes when he hangs from the rail. */
const BUBBLE = 394;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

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
	/** The wrapper has come off: here is where the deck is, in pixels of the canvas. */
	open: (deck: { x: number; y: number; w: number }) => void;
	/** Somebody has started to tear. */
	start: () => void;
}

/** A booster pack that can be torn by the top, like a real one. */
export class Pack implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(20, 1, 0.1, 80);
	readonly label: THREE.CanvasTexture;
	private readonly group = new THREE.Group();
	private readonly strip = new THREE.Group();
	private readonly body: Sheet[];
	private readonly top: Sheet[];
	private readonly deck = new THREE.Group();
	private state: 'sealed' | 'tearing' | 'off' | 'gone' | 'falling' = 'falling';
	private progress = 0;
	private drawn = -1;
	private from: 1 | -1 = 1;
	private auto = false;
	private clock = 0;
	private y = 5;
	private vy = 0;
	private w = 1;
	private h = 1;
	/** Where its middle is. */
	private readonly mid = { x: 0, y: 0 };
	private ppu = 100;
	private held: { id: number; x: number; y: number; tear: boolean; far: number; start: number } | null = null;
	private ripped = 0;
	private knock = 3;
	private readonly fly = { x: 0, y: 0, z: 0, vx: 0, vy: 0, spin: 0, turn: 0 };
	private readonly turnX = new Spring(0, { stiffness: 90, damping: 9 });
	private readonly turnY = new Spring(-0.3, { stiffness: 90, damping: 9 });
	private readonly turnZ = new Spring(0, { stiffness: 190, damping: 6 });
	private readonly squash = new Spring(1, { stiffness: 260, damping: 9 });
	private readonly mouth = new Spring(0, { stiffness: 150, damping: 10 });
	private readonly cleanups: (() => void)[] = [];
	private dirty = true;
	private then: (() => void) | null = null;

	constructor(readonly canvas: HTMLCanvasElement, label: HTMLCanvasElement, private readonly tell: PackEvents) {
		this.label = new THREE.CanvasTexture(label);
		this.label.colorSpace = THREE.SRGBColorSpace;
		this.label.anisotropy = 8;
		const foil = (map: THREE.Texture | null, color: string) => {
			const m = new THREE.MeshPhysicalMaterial({ map, color, metalness: 0.32, roughness: 0.36, clearcoat: 0.42, clearcoatRoughness: 0.16, envMapIntensity: 0.62, iridescence: 0.55, iridescenceIOR: 1.7, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: map ? 0.16 : 0 });
			m.iridescenceThicknessMinimum = 180;
			m.iridescenceThicknessMaximum = 460;
			/* Bare foil on the inside */
			m.onBeforeCompile = (shader) => {
				shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.32, 0.35, 0.4); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (!gl_FrontFacing) { totalEmissiveRadiance *= 0.0; }');
			};
			return m;
		};
		const front = foil(this.label, '#ffffff');
		const back = foil(null, '#e23bb4');
		this.body = [new Sheet('body', 1, front), new Sheet('body', -1, back)];
		this.top = [new Sheet('strip', 1, front), new Sheet('strip', -1, back)];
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
		for (let i = 0; i < 3; i++) {
			const card = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
			card.position.set(0, i * 0.012, 0.012 - i * 0.012);
			this.deck.add(card);
		}
		this.scene.add(this.group, this.deck);
		lamps(this.scene, 1.1);
		if (isCalm()) {
			this.y = 0;
			this.state = 'sealed';
		}
		this.listen();
	}

	resized(w: number, h: number) {
		this.w = w;
		this.h = h;
		this.ppu = Math.min(h * 0.76, 590, innerHeight * 0.68, w * 0.74 * (H / W)) / H;
		const distance = h / this.ppu / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(0, 0, distance);
		this.camera.far = distance + 20;
		/* It steps aside for Dani's speech bubble if there is room for both, and in low windows it hangs higher, so that all
		   of it is in sight when the menu brings somebody here */
		const half = (W / 2) * this.ppu;
		const over = this.canvas.getBoundingClientRect().left + w / 2 + half - (innerWidth - BUBBLE);
		this.mid.x = w / 2 - (innerWidth >= 960 && over > 0 && w / 2 - half - over > 24 ? over : 0);
		this.mid.y = Math.min(h / 2, innerHeight / 2 + 36);
		this.camera.setViewOffset(w, h, w / 2 - this.mid.x, h / 2 - this.mid.y, w, h);
		this.dirty = true;
	}

	/** The part of the window it takes, with some air around it because it never stops moving. */
	private readonly where = () => {
		if (this.state === 'gone') {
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
			if (e.button || (this.state !== 'sealed' && this.state !== 'tearing') || this.auto || Math.abs(p.x) > W / 2 + 0.3 || Math.abs(p.y) > H / 2 + 0.3) {
				return;
			}
			const tear = p.y > TEAR - 0.34;
			if (tear && !this.progress) {
				this.from = p.x < 0 ? 1 : -1;
			}
			this.held = { id: e.pointerId, x: p.x, y: p.y, tear, far: 0, start: this.progress };
			this.squash.velocity -= 1.6;
			canvas.setPointerCapture(e.pointerId);
			sound.press();
		};
		const move = (e: PointerEvent) => {
			const p = at(e);
			if (this.held?.id === e.pointerId) {
				this.held.far = Math.max(this.held.far, Math.hypot(p.x - this.held.x, p.y - this.held.y));
				if (this.held.tear) {
					this.rip(this.held.start + ((p.x - this.held.x) * this.from) / (W * 0.86));
				} else {
					this.turnY.target = clamp((p.x - this.held.x) * 0.8, -1.1, 1.1);
					this.turnX.target = clamp((this.held.y - p.y) * 0.5, -0.6, 0.6);
				}
			} else if (e.pointerType === 'mouse') {
				this.turnY.target = clamp(p.x / 3, -1, 1) * 0.5;
				this.turnX.target = clamp(-p.y / 3, -1, 1) * 0.26;
			}
		};
		const up = (e: PointerEvent) => {
			if (this.held?.id !== e.pointerId) {
				return;
			}
			const { far, tear } = this.held;
			this.held = null;
			if (far < 0.06 && e.type === 'pointerup') {
				this.open();
			} else if (!tear) {
				sound.boing(Math.min(1, far / 2), 200);
				this.turnX.target = 0;
				this.turnY.target = -0.22;
			} else if (this.progress > 0.6) {
				this.auto = true;
			}
		};
		const leave = () => {
			if (!this.held) {
				this.turnX.target = 0;
				this.turnY.target = -0.22;
			}
		};
		const pairs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave]] as const;
		for (const [name, run] of pairs) {
			canvas.addEventListener(name, run);
		}
		this.cleanups.push(() => pairs.forEach(([name, run]) => canvas.removeEventListener(name, run)));
	}

	private rip(to: number) {
		if (this.state === 'off' || to <= this.progress) {
			return;
		}
		if (this.state === 'sealed') {
			this.state = 'tearing';
			this.tell.start();
		}
		this.progress = Math.min(1, to);
		if (this.progress - this.ripped > 0.1) {
			sound.rip(this.progress - this.ripped);
			this.ripped = this.progress;
			this.turnZ.velocity += (Math.random() - 0.5) * 1.4;
		}
		if (this.progress > 0.94) {
			this.comeOff();
		}
	}

	/** Tears it on its own, for whoever presses the button. */
	open() {
		if (this.state === 'falling') {
			/* Whoever is in a hurry gets it open as soon as it lands */
			this.then ??= () => this.open();
			return;
		}
		if (this.state !== 'sealed' && this.state !== 'tearing') {
			return;
		}
		if (this.state === 'sealed') {
			this.state = 'tearing';
			this.tell.start();
		}
		this.auto = true;
	}

	private comeOff() {
		this.progress = 1;
		this.state = 'off';
		this.clock = 0;
		this.mouth.target = 1;
		this.squash.velocity += 2.4;
		Object.assign(this.fly, { x: 0, y: 0, z: 0, vx: 1.5 * this.from, vy: 3.1, spin: 0, turn: -2.8 * this.from });
		sound.rip(0.5);
		sound.pop(4);
	}

	/** A new one, from above. It opens as soon as it lands. */
	refill(then: () => void) {
		this.state = 'falling';
		this.progress = this.ripped = 0;
		this.auto = false;
		this.drawn = -1;
		this.y = this.h / this.ppu / 2 + H;
		this.vy = 0;
		this.mouth.jump(0);
		this.turnZ.jump((Math.random() - 0.5) * 0.5);
		this.turnZ.target = 0;
		this.strip.position.set(0, 0, 0);
		this.strip.rotation.set(0, 0, 0);
		this.then = then;
		this.dirty = true;
	}

	get sealed() {
		return this.state === 'sealed';
	}

	/** Something printed on it has changed. */
	reprint() {
		this.label.needsUpdate = true;
		this.dirty = true;
	}

	under(c: CanvasRenderingContext2D, w: number) {
		if (this.state === 'gone') {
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
		g.addColorStop(0, `rgb(19 20 21 / ${0.34 * (1 - high) * (this.state === 'off' ? Math.max(0, 1 - this.clock * 3) : 1)})`);
		g.addColorStop(1, 'rgb(19 20 21 / 0)');
		c.fillStyle = g;
		c.fillRect(-r, -r, r * 2, r * 2);
		c.restore();
	}

	update(dt: number, time: number) {
		if (this.state === 'gone') {
			const was = this.dirty;
			this.dirty = false;
			return was;
		}
		const calm = isCalm();
		this.clock += dt;
		const { turnX, turnY, turnZ, squash, mouth, group, deck, strip, fly } = this;

		if (this.state === 'falling') {
			this.vy -= 26 * dt;
			this.y += this.vy * dt;
			if (this.y < 0) {
				this.y = 0;
				if (this.vy < -3) {
					sound.thud();
					squash.velocity -= 5;
					this.vy *= -0.24;
				} else {
					this.vy = 0;
					this.state = 'sealed';
					this.then?.();
					this.then = null;
				}
			}
		}
		if (this.auto && this.state === 'tearing') {
			this.rip(this.progress + dt * 1.9 + 1e-4);
		}

		/* Somebody inside is getting impatient */
		this.knock -= dt;
		if (this.knock < 0 && !calm && this.state === 'sealed') {
			this.knock = 2.6 + Math.random() * 3;
			turnZ.velocity += (Math.random() < 0.5 ? -1 : 1) * 1.7;
			squash.velocity += 0.9;
		}
		if (this.state === 'off') {
			turnX.target = turnY.target = 0;
		}
		for (const s of [turnX, turnY, turnZ, squash, mouth]) {
			s.step(dt);
		}
		let slide = 0;
		if (this.state === 'off') {
			slide = Math.max(0, this.clock - 0.24) ** 2 * 13;
			fly.vy -= 9.5 * dt;
			fly.x += fly.vx * dt;
			fly.y += fly.vy * dt;
			fly.z += 1.2 * dt;
			fly.spin += fly.turn * dt;
			strip.position.set(fly.x, fly.y + slide, fly.z);
			strip.rotation.z = fly.spin;
			strip.rotation.x = -fly.y * 0.4;
		}
		const float = calm || this.state === 'falling' ? 0 : 1;
		const y = this.y + Math.sin(time * 1.5) * 0.035 * float * (this.state === 'off' ? 0 : 1);
		group.position.set(0, y - slide, 0);
		group.rotation.set(turnX.value + Math.sin(time * 0.9) * 0.03 * float, turnY.value + Math.sin(time * 0.7) * 0.06 * float, turnZ.value * 0.4);
		const s = squash.value;
		group.scale.set(1 / Math.sqrt(s), s, 1);

		/* The deck stays where it is while the wrapper goes down */
		const free = this.state === 'off' ? clamp((this.clock - 0.2) / 0.3) : 0;
		deck.visible = this.state === 'off' || this.state === 'tearing';
		deck.position.set(0, (y - 0.17) * (1 - free) , 0);
		deck.rotation.set(group.rotation.x * (1 - free), group.rotation.y * (1 - free), group.rotation.z * (1 - free));
		if (this.state === 'off' && this.clock > 0.62) {
			this.state = 'gone';
			this.dirty = true;
			deck.visible = false;
			group.visible = false;
			this.tell.open({ x: this.mid.x, y: this.mid.y, w: CARD * this.ppu });
			return true;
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
		for (const run of this.cleanups) {
			run();
		}
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				o.geometry.dispose();
				(o.material as THREE.Material).dispose();
			}
		});
		this.label.dispose();
	}
}
