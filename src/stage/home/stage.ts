import * as THREE from 'three';
import { hasRoom } from '../../lib/play/room';
import { isCalm, onCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { Cat } from '../../three/cat';
import { bend, Coil } from '../../three/coil';
import { type FaceName, Mascot } from '../../three/mascot';
import type { CatMeshes } from '../../three/models/cat';
import type { HeadMeshes } from '../../three/models/head';
import type { Parts } from '../../three/models/toys';
import { studio } from '../../three/studio';
import { wire } from '../workshop';
import { Bit, scatter } from './bits';
import { Letter } from './letter';
import { Party } from './party';
import { Pile } from './pile';
import { type Tread, Walker } from './walker';

export const INK = '#131415';
export const colors = {
	yellow: '#fff05e',
	pink: '#ff5ed6',
	green: '#7bff5e',
	blue: '#5ebaff',
} as const;

export interface StageElements {
	canvas: HTMLCanvasElement;
	hero: HTMLElement;
	word: HTMLElement;
	end: HTMLElement;
	endWord: HTMLElement;
	/** Invisible button over his head. */
	handle: HTMLElement;
	/** The springs that rain at the end land on top of it. */
	strip: HTMLElement;
	/** Empty spot next to the button that lets go of him. */
	nook: HTMLElement;
	stairs: HTMLElement;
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
	width: number;
	height: number;
}

const GAP = 0.36;
/** Bottom of the header, in pixels. */
const HEADER = 66;
const RADIUS = 0.145;
/**
 * On windows taller than this his head goes above the name instead of on the i. Same as in
 * HeroSection.vue.
 */
const TALL = '(max-aspect-ratio: 4/5)';
const NAME = ['d', 'a', 'n'] as const;
const NAME_COLORS = [colors.yellow, colors.pink, colors.green];

/** Position on the page, ignoring the current transform. */
const page = (el: HTMLElement): Box => {
	let x = 0;
	let y = 0;
	for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
		x += node.offsetLeft;
		y += node.offsetTop;
	}
	return {
		x,
		y,
		width: el.offsetWidth,
		height: el.offsetHeight,
	};
};

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (from: number, to: number, value: number) => {
	const amount = clamp((value - from) / (to - from || 1e-6));
	return amount * amount * (3 - 2 * amount);
};

export class Stage {
	private readonly renderer: THREE.WebGLRenderer;
	private readonly scene = new THREE.Scene();
	private readonly camera = new THREE.PerspectiveCamera(26, 1, 10, 10000);
	private readonly lights: THREE.DirectionalLight[] = [];

	private readonly letters = NAME.map((ch, i) => new Letter(ch, NAME_COLORS[i]!, true));
	private readonly goodbye = [
		new Letter('¡', colors.green),
		new Letter('e', colors.yellow),
		new Letter('a', colors.pink),
	];
	private readonly name = new THREE.Group();
	private readonly bye = new THREE.Group();
	private readonly bits: Bit[] = [];
	private readonly pile = new Pile();
	private readonly confetti = new Party();
	private readonly walker = new Walker();
	private camp: Box = {
		x: 0,
		y: 0,
		width: 1,
		height: 1,
	};
	private readonly neck: Coil;
	private mascot: Mascot | null = null;
	private cat: Cat | null = null;
	private readonly catRoll = new Spring(0, { stiffness: 110, damping: 6 });
	/** Letter the cat is sitting on. */
	private perch = 0;
	private hop: { x: number; y: number; progress: number } | null = null;
	private neckRest = 100;
	private spanish = true;

	/**
	 * W and H are the canvas. vh is the visible height, which changes with the address bar on phones.
	 */
	private width = 1;
	private height = 1;
	private vh = 1;
	private pageHeight = 1;
	private hero: Box = {
		x: 0,
		y: 0,
		width: 1,
		height: 1,
	};
	private end: Box = {
		x: 0,
		y: 0,
		width: 1,
		height: 1,
	};
	private tall = false;
	private xh = 100;
	private base = { x: 0, y: 0 };
	private home = {
		x: 0,
		y: 0,
		size: 50,
		roll: 0,
	};
	private endXh = 100;
	private endHome = { x: 0, y: 0, size: 50 };
	private nook = { x: 0, y: 0, size: 0 };
	private rail = {
		x: 0,
		size: 30,
		top: 100,
		bottom: 100,
	};
	private sharpness = 1;
	private readonly pace = {
		last: 0,
		spent: 0,
		frames: 0,
		before: 0,
		settled: false,
	};

	/** His head, in pixels from the top left of the window. */
	readonly x = new Spring(0, { stiffness: 150, damping: 9 });
	readonly y = new Spring(0, { stiffness: 150, damping: 9 });
	private readonly size = new Spring(1, { stiffness: 170, damping: 15 });
	private readonly roll = new Spring(0, { stiffness: 130, damping: 7 });
	private readonly yaw = new Spring(0, { stiffness: 120, damping: 14 });
	private readonly pitch = new Spring(0, { stiffness: 120, damping: 14 });
	private readonly squash = new Spring(1, { stiffness: 420, damping: 11 });
	private readonly bow = new Spring(0, { stiffness: 160, damping: 6 });
	private spin = 0;

	private pointer = {
		x: -9999,
		y: -9999,
		vx: 0,
		vy: 0,
		seen: false,
		at: 0,
		touch: false,
	};
	private grabbed: {
		dx: number;
		dy: number;
		startX: number;
		startY: number;
		moved: number;
		mode: Mode;
		touch: boolean;
	} | null = null;
	/** The pointer is on his headphones. */
	private tempted = false;
	private presses = 0;
	/** How far down the button is pulling him, in heads. */
	private braced = 0;
	/** A pull from the browser console: offset in heads, and until when. */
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
	private flight: { from: number; progress: number; length: number } | null = null;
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
	private readonly listeners = new Set<(event: StageEvent) => void>();
	private readonly cleanups: (() => void)[] = [];
	private queue: { at: number; run: () => void }[] = [];
	private readonly neckStart = new THREE.Vector3();
	private readonly neckStartHandle = new THREE.Vector3();
	private readonly neckEndHandle = new THREE.Vector3();
	private readonly neckEnd = new THREE.Vector3();
	private lynx = false;

