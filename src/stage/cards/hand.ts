import { isCalm } from '../../motion/calm';
import { onFrame } from '../../motion/frame';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';

export interface Item {
	root: HTMLElement | null;
	aim: (rx: number, ry: number, x: number, y: number) => void;
	hold: (on: boolean) => void;
	poke: (event?: PointerEvent) => void;
	sleep: (on: boolean) => void;
}

export interface HandEvents {
	turn: (index: number) => void;
	reveal: () => void;
	done: () => void;
	pick: (index: number) => void;
	away: () => void;
}

export interface Spot {
	x: number;
	y: number;
	width: number;
}
/** Space for a card: its centre and its maximum size. */
export interface Room {
	x: number;
	y: number;
	width: number;
	height: number;
}
type Act = 'none' | 'pile' | 'spread' | 'look';

const GLIDE = { stiffness: 120, damping: 15 };
const TILT = { stiffness: 150, damping: 13 };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** Wraps to -180..180. */
const short = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

class Held {
	readonly x = new Spring(0, GLIDE);
	readonly y = new Spring(0, GLIDE);
	readonly scale = new Spring(1, GLIDE);
	readonly roll = new Spring(0, TILT);
	readonly rx = new Spring(0, TILT);
	readonly ry = new Spring(0, TILT);
	readonly light = { x: -0.4, y: -0.6 };
	shown = false;
	leaving = false;
	order = 0;

	constructor(readonly item: Item) {}

	go(x: number, y: number, scale: number, roll = 0) {
		this.x.target = x;
		this.y.target = y;
		this.scale.target = scale;
		this.roll.target = roll;
	}

	get springs() {
		return [this.x, this.y, this.scale, this.roll, this.rx, this.ry];
	}

	land() {
		for (const spring of this.springs) {
			spring.jump(spring.target);
		}
	}
}

/** The cards once they're out of the pack. They are the DOM ones, not 3D, so they can be read. */
export class Hand {
	act: Act = 'none';
	index = 0;
	/** The last one waits face down. */
	secret = false;
	width = 300;
	private readonly cards: Held[];
	private layerWidth = 1;
	private layerHeight = 1;
	private low = false;
	private middle = { x: 0, y: 0 };
	private knock = 1;
	private grip: {
		id: number;
		x: number;
		y: number;
		time: number;
		far: number;
		dx: number;
		dy: number;
		vx: number;
		vy: number;
		card: number;
		rx: number;
		ry: number;
		outside: boolean;
	} | null = null;
	private readonly stop: () => void;
	private readonly cleanups: (() => void)[] = [];
	private phone: { x: number; y: number } | null = null;

	constructor(
		private readonly layer: HTMLElement,
		items: Item[],
		private readonly tell: HandEvents,
		/** When they don't have the whole window. */ private readonly room?: () => Room,
	) {
		this.cards = items.map((item) => new Held(item));
		this.measure();
		this.listen();
		this.stop = onFrame((dt) => this.frame(dt));
	}

	/* Layout */

	measure() {
		this.layerWidth = this.layer.clientWidth;
		this.layerHeight = this.layer.clientHeight;
		/* Between the buttons. On a landscape phone they go to the sides */
		this.low = this.layerHeight < 520 && this.layerWidth > this.layerHeight;
		const [width, height] = this.low
			? [this.layerWidth - 380, this.layerHeight - 28]
			: [this.layerWidth - 36, this.layerHeight - 214];
		const room = this.room?.() ?? {
			x: this.layerWidth / 2,
			y: this.low ? this.layerHeight / 2 : 74 + height / 2,
			width,
			height,
		};
		this.width = Math.round(Math.max(120, Math.min(room.width, room.height / 1.4, 430)));
		this.middle = { x: room.x, y: room.y };
		this.layer.style.setProperty('--card', `${this.width}px`);
		this.settle();
	}

	get pile() {
		return { ...this.middle, width: this.width };
	}

