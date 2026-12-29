import * as THREE from 'three';
import { Coil, bend } from '../three/coil';
import { studio } from '../three/studio';
import { type FaceName, Mascot } from '../three/mascot';
import { Cat } from '../three/cat';
import type { CatMeshes } from '../three/models/cat';
import type { HeadMeshes } from '../three/models/head';
import type { Parts } from '../three/models/toys';
import { isCalm, onCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Letter } from './letter';
import { Bit, scatter } from './bits';
import { Party } from './party';
import { Pile } from './pile';
import { type Tread, Walker } from './walker';
import { hasRoom } from '../lib/room';
import { wire } from './workshop';

export const INK = '#131415';
export const colors = { yellow: '#fff05e', pink: '#ff5ed6', green: '#7bff5e', blue: '#5ebaff' } as const;

export interface StageElements {
	canvas: HTMLCanvasElement;
	/** Section and box where the name has to fit. */
	hero: HTMLElement;
	word: HTMLElement;
	/** Section and box of the goodbye. */
	end: HTMLElement;
	endWord: HTMLElement;
	/** The invisible button over his head. */
	handle: HTMLElement;
	/** The small print under the goodbye. The springs that rain there land on top of it. */
	strip: HTMLElement;
	/** An empty spot next to the button that lets go of him. */
	nook: HTMLElement;
	/** The staircase, one step per job. */
	stairs: HTMLElement;
	/** The camp, where he puts his neckerchief on. */
	camp: HTMLElement;
}

export type StageEvent =
	| { type: 'pull'; strain: number }
	| { type: 'poke' }
	| { type: 'headphones' }
	| { type: 'dizzy' }
	| { type: 'asleep' }
	| { type: 'awake' }
	| { type: 'bit' }
	| { type: 'cat' }
	| { type: 'home' }
	| { type: 'fast' }
	| { type: 'mode'; mode: Mode };

export type Mode = 'hero' | 'rail' | 'end';

interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

const GAP = 0.36;
/** Where the header ends, in pixels. */
const HEADER = 66;
const RADIUS = 0.145;
/** On windows taller than this his head goes above the name instead of on top of the i. The same as in `HeroSection.vue`. */
const TALL = '(max-aspect-ratio: 4/5)';
const NAME = ['d', 'a', 'n'] as const;
const NAME_COLORS = [colors.yellow, colors.pink, colors.green];

/** Where an element is on the page, whatever transform it is wearing right now. */
const page = (el: HTMLElement): Box => {
	let x = 0;
	let y = 0;
	for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
		x += e.offsetLeft;
		y += e.offsetTop;
	}
	return { x, y, w: el.offsetWidth, h: el.offsetHeight };
};

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
	const t = clamp((v - a) / (b - a || 1e-6));
	return t * t * (3 - 2 * t);
};

export class Stage {
	private readonly renderer: THREE.WebGLRenderer;
	private readonly scene = new THREE.Scene();
	private readonly camera = new THREE.PerspectiveCamera(26, 1, 10, 10000);
	private readonly lights: THREE.DirectionalLight[] = [];

	private readonly letters = NAME.map((ch, i) => new Letter(ch, NAME_COLORS[i]!, true));
	private readonly goodbye = [new Letter('¡', colors.green), new Letter('e', colors.yellow), new Letter('a', colors.pink)];
	private readonly name = new THREE.Group();
	private readonly bye = new THREE.Group();
	private readonly bits: Bit[] = [];
	private readonly pile = new Pile();
	private readonly confetti = new Party();
	private readonly walker = new Walker();
	private camp: Box = { x: 0, y: 0, w: 1, h: 1 };
	private readonly neck: Coil;
	private mascot: Mascot | null = null;
	private cat: Cat | null = null;
	private readonly catRoll = new Spring(0, { stiffness: 110, damping: 6 });
	/** The cat sits on the first letter of the goodbye, and hops to the next one when there is no "¡" to sit on. */
	private perch = 0;
	private hop: { x: number; y: number; t: number } | null = null;
	private neckRest = 100;
	private spanish = true;

	/** Sizes. W and H are the canvas; vh is what can be seen, which changes with the phone's address bar. */
	private W = 1;
	private H = 1;
	private vh = 1;
	private pageHeight = 1;
	private hero: Box = { x: 0, y: 0, w: 1, h: 1 };
	private end: Box = { x: 0, y: 0, w: 1, h: 1 };
	private tall = false;
	private xh = 100;
	private base = { x: 0, y: 0 };
	private home = { x: 0, y: 0, size: 50, roll: 0 };
	private endXh = 100;
	private endHome = { x: 0, y: 0, size: 50 };
	private nook = { x: 0, y: 0, size: 0 };
	private rail = { x: 0, size: 30, top: 100, bottom: 100 };
	private sharpness = 1;
	private readonly pace = { last: 0, spent: 0, frames: 0, before: 0, settled: false };

	/** His head: where it is, in pixels from the top left of the window. */
	readonly x = new Spring(0, { stiffness: 150, damping: 9 });
	readonly y = new Spring(0, { stiffness: 150, damping: 9 });
	private readonly size = new Spring(1, { stiffness: 170, damping: 15 });
	private readonly roll = new Spring(0, { stiffness: 130, damping: 7 });
	private readonly yaw = new Spring(0, { stiffness: 120, damping: 14 });
	private readonly pitch = new Spring(0, { stiffness: 120, damping: 14 });
	private readonly squash = new Spring(1, { stiffness: 420, damping: 11 });
	private readonly bow = new Spring(0, { stiffness: 160, damping: 6 });
	private spin = 0;

	private pointer = { x: -9999, y: -9999, vx: 0, vy: 0, seen: false, at: 0, touch: false };
	private grabbed: { dx: number; dy: number; startX: number; startY: number; moved: number; mode: Mode; touch: boolean } | null = null;
	/** The pointer is on his headphones. */
	private tempted = false;
	private presses = 0;
	/** How far down something is pulling him, in heads. */
	private braced = 0;
	/** The hand of somebody who is not here: how far it has taken his head, in heads, and until when. */
	private ghost: { x: number; y: number; until: number } | null = null;
	private shaken = 0;
	private feeling: { face: FaceName; until: number } | null = null;
	private glance = { x: 0, y: 0, next: 2 };
	private lastTouch = 0;
	private asleep = false;
	private time = 0;
	private scroll = 0;
	private lastScroll = 0;
	private scrollSpeed = 0;
	private flight: { from: number; t: number; length: number } | null = null;
	private wave = 3.2;
	private rush = 0;
	private mode: Mode = 'hero';
	private endShown = false;
	private frame = 0;
	private last = 0;
	private running = false;
	private skipped = 0;
	private calm: boolean;
	private entered = false;
	private readonly listeners = new Set<(e: StageEvent) => void>();
	private readonly cleanups: (() => void)[] = [];
	private queue: { at: number; run: () => void }[] = [];
	private readonly a = new THREE.Vector3();
	private readonly b = new THREE.Vector3();
	private readonly c = new THREE.Vector3();
	private readonly d = new THREE.Vector3();
	private lynx = false;

