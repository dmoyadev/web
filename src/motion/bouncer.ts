import { isCalm } from './calm';
import { onFrame } from './frame';
import { Spring } from './spring';

/**
 * Something that stands on springs, in CSS. It can be dropped, pressed and pushed to a side, and what it does ends up in
 * a few variables: `--down` and `--lean` for the thing, and `--left` and `--right` for how long each of its springs is.
 * It only asks for frames while it moves.
 */
export class Bouncer {
	private readonly down = new Spring(0, { stiffness: 230, damping: 8.5 });
	private readonly lean = new Spring(0, { stiffness: 150, damping: 6 });
	private stop: (() => void) | undefined;
	private pressed = false;

	/** `coil` is how tall the springs are when nobody touches them. */
	constructor(private readonly el: HTMLElement, private readonly coil: number) {}

	private wake() {
		if (isCalm()) {
			this.down.jump(0);
			this.lean.jump(0);
			this.write();
		} else {
			this.stop ??= onFrame(dt => this.step(dt));
		}
	}

	private step(dt: number) {
		this.down.step(dt);
		this.lean.step(dt);
		this.write();
		if (this.down.resting && this.lean.resting && !this.pressed) {
			this.stop?.();
			this.stop = undefined;
		}
	}

	private write() {
		const { style, offsetWidth } = this.el;
		const down = Math.max(-this.coil * 1.4, Math.min(this.coil * 0.8, this.down.value));
		const tilt = Math.tan((this.lean.value * Math.PI) / 180) * offsetWidth * 0.36;
		const long = (d: number) => Math.max(0.12, (this.coil - d) / this.coil).toFixed(3);
		style.setProperty('--down', `${down.toFixed(2)}px`);
		style.setProperty('--lean', `${this.lean.value.toFixed(3)}deg`);
		style.setProperty('--left', long(down - tilt));
		style.setProperty('--right', long(down + tilt));
	}

	/** Squashed first, and then up. */
	pop() {
		this.down.value = this.coil * 0.8;
		this.lean.value = (Math.random() - 0.5) * 3;
		this.wake();
	}

	press() {
		this.pressed = true;
		this.down.target = this.coil * 0.5;
		this.wake();
	}

	release() {
		if (this.pressed) {
			this.pressed = false;
			this.down.target = 0;
			this.down.velocity -= 260;
			this.wake();
		}
	}

	/** From -1 to 1: where it is being pushed from. */
	push(x: number) {
		this.lean.target = x * 1.7;
		this.wake();
	}

	kick(x: number) {
		this.lean.velocity += x * 40;
		this.down.velocity -= 120;
		this.wake();
	}

	dispose() {
		this.stop?.();
		this.stop = undefined;
	}
}
