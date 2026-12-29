import { isCalm } from '../motion/calm';
import { onFrame } from '../motion/frame';
import { Spring } from '../motion/spring';
import { sound } from '../sound';

/** What the hand needs to know about a card. */
export interface Item {
	root: HTMLElement | null;
	aim: (rx: number, ry: number, x: number, y: number) => void;
	hold: (on: boolean) => void;
	poke: (e?: PointerEvent) => void;
	sleep: (on: boolean) => void;
}

export interface HandEvents {
	/** There is another card on top. */
	turn: (index: number) => void;
	/** The last one, that was face down, shows its face. */
	reveal: () => void;
	/** No more cards in the pile. */
	done: () => void;
	/** Somebody wants to see one of them up close. */
	pick: (index: number) => void;
	/** Somebody has touched outside. */
	away: () => void;
}

export interface Spot { x: number; y: number; w: number }
/** The room there is for a card: its middle, and how wide and tall it can be. */
export interface Room { x: number; y: number; w: number; h: number }
type Act = 'none' | 'pile' | 'spread' | 'look';

const GLIDE = { stiffness: 120, damping: 15 };
const TILT = { stiffness: 150, damping: 13 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Degrees from -180 to 180. */
const short = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

class Held {
	readonly x = new Spring(0, GLIDE);
	readonly y = new Spring(0, GLIDE);
	readonly s = new Spring(1, GLIDE);
	readonly roll = new Spring(0, TILT);
	readonly rx = new Spring(0, TILT);
	readonly ry = new Spring(0, TILT);
	readonly light = { x: -0.4, y: -0.6 };
	shown = false;
	leaving = false;
	order = 0;

	constructor(readonly item: Item) {}

	go(x: number, y: number, s: number, roll = 0) {
		this.x.target = x;
		this.y.target = y;
		this.s.target = s;
		this.roll.target = roll;
	}

	get springs() {
		return [this.x, this.y, this.s, this.roll, this.rx, this.ry];
	}

	land() {
		for (const s of this.springs) {
			s.jump(s.target);
		}
	}
}

/**
 * The cards in your hand, once they are out of the pack. They are the ones of the page, not 3D, so they can be read, and
 * all of them move with springs: they go with the finger, they lean, they fly away and they turn over.
 */
export class Hand {
	act: Act = 'none';
	index = 0;
	/** The last one waits face down. */
	secret = false;
	/** How wide a card is when it is in front of you. */
	width = 300;
	private readonly cards: Held[];
	private W = 1;
	private H = 1;
	private low = false;
	private middle = { x: 0, y: 0 };
	private knock = 1;
	private grip: { id: number; x: number; y: number; t: number; far: number; dx: number; dy: number; vx: number; vy: number; card: number; rx: number; ry: number; outside: boolean } | null = null;
	private readonly stop: () => void;
	private readonly cleanups: (() => void)[] = [];
	private phone: { x: number; y: number } | null = null;

	constructor(private readonly layer: HTMLElement, items: Item[], private readonly tell: HandEvents, /** When the window is not only for them. */ private readonly room?: () => Room) {
		this.cards = items.map(item => new Held(item));
		this.measure();
		this.listen();
		this.stop = onFrame(dt => this.frame(dt));
	}

	/* ---------- Places ---------- */

	measure() {
		this.W = this.layer.clientWidth;
		this.H = this.layer.clientHeight;
		/* What is left between the buttons. In a phone on its side they go to the sides */
		this.low = this.H < 520 && this.W > this.H;
		const [w, h] = this.low ? [this.W - 380, this.H - 28] : [this.W - 36, this.H - 214];
		const room = this.room?.() ?? { x: this.W / 2, y: this.low ? this.H / 2 : 74 + h / 2, w, h };
		this.width = Math.round(Math.max(120, Math.min(room.w, room.h / 1.4, 430)));
		this.middle = { x: room.x, y: room.y };
		this.layer.style.setProperty('--card', `${this.width}px`);
		this.settle();
	}

	/** Where the pile goes, for whoever has to leave the cards there. */
	get pile() {
		return { ...this.middle, w: this.width };
	}

	private table() {
		const n = this.cards.length;
		const [w, h] = this.low ? [this.W - 380, this.H - 28] : [this.W - 32, this.H - 236];
		const top = this.low ? 14 : 86;
		const gap = clamp(this.W * 0.016, 10, 22);
		const best = [2, 3, 6].map((cols) => {
			const rows = Math.ceil(n / cols);
			return { cols, rows, size: Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows / 1.4, 250) };
		}).reduce((a, b) => (b.size > a.size ? b : a));
		return this.cards.map((_, i) => {
			const col = i % best.cols;
			const row = Math.floor(i / best.cols);
			return {
				x: this.W / 2 + (col - (best.cols - 1) / 2) * (best.size + gap),
				y: top + h / 2 + (row - (best.rows - 1) / 2) * (best.size * 1.4 + gap),
				s: best.size / this.width,
			};
		});
	}

	private settle() {
		const { x, y } = this.middle;
		const last = this.cards.length - 1;
		const places = this.act === 'spread' || this.act === 'look' ? this.table() : [];
		this.cards.forEach((card, i) => {
			if (card.leaving) {
				return;
			}
			if (this.act === 'pile') {
				const deep = i - this.index;
				card.shown = deep >= 0 && deep < 3;
				card.order = 20 - deep;
				if (deep >= 0) {
					const d = Math.min(3, deep);
					card.go(x + d * 1.5, y + d * 5, 1 - d * 0.014);
					card.rx.target = 0;
					card.ry.target = i === last && this.secret ? 180 : 0;
				}
			} else if (this.act === 'spread' || (this.act === 'look' && i !== this.index)) {
				card.shown = this.act === 'spread' || this.crowd;
				card.order = 10 + i;
				card.go(places[i]!.x, places[i]!.y, places[i]!.s, isCalm() ? 0 : ((i * 7) % 5) - 2);
				card.rx.target = card.ry.target = 0;
			} else if (this.act === 'look') {
				card.shown = true;
				card.order = 40;
				card.go(x, y, 1);
				card.rx.target = 0;
			}
		});
		if (isCalm()) {
			this.cards.forEach(c => c.land());
		}
	}

	/* ---------- Acts ---------- */

	/** While one is seen up close, whether the others are still around. */
	private crowd = false;

	/** The pile has just landed: all of them face down, and the first one turns over. */
	deal() {
		this.act = 'pile';
		this.index = 0;
		this.secret = true;
		this.settle();
		this.cards.forEach((card, i) => {
			card.leaving = false;
			card.land();
			card.shown = i === 0;
			card.ry.jump(i === 0 || i === this.cards.length - 1 ? 180 : 0);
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

	/** The one on top flies away, and the next one was already there. */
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
		const l = Math.hypot(vx, vy) || 1;
		const far = Math.max(this.W, this.H) * 0.62 + this.width;
		card.leaving = true;
		card.order = 60;
		card.go(card.x.value + (vx / l) * far, card.y.value + (vy / l) * far, 0.94, (vx / l) * 26);
		card.ry.target = (vx / l) * 30;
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
		card.s.velocity += 2.2;
		if (isCalm()) {
			card.ry.jump(0);
		}
		this.tell.reveal();
	}

	/** All of them at once. */
	spread() {
		this.act = 'spread';
		this.secret = false;
		this.crowd = true;
		this.cards.forEach((card, i) => {
			if (card.leaving || !card.shown) {
				/* The ones that had left come back from below */
				card.x.jump(this.W / 2 + (i - 2.5) * 40);
				card.y.jump(this.H + this.width);
				card.s.jump(0.6);
				card.roll.jump((i - 2.5) * 8);
				card.ry.jump(0);
			}
			card.ry.jump(short(card.ry.value));
			card.leaving = false;
			card.item.hold(false);
		});
		this.settle();
		this.shine();
		[0, 0.06, 0.12, 0.18].forEach(d => sound.card(d));
	}

	/** One of them up close. `from` is where it was, if it comes from the page. */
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
			card.s.jump(from.w / this.width);
			card.roll.jump(0);
			card.rx.jump(0);
			card.ry.jump(0);
		} else if (before === 'look' && !this.crowd) {
			/* The other one leaves by one side and this one comes in by the other */
			const way = index > this.index ? 1 : -1;
			const old = this.cards[this.index]!;
			old.leaving = true;
			old.order = 30;
			old.go(this.middle.x - way * (this.W / 2 + this.width), this.middle.y, 0.9, way * -8);
			card.leaving = false;
			card.x.jump(this.middle.x + way * (this.W / 2 + this.width * 0.7));
			card.y.jump(this.middle.y);
			card.s.jump(0.9);
			card.roll.jump(way * 10);
			card.ry.jump(way * 40);
			sound.swish();
		}
		card.ry.target = 0;
		this.index = index;
		this.settle();
		this.cards.forEach((c, i) => {
			if (i !== index && !this.crowd && !c.leaving) {
				c.shown = false;
			}
		});
	}

	flip() {
		if (this.act === 'look') {
			this.cards[this.index]!.ry.target += 180;
			sound.card();
		}
	}

	/** Off the table, to make room for another pack. */
	sweep() {
		this.act = 'none';
		this.grip = null;
		this.cards.forEach((card, i) => {
			card.item.hold(false);
			setTimeout(() => {
				card.go(card.x.value + (i - 2.5) * 24, this.H + this.width, card.s.value * 0.9, (i - 2.5) * 7);
				sound.card();
			}, isCalm() ? 0 : i * 45);
		});
		return new Promise(resolve => setTimeout(resolve, isCalm() ? 0 : 560));
	}

	/** Each one to its place on the page. Resolves when they are there. */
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
				/* Out of the middle, like from a deck */
				card.x.jump(this.middle.x);
				card.y.jump(this.middle.y);
				card.s.jump(0.5);
				card.ry.jump(180);
				card.shown = true;
			}
			card.ry.jump(short(card.ry.value));
			card.rx.target = card.ry.target = 0;
			card.go(spot.x, spot.y, spot.w / this.width);
		});
		return new Promise<void>((resolve) => {
			const start = performance.now();
			const check = () => {
				const there = this.cards.every(c => !c.shown || (Math.hypot(c.x.value - c.x.target, c.y.value - c.y.target) < 1.5 && Math.abs(c.x.velocity) + Math.abs(c.y.velocity) < 40 && Math.abs(c.ry.value) < 2));
				if (there || performance.now() - start > 1500 || isCalm()) {
					resolve();
				} else {
					requestAnimationFrame(check);
				}
			};
			check();
		});
	}

	/** The phone itself leans: x and y from -1 to 1. */
	lean(x: number, y: number) {
		if (!this.phone) {
			this.phone = { x: 0, y: 0 };
			this.shine();
		}
		this.phone.x += (x - this.phone.x) * 0.35;
		this.phone.y += (y - this.phone.y) * 0.35;
	}

	/** With all of them on the table, they only follow the light if there is a phone that moves. */
	private shine() {
		if (this.phone && this.act === 'spread') {
			this.cards.forEach(card => card.item.hold(true));
		}
	}

	/* ---------- Fingers ---------- */

	private find(e: PointerEvent) {
		return this.cards.findIndex(c => c.shown && !c.leaving && c.item.root?.contains(e.target as Node));
	}

	private lightAt(card: Held, e: PointerEvent) {
		const w = this.width * card.s.value;
		card.light.x = clamp((e.clientX - card.x.value) / (w / 2), -1.3, 1.3);
		card.light.y = clamp((e.clientY - card.y.value) / (w * 0.7), -1.3, 1.3);
	}

	private listen() {
		const down = (e: PointerEvent) => {
			if (e.button || this.grip || this.act === 'none' || (e.target as Element).closest('button, a')) {
				return;
			}
			const over = this.find(e);
			/* With one in front of you, wherever you put your finger is fine */
			const card = this.act === 'spread' ? over : this.index;
			if (card < 0) {
				return;
			}
			const c = this.cards[card]!;
			this.grip = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, far: 0, dx: 0, dy: 0, vx: 0, vy: 0, card, rx: c.rx.target, ry: Math.round(c.ry.target / 180) * 180, outside: over !== card };
			this.layer.setPointerCapture(e.pointerId);
			this.lightAt(c, e);
			c.item.hold(true);
			if (this.act !== 'spread' && over === card) {
				c.s.velocity -= 0.5;
			}
		};
		const move = (e: PointerEvent) => {
			const { grip } = this;
			if (!grip) {
				if (e.pointerType === 'mouse' && this.act !== 'none') {
					this.hover(e);
				}
				return;
			}
			if (grip.id !== e.pointerId) {
				return;
			}
			const card = this.cards[grip.card]!;
			const dt = Math.max(1, e.timeStamp - grip.t);
			const [dx, dy] = [e.clientX - grip.x, e.clientY - grip.y];
			grip.vx = grip.vx * 0.55 + ((dx - grip.dx) / dt) * 0.45;
			grip.vy = grip.vy * 0.55 + ((dy - grip.dy) / dt) * 0.45;
			grip.t = e.timeStamp;
			grip.dx = dx;
			grip.dy = dy;
			grip.far = Math.max(grip.far, Math.hypot(dx, dy));
			this.lightAt(card, e);
			if (isCalm()) {
				return;
			}
			if (this.act === 'pile' && this.secret && grip.card === this.cards.length - 1) {
				/* Face down, it only turns. You can have a peek before you decide */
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
		const up = (e: PointerEvent) => {
			const { grip } = this;
			if (grip?.id !== e.pointerId) {
				return;
			}
			this.grip = null;
			const card = this.cards[grip.card]!;
			const tap = grip.far < 8 && e.type === 'pointerup';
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
						card.item.poke(e);
					}
				} else if (!isCalm()) {
					/* It ends up on whichever side is closer, and it can go round several times */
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
			} else if (e.type === 'pointerup' && (Math.hypot(grip.dx, grip.dy) > Math.min(72, this.width * 0.22) || fast > 0.45)) {
				/* If it was on its way back, it goes wherever it was */
				const flung = fast > 0.45 ? [grip.vx, grip.vy] : [grip.dx, grip.dy];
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
		const pairs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave]] as const;
		for (const [name, run] of pairs) {
			this.layer.addEventListener(name, run);
		}
		this.cleanups.push(() => pairs.forEach(([name, run]) => this.layer.removeEventListener(name, run)));
	}

	/** All of them flat, except the one that somebody is looking at. */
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

	/** With a mouse there is no need to press: it leans towards the pointer. */
	private hover(e: PointerEvent) {
		const found = this.act === 'spread' ? this.find(e) : this.index;
		this.level(found);
		const card = this.cards[found];
		if (!card) {
			this.layer.style.cursor = '';
			return;
		}
		const w = this.width * card.s.value;
		const x = (e.clientX - card.x.value) / (w / 2);
		const y = (e.clientY - card.y.value) / (w * 0.7);
		const over = Math.abs(x) < 1.12 && Math.abs(y) < 1.12;
		const side = Math.round(card.ry.target / 180) * 180;
		this.lightAt(card, e);
		if (this.act === 'spread') {
			card.item.hold(true);
		}
		card.ry.target = side + (over && !isCalm() ? clamp(x, -1, 1) * 15 : 0);
		card.rx.target = over && !isCalm() ? clamp(y, -1, 1) * -13 : 0;
		this.layer.style.cursor = !over ? '' : this.act === 'spread' ? 'pointer' : 'grab';
	}

	/* ---------- Every frame ---------- */

	private frame(dt: number) {
		/* The best one cannot wait to be seen */
		this.knock -= dt;
		if (this.secret && this.act === 'pile' && this.index === this.cards.length - 1 && this.knock < 0 && !this.grip && !isCalm()) {
			this.knock = 0.7 + Math.random() * 0.9;
			const card = this.cards[this.index]!;
			card.roll.velocity += (Math.random() < 0.5 ? -1 : 1) * 90;
			card.s.velocity += 0.5;
		}
		this.cards.forEach((card, i) => {
			const el = card.item.root;
			if (!el) {
				return;
			}
			for (const s of card.springs) {
				s.step(dt);
			}
			if (card.leaving && (Math.abs(card.x.value - this.W / 2) > this.W / 2 + this.width * 0.75 || Math.abs(card.y.value - this.H / 2) > this.H / 2 + this.width)) {
				card.shown = false;
			}
			el.style.visibility = card.shown ? 'visible' : '';
			card.item.sleep(!card.shown || (this.act === 'pile' && i > this.index + 1));
			if (!card.shown) {
				return;
			}
			const front = this.act === 'spread' || (i === this.index && (this.act === 'pile' || this.act === 'look'));
			const extra = front && this.phone && !this.grip ? this.phone : { x: 0, y: 0 };
			el.style.zIndex = String(card.order);
			el.style.transform = `translate3d(${(card.x.value - this.width / 2).toFixed(2)}px, ${(card.y.value - this.width * 0.7).toFixed(2)}px, 0) scale(${card.s.value.toFixed(4)}) rotate(${card.roll.value.toFixed(2)}deg)`;
			card.item.aim(card.rx.value + extra.y * 14, card.ry.value + extra.x * 16, card.light.x + extra.x, card.light.y + extra.y);
		});
	}

	dispose() {
		this.stop();
		for (const run of this.cleanups) {
			run();
		}
	}
}