	constructor(private readonly el: StageElements) {
		this.renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
		this.renderer.toneMapping = THREE.NeutralToneMapping;
		this.renderer.setClearColor(0, 0);
		this.scene.environment = studio(this.renderer);
		this.scene.environmentIntensity = 1.05;
		const key = new THREE.DirectionalLight('#fff4e8', 2.2);
		key.position.set(-3, 7, 9);
		const rimA = new THREE.DirectionalLight(colors.blue, 2.4);
		rimA.position.set(9, 4, -6);
		const rimB = new THREE.DirectionalLight(colors.pink, 2.2);
		rimB.position.set(-9, 2, -6);
		this.lights.push(key, rimA, rimB);
		this.scene.add(...this.lights, this.name, this.bye, this.pile.group, this.confetti.group, this.walker.coil.mesh);

		this.calm = isCalm();
		for (const letter of this.letters) {
			this.name.add(letter.coil.mesh);
		}
		for (const letter of this.goodbye) {
			this.bye.add(letter.coil.mesh);
		}
		this.neck = new Coil({ turns: 46, radius: 20, wire: 4, color: colors.blue, segments: 18, sides: 9 });
		this.neck.mesh.visible = false;
		this.scene.add(this.neck.mesh);
		this.measure();
		this.listen();
	}

	on(run: (e: StageEvent) => void) {
		this.listeners.add(run);
		return () => this.listeners.delete(run);
	}

	private tell(e: StageEvent) {
		for (const run of this.listeners) {
			run(e);
		}
	}

	/* ---------- Sizes ---------- */

	measure() {
		const { canvas, word, endWord } = this.el;
		const W = canvas.clientWidth || innerWidth;
		const H = canvas.clientHeight || innerHeight;
		const changed = W !== this.W || H !== this.H;
		this.W = W;
		this.H = H;
		this.vh = innerHeight;
		this.scroll = scrollY;
		this.pageHeight = document.documentElement.scrollHeight;
		this.hero = page(word);
		this.end = page(endWord);
		if (changed) {
			this.sharpen(this.sharpness);
			const distance = H / 2 / Math.tan((this.camera.fov / 2) * Math.PI / 180);
			this.camera.aspect = W / H;
			this.camera.position.set(0, 0, distance);
			this.camera.near = distance * 0.3;
			this.camera.far = distance * 2.4;
			this.camera.updateProjectionMatrix();
		}

		/* The name. Everything is measured in letters, so it always has the shape of its picture (dev/pictures.mjs) and one can take over from the other */
		const h = this.hero;
		this.tall = matchMedia(TALL).matches;
		const total = 0.9 + 0.9 + 0.88 + 0.3 + GAP * 3;
		this.xh = this.tall ? Math.min(h.w / 4.75, h.h / 3.98) : Math.min(h.w / 5.2, h.h / 2.69);
		const xh = this.xh;
		this.home.size = xh * (this.tall ? 0.82 : 0.5);
		const left = this.tall ? h.x + 0.18 * xh : h.x + (h.w - total * xh) / 2;
		const floor = h.y + h.h - 0.19 * xh;
		let x = 0;
		this.letters.forEach((letter) => {
			letter.layout(x, xh, RADIUS, xh < 130 ? 0.04 : 0.034);
			x += (letter.width + GAP) * xh;
		});
		this.base.x = left + x + 0.15 * xh;
		this.base.y = floor;
		this.name.userData = { x: left, y: floor };
		if (this.tall) {
			this.home.x = this.base.x - 0.5 * xh;
			this.home.y = floor - xh * 1.46 - this.home.size * 0.93;
			this.home.roll = 0.08;
		} else {
			this.home.x = this.base.x;
			this.home.y = floor - xh * 1.03 - this.home.size * 0.93;
			this.home.roll = -0.05;
		}

		this.neckRest = Math.hypot(this.home.x - this.base.x, this.base.y - this.home.y - this.home.size * 0.62) * 1.04;
		this.layoutGoodbye();
		const nook = page(this.el.nook);
		this.nook = { x: nook.x + nook.w / 2, y: nook.y + nook.h * 0.6, size: Math.min(nook.w / 2.7, nook.h / 2.75) };

		this.pile.resize(W, page(this.el.strip).y);
		this.camp = page(this.el.camp);
		const steps = [...this.el.stairs.querySelectorAll<HTMLElement>('.step')].map(page);
		const room = steps.length > 1 ? steps[0]!.x - steps[1]!.x : 80;
		this.walker.layout(steps.map((b): Tread => ({ x: b.x + room / 2, y: b.y })), room);

		/* The rail */
		const wide = W >= 1000;
		this.rail.size = wide ? 31 : W >= 700 ? 26 : 19;
		this.rail.x = wide ? W - 62 : W >= 700 ? W - 46 : W - 21;
		this.rail.top = wide ? 128 : 108;
		this.rail.bottom = this.vh - (wide ? 96 : 84);

		if (changed || !this.bits.length) {
			this.makeBits();
		}
		this.placeBits();
	}