	private table() {
		const count = this.cards.length;
		const [width, height] = this.low
			? [this.layerWidth - 380, this.layerHeight - 28]
			: [this.layerWidth - 32, this.layerHeight - 236];
		const top = this.low ? 14 : 86;
		const gap = clamp(this.layerWidth * 0.016, 10, 22);
		const best = [2, 3, 6]
			.map((cols) => {
				const rows = Math.ceil(count / cols);
				return {
					cols,
					rows,
					size: Math.min(
						(width - gap * (cols - 1)) / cols,
						(height - gap * (rows - 1)) / rows / 1.4,
						250,
					),
				};
			})
			.reduce((biggest, layout) => (layout.size > biggest.size ? layout : biggest));
		return this.cards.map((_, i) => {
			const col = i % best.cols;
			const row = Math.floor(i / best.cols);
			return {
				x: this.layerWidth / 2 + (col - (best.cols - 1) / 2) * (best.size + gap),
				y: top + height / 2 + (row - (best.rows - 1) / 2) * (best.size * 1.4 + gap),
				scale: best.size / this.width,
			};
		});
	}

	private settle() {
		const { x, y } = this.middle;
		const last = this.cards.length - 1;
		const places = this.act === 'spread' || this.act === 'look'
			? this.table()
			: [];
		this.cards.forEach((card, i) => {
			if (card.leaving) {
				return;
			}
			if (this.act === 'pile') {
				const deep = i - this.index;
				card.shown = deep >= 0 && deep < 3;
				card.order = 20 - deep;
				if (deep >= 0) {
					const level = Math.min(3, deep);
					card.go(x + level * 1.5, y + level * 5, 1 - level * 0.014);
					card.rx.target = 0;
					card.ry.target = i === last && this.secret ? 180 : 0;
				}
			} else if (this.act === 'spread' || (this.act === 'look' && i !== this.index)) {
				card.shown = this.act === 'spread' || this.crowd;
				card.order = 10 + i;
				card.go(places[i]!.x, places[i]!.y, places[i]!.scale, isCalm()
					? 0
					: ((i * 7) % 5) - 2);
				card.rx.target = card.ry.target = 0;
			} else if (this.act === 'look') {
				card.shown = true;
				card.order = 40;
				card.go(x, y, 1);
				card.rx.target = 0;
			}
		});
		if (isCalm()) {
			this.cards.forEach((card) => card.land());
		}
	}

	/* Acts */

	/** While one is seen up close, whether the others are still around. */
	private crowd = false;

	deal() {
		this.act = 'pile';
		this.index = 0;
		this.secret = true;
		this.settle();
		this.cards.forEach((card, i) => {
			card.leaving = false;
			card.land();
			card.shown = i === 0;
			card.ry.jump(
				i === 0 || i === this.cards.length - 1
					? 180
					: 0,
			);
		});
		this.cards[0]!.ry.target = 0;
		sound.card();
		setTimeout(() => {
			if (this.act === 'pile') {
				this.settle();
			}
		}, 210);
		this.top();
	}

	private top() {
		this.cards.forEach((card, i) => card.item.hold(i === this.index));
		this.tell.turn(this.index);
	}

	next(vx = -1, vy = -0.25) {
		if (this.act !== 'pile') {
			return;
		}
		const last = this.cards.length - 1;
		if (this.index === last) {
			if (this.secret) {
				this.reveal();
			} else {
				this.spread();
				this.tell.done();
			}
			return;
		}
		const card = this.cards[this.index]!;
		const speed = Math.hypot(vx, vy) || 1;
		const far = Math.max(this.layerWidth, this.layerHeight) * 0.62 + this.width;
		card.leaving = true;
		card.order = 60;
		card.go(
			card.x.value + (vx / speed) * far,
			card.y.value + (vy / speed) * far,
			0.94,
			(vx / speed) * 26,
		);
		card.ry.target = (vx / speed) * 30;
		card.item.hold(false);
		if (isCalm()) {
			card.shown = false;
		}
		this.index++;
		sound.swish();
		sound.card(0.05);
		this.settle();
		this.top();
	}

	reveal(way = 1) {
		if (!this.secret) {
			return;
		}
		this.secret = false;
		const card = this.cards.at(-1)!;
		card.ry.target = way > 0 ? 0 : 360;
		card.scale.velocity += 2.2;
		if (isCalm()) {
			card.ry.jump(0);
		}
		this.tell.reveal();
	}

	spread() {
		this.act = 'spread';
		this.secret = false;
		this.crowd = true;
		this.cards.forEach((card, i) => {
			if (card.leaving || !card.shown) {
				card.x.jump(this.layerWidth / 2 + (i - 2.5) * 40);
				card.y.jump(this.layerHeight + this.width);
				card.scale.jump(0.6);
				card.roll.jump((i - 2.5) * 8);
				card.ry.jump(0);
			}
			card.ry.jump(short(card.ry.value));
			card.leaving = false;
			card.item.hold(false);
		});
		this.settle();
		this.shine();
		[0, 0.06, 0.12, 0.18].forEach((delay) => sound.card(delay));
	}