	constructor(private readonly el: StageElements) {
		this.renderer = new THREE.WebGLRenderer({
			canvas: el.canvas,
			antialias: true,
			alpha: true,
			powerPreference: 'high-performance',
		});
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
		this.scene.add(
			...this.lights,
			this.name,
			this.bye,
			this.pile.group,
			this.confetti.group,
			this.walker.coil.mesh,
		);

		this.calm = isCalm();
		for (const letter of this.letters) {
			this.name.add(letter.coil.mesh);
		}
		for (const letter of this.goodbye) {
			this.bye.add(letter.coil.mesh);
		}
		this.neck = new Coil({
			turns: 46,
			radius: 20,
			wire: 4,
			color: colors.blue,
			segments: 18,
			sides: 9,
		});
		this.neck.mesh.visible = false;
		this.scene.add(this.neck.mesh);
		this.measure();
		this.listen();
	}

	on(run: (event: StageEvent) => void) {
		this.listeners.add(run);
		return () => this.listeners.delete(run);
	}

	private tell(event: StageEvent) {
		for (const run of this.listeners) {
			run(event);
		}
	}

	/* Layout */

	measure() {
		const { canvas, word, endWord } = this.el;
		const width = canvas.clientWidth || innerWidth;
		const height = canvas.clientHeight || innerHeight;
		const changed = width !== this.width || height !== this.height;
		this.width = width;
		this.height = height;
		this.vh = innerHeight;
		this.scroll = scrollY;
		this.pageHeight = document.documentElement.scrollHeight;
		this.hero = page(word);
		this.end = page(endWord);
		if (changed) {
			this.sharpen(this.sharpness);
			const distance = height / 2 / Math.tan(((this.camera.fov / 2) * Math.PI) / 180);
			this.camera.aspect = width / height;
			this.camera.position.set(0, 0, distance);
			this.camera.near = distance * 0.3;
			this.camera.far = distance * 2.4;
			this.camera.updateProjectionMatrix();
		}

		/*
		 * Measured in letters, so it matches its picture (tools/assets/pictures.mjs) and can take over
		 * from it
		 */
		const hero = this.hero;
		this.tall = matchMedia(TALL).matches;
		const total = 0.9 + 0.9 + 0.88 + 0.3 + GAP * 3;
		this.xh = this.tall
			? Math.min(hero.width / 4.75, hero.height / 3.98)
			: Math.min(hero.width / 5.2, hero.height / 2.69);
		const xh = this.xh;
		this.home.size = xh * (this.tall ? 0.82 : 0.5);
		const left = this.tall
			? hero.x + 0.18 * xh
			: hero.x + (hero.width - total * xh) / 2;
		const floor = hero.y + hero.height - 0.19 * xh;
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

		this.neckRest =
			Math.hypot(this.home.x - this.base.x, this.base.y - this.home.y - this.home.size * 0.62) *
			1.04;
		this.layoutGoodbye();
		const nook = page(this.el.nook);
		this.nook = {
			x: nook.x + nook.width / 2,
			y: nook.y + nook.height * 0.6,
			size: Math.min(nook.width / 2.7, nook.height / 2.75),
		};

		this.pile.resize(width, page(this.el.strip).y);
		this.camp = page(this.el.camp);
		const steps = [...this.el.stairs.querySelectorAll<HTMLElement>('.step')].map(page);
		const room = steps.length > 1 ? steps[0]!.x - steps[1]!.x : 80;
		this.walker.layout(
			steps.map((step): Tread => ({ x: step.x + room / 2, y: step.y })),
			room,
		);

		/* Rail */
		const wide = width >= 1000;
		this.rail.size = wide
			? 31
			: width >= 700
				? 26
				: 19;
		this.rail.x = wide
			? width - 62
			: width >= 700
				? width - 46
				: width - 21;
		this.rail.top = wide ? 128 : 108;
		this.rail.bottom = this.vh - (wide ? 96 : 84);

		if (changed || !this.bits.length) {
			this.makeBits();
		}
		this.placeBits();
	}