	private sharpen(sharpness: number) {
		this.sharpness = sharpness;
		this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (this.W * this.H))) * sharpness);
		this.renderer.setSize(this.W, this.H, false);
	}

	/**
	 * Smooth beats sharp: if the device cannot keep up, the canvas gives some pixels away.
	 * If that changes nothing the brake is somewhere else (a phone saving battery runs at 30), so it takes them back.
	 */
	private keepUp(now: number) {
		const { pace } = this;
		const gap = now - pace.last;
		pace.last = now;
		if (pace.settled || this.time < 2.5 || gap > 250) {
			return;
		}
		pace.spent += gap;
		if (++pace.frames < 80) {
			return;
		}
		const average = pace.spent / pace.frames;
		pace.frames = pace.spent = 0;
		if (pace.before && average > pace.before * 0.85) {
			pace.settled = true;
			this.sharpen(this.sharpness / 0.7);
		} else if (average > 24 && this.sharpness > 0.5) {
			pace.before = average;
			this.sharpen(this.sharpness * 0.7);
		} else {
			pace.before = 0;
		}
	}

	/** "¡ea!" in Spanish and "ea!" in English, which only closes its exclamations. */
	private layoutGoodbye(keep = false) {
		const e = this.end;
		/* Between the "¡" and the "e" there has to be room for some whiskers */
		const opening = this.spanish ? 0.42 + 0.63 : RADIUS;
		const widths = opening + 0.92 + GAP * 0.9 + 0.9 + 0.72 + 0.55;
		/* The foot of the "¡" hangs below the line. Without it there is nothing down there, but the cat is on top of the "e" */
		const foot = this.spanish ? 0.66 : 0.34;
		this.endXh = Math.min(e.w / widths, e.h / ((this.spanish ? 1.46 : 1.9) + foot));
		const xh = this.endXh;
		const left = e.x + (e.w - widths * xh) / 2;
		const floor = e.y + e.h - xh * foot;
		const [mark, first, second] = this.goodbye as [Letter, Letter, Letter];
		const was = this.bye.userData as { x?: number; y?: number };
		const moved = [keep, (was.x ?? left) - left, floor - (was.y ?? floor)] as const;
		this.bye.userData = { x: left, y: floor };
		mark.layout(0.27 * xh, xh, RADIUS, 0.036, ...moved);
		first.layout(opening * xh, xh, RADIUS, 0.036, ...moved);
		second.layout((opening + 0.92 + GAP * 0.9) * xh, xh, RADIUS, 0.036, ...moved);
		this.endHome.size = xh * 0.43;
		this.endHome.x = left + (opening + 0.92 + GAP * 0.9 + 0.9 + 0.72) * xh;
		this.endHome.y = floor - xh * 0.24;
	}

	setLanguage(lang: 'es' | 'en') {
		const spanish = lang === 'es';
		if (spanish === this.spanish) {
			return;
		}
		this.spanish = spanish;
		this.layoutGoodbye(true);
		const mark = this.goodbye[0]!;
		if (!spanish) {
			mark.leave();
		} else if (this.endShown) {
			if (this.calm) {
				mark.settle();
			} else {
				mark.fall(this.vh * 0.9);
			}
		}
	}

	private makeBits() {
		const specs = scatter(this.tall);
		const zoom = this.tall ? 0.56 : clamp(this.W / 1440, 0.7, 1.15);
		if (this.bits.length === specs.length && this.bits.every((bit, i) => bit.spec === specs[i] && Math.abs(bit.zoom / zoom - 1) < 0.02)) {
			return;
		}
		for (const bit of this.bits) {
			this.scene.remove(bit.coil.mesh);
			bit.coil.dispose();
		}
		this.bits.length = 0;
		for (const spec of specs) {
			const bit = new Bit(spec, zoom);
			this.bits.push(bit);
			this.scene.add(bit.coil.mesh);
			if (this.entered) {
				bit.enter(0);
			}
		}
	}

	/**
	 * Every loose spring looks for a gap around the place it was drawn in: not over the texts, nor the buttons, nor the
	 * name, nor another spring. If there is no room for one, it stays at home.
	 */
	private placeBits() {
		const section = page(this.el.hero);
		const { xh, home, base, W } = this;
		const name = this.name.userData as { x: number; y: number };
		const busy: Box[] = [...this.el.hero.querySelectorAll<HTMLElement>('.tilt__word, p, .spring-button')].map(page);
		busy.push({ x: 0, y: 0, w: W, h: W < 700 ? 66 : 84 });
		for (const letter of this.letters) {
			const tall = letter.char === 'd' ? 1.52 : 1.02;
			busy.push({ x: name.x + letter.left - RADIUS * xh, y: name.y - tall * xh - RADIUS * xh, w: letter.width * xh + RADIUS * xh * 2, h: (tall + RADIUS * 2) * xh });
		}
		busy.push({ x: home.x - home.size * 1.42, y: home.y - home.size * 1.95, w: home.size * 2.84, h: home.size * 3 });
		busy.push({ x: Math.min(home.x, base.x) - RADIUS * xh * 1.3, y: home.y, w: Math.abs(home.x - base.x) + RADIUS * xh * 2.6, h: base.y - home.y + RADIUS * xh });
		if (W >= 700) {
			/* And what he says goes here. On a phone there is no room to spare, so they step aside when he talks */
			const ear = home.size * 1.42;
			busy.push({ x: hasRoom(W - home.x - ear) ? home.x + ear : home.x - ear - 262, y: home.y - 72, w: 262, h: 100 });
		}

		const placed: { x: number; y: number; r: number }[] = [];
		const floor = this.hero.y + this.hero.h;
		for (const bit of this.bits) {
			const { spec, reach: r } = bit;
			const x0 = spec.x * section.w;
			const y0 = spec.y * (floor - section.y) + section.y;
			let found: { x: number; y: number } | null = null;
			for (let i = 0; i < 420 && !found; i++) {
				const far = Math.sqrt(i) * 13;
				const x = clamp(x0 + Math.cos(i * 2.4) * far, r * 0.8, W - r * 0.8);
				const y = y0 + Math.sin(i * 2.4) * far;
				if (y < section.y + r || y > floor - r * 0.4) {
					continue;
				}
				/* It does not scroll quite like the page, so on its way out it needs a bit more room */
				const drift = spec.depth * y;
				const top = y - r - Math.max(0, drift) - 6;
				const bottom = y + r + Math.max(0, -drift) + 6;
				const clear = busy.every(b => x + r + 5 < b.x || x - r - 5 > b.x + b.w || bottom < b.y || top > b.y + b.h)
					&& placed.every(p => Math.hypot(p.x - x, p.y - y) > p.r + r + 8);
				if (clear) {
					found = { x, y };
				}
			}
			if (found) {
				placed.push({ ...found, r });
				bit.moveTo(found.x, found.y);
			}
			bit.homeless = !found;
		}
	}

	/* ---------- Hands ---------- */

	private listen() {
		const add = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
			addEventListener(name, run, options);
			this.cleanups.push(() => removeEventListener(name, run, options));
		};
		add('pointermove', (e) => {
			const now = performance.now();
			const dt = Math.max(8, now - this.pointer.at);
			if (this.pointer.seen && dt < 120) {
				this.pointer.vx = mix(this.pointer.vx, ((e.clientX - this.pointer.x) / dt) * 1000, 0.5);
				this.pointer.vy = mix(this.pointer.vy, ((e.clientY - this.pointer.y) / dt) * 1000, 0.5);
			}
			Object.assign(this.pointer, { x: e.clientX, y: e.clientY, seen: true, at: now, touch: e.pointerType === 'touch' });
			this.touched();
			if (!this.grabbed && this.mode === 'hero' && e.pointerType !== 'touch') {
				this.sweep();
			} else if (this.mode === 'end' && this.pile.active) {
				this.pile.push(e.clientX, e.clientY + scrollY, this.pointer.vx, this.pointer.vy);
			}
		}, { passive: true });
		add('scroll', () => this.touched(), { passive: true });
		add('keydown', () => this.touched(), { passive: true });
		const size = new ResizeObserver(() => this.measure());
		size.observe(document.body);
		this.cleanups.push(() => size.disconnect());
		add('resize', () => this.measure());
		this.cleanups.push(onCalm((calm) => {
			this.calm = calm;
		}));
		const onVisible = () => {
			this.last = 0;
		};
		document.addEventListener('visibilitychange', onVisible);
		this.cleanups.push(() => document.removeEventListener('visibilitychange', onVisible));

		const { handle, hero, end } = this.el;
		const down = (e: PointerEvent) => {
			if (e.button) {
				return;
			}
			handle.setPointerCapture(e.pointerId);
			this.grabbed = { dx: this.x.value - e.clientX, dy: this.y.value - e.clientY, startX: e.clientX, startY: e.clientY, moved: 0, mode: this.mode, touch: e.pointerType === 'touch' };
			Object.assign(this.pointer, { x: e.clientX, y: e.clientY, vx: 0, vy: 0, seen: true, at: performance.now() });
			this.squash.velocity -= 3;
			this.touched();
			sound.press();
		};
		const move = (e: PointerEvent) => {
			if (!this.grabbed) {
				return;
			}
			this.grabbed.moved = Math.max(this.grabbed.moved, Math.hypot(e.clientX - this.grabbed.startX, e.clientY - this.grabbed.startY));
			if (this.grabbed.mode === 'rail' && this.grabbed.moved > 5) {
				const p = clamp((e.clientY + this.grabbed.dy - this.rail.top) / (this.rail.bottom - this.rail.top));
				scrollTo({ top: p * (this.pageHeight - this.vh), behavior: 'instant' });
			}
		};
		const up = () => {
			if (!this.grabbed) {
				return;
			}
			const { moved, startX, startY, touch } = this.grabbed;
			this.grabbed = null;
			if (moved < 7) {
				this.poke({ x: startX, y: startY, touch });
			} else {
				this.release();
			}
		};
		handle.addEventListener('pointerdown', down);
		handle.addEventListener('pointermove', move);
		handle.addEventListener('pointerup', up);
		handle.addEventListener('pointercancel', up);
		const onKey = (e: MouseEvent) => {
			/* Pointer clicks have already been dealt with; this one comes from the keyboard */
			if (e.detail === 0) {
				this.poke();
			}
		};
		handle.addEventListener('click', onKey);
		/* With the keyboard you get to him from the last link, and by then he may be above the window */
		const onFocus = () => {
			if (handle.matches(':focus-visible') && (this.y.value < 80 || this.y.value > this.vh - 60)) {
				scrollTo({ top: (this.mode === 'end' ? this.endHome.y : this.home.y) - this.vh * 0.45, behavior: 'instant' });
			}
		};
		handle.addEventListener('focus', onFocus);
		this.cleanups.push(() => {
			handle.removeEventListener('pointerdown', down);
			handle.removeEventListener('pointermove', move);
			handle.removeEventListener('pointerup', up);
			handle.removeEventListener('pointercancel', up);
			handle.removeEventListener('click', onKey);
			handle.removeEventListener('focus', onFocus);
		});

		/* Letters and loose springs can be grabbed too. They live in the canvas, so the sections do the listening */
		for (const [section, group, letters] of [[hero, this.name, this.letters], [end, this.bye, this.goodbye]] as const) {
			let held: { letter: Letter; index: number; far: number; id: number } | null = null;
			const local = (e: PointerEvent) => ({ x: e.clientX - (group.userData.x - scrollX), y: group.userData.y - scrollY - e.clientY });
			const find = (e: PointerEvent) => {
				const p = local(e);
				let best: { letter: Letter; index: number; i: number; distance: number } | null = null;
				letters.forEach((letter, i) => {
					const hit = letter.nearest(p.x, p.y);
					if (letter.state === 'letter' && hit.distance < letter.size * 0.3 && (!best || hit.distance < best.distance)) {
						best = { letter, i, ...hit };
					}
				});
				return best as { letter: Letter; index: number; i: number; distance: number } | null;
			};
			const start = (e: PointerEvent) => {
				if (e.button || (e.target as Element).closest('a, button, input')) {
					return;
				}
				if (section === end && this.cat?.group.visible && Math.hypot(e.clientX - this.catAt.x, e.clientY - this.catAt.y) < this.catAt.r * 1.05) {
					this.pet();
				}
				const hit = find(e);
				if (hit) {
					const p = local(e);
					hit.letter.grab = { index: hit.index, x: p.x, y: p.y };
					hit.letter.pluck(hit.index / 15, 1);
					held = { letter: hit.letter, index: hit.i, far: 0, id: e.pointerId };
					sound.pluck(hit.i * 2 + Math.round((hit.index / 15) * 2));
					if (e.pointerType !== 'touch') {
						section.setPointerCapture(e.pointerId);
						e.preventDefault();
					}
				} else if (section === end) {
					const hits = this.pile.burst(e.clientX, e.clientY + scrollY + 20, 1);
					for (let i = 0; i < Math.min(4, hits); i++) {
						sound.pluck(3 + Math.floor(Math.random() * 8), 0.2, i * 0.05);
					}
				} else if (section === hero) {
					const bit = this.bits.find(b => b.hit(e.clientX, e.clientY));
					if (this.isStem(e.clientX, e.clientY)) {
						this.neckKick(0.7);
						this.squash.velocity -= 4;
						sound.pluck(6);
					} else if (bit) {
						bit.jump();
						sound.pluck(5 + Math.floor(Math.random() * 6), 0.3);
						this.tell({ type: 'bit' });
					}
				}
			};
			const drag = (e: PointerEvent) => {
				if (held && e.pointerId === held.id) {
					const p = local(e);
					held.letter.grab!.x = p.x;
					held.letter.grab!.y = p.y;
					held.far = Math.max(held.far, held.letter.strain);
				}
			};
			const stop = (e: PointerEvent) => {
				if (held && e.pointerId === held.id) {
					held.letter.grab = null;
					if (held.far > 0.25) {
						sound.boing(held.far, 210);
						held.letter.pluck(0.5, 1.6);
					}
					held = null;
				}
			};
			section.addEventListener('pointerdown', start);
			section.addEventListener('pointermove', drag);
			section.addEventListener('pointerup', stop);
			section.addEventListener('pointercancel', stop);
			this.cleanups.push(() => {
				section.removeEventListener('pointerdown', start);
				section.removeEventListener('pointermove', drag);
				section.removeEventListener('pointerup', stop);
				section.removeEventListener('pointercancel', stop);
			});
		}
	}

	/** The stem of the i is his neck, and it plays its note like the other letters. */
	private isStem(x: number, y: number) {
		const reach = this.neck.uniforms.uRadius.value * 1.3;
		return this.neck.points.some(p => Math.hypot(p.x + this.W / 2 - x, this.H / 2 - p.y - y) < reach);
	}

	private touched() {
		this.lastTouch = this.time;
		if (this.asleep) {
			this.asleep = false;
			this.feel('surprised', 0.9);
			this.squash.velocity += 4;
			this.tell({ type: 'awake' });
		}
	}

	/** The pointer brushes the letters as it goes past. */
	private sweep() {
		const { x, y, vx, vy } = this.pointer;
		const speed = Math.hypot(vx, vy);
		if (speed < 60) {
			return;
		}
		const limit = Math.min(1, 900 / speed) * 0.16;
		const lx = x - this.name.userData.x;
		const ly = this.name.userData.y - this.scroll - y;
		for (const letter of this.letters) {
			letter.push(lx, ly, vx * limit, -vy * limit, this.xh * 0.42);
		}
		for (const bit of this.bits) {
			bit.push(x, y, vx, vy);
		}
	}

	feel(face: FaceName, seconds: number) {
		this.feeling = { face, until: this.time + seconds };
	}

	speak(seconds: number) {
		this.mascot?.speak(seconds);
	}

	/** Everything becomes a wire frame. */
	setLynx(on: boolean) {
		this.lynx = on;
		this.mascot?.lynx(on);
		this.cat?.lynx(on);
		wire(this.scene, on);
		this.nudge(0.6);
		this.squash.velocity -= 6;
	}

	wear(headphones: boolean) {
		this.mascot?.wear(headphones);
	}

	/** The neckerchief of his scout group. */
	dress(scarf: Parts) {
		this.mascot?.dress(scarf);
		if (this.lynx) {
			wire(this.scene, true);
		}
	}

	/** Springs everywhere, out of his head. */
	party() {
		if (!this.calm) {
			this.confetti.start(this.x.value, this.y.value, this.W);
		}
		this.feel('laughing', 3);
		this.squash.velocity += 8;
	}

	/** Gives the spring of the staircase a push: down to the last step, and back. */
	pushSlinky() {
		this.walker.push();
		this.lastTouch = this.time;
	}

	/** Where that spring is, for the button that goes with it. In pixels of the page. */
	get slinky() {
		return this.walker.place;
	}

	/** Whether a point of the window is on his headphones. The smaller he is the easier it gets, and a finger gets some help. */
	private onPhones(px: number, py: number, touch: boolean) {
		const s = this.size.value;
		const dx = (px - this.x.value) / s;
		const dy = (this.y.value - py) / s;
		const c = Math.cos(this.roll.value);
		const n = Math.sin(this.roll.value);
		const side = Math.abs(dx * c + dy * n);
		const up = dy * c - dx * n;
		return side > clamp(0.88 - (touch ? 8 : 3) / s, 0.5, 0.88) && side < 1.5 && up > -0.7 && up < 0.95;
	}

	/** A tap on the head. On the headphones, it is the sound switch. */
	poke(at?: { x: number; y: number; touch: boolean }) {
		const side = at ? (at.x - this.x.value) / this.size.value : 0;
		/* With the keyboard there is nowhere to aim at, so one press out of three goes to the headphones */
		if (at ? this.onPhones(at.x, at.y, at.touch) : ++this.presses % 3 === 0) {
			this.tell({ type: 'headphones' });
			this.roll.velocity -= Math.sign(side || 1) * 6;
			return;
		}
		this.squash.velocity -= 9;
		this.roll.velocity += (side || (Math.random() - 0.5)) * -7;
		this.neckKick(0.7);
		const options: FaceName[] = ['wink', 'happy', 'surprised', 'smug'];
		this.feel(options[Math.floor(Math.random() * options.length)]!, 1.3);
		sound.boing(0.25, 230);
		this.tell({ type: 'poke' });
	}

	/** A pull with no hand to be seen, for those who ask for it in writing. False if his head is busy. */
	tug(power: number) {
		if (this.grabbed || this.ghost || this.flight || !this.mascot) {
			return false;
		}
		/* On the edge of the window there is only room on one side */
		const side = this.mode === 'rail' ? -1 : Math.random() < 0.5 ? -1 : 1;
		const far = 1.6 + power * 0.8;
		this.ghost = { x: side * far * 0.86, y: far * (this.mode === 'rail' ? 0.3 : 0.5), until: this.time + 0.42 };
		this.lastTouch = this.time;
		this.feel('surprised', 0.5);
		sound.press();
		return true;
	}

	private neckKick(power: number) {
		this.bow.velocity += (Math.random() < 0.5 ? -1 : 1) * power * 260;
	}

	private release() {
		const home = this.targetFor();
		const strain = Math.hypot(this.x.value - home.x, this.y.value - home.y) / (home.size * 2.4);
		sound.release();
		if (strain > 0.25) {
			sound.boing(strain, 140);
			this.feel(strain > 0.9 ? 'flying' : 'happy', 0.7 + Math.min(1, strain) * 0.6);
			this.neckKick(Math.min(1.6, strain));
			this.tell({ type: 'pull', strain });
			this.shaken += strain * 0.8;
			this.nudge(strain);
		}
	}

	/** What happens to his head is felt by the rest of the name. */
	private nudge(power: number) {
		if (this.mode === 'hero') {
			this.letters.forEach((letter, i) => {
				letter.shake((i - 2.5) * -24 * power, 130 * power);
				letter.pluck(1, 0.7 * power);
			});
			for (const bit of this.bits) {
				bit.shake(power);
			}
		}
	}

	/** Somebody is pressing the button that lets go of him: it pulls him down a bit more, and he can see it coming. */
	brace(on: boolean) {
		this.braced = on && !this.flight ? 0.55 : 0;
	}

	/** Lets go at the bottom of the page: up he goes. */
	letGo() {
		this.braced = 0;
		if (this.flight) {
			return;
		}
		if (this.calm) {
			scrollTo({ top: 0, behavior: 'instant' });
			this.tell({ type: 'home' });
			return;
		}
		this.pile.burst(this.x.value, this.pile.ground, 1.5, 700);
		this.flight = { from: scrollY, t: 0, length: clamp(0.9 + scrollY / 9000, 1.1, 1.9) };
		this.feel('flying', this.flight.length + 0.9);
		this.squash.velocity -= 8;
		sound.whoosh();
	}

	/* ---------- Life ---------- */

	/** Like setTimeout, but with the clock of the stage: if the tab sleeps, so does it. */
	private later(seconds: number, run: () => void) {
		this.queue.push({ at: this.time + seconds, run });
	}

	arrive(meshes: HeadMeshes, light?: HeadMeshes) {
		this.mascot = new Mascot(meshes, light);
		this.scene.add(this.mascot.group);
	}

	/** Gets the shaders ready while the picture is still there, so nothing stops when they are needed. */
	async warm() {
		if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
			await this.renderer.compileAsync(this.scene, this.camera);
		}
	}

	arriveCat(meshes: CatMeshes) {
		this.cat = new Cat(meshes);
		this.cat.group.visible = false;
		this.bye.add(this.cat.group);
		if (this.lynx) {
			this.cat.lynx(true);
			wire(this.cat.group, true);
		}
	}

	start() {
		if (this.running) {
			return;
		}
		this.running = true;
		this.last = 0;
		const loop = (now: number) => {
			this.frame = requestAnimationFrame(loop);
			this.tick(now);
		};
		this.frame = requestAnimationFrame(loop);
	}

	/**
	 * Takes over from the picture. First everything is where the picture had it, and then it comes alive: the letters jump
	 * out of it one after the other, and he crouches to jump the last.
	 */
	enter() {
		if (this.entered || !this.mascot) {
			return;
		}
		this.entered = true;
		this.scroll = this.lastScroll = scrollY;
		const quiet = this.calm || this.scroll > this.vh * 0.1;
		const { xh } = this;
		for (const letter of this.letters) {
			letter.settle();
		}
		this.neck.mesh.visible = true;
		const place = this.targetFor();
		this.x.jump(place.x);
		this.y.jump(place.y);
		this.size.jump(place.size);
		this.roll.jump(place.roll);
		this.advance(1 / 60);
		this.start();
		this.bits.forEach((bit, i) => bit.enter(quiet ? 0 : 0.3 + i * 0.05));
		if (quiet) {
			return;
		}
		this.letters.forEach((letter, i) => this.later(0.06 + i * 0.1, () => letter.hop(Math.sqrt(xh) * 108)));
		this.later(0.3, () => {
			this.braced = 1.15;
		});
		this.later(0.6, () => {
			this.braced = 0;
			this.y.velocity -= xh * 8;
			this.feel('happy', 2.4);
			for (const bit of this.bits) {
				bit.shake(0.8);
			}
		});
	}

	stop() {
		this.running = false;
		cancelAnimationFrame(this.frame);
	}

	dispose() {
		this.stop();
		for (const run of this.cleanups) {
			run();
		}
		this.renderer.dispose();
	}

	/** Where his head is, for whoever wants to go next to it. */
	get place() {
		return { x: this.x.value, y: this.y.value, size: this.size.value, mode: this.mode, nook: this.mode === 'end' && this.targetFor().g > 0.5 };
	}

	/** The loose springs hide while there is something to read where they are. In pixels of the window. */
	makeRoom(box: Box | null) {
		for (const bit of this.bits) {
			bit.shy = box !== null && bit.touches(box);
		}
	}

	/** The top right corner of the d, the only letter as tall as his words. */
	get tallest() {
		const { x, y } = this.name.userData as { x: number; y: number };
		const d = this.letters[0]!;
		return { x: x + d.left + d.width * this.xh + RADIUS * this.xh, y: y - 1.52 * this.xh - RADIUS * this.xh - this.scroll };
	}

	get flying() {
		return this.flight !== null;
	}

	/** Pixels of neck between the i and his chin. */
	get neckLength() {
		return Math.round(Math.hypot(this.y.value + scrollY - this.base.y, this.x.value - this.base.x));
	}

	private targetFor() {
		const { scroll, vh, home, rail, endHome } = this;
		const heroY = home.y - scroll;
		const t = smooth(vh * 0.12, vh * 0.62, scroll);
		const p = clamp(scroll / Math.max(1, this.pageHeight - vh));
		const railY = mix(rail.top, rail.bottom, p);
		let x = mix(home.x, rail.x, t);
		let y = mix(heroY, railY, t);
		let size = mix(home.size, rail.size, t);
		/* When his place in the goodbye goes out through the top of the window, he comes down to the button that lets go of him */
		const left = smooth(HEADER + endHome.size * 1.7, HEADER + endHome.size * 0.4, endHome.y - scroll);
		const f = smooth(vh * 0.95, vh * 0.35, this.end.y + this.end.h * 0.35 - scroll) * (1 - left);
		if (f > 0) {
			x = mix(x, endHome.x, f);
			y = mix(y, endHome.y - scroll, f);
			size = mix(size, endHome.size, f);
		}
		const { nook } = this;
		const g = nook.size > 0 ? left * smooth(vh * 1.02, vh * 0.82, nook.y - scroll) : 0;
		if (g > 0) {
			x = mix(x, nook.x, g);
			y = mix(y, nook.y - scroll, g);
			size = mix(size, nook.size, g);
		}
		return { x, y, size, t, f, g, roll: home.roll * (1 - t) - 0.2 * g };
	}

	private tick(now: number) {
		this.keepUp(now);
		const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
		this.last = now;
		/* Nothing going on for a while: two frames out of three can rest */
		if (this.mode === 'rail' && this.time - this.lastTouch > 6 && !this.asleep && ++this.skipped % 2) {
			this.last = now - dt * 1000;
			return;
		}
		this.time += dt;
		this.update(dt);
		this.draw();
	}

	private update(dt: number) {
		const calm = this.calm;
		if (this.queue.length) {
			const due = this.queue.filter(job => job.at <= this.time);
			this.queue = this.queue.filter(job => job.at > this.time);
			for (const job of due) {
				job.run();
			}
		}
		if (this.flight) {
			const f = this.flight;
			f.t += dt / f.length;
			const t = clamp((f.t - 0.13) / 0.87);
			const ease = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
			scrollTo({ top: f.from * (1 - ease), behavior: 'instant' });
			this.lastTouch = this.time;
			if (f.t >= 1) {
				this.flight = null;
				this.neckKick(1.4);
				this.y.velocity += this.xh * 4;
				this.nudge(1);
				sound.boing(0.9, 130);
				this.feel('dizzy', 1.8);
				this.tell({ type: 'home' });
			}
		}
		this.scroll = scrollY;
		const moved = this.scroll - this.lastScroll;
		this.lastScroll = this.scroll;
		this.scrollSpeed = mix(this.scrollSpeed, moved / dt, 0.25);
		this.pointer.vx *= Math.exp(-dt * 6);
		this.pointer.vy *= Math.exp(-dt * 6);

		const target = this.targetFor();
		const mode: Mode = target.f > 0.5 || target.g > 0.5 ? 'end' : target.t > 0.5 ? 'rail' : 'hero';
		if (mode !== this.mode) {
			this.mode = mode;
			this.el.handle.dataset.mode = mode;
			this.tell({ type: 'mode', mode });
		}

		this.updateHead(dt, target, moved);

		/* The name */
		if (this.scroll < this.hero.y + this.hero.h + 200) {
			this.name.visible = true;
			const { x, y } = this.name.userData as { x: number; y: number };
			this.name.position.set(x - this.W / 2, this.H / 2 - (y - this.scroll), 0);
			if (Math.abs(moved) > 0.5 && !calm) {
				for (const letter of this.letters) {
					letter.shake(0, clamp(moved, -60, 60) * -1.6);
				}
			}
			this.wave -= dt;
			if (this.wave < 0 && !calm && this.mode === 'hero') {
				this.wave = 5.5;
				this.letters.forEach((letter, i) => this.later(i * 0.17, () => letter.pluck(letter.char === 'n' ? 0 : 1, 0.55)));
			}
			for (const letter of this.letters) {
				if (letter.step(dt)) {
					this.nudgeBits();
				}
			}
			for (const bit of this.bits) {
				bit.step(dt, this.time, this.scroll, this.W, this.H, calm);
			}
		} else {
			this.name.visible = false;
			for (const bit of this.bits) {
				bit.coil.mesh.visible = false;
			}
		}

		/* The spring on the stairs */
		const { walker } = this;
		const { span } = walker;
		const walking = !!span && span.top < this.scroll + this.H + 60 && span.bottom > this.scroll - 60;
		walker.coil.mesh.visible = walking;
		if (walking) {
			walker.step(dt, this.scroll + this.vh * 0.6, calm);
			walker.coil.mesh.position.set(-this.W / 2, this.H / 2 + this.scroll, 0);
		}
		if (this.confetti.active) {
			this.confetti.step(dt, this.W, this.vh, this.H);
		}

		/* The goodbye */
		const near = this.end.y - this.scroll < this.vh;
		this.bye.visible = near;
		if (!near) {
			this.pile.group.visible = false;
		}
		if (near) {
			const { x, y } = this.bye.userData as { x: number; y: number };
			this.bye.position.set(x - this.W / 2, this.H / 2 - (y - this.scroll), 0);
			if (!this.endShown && this.end.y + this.end.h * 0.45 - this.scroll < this.vh) {
				this.endShown = true;
				this.goodbye.forEach((letter, i) => i === 0 && !this.spanish ? undefined : (calm ? letter.settle() : this.later(i * 0.13, () => letter.fall(this.vh * 0.9))));
			}
			for (const letter of this.goodbye) {
				letter.step(dt);
			}
			this.updateCat(dt);
			if (this.scroll > this.pageHeight - this.vh * 1.35) {
				this.pile.rain(this.scroll, calm, this.x.value, this.size.value * 1.5);
			}
			this.pile.group.visible = this.pile.active;
			if (this.pile.active) {
				this.pile.step(dt);
				this.pile.write(-this.W / 2, this.H / 2 + this.scroll);
			}
		} else if (this.endShown && this.end.y - this.scroll > this.vh * 1.6) {
			this.endShown = false;
			for (const letter of this.goodbye) {
				letter.hide();
			}
		}
	}

	private updateCat(dt: number) {
		const { cat } = this;
		if (!cat) {
			return;
		}
		const [mark, e] = [this.goodbye[0]!, this.goodbye[1]!];
		if (this.perch === 0 && !this.spanish) {
			this.jumpTo(1);
		} else if (this.perch === 1 && this.spanish && (mark.state === 'letter' || !cat.group.visible)) {
			this.jumpTo(0);
		}
		const letter = this.perch ? e : mark;
		cat.group.visible = letter.coil.mesh.visible;
		if (!cat.group.visible) {
			this.hop = null;
			return;
		}
		const at = this.perch ? e.summit : 15;
		const top = letter.coil.points[at]!;
		const size = this.endXh * 0.36;
		let angle: number;
		let sit = 0.7;
		if (this.perch) {
			/* On top of the "e" there is a curve, and she sits across it */
			const [before, after] = [letter.coil.points[at - 1]!, letter.coil.points[at + 1]!];
			angle = Math.atan2(after.y - before.y, after.x - before.x);
			angle = Math.abs(angle) > Math.PI / 2 ? angle - Math.sign(angle) * Math.PI : angle;
			sit = 0.86;
		} else {
			const under = letter.coil.points[12]!;
			angle = Math.atan2(under.x - top.x, top.y - under.y);
		}
		this.catRoll.target = clamp(angle, -1.2, 1.2) + (this.calm ? 0 : Math.sin(this.time * 1.3 + 1) * 0.05);
		this.catRoll.step(dt);
		const r = this.catRoll.value;
		let x = top.x - Math.sin(r) * size * sit;
		let y = top.y + Math.cos(r) * size * sit;
		let turn = 0;
		if (this.hop) {
			const { hop } = this;
			hop.t += dt / 0.62;
			const from = { x: hop.x - this.bye.userData.x, y: this.bye.userData.y - hop.y };
			const t = clamp(hop.t);
			const ease = t * t * (3 - 2 * t);
			x = mix(from.x, x, ease);
			y = mix(from.y, y, ease) + Math.sin(Math.PI * t) * this.endXh * 0.7;
			turn = Math.sin(Math.PI * t) * -0.5 * Math.sign(top.x - from.x);
			if (hop.t >= 1) {
				this.hop = null;
				letter.shake(0, -this.endXh * 4);
				letter.pluck(this.perch ? 0.4 : 1, 0.8);
				sound.pluck(this.perch ? 4 : 7, 0.3);
			}
		}
		cat.group.position.set(x, y, top.z);
		const sx = this.bye.position.x + x + this.W / 2;
		const sy = this.H / 2 - (this.bye.position.y + y);
		const recent = this.pointer.seen && performance.now() - this.pointer.at < 5000;
		const toX = recent ? this.pointer.x : this.x.value;
		const toY = recent ? this.pointer.y : this.y.value;
		const gx = clamp((toX - sx) / (this.W * 0.3), -1, 1);
		const gy = clamp((sy - toY) / (this.vh * 0.36), -1, 1);
		cat.gaze(gx, gy);
		cat.update(dt, this.calm);
		cat.group.rotation.set(-gy * 0.25, gx * 0.45, r + turn);
		cat.group.scale.setScalar(size);
		this.catAt = { x: sx, y: sy, r: size };
	}

	private jumpTo(perch: number) {
		const seen = this.cat!.group.visible && !this.calm;
		this.hop = seen ? { x: this.catAt.x, y: this.catAt.y + this.scroll, t: 0 } : null;
		this.perch = perch;
	}

	private catAt = { x: -999, y: -999, r: 0 };

	private pet() {
		this.cat?.purr();
		this.catRoll.velocity += (Math.random() < 0.5 ? -1 : 1) * 9;
		this.goodbye[this.perch]!.shake(0, -this.endXh * 5);
		this.goodbye[this.perch]!.pluck(1, 1);
		sound.meow();
		this.tell({ type: 'cat' });
	}

	private nudgeBits() {
		for (const bit of this.bits) {
			bit.shake(0.25);
		}
	}

	private updateHead(dt: number, target: ReturnType<Stage['targetFor']>, moved: number) {
		const { mascot, x, y, size, roll, calm } = this;
		const t = this.time;
		/* Hanging at the end of the page, in either of his two places there */
		const down = Math.max(target.f, target.g);
		const loose = target.t < 0.5 || down > 0.5;
		const held = this.grabbed && this.grabbed.moved > 4 ? this.grabbed : null;

		let gx = target.x;
		let gy = target.y;
		let k = mix(150, 240, target.t);
		let c = mix(8.5, 24, target.t);
		if (down > 0) {
			k = mix(k, 170, down);
			c = mix(c, 11, down);
		}
		if (held) {
			const px = this.pointer.x + held.dx;
			const py = this.pointer.y + held.dy;
			if (held.mode === 'rail') {
				const far = this.pointer.x + held.dx - target.x;
				gx = target.x + Math.sign(far) * 170 * (1 - Math.exp(-Math.abs(far) / 260));
				gy = py;
			} else {
				const reach = target.size * 5.5;
				const dx = px - target.x;
				const dy = py - target.y;
				const far = Math.hypot(dx, dy) || 1;
				const near = reach * (1 - Math.exp(-far / reach));
				gx = target.x + (dx / far) * near;
				gy = target.y + (dy / far) * near;
			}
			k = 520;
			c = 34;
			this.shaken += (Math.hypot(this.pointer.vx, this.pointer.vy) / 5400) * dt * 5;
		} else if (this.ghost) {
			gx += target.size * this.ghost.x;
			gy += target.size * this.ghost.y;
			k = 260;
			c = 26;
			if (t > this.ghost.until) {
				this.ghost = null;
				this.release();
			}
		} else if (this.braced) {
			gy += target.size * this.braced;
		}
		if (this.flight) {
			const p = Math.sin(Math.PI * clamp(this.flight.t));
			gx = mix(gx, this.W * 0.5, p);
			gy = mix(gy, this.vh * 0.42, p);
			this.spin = clamp((this.flight.t - 0.16) / 0.7) * Math.PI * -4;
		} else {
			this.spin = 0;
		}
		if (calm) {
			c = 2 * Math.sqrt(k);
		}
		x.config.stiffness = k;
		x.config.damping = c;
		y.config.stiffness = k;
		y.config.damping = c;
		x.config.own = y.config.own = !loose;
		x.target = gx;
		y.target = gy + (calm || held ? 0 : Math.sin(t * 1.7) * target.size * 0.035);
		/* In the hero he scrolls with the page; only what is left over is spring */
		if (target.t < 1 && !held && !this.flight) {
			y.value -= moved * (1 - target.t);
		} else if (down > 0 && !held && !this.flight) {
			y.value -= moved * down;
		}
		const wasX = x.velocity;
		const wasY = y.velocity;
		x.step(dt);
		y.step(dt);
		size.target = target.size * (this.flight ? 1.25 : 1);
		size.step(dt);
		const lean = clamp((x.value - gx) / (target.size * 5), -0.7, 0.7) + clamp(-x.velocity / 5200, -0.5, 0.5);
		roll.target = target.roll + lean + (held ? clamp((x.value - target.x) / (target.size * -9), -0.5, 0.5) : 0) + (calm ? 0 : Math.sin(t * 1.15) * 0.035);
		roll.step(dt);
		this.squash.target = 1 + clamp(-y.velocity / 9000, -0.12, 0.16) * (loose ? 1 : 0.4);
		this.squash.step(dt);
		this.bow.step(dt);
		this.shaken = Math.max(0, this.shaken - dt * 0.26);
		if (this.shaken > 2.6) {
			this.shaken = 0;
			this.feel('dizzy', 3.2);
			this.tell({ type: 'dizzy' });
		}

		/* The neck */
		const xh = this.xh;
		const baseY = this.base.y - this.scroll;
		const gone = smooth(0, this.vh * 0.42, -60 - baseY);
		const inside = clamp((baseY + 60) / (this.vh * 0.32));
		const over = baseY < -60;
		/* Next to the button there is text above him: his neck goes down the edge of the window and turns at the end */
		const close = target.g;
		const sx = over ? mix(this.base.x, mix(x.value, this.rail.x, close), gone) : this.base.x;
		const sy = over ? -60 : baseY;
		const chin = 0.62 * (1 - target.t) * size.value;
		const angle = roll.value;
		const topX = x.value + Math.sin(angle) * chin;
		const topY = y.value + Math.cos(angle) * chin;
		const wx = (v: number) => v - this.W / 2;
		const wy = (v: number) => this.H / 2 - v;
		const length = Math.hypot(topX - sx, topY - sy);
		this.a.set(wx(sx), wy(sy), 0);
		this.d.set(wx(topX), wy(topY), -0.08 * size.value);
		const startUp = over ? -length * 0.3 * gone : length * (this.tall ? 0.55 : 0.42) * inside;
		this.b.set(this.a.x, this.a.y + startUp, 0);
		/* It enters his head from below on the i, and from above on the rail */
		const fromBelow = 1 - target.t;
		const dirX = -Math.sin(angle) * fromBelow;
		const dirY = mix(sy > topY ? 1 : -1, Math.cos(angle), fromBelow);
		const lead = length * (this.tall ? mix(0.36, 0.24, fromBelow) : 0.36);
		this.c.set(this.d.x - dirX * lead, this.d.y - dirY * lead, this.d.z);
		if (close > 0) {
			this.b.y = mix(this.b.y, this.d.y + size.value * 2.1, close);
			this.c.x = mix(this.c.x, mix(this.a.x, this.d.x, 0.12), close);
			this.c.y = mix(this.c.y, this.d.y + size.value * 2.7, close);
		}
		const bow = this.bow.value * (1 - target.t * 0.8);
		this.b.x += bow;
		this.c.x -= bow * 0.4;
		const real = bend(this.neck.points, this.a, this.b, this.c, this.d);
		const u = this.neck.uniforms;
		const railCoil = (this.W < 700 ? 6.5 : 10) * (1 + 0.25 * close);
		const thick = xh < 130 ? 0.04 : 0.034;
		const end = target.f;
		const fat = mix(target.t, 0, end);
		const size2 = mix(xh, this.endXh, end);
		const stretch = clamp(real / this.neckRest - 1, 0, 4) * (1 - target.t);
		u.uRadius.value = mix(RADIUS * size2 * (1 - 0.13 * stretch), railCoil, fat);
		u.uWire.value = mix(thick * size2 * (1 - 0.07 * stretch), this.W < 700 ? 1.9 : 2.7, fat);
		const p = clamp(this.scroll / Math.max(1, this.pageHeight - this.vh));
		const pitch = mix(mix(this.W < 700 ? 9 : 13, this.W < 700 ? 17 : 26, p), this.endXh * 0.14, end);
		const turns = mix(this.neckRest / (xh * (xh < 130 ? 0.128 : 0.104)), Math.min(45, real / pitch), smooth(0.05, 0.9, target.t));
		u.uTurns.value = turns;
		u.uPhase.value = -turns * Math.PI * 2;

		if (!mascot) {
			return;
		}
		/* Eyes */
		let lookX = this.glance.x;
		let lookY = this.glance.y;
		const recent = this.pointer.seen && !this.pointer.touch && performance.now() - this.pointer.at < 4500;
		if (recent || held) {
			lookX = (this.pointer.x - x.value) / Math.max(220, this.W * 0.28);
			lookY = (y.value - this.pointer.y) / Math.max(200, this.vh * 0.36);
		} else {
			this.glance.next -= dt;
			if (this.glance.next < 0) {
				this.glance.next = 1.6 + Math.random() * 2.6;
				const aside = this.mode === 'rail' ? -0.75 : 0;
				this.glance.x = aside + (Math.random() - 0.5) * (this.mode === 'rail' ? 0.5 : 1.3);
				this.glance.y = (Math.random() - 0.5) * 0.7 - (this.mode === 'hero' && Math.random() < 0.3 ? 0.6 : 0);
			}
		}
		mascot.look(lookX, lookY);
		this.yaw.target = clamp(lookX, -1, 1) * 0.42 + clamp(x.velocity / 4200, -0.35, 0.35);
		this.pitch.target = clamp(-lookY, -1, 1) * 0.24 + clamp(y.velocity / 5200, -0.4, 0.4);
		this.yaw.step(dt);
		this.pitch.step(dt);

		/* Mood */
		let face: FaceName = 'calm';
		const strain = Math.hypot(x.value - target.x, y.value - target.y) / target.size;
		if (this.feeling && this.feeling.until > t) {
			face = this.feeling.face;
		} else if (held) {
			face = strain > 3.1 ? 'pulled' : strain > 0.9 ? 'surprised' : 'curious';
		} else if (this.mode === 'rail' && Math.abs(this.scrollSpeed) > 3800) {
			face = 'flying';
			this.rush += dt;
			if (this.rush > 0.5) {
				this.rush = -9;
				this.tell({ type: 'fast' });
			}
		} else if (this.braced) {
			face = 'surprised';
		} else if (this.mode === 'end') {
			face = 'happy';
		} else if (recent && Math.hypot(this.pointer.x - x.value, this.pointer.y - y.value) < size.value * 1.5) {
			face = 'happy';
		} else if (t - this.lastTouch > 32 && !calm) {
			face = 'asleep';
			if (!this.asleep) {
				this.asleep = true;
				this.tell({ type: 'asleep' });
			}
		}
		mascot.set(face);
		const middle = this.scroll + this.vh * 0.5;
		mascot.scarf(this.mode === 'rail' && middle > this.camp.y - this.vh * 0.2 && middle < this.camp.y + this.camp.h + this.vh * 0.2);
		mascot.detail(this.lynx || size.value < 44);
		mascot.jolt((x.velocity - wasX) / 900, (y.velocity - wasY) / -900);
		mascot.update(dt, calm);
		const g = mascot.group;
		const s = Math.max(0.001, size.value);
		const sq = clamp(this.squash.value, 0.6, 1.5);
		g.position.set(wx(x.value), wy(y.value), 0);
		g.rotation.set(this.pitch.value, this.yaw.value, roll.value + this.spin, 'ZYX');
		g.scale.set(s / Math.sqrt(sq), s * sq, s / Math.sqrt(sq));

		/* The button that goes with him */
		const reach = Math.max(48, s * 2.6);
		const { pointer, el: { handle } } = this;
		const tempted = !this.grabbed && pointer.seen && !pointer.touch && this.onPhones(pointer.x, pointer.y, false);
		if (tempted !== this.tempted) {
			this.tempted = tempted;
			handle.toggleAttribute('data-phones', tempted);
			mascot.tempt(tempted);
		}
		const { style } = handle;
		style.width = style.height = `${reach}px`;
		style.transform = `translate(${x.value - reach / 2}px, ${y.value - reach / 2}px)`;
	}

	private draw() {
		const { renderer, W, H, mode } = this;
		const all = mode !== 'rail' || this.name.visible || this.bye.visible || this.confetti.active;
		if (all) {
			renderer.setScissorTest(false);
		} else {
			/* Halfway down the page only the edge is painted */
			const reach = this.size.value * 2.2 + 14;
			let left = Math.max(0, Math.min(this.x.value, this.rail.x) - reach);
			if (this.walker.coil.mesh.visible) {
				left = Math.max(0, Math.min(left, this.walker.place.x - this.walker.place.r * 9));
			}
			if (!this.wasStrip) {
				renderer.setScissorTest(false);
				renderer.clear();
			}
			renderer.setScissor(Math.min(left, this.lastLeft), 0, W - Math.min(left, this.lastLeft), H);
			renderer.setScissorTest(true);
			this.lastLeft = left;
		}
		this.wasStrip = !all;
		renderer.render(this.scene, this.camera);
	}

	private wasStrip = false;
	private lastLeft = 0;

	/** For tests and still pictures: moves the clock by hand. */
	advance(seconds: number, step = 1 / 60) {
		for (let s = 0; s < seconds; s += step) {
			this.time += step;
			this.update(step);
		}
		this.draw();
	}
}