	/** `from` is where it was, if it comes from the page. */
	look(index: number, from?: Spot) {
		const before = this.act;
		this.act = 'look';
		this.crowd = before === 'spread' || (before === 'look' && this.crowd);
		this.cards.forEach((card, i) => card.item.hold(i === index));
		const card = this.cards[index]!;
		if (from) {
			this.crowd = false;
			card.x.jump(from.x);
			card.y.jump(from.y);
			card.scale.jump(from.width / this.width);
			card.roll.jump(0);
			card.rx.jump(0);
			card.ry.jump(0);
		} else if (before === 'look' && !this.crowd) {
			const way = index > this.index ? 1 : -1;
			const old = this.cards[this.index]!;
			old.leaving = true;
			old.order = 30;
			old.go(
				this.middle.x - way * (this.layerWidth / 2 + this.width),
				this.middle.y,
				0.9,
				way * -8,
			);
			card.leaving = false;
			card.x.jump(this.middle.x + way * (this.layerWidth / 2 + this.width * 0.7));
			card.y.jump(this.middle.y);
			card.scale.jump(0.9);
			card.roll.jump(way * 10);
			card.ry.jump(way * 40);
			sound.swish();
		}
		card.ry.target = 0;
		this.index = index;
		this.settle();
		this.cards.forEach((card, i) => {
			if (i !== index && !this.crowd && !card.leaving) {
				card.shown = false;
			}
		});
	}

	flip() {
		if (this.act === 'look') {
			this.cards[this.index]!.ry.target += 180;
			sound.card();
		}
	}

	sweep() {
		this.act = 'none';
		this.grip = null;
		this.cards.forEach((card, i) => {
			card.item.hold(false);
			setTimeout(
				() => {
					card.go(
						card.x.value + (i - 2.5) * 24,
						this.layerHeight + this.width,
						card.scale.value * 0.9,
						(i - 2.5) * 7,
					);
					sound.card();
				},
				isCalm() ? 0 : i * 45,
			);
		});
		return new Promise((resolve) => setTimeout(resolve, isCalm() ? 0 : 560));
	}

	/** Resolves when they're all in place. */
	leave(spots: (Spot | null)[]) {
		this.act = 'none';
		this.grip = null;
		this.cards.forEach((card, i) => {
			const spot = spots[i];
			card.item.hold(false);
			card.leaving = false;
			if (!spot) {
				card.shown = false;
				return;
			}
			if (!card.shown) {
				card.x.jump(this.middle.x);
				card.y.jump(this.middle.y);
				card.scale.jump(0.5);
				card.ry.jump(180);
				card.shown = true;
			}
			card.ry.jump(short(card.ry.value));
			card.rx.target = card.ry.target = 0;
			card.go(spot.x, spot.y, spot.width / this.width);
		});
		return new Promise<void>((resolve) => {
			const start = performance.now();
			const check = () => {
				const there = this.cards.every(
					(card) =>
						!card.shown ||
						(Math.hypot(card.x.value - card.x.target, card.y.value - card.y.target) < 1.5 &&
							Math.abs(card.x.velocity) + Math.abs(card.y.velocity) < 40 &&
							Math.abs(card.ry.value) < 2),
				);
				if (there || performance.now() - start > 1500 || isCalm()) {
					resolve();
				} else {
					requestAnimationFrame(check);
				}
			};
			check();
		});
	}

	/** Tilt of the phone, x and y from -1 to 1. */
	lean(x: number, y: number) {
		if (!this.phone) {
			this.phone = { x: 0, y: 0 };
			this.shine();
		}
		this.phone.x += (x - this.phone.x) * 0.35;
		this.phone.y += (y - this.phone.y) * 0.35;
	}

	private shine() {
		if (this.phone && this.act === 'spread') {
			this.cards.forEach((card) => card.item.hold(true));
		}
	}

	/* Pointer */

	private find(event: PointerEvent) {
		return this.cards.findIndex(
			(card) => card.shown && !card.leaving && card.item.root?.contains(event.target as Node),
		);
	}

	private lightAt(card: Held, event: PointerEvent) {
		const width = this.width * card.scale.value;
		card.light.x = clamp((event.clientX - card.x.value) / (width / 2), -1.3, 1.3);
		card.light.y = clamp((event.clientY - card.y.value) / (width * 0.7), -1.3, 1.3);
	}