	private sharpen(sharpness: number) {
		this.sharpness = sharpness;
		this.renderer.setPixelRatio(
			Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (this.width * this.height))) * sharpness,
		);
		this.renderer.setSize(this.width, this.height, false);
	}

	/**
	 * Lowers the resolution if the device can't keep up. If that doesn't help the limit is somewhere
	 * else (phones saving battery run at 30), so it goes back up.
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

	/** "¡ea!" in Spanish and "ea!" in English. */
	private layoutGoodbye(keep = false) {
		const end = this.end;
		/* Room for the whiskers between the "¡" and the "e" */
		const opening = this.spanish ? 0.42 + 0.63 : RADIUS;
		const widths = opening + 0.92 + GAP * 0.9 + 0.9 + 0.72 + 0.55;
		/*
		 * The "¡" hangs below the line. Without it there's nothing down there, but the cat is on top of
		 * the "e"
		 */
		const foot = this.spanish ? 0.66 : 0.34;
		this.endXh = Math.min(end.width / widths, end.height / ((this.spanish ? 1.46 : 1.9) + foot));
		const xh = this.endXh;
		const left = end.x + (end.width - widths * xh) / 2;
		const floor = end.y + end.height - xh * foot;
		const [mark, first, second] = this.goodbye as [Letter, Letter, Letter];
		const was = this.bye.userData as { x?: number; y?: number };
		const moved = [
			keep,
			(was.x ?? left) - left,
			floor - (was.y ?? floor),
		] as const;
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
		const zoom = this.tall
			? 0.56
			: clamp(this.width / 1440, 0.7, 1.15);
		if (
			this.bits.length === specs.length &&
			this.bits.every((bit, i) => bit.spec === specs[i] && Math.abs(bit.zoom / zoom - 1) < 0.02)
		) {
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
	 * Puts each loose spring in the closest gap to its original place, away from texts, buttons, the
	 * name and the others. If there's none, it stays hidden.
	 */
	private placeBits() {
		const section = page(this.el.hero);
		const {
			xh,
			home,
			base,
			width,
		} = this;
		const name = this.name.userData as { x: number; y: number };
		const busy: Box[] = [
			...this.el.hero.querySelectorAll<HTMLElement>('.tilt__word, p, .spring-button'),
		].map(page);
		busy.push({
			x: 0,
			y: 0,
			width,
			height: width < 700 ? 66 : 84,
		});
		for (const letter of this.letters) {
			const tall = letter.char === 'd' ? 1.52 : 1.02;
			busy.push({
				x: name.x + letter.left - RADIUS * xh,
				y: name.y - tall * xh - RADIUS * xh,
				width: letter.width * xh + RADIUS * xh * 2,
				height: (tall + RADIUS * 2) * xh,
			});
		}
		busy.push({
			x: home.x - home.size * 1.42,
			y: home.y - home.size * 1.95,
			width: home.size * 2.84,
			height: home.size * 3,
		});
		busy.push({
			x: Math.min(home.x, base.x) - RADIUS * xh * 1.3,
			y: home.y,
			width: Math.abs(home.x - base.x) + RADIUS * xh * 2.6,
			height: base.y - home.y + RADIUS * xh,
		});
		if (width >= 700) {
			/*
			 * Room for the speech bubble. On phones there isn't any, so the springs step aside when he
			 * talks
			 */
			const ear = home.size * 1.42;
			busy.push({
				x: hasRoom(width - home.x - ear)
					? home.x + ear
					: home.x - ear - 262,
				y: home.y - 72,
				width: 262,
				height: 100,
			});
		}

		const placed: { x: number; y: number; radius: number }[] = [];
		const floor = this.hero.y + this.hero.height;
		for (const bit of this.bits) {
			const { spec, reach } = bit;
			const x0 = spec.x * section.width;
			const y0 = spec.y * (floor - section.y) + section.y;
			let found: { x: number; y: number } | null = null;
			for (let i = 0; i < 420 && !found; i++) {
				const far = Math.sqrt(i) * 13;
				const x = clamp(x0 + Math.cos(i * 2.4) * far, reach * 0.8, width - reach * 0.8);
				const y = y0 + Math.sin(i * 2.4) * far;
				if (y < section.y + reach || y > floor - reach * 0.4) {
					continue;
				}
				/* Parallax: it needs a bit more room on its way out */
				const drift = spec.depth * y;
				const top = y - reach - Math.max(0, drift) - 6;
				const bottom = y + reach + Math.max(0, -drift) + 6;
				const clear =
					busy.every(
						(box) =>
							x + reach + 5 < box.x ||
							x - reach - 5 > box.x + box.width ||
							bottom < box.y ||
							top > box.y + box.height,
					) &&
					placed.every((other) => Math.hypot(other.x - x, other.y - y) > other.radius + reach + 8);
				if (clear) {
					found = { x, y };
				}
			}
			if (found) {
				placed.push({ ...found, radius: reach });
				bit.moveTo(found.x, found.y);
			}
			bit.homeless = !found;
		}
	}

	/* Input */

	private listen() {
		const add = <K extends keyof WindowEventMap>(
			name: K,
			run: (event: WindowEventMap[K]) => void,
			options?: AddEventListenerOptions,
		) => {
			addEventListener(name, run, options);
			this.cleanups.push(() => removeEventListener(name, run, options));
		};
		add(
			'pointermove',
			(event) => {
				const now = performance.now();
				const dt = Math.max(8, now - this.pointer.at);
				if (this.pointer.seen && dt < 120) {
					this.pointer.vx = mix(
						this.pointer.vx,
						((event.clientX - this.pointer.x) / dt) * 1000,
						0.5,
					);
					this.pointer.vy = mix(
						this.pointer.vy,
						((event.clientY - this.pointer.y) / dt) * 1000,
						0.5,
					);
				}
				Object.assign(this.pointer, {
					x: event.clientX,
					y: event.clientY,
					seen: true,
					at: now,
					touch: event.pointerType === 'touch',
				});
				this.touched();
				if (!this.grabbed && this.mode === 'hero' && event.pointerType !== 'touch') {
					this.sweep();
				} else if (this.mode === 'end' && this.pile.active) {
					this.pile.push(event.clientX, event.clientY + scrollY, this.pointer.vx, this.pointer.vy);
				}
			},
			{ passive: true },
		);
		add('scroll', () => this.touched(), { passive: true });
		add('keydown', () => this.touched(), { passive: true });
		const size = new ResizeObserver(() => this.measure());
		size.observe(document.body);
		this.cleanups.push(() => size.disconnect());
		add('resize', () => this.measure());
		this.cleanups.push(
			onCalm((calm) => {
				this.calm = calm;
			}),
		);
		const onVisible = () => {
			this.last = 0;
		};
		document.addEventListener('visibilitychange', onVisible);
		this.cleanups.push(() => document.removeEventListener('visibilitychange', onVisible));

		const { handle, hero, end } = this.el;
		const down = (event: PointerEvent) => {
			if (event.button) {
				return;
			}
			handle.setPointerCapture(event.pointerId);
			this.grabbed = {
				dx: this.x.value - event.clientX,
				dy: this.y.value - event.clientY,
				startX: event.clientX,
				startY: event.clientY,
				moved: 0,
				mode: this.mode,
				touch: event.pointerType === 'touch',
			};
			Object.assign(this.pointer, {
				x: event.clientX,
				y: event.clientY,
				vx: 0,
				vy: 0,
				seen: true,
				at: performance.now(),
			});
			this.squash.velocity -= 3;
			this.touched();
			sound.press();
		};
		const move = (event: PointerEvent) => {
			if (!this.grabbed) {
				return;
			}
			this.grabbed.moved = Math.max(
				this.grabbed.moved,
				Math.hypot(event.clientX - this.grabbed.startX, event.clientY - this.grabbed.startY),
			);
			if (this.grabbed.mode === 'rail' && this.grabbed.moved > 5) {
				const progress = clamp(
					(event.clientY + this.grabbed.dy - this.rail.top) / (this.rail.bottom - this.rail.top),
				);
				scrollTo({
					top: progress * (this.pageHeight - this.vh),
					behavior: 'instant',
				});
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
		const onKey = (event: MouseEvent) => {
			/* Pointer clicks are already handled, this one is from the keyboard */
			if (event.detail === 0) {
				this.poke();
			}
		};
		handle.addEventListener('click', onKey);
		/* Tabbing back from the last link, he may be above the window */
		const onFocus = () => {
			if (handle.matches(':focus-visible') && (this.y.value < 80 || this.y.value > this.vh - 60)) {
				scrollTo({
					top: (this.mode === 'end' ? this.endHome.y : this.home.y) - this.vh * 0.45,
					behavior: 'instant',
				});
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

		/*
		 * Letters and loose springs can be grabbed too. They're on the canvas, so the sections listen
		 * for them
		 */
		for (const [section, group, letters] of [
			[hero, this.name, this.letters],
			[end, this.bye, this.goodbye],
		] as const) {
			let held: {
				letter: Letter;
				index: number;
				far: number;
				id: number;
			} | null = null;
			const local = (event: PointerEvent) => ({
				x: event.clientX - (group.userData.x - scrollX),
				y: group.userData.y - scrollY - event.clientY,
			});
			const find = (event: PointerEvent) => {
				const point = local(event);
				let best: {
					letter: Letter;
					index: number;
					i: number;
					distance: number;
				} | null = null;
				letters.forEach((letter, i) => {
					const hit = letter.nearest(point.x, point.y);
					if (
						letter.state === 'letter' &&
						hit.distance < letter.size * 0.3 &&
						(!best || hit.distance < best.distance)
					) {
						best = { letter, i, ...hit };
					}
				});
				return best as {
					letter: Letter;
					index: number;
					i: number;
					distance: number;
				} | null;
			};
			const start = (event: PointerEvent) => {
				if (event.button || (event.target as Element).closest('a, button, input')) {
					return;
				}
				if (
					section === end &&
					this.cat?.group.visible &&
					Math.hypot(event.clientX - this.catAt.x, event.clientY - this.catAt.y) <
						this.catAt.radius * 1.05
				) {
					this.pet();
				}
				const hit = find(event);
				if (hit) {
					const point = local(event);
					hit.letter.grab = { index: hit.index, x: point.x, y: point.y };
					hit.letter.pluck(hit.index / 15, 1);
					held = {
						letter: hit.letter,
						index: hit.i,
						far: 0,
						id: event.pointerId,
					};
					sound.pluck(hit.i * 2 + Math.round((hit.index / 15) * 2));
					if (event.pointerType !== 'touch') {
						section.setPointerCapture(event.pointerId);
						event.preventDefault();
					}
				} else if (section === end) {
					const hits = this.pile.burst(event.clientX, event.clientY + scrollY + 20, 1);
					for (let i = 0; i < Math.min(4, hits); i++) {
						sound.pluck(3 + Math.floor(Math.random() * 8), 0.2, i * 0.05);
					}
				} else if (section === hero) {
					const bit = this.bits.find((candidate) => candidate.hit(event.clientX, event.clientY));
					if (this.isStem(event.clientX, event.clientY)) {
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
			const drag = (event: PointerEvent) => {
				if (held && event.pointerId === held.id) {
					const point = local(event);
					held.letter.grab!.x = point.x;
					held.letter.grab!.y = point.y;
					held.far = Math.max(held.far, held.letter.strain);
				}
			};
			const stop = (event: PointerEvent) => {
				if (held && event.pointerId === held.id) {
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

	/** The stem of the i is his neck, but it still plays its note. */
	private isStem(x: number, y: number) {
		const reach = this.neck.uniforms.uRadius.value * 1.3;
		return this.neck.points.some(
			(point) => Math.hypot(point.x + this.width / 2 - x, this.height / 2 - point.y - y) < reach,
		);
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

	dress(scarf: Parts) {
		this.mascot?.dress(scarf);
		if (this.lynx) {
			wire(this.scene, true);
		}
	}

	party() {
		if (!this.calm) {
			this.confetti.start(this.x.value, this.y.value, this.width);
		}
		this.feel('laughing', 3);
		this.squash.velocity += 8;
	}

	pushSlinky() {
		this.walker.push();
		this.lastTouch = this.time;
	}

	/** In page pixels, for its button. */
	get slinky() {
		return this.walker.place;
	}

	/** The smaller he is the bigger the target, with some extra for fingers. */
	private onPhones(px: number, py: number, touch: boolean) {
		const size = this.size.value;
		const dx = (px - this.x.value) / size;
		const dy = (this.y.value - py) / size;
		const cos = Math.cos(this.roll.value);
		const sin = Math.sin(this.roll.value);
		const side = Math.abs(dx * cos + dy * sin);
		const up = dy * cos - dx * sin;
		return (
			side > clamp(0.88 - (touch ? 8 : 3) / size, 0.5, 0.88) && side < 1.5 && up > -0.7 && up < 0.95
		);
	}

	/** On the headphones it toggles the sound. */
	poke(at?: { x: number; y: number; touch: boolean }) {
		const side = at ? (at.x - this.x.value) / this.size.value : 0;
		/* The keyboard can't aim, so one press out of three goes to the headphones */
		if (at
			? this.onPhones(at.x, at.y, at.touch)
			: ++this.presses % 3 === 0) {
			this.tell({ type: 'headphones' });
			this.roll.velocity -= Math.sign(side || 1) * 6;
			return;
		}
		this.squash.velocity -= 9;
		this.roll.velocity += (side || Math.random() - 0.5) * -7;
		this.neckKick(0.7);
		const options: FaceName[] = ['wink', 'happy', 'surprised', 'smug'];
		this.feel(options[Math.floor(Math.random() * options.length)]!, 1.3);
		sound.boing(0.25, 230);
		this.tell({ type: 'poke' });
	}

	/** From the browser console. False if his head is busy. */
	tug(power: number) {
		if (this.grabbed || this.ghost || this.flight || !this.mascot) {
			return false;
		}
		/* On the rail there's only room on one side */
		const side = this.mode === 'rail'
			? -1
			: Math.random() < 0.5
				? -1
				: 1;
		const far = 1.6 + power * 0.8;
		this.ghost = {
			x: side * far * 0.86,
			y: far * (this.mode === 'rail' ? 0.3 : 0.5),
			until: this.time + 0.42,
		};
		this.lastTouch = this.time;
		this.feel('surprised', 0.5);
		sound.press();
		return true;
	}

	private neckKick(power: number) {
		this.bow.velocity += (Math.random() < 0.5
			? -1
			: 1) * power * 260;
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

	/** What happens to his head shakes the rest of the name. */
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

	/** While the button that lets go of him is pressed. */
	brace(on: boolean) {
		this.braced = on && !this.flight ? 0.55 : 0;
	}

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
		this.flight = {
			from: scrollY,
			progress: 0,
			length: clamp(0.9 + scrollY / 9000, 1.1, 1.9),
		};
		this.feel('flying', this.flight.length + 0.9);
		this.squash.velocity -= 8;
		sound.whoosh();
	}

	/* Loop */

	/** setTimeout with the clock of the stage, so it stops with the tab. */
	private later(seconds: number, run: () => void) {
		this.queue.push({ at: this.time + seconds, run });
	}

	arrive(meshes: HeadMeshes, light?: HeadMeshes) {
		this.mascot = new Mascot(meshes, light);
		this.scene.add(this.mascot.group);
	}

	/** Compiles the shaders while the picture is still there. */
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
	 * Takes over from the picture: first everything is in the same place, then the letters jump out
	 * one after the other.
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
		this.letters.forEach((letter, i) =>
			this.later(0.06 + i * 0.1, () => letter.hop(Math.sqrt(xh) * 108)),
		);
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

	get place() {
		return {
			x: this.x.value,
			y: this.y.value,
			size: this.size.value,
			mode: this.mode,
			nook: this.mode === 'end' && this.targetFor().atNook > 0.5,
		};
	}

	/** Hides the loose springs behind `box`, in window pixels. */
	makeRoom(box: Box | null) {
		for (const bit of this.bits) {
			bit.shy = box !== null && bit.touches(box);
		}
	}

	/** Top right corner of the d, the only letter as tall as the speech bubble. */
	get tallest() {
		const { x, y } = this.name.userData as { x: number; y: number };
		const letter = this.letters[0]!;
		return {
			x: x + letter.left + letter.width * this.xh + RADIUS * this.xh,
			y: y - 1.52 * this.xh - RADIUS * this.xh - this.scroll,
		};
	}

	get flying() {
		return this.flight !== null;
	}

	/** In pixels. */
	get neckLength() {
		return Math.round(Math.hypot(this.y.value + scrollY - this.base.y, this.x.value - this.base.x));
	}

	private targetFor() {
		const {
			scroll,
			vh,
			home,
			rail,
			endHome,
		} = this;
		const heroY = home.y - scroll;
		const onRail = smooth(vh * 0.12, vh * 0.62, scroll);
		const progress = clamp(scroll / Math.max(1, this.pageHeight - vh));
		const railY = mix(rail.top, rail.bottom, progress);
		let x = mix(home.x, rail.x, onRail);
		let y = mix(heroY, railY, onRail);
		let size = mix(home.size, rail.size, onRail);
		/* When his place in the goodbye goes out through the top, he moves down to the button */
		const left = smooth(
			HEADER + endHome.size * 1.7,
			HEADER + endHome.size * 0.4,
			endHome.y - scroll,
		);
		const atEnd =
			smooth(vh * 0.95, vh * 0.35, this.end.y + this.end.height * 0.35 - scroll) * (1 - left);
		if (atEnd > 0) {
			x = mix(x, endHome.x, atEnd);
			y = mix(y, endHome.y - scroll, atEnd);
			size = mix(size, endHome.size, atEnd);
		}
		const { nook } = this;
		const atNook = nook.size > 0
			? left * smooth(vh * 1.02, vh * 0.82, nook.y - scroll)
			: 0;
		if (atNook > 0) {
			x = mix(x, nook.x, atNook);
			y = mix(y, nook.y - scroll, atNook);
			size = mix(size, nook.size, atNook);
		}
		return {
			x,
			y,
			size,
			onRail,
			atEnd,
			atNook,
			roll: home.roll * (1 - onRail) - 0.2 * atNook,
		};
	}

	private tick(now: number) {
		this.keepUp(now);
		const dt = this.last
			? Math.min(0.05, (now - this.last) / 1000)
			: 1 / 60;
		this.last = now;
		/* Idle: skips two frames out of three */
		if (
			this.mode === 'rail' &&
			this.time - this.lastTouch > 6 &&
			!this.asleep &&
			++this.skipped % 2
		) {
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
			const due = this.queue.filter((job) => job.at <= this.time);
			this.queue = this.queue.filter((job) => job.at > this.time);
			for (const job of due) {
				job.run();
			}
		}
		if (this.flight) {
			const flight = this.flight;
			flight.progress += dt / flight.length;
			const progress = clamp((flight.progress - 0.13) / 0.87);
			const ease = progress < 0.5
				? 4 * progress ** 3
				: 1 - (-2 * progress + 2) ** 3 / 2;
			scrollTo({ top: flight.from * (1 - ease), behavior: 'instant' });
			this.lastTouch = this.time;
			if (flight.progress >= 1) {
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
		const mode: Mode =
			target.atEnd > 0.5 || target.atNook > 0.5
				? 'end'
				: target.onRail > 0.5
					? 'rail'
					: 'hero';
		if (mode !== this.mode) {
			this.mode = mode;
			this.el.handle.dataset.mode = mode;
			this.tell({ type: 'mode', mode });
		}

		this.updateHead(dt, target, moved);

		/* Name */
		if (this.scroll < this.hero.y + this.hero.height + 200) {
			this.name.visible = true;
			const { x, y } = this.name.userData as { x: number; y: number };
			this.name.position.set(x - this.width / 2, this.height / 2 - (y - this.scroll), 0);
			if (Math.abs(moved) > 0.5 && !calm) {
				for (const letter of this.letters) {
					letter.shake(0, clamp(moved, -60, 60) * -1.6);
				}
			}
			this.wave -= dt;
			if (this.wave < 0 && !calm && this.mode === 'hero') {
				this.wave = 5.5;
				this.letters.forEach((letter, i) =>
					this.later(i * 0.17, () => letter.pluck(letter.char === 'n' ? 0 : 1, 0.55)),
				);
			}
			for (const letter of this.letters) {
				if (letter.step(dt)) {
					this.nudgeBits();
				}
			}
			for (const bit of this.bits) {
				bit.step(dt, this.time, this.scroll, this.width, this.height, calm);
			}
		} else {
			this.name.visible = false;
			for (const bit of this.bits) {
				bit.coil.mesh.visible = false;
			}
		}

		/* Spring on the stairs */
		const { walker } = this;
		const { span } = walker;
		const walking =
			!!span && span.top < this.scroll + this.height + 60 && span.bottom > this.scroll - 60;
		walker.coil.mesh.visible = walking;
		if (walking) {
			walker.step(dt, this.scroll + this.vh * 0.6, calm);
			walker.coil.mesh.position.set(-this.width / 2, this.height / 2 + this.scroll, 0);
		}
		if (this.confetti.active) {
			this.confetti.step(dt, this.width, this.vh, this.height);
		}

		/* Goodbye */
		const near = this.end.y - this.scroll < this.vh;
		this.bye.visible = near;
		if (!near) {
			this.pile.group.visible = false;
		}
		if (near) {
			const { x, y } = this.bye.userData as { x: number; y: number };
			this.bye.position.set(x - this.width / 2, this.height / 2 - (y - this.scroll), 0);
			if (!this.endShown && this.end.y + this.end.height * 0.45 - this.scroll < this.vh) {
				this.endShown = true;
				this.goodbye.forEach((letter, i) =>
					i === 0 && !this.spanish
						? undefined
						: calm
							? letter.settle()
							: this.later(i * 0.13, () => letter.fall(this.vh * 0.9)),
				);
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
				this.pile.write(-this.width / 2, this.height / 2 + this.scroll);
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
		const [mark, vowel] = [this.goodbye[0]!, this.goodbye[1]!];
		if (this.perch === 0 && !this.spanish) {
			this.jumpTo(1);
		} else if (
			this.perch === 1 &&
			this.spanish &&
			(mark.state === 'letter' || !cat.group.visible)
		) {
			this.jumpTo(0);
		}
		const letter = this.perch ? vowel : mark;
		cat.group.visible = letter.coil.mesh.visible;
		if (!cat.group.visible) {
			this.hop = null;
			return;
		}
		const at = this.perch ? vowel.summit : 15;
		const top = letter.coil.points[at]!;
		const size = this.endXh * 0.36;
		let angle: number;
		let sit = 0.7;
		if (this.perch) {
			/* The top of the "e" is a curve, so the cat follows its slope */
			const [before, after] = [letter.coil.points[at - 1]!, letter.coil.points[at + 1]!];
			angle = Math.atan2(after.y - before.y, after.x - before.x);
			angle = Math.abs(angle) > Math.PI / 2
				? angle - Math.sign(angle) * Math.PI
				: angle;
			sit = 0.86;
		} else {
			const under = letter.coil.points[12]!;
			angle = Math.atan2(under.x - top.x, top.y - under.y);
		}
		this.catRoll.target =
			clamp(angle, -1.2, 1.2) + (this.calm
				? 0
				: Math.sin(this.time * 1.3 + 1) * 0.05);
		this.catRoll.step(dt);
		const roll = this.catRoll.value;
		let x = top.x - Math.sin(roll) * size * sit;
		let y = top.y + Math.cos(roll) * size * sit;
		let turn = 0;
		if (this.hop) {
			const { hop } = this;
			hop.progress += dt / 0.62;
			const from = {
				x: hop.x - this.bye.userData.x,
				y: this.bye.userData.y - hop.y,
			};
			const progress = clamp(hop.progress);
			const ease = progress * progress * (3 - 2 * progress);
			x = mix(from.x, x, ease);
			y = mix(from.y, y, ease) + Math.sin(Math.PI * progress) * this.endXh * 0.7;
			turn = Math.sin(Math.PI * progress) * -0.5 * Math.sign(top.x - from.x);
			if (hop.progress >= 1) {
				this.hop = null;
				letter.shake(0, -this.endXh * 4);
				letter.pluck(this.perch ? 0.4 : 1, 0.8);
				sound.pluck(this.perch ? 4 : 7, 0.3);
			}
		}
		cat.group.position.set(x, y, top.z);
		const sx = this.bye.position.x + x + this.width / 2;
		const sy = this.height / 2 - (this.bye.position.y + y);
		const recent = this.pointer.seen && performance.now() - this.pointer.at < 5000;
		const toX = recent ? this.pointer.x : this.x.value;
		const toY = recent ? this.pointer.y : this.y.value;
		const gx = clamp((toX - sx) / (this.width * 0.3), -1, 1);
		const gy = clamp((sy - toY) / (this.vh * 0.36), -1, 1);
		cat.gaze(gx, gy);
		cat.update(dt, this.calm);
		cat.group.rotation.set(-gy * 0.25, gx * 0.45, roll + turn);
		cat.group.scale.setScalar(size);
		this.catAt = { x: sx, y: sy, radius: size };
	}

	private jumpTo(perch: number) {
		const seen = this.cat!.group.visible && !this.calm;
		this.hop = seen
			? {
				x: this.catAt.x,
				y: this.catAt.y + this.scroll,
				progress: 0,
			}
			: null;
		this.perch = perch;
	}

	private catAt = { x: -999, y: -999, radius: 0 };

	private pet() {
		this.cat?.purr();
		this.catRoll.velocity += (Math.random() < 0.5
			? -1
			: 1) * 9;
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
		const {
			mascot,
			x,
			y,
			size,
			roll,
			calm,
		} = this;
		const time = this.time;
		/* At the end of the page, in either of his two places */
		const down = Math.max(target.atEnd, target.atNook);
		const loose = target.onRail < 0.5 || down > 0.5;
		const held = this.grabbed && this.grabbed.moved > 4
			? this.grabbed
			: null;

		let gx = target.x;
		let gy = target.y;
		let stiffness = mix(150, 240, target.onRail);
		let damping = mix(8.5, 24, target.onRail);
		if (down > 0) {
			stiffness = mix(stiffness, 170, down);
			damping = mix(damping, 11, down);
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
			stiffness = 520;
			damping = 34;
			this.shaken += (Math.hypot(this.pointer.vx, this.pointer.vy) / 5400) * dt * 5;
		} else if (this.ghost) {
			gx += target.size * this.ghost.x;
			gy += target.size * this.ghost.y;
			stiffness = 260;
			damping = 26;
			if (time > this.ghost.until) {
				this.ghost = null;
				this.release();
			}
		} else if (this.braced) {
			gy += target.size * this.braced;
		}
		if (this.flight) {
			const pull = Math.sin(Math.PI * clamp(this.flight.progress));
			gx = mix(gx, this.width * 0.5, pull);
			gy = mix(gy, this.vh * 0.42, pull);
			this.spin = clamp((this.flight.progress - 0.16) / 0.7) * Math.PI * -4;
		} else {
			this.spin = 0;
		}
		if (calm) {
			damping = 2 * Math.sqrt(stiffness);
		}
		x.config.stiffness = stiffness;
		x.config.damping = damping;
		y.config.stiffness = stiffness;
		y.config.damping = damping;
		x.config.own = y.config.own = !loose;
		x.target = gx;
		y.target = gy + (calm || held
			? 0
			: Math.sin(time * 1.7) * target.size * 0.035);
		/* In the hero he scrolls with the page, the spring only does the rest */
		if (target.onRail < 1 && !held && !this.flight) {
			y.value -= moved * (1 - target.onRail);
		} else if (down > 0 && !held && !this.flight) {
			y.value -= moved * down;
		}
		const wasX = x.velocity;
		const wasY = y.velocity;
		x.step(dt);
		y.step(dt);
		size.target = target.size * (this.flight ? 1.25 : 1);
		size.step(dt);
		const lean =
			clamp((x.value - gx) / (target.size * 5), -0.7, 0.7) + clamp(-x.velocity / 5200, -0.5, 0.5);
		roll.target =
			target.roll +
			lean +
			(held
				? clamp((x.value - target.x) / (target.size * -9), -0.5, 0.5)
				: 0) +
				(calm
					? 0
					: Math.sin(time * 1.15) * 0.035);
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

		/* Neck */
		const xh = this.xh;
		const baseY = this.base.y - this.scroll;
		const gone = smooth(0, this.vh * 0.42, -60 - baseY);
		const inside = clamp((baseY + 60) / (this.vh * 0.32));
		const over = baseY < -60;
		/*
		 * Next to the button there's text above him, so the neck goes down the edge of the window and
		 * turns at the end
		 */
		const close = target.atNook;
		const sx = over
			? mix(this.base.x, mix(x.value, this.rail.x, close), gone)
			: this.base.x;
		const sy = over ? -60 : baseY;
		const chin = 0.62 * (1 - target.onRail) * size.value;
		const angle = roll.value;
		const topX = x.value + Math.sin(angle) * chin;
		const topY = y.value + Math.cos(angle) * chin;
		const wx = (value: number) => value - this.width / 2;
		const wy = (value: number) => this.height / 2 - value;
		const length = Math.hypot(topX - sx, topY - sy);
		this.neckStart.set(wx(sx), wy(sy), 0);
		this.neckEnd.set(wx(topX), wy(topY), -0.08 * size.value);
		const startUp = over
			? -length * 0.3 * gone
			: length * (this.tall ? 0.55 : 0.42) * inside;
		this.neckStartHandle.set(this.neckStart.x, this.neckStart.y + startUp, 0);
		/* It enters his head from below on the i, and from above on the rail */
		const fromBelow = 1 - target.onRail;
		const dirX = -Math.sin(angle) * fromBelow;
		const dirY = mix(sy > topY ? 1 : -1, Math.cos(angle), fromBelow);
		const lead = length * (this.tall
			? mix(0.36, 0.24, fromBelow)
			: 0.36);
		this.neckEndHandle.set(
			this.neckEnd.x - dirX * lead,
			this.neckEnd.y - dirY * lead,
			this.neckEnd.z,
		);
		if (close > 0) {
			this.neckStartHandle.y = mix(
				this.neckStartHandle.y,
				this.neckEnd.y + size.value * 2.1,
				close,
			);
			this.neckEndHandle.x = mix(
				this.neckEndHandle.x,
				mix(this.neckStart.x, this.neckEnd.x, 0.12),
				close,
			);
			this.neckEndHandle.y = mix(this.neckEndHandle.y, this.neckEnd.y + size.value * 2.7, close);
		}
		const bow = this.bow.value * (1 - target.onRail * 0.8);
		this.neckStartHandle.x += bow;
		this.neckEndHandle.x -= bow * 0.4;
		const real = bend(
			this.neck.points,
			this.neckStart,
			this.neckStartHandle,
			this.neckEndHandle,
			this.neckEnd,
		);
		const uniforms = this.neck.uniforms;
		const railCoil = (this.width < 700 ? 6.5 : 10) * (1 + 0.25 * close);
		const thick = xh < 130 ? 0.04 : 0.034;
		const end = target.atEnd;
		const fat = mix(target.onRail, 0, end);
		const size2 = mix(xh, this.endXh, end);
		const stretch = clamp(real / this.neckRest - 1, 0, 4) * (1 - target.onRail);
		uniforms.uRadius.value = mix(RADIUS * size2 * (1 - 0.13 * stretch), railCoil, fat);
		uniforms.uWire.value = mix(
			thick * size2 * (1 - 0.07 * stretch),
			this.width < 700 ? 1.9 : 2.7,
			fat,
		);
		const progress = clamp(this.scroll / Math.max(1, this.pageHeight - this.vh));
		const pitch = mix(
			mix(this.width < 700 ? 9 : 13, this.width < 700 ? 17 : 26, progress),
			this.endXh * 0.14,
			end,
		);
		const turns = mix(
			this.neckRest / (xh * (xh < 130 ? 0.128 : 0.104)),
			Math.min(45, real / pitch),
			smooth(0.05, 0.9, target.onRail),
		);
		uniforms.uTurns.value = turns;
		uniforms.uPhase.value = -turns * Math.PI * 2;

		if (!mascot) {
			return;
		}
		/* Eyes */
		let lookX = this.glance.x;
		let lookY = this.glance.y;
		const recent =
			this.pointer.seen && !this.pointer.touch && performance.now() - this.pointer.at < 4500;
		if (recent || held) {
			lookX = (this.pointer.x - x.value) / Math.max(220, this.width * 0.28);
			lookY = (y.value - this.pointer.y) / Math.max(200, this.vh * 0.36);
		} else {
			this.glance.next -= dt;
			if (this.glance.next < 0) {
				this.glance.next = 1.6 + Math.random() * 2.6;
				const aside = this.mode === 'rail' ? -0.75 : 0;
				this.glance.x = aside + (Math.random() - 0.5) * (this.mode === 'rail' ? 0.5 : 1.3);
				this.glance.y =
					(Math.random() - 0.5) * 0.7 - (this.mode === 'hero' && Math.random() < 0.3
						? 0.6
						: 0);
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
		if (this.feeling && this.feeling.until > time) {
			face = this.feeling.face;
		} else if (held) {
			face = strain > 3.1
				? 'pulled'
				: strain > 0.9
					? 'surprised'
					: 'curious';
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
		} else if (
			recent &&
			Math.hypot(this.pointer.x - x.value, this.pointer.y - y.value) < size.value * 1.5
		) {
			face = 'happy';
		} else if (time - this.lastTouch > 32 && !calm) {
			face = 'asleep';
			if (!this.asleep) {
				this.asleep = true;
				this.tell({ type: 'asleep' });
			}
		}
		mascot.set(face);
		const middle = this.scroll + this.vh * 0.5;
		mascot.scarf(
			this.mode === 'rail' &&
			middle > this.camp.y - this.vh * 0.2 &&
			middle < this.camp.y + this.camp.height + this.vh * 0.2,
		);
		mascot.detail(this.lynx || size.value < 44);
		mascot.jolt((x.velocity - wasX) / 900, (y.velocity - wasY) / -900);
		mascot.update(dt, calm);
		const group = mascot.group;
		const scale = Math.max(0.001, size.value);
		const sq = clamp(this.squash.value, 0.6, 1.5);
		group.position.set(wx(x.value), wy(y.value), 0);
		group.rotation.set(this.pitch.value, this.yaw.value, roll.value + this.spin, 'ZYX');
		group.scale.set(scale / Math.sqrt(sq), scale * sq, scale / Math.sqrt(sq));

		/* Button over his head */
		const reach = Math.max(48, scale * 2.6);
		const {
			pointer,
			el: { handle },
		} = this;
		const tempted =
			!this.grabbed && pointer.seen && !pointer.touch && this.onPhones(pointer.x, pointer.y, false);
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
		const {
			renderer,
			width,
			height,
			mode,
		} = this;
		const all = mode !== 'rail' || this.name.visible || this.bye.visible || this.confetti.active;
		if (all) {
			renderer.setScissorTest(false);
		} else {
			/* Halfway down the page only the edge is painted */
			const reach = this.size.value * 2.2 + 14;
			let left = Math.max(0, Math.min(this.x.value, this.rail.x) - reach);
			if (this.walker.coil.mesh.visible) {
				left = Math.max(0, Math.min(left, this.walker.place.x - this.walker.place.radius * 9));
			}
			if (!this.wasStrip) {
				renderer.setScissorTest(false);
				renderer.clear();
			}
			renderer.setScissor(
				Math.min(left, this.lastLeft),
				0,
				width - Math.min(left, this.lastLeft),
				height,
			);
			renderer.setScissorTest(true);
			this.lastLeft = left;
		}
		this.wasStrip = !all;
		renderer.render(this.scene, this.camera);
	}

	private wasStrip = false;
	private lastLeft = 0;

	/** Moves the clock by hand, for tests and screenshots. */
	advance(seconds: number, step = 1 / 60) {
		for (let elapsed = 0; elapsed < seconds; elapsed += step) {
			this.time += step;
			this.update(step);
		}
		this.draw();
	}
}