	private listen() {
		const down = (event: PointerEvent) => {
			if (
				event.button ||
				this.grip ||
				this.act === 'none' ||
				(event.target as Element).closest('button, a')
			) {
				return;
			}
			const over = this.find(event);
			/* With a single card, anywhere counts */
			const card = this.act === 'spread' ? over : this.index;
			if (card < 0) {
				return;
			}
			const held = this.cards[card]!;
			this.grip = {
				id: event.pointerId,
				x: event.clientX,
				y: event.clientY,
				time: event.timeStamp,
				far: 0,
				dx: 0,
				dy: 0,
				vx: 0,
				vy: 0,
				card,
				rx: held.rx.target,
				ry: Math.round(held.ry.target / 180) * 180,
				outside: over !== card,
			};
			this.layer.setPointerCapture(event.pointerId);
			this.lightAt(held, event);
			held.item.hold(true);
			if (this.act !== 'spread' && over === card) {
				held.scale.velocity -= 0.5;
			}
		};
		const move = (event: PointerEvent) => {
			const { grip } = this;
			if (!grip) {
				if (event.pointerType === 'mouse' && this.act !== 'none') {
					this.hover(event);
				}
				return;
			}
			if (grip.id !== event.pointerId) {
				return;
			}
			const card = this.cards[grip.card]!;
			const dt = Math.max(1, event.timeStamp - grip.time);
			const [dx, dy] = [event.clientX - grip.x, event.clientY - grip.y];
			grip.vx = grip.vx * 0.55 + ((dx - grip.dx) / dt) * 0.45;
			grip.vy = grip.vy * 0.55 + ((dy - grip.dy) / dt) * 0.45;
			grip.time = event.timeStamp;
			grip.dx = dx;
			grip.dy = dy;
			grip.far = Math.max(grip.far, Math.hypot(dx, dy));
			this.lightAt(card, event);
			if (isCalm()) {
				return;
			}
			if (this.act === 'pile' && this.secret && grip.card === this.cards.length - 1) {
				/* Face down it only turns, so you can peek */
				card.ry.target = 180 - clamp(dx * 0.8, -170, 170);
				card.rx.target = clamp(-dy * 0.12, -20, 20);
				card.x.target = this.middle.x + dx * 0.2;
			} else if (this.act === 'pile') {
				card.x.jump(this.middle.x + dx);
				card.y.jump(this.middle.y + dy);
				card.ry.target = clamp(dx * 0.16, -30, 30);
				card.rx.target = clamp(-dy * 0.14, -24, 24);
				card.roll.target = clamp(dx * 0.035, -14, 14);
			} else if (this.act === 'look') {
				card.ry.target = grip.ry + dx * 0.62;
				card.rx.target = clamp(-dy * 0.3, -42, 42);
			} else if (this.act === 'spread') {
				card.ry.target = clamp(dx * 0.4, -28, 28);
				card.rx.target = clamp(-dy * 0.3, -24, 24);
			}
		};
		const up = (event: PointerEvent) => {
			const { grip } = this;
			if (grip?.id !== event.pointerId) {
				return;
			}
			this.grip = null;
			const card = this.cards[grip.card]!;
			const tap = grip.far < 8 && event.type === 'pointerup';
			if (this.act === 'spread') {
				card.item.hold(Boolean(this.phone));
				card.rx.target = card.ry.target = 0;
				if (tap) {
					this.tell.pick(grip.card);
				}
				return;
			}
			if (this.act === 'look') {
				if (tap && grip.outside) {
					this.tell.away();
				} else if (tap) {
					if (Math.abs(short(card.ry.target)) > 90) {
						card.ry.target += 180;
						sound.card();
					} else {
						card.item.poke(event);
					}
				} else if (!isCalm()) {
					/* Lands on the closest side, after as many turns as it takes */
					const target = Math.round((card.ry.target + clamp(grip.vx * 190, -900, 900)) / 180) * 180;
					if (Math.abs(target - card.ry.value) > 150) {
						sound.swish();
					}
					card.ry.target = target;
					card.ry.velocity += grip.vx * 260;
					card.rx.target = 0;
				}
				return;
			}
			if (this.act !== 'pile') {
				return;
			}
			if (this.secret && grip.card === this.cards.length - 1) {
				card.x.target = this.middle.x;
				card.rx.target = 0;
				if (tap || Math.abs(grip.dx) * 0.8 > 70 || Math.abs(grip.vx) > 0.5) {
					this.reveal(tap ? 1 : Math.sign(grip.dx || 1));
				} else {
					card.ry.target = 180;
				}
				return;
			}
			const fast = Math.hypot(grip.vx, grip.vy);
			if (tap) {
				this.next();
			} else if (
				event.type === 'pointerup' &&
				(Math.hypot(grip.dx, grip.dy) > Math.min(72, this.width * 0.22) || fast > 0.45)
			) {
				/* Too slow to have a direction, so follow the drag */
				const flung = fast > 0.45
					? [grip.vx, grip.vy]
					: [grip.dx, grip.dy];
				this.next(flung[0], flung[1]);
			} else {
				sound.boing(0.3, 210);
				this.settle();
			}
		};
		const leave = () => {
			if (!this.grip && this.act !== 'none') {
				this.level(-1);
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
			this.layer.addEventListener(name, run);
		}
		this.cleanups.push(() =>
			pairs.forEach(([name, run]) => this.layer.removeEventListener(name, run)),
		);
	}

	private level(except: number) {
		this.cards.forEach((card, i) => {
			if (i !== except) {
				card.rx.target = 0;
				card.ry.target = Math.round(card.ry.target / 180) * 180;
				if (this.act === 'spread') {
					card.item.hold(false);
				}
			}
		});
	}

	private hover(event: PointerEvent) {
		const found = this.act === 'spread'
			? this.find(event)
			: this.index;
		this.level(found);
		const card = this.cards[found];
		if (!card) {
			this.layer.style.cursor = '';
			return;
		}
		const width = this.width * card.scale.value;
		const x = (event.clientX - card.x.value) / (width / 2);
		const y = (event.clientY - card.y.value) / (width * 0.7);
		const over = Math.abs(x) < 1.12 && Math.abs(y) < 1.12;
		const side = Math.round(card.ry.target / 180) * 180;
		this.lightAt(card, event);
		if (this.act === 'spread') {
			card.item.hold(true);
		}
		card.ry.target = side + (over && !isCalm()
			? clamp(x, -1, 1) * 15
			: 0);
		card.rx.target = over && !isCalm()
			? clamp(y, -1, 1) * -13
			: 0;
		this.layer.style.cursor = !over
			? ''
			: this.act === 'spread'
				? 'pointer'
				: 'grab';
	}

	/* Loop */

	private frame(dt: number) {
		this.knock -= dt;
		if (
			this.secret &&
			this.act === 'pile' &&
			this.index === this.cards.length - 1 &&
			this.knock < 0 &&
			!this.grip &&
			!isCalm()
		) {
			this.knock = 0.7 + Math.random() * 0.9;
			const card = this.cards[this.index]!;
			card.roll.velocity += (Math.random() < 0.5
				? -1
				: 1) * 90;
			card.scale.velocity += 0.5;
		}
		this.cards.forEach((card, i) => {
			const el = card.item.root;
			if (!el) {
				return;
			}
			for (const spring of card.springs) {
				spring.step(dt);
			}
			if (
				card.leaving &&
				(Math.abs(card.x.value - this.layerWidth / 2) > this.layerWidth / 2 + this.width * 0.75 ||
					Math.abs(card.y.value - this.layerHeight / 2) > this.layerHeight / 2 + this.width)
			) {
				card.shown = false;
			}
			el.style.visibility = card.shown ? 'visible' : '';
			card.item.sleep(!card.shown || (this.act === 'pile' && i > this.index + 1));
			if (!card.shown) {
				return;
			}
			const front =
				this.act === 'spread' || (i === this.index && (this.act === 'pile' || this.act === 'look'));
			const extra = front && this.phone && !this.grip
				? this.phone
				: { x: 0, y: 0 };
			el.style.zIndex = String(card.order);
			el.style.transform = `translate3d(${(card.x.value - this.width / 2).toFixed(2)}px, ${(card.y.value - this.width * 0.7).toFixed(2)}px, 0) scale(${card.scale.value.toFixed(4)}) rotate(${card.roll.value.toFixed(2)}deg)`;
			card.item.aim(
				card.rx.value + extra.y * 14,
				card.ry.value + extra.x * 16,
				card.light.x + extra.x,
				card.light.y + extra.y,
			);
		});
	}

	dispose() {
		this.stop();
		for (const run of this.cleanups) {
			run();
		}
	}
}
