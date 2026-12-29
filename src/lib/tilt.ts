import { isCalm } from '../motion/calm';

/**
 * How the phone is being held, so that the cards shine when it moves, as the ones made of paper do. x and y go from -1 to
 * 1, and the middle is wherever it was a moment ago: nobody has to hold it flat.
 */
type Run = (x: number, y: number) => void;

/** On an iPhone it has to be asked for, and only when somebody presses something. */
type Shy = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
const sensor = () => (typeof DeviceOrientationEvent === 'undefined' ? undefined : DeviceOrientationEvent as Shy);

/** Degrees from the middle to the end. */
const REACH = 24;
/** Seconds it takes to get used to a new way of holding it. */
const PATIENCE = 3.2;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** Degrees from -180 to 180. */
const short = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

let granted = false;
/** Whether there is somebody to ask: a phone, and not inside another page, where the answer would always be no. */
export const mustAsk = () => !granted && !isCalm() && window.top === window && matchMedia('(pointer: coarse)').matches && typeof sensor()?.requestPermission === 'function';

export async function ask() {
	try {
		granted = (await sensor()!.requestPermission!()) === 'granted';
	} catch {
		granted = false;
	}
	return granted;
}

export function onTilt(run: Run) {
	let rest: { beta: number; gamma: number } | undefined;
	let last = 0;
	const hear = ({ beta, gamma, timeStamp }: DeviceOrientationEvent) => {
		/* A computer sends one with nothing in it */
		if (beta === null || gamma === null || isCalm()) {
			return;
		}
		rest ??= { beta, gamma };
		const slow = Math.min(1, (timeStamp - (last || timeStamp)) / 1000 / PATIENCE);
		last = timeStamp;
		const [front, side] = [short(beta - rest.beta), short(gamma - rest.gamma)];
		if (Math.abs(front) > 70 || Math.abs(side) > 70) {
			/* It has been turned over, or left on the table */
			rest = { beta, gamma };
			run(0, 0);
			return;
		}
		rest.beta += front * slow;
		rest.gamma += side * slow;
		const [x, y] = [clamp(side / REACH), clamp(-front / REACH)];
		/* On its side, what was across is now up and down */
		const turn = screen.orientation?.angle ?? 0;
		run(...(turn === 90 ? [-y, x] : turn === 270 ? [y, -x] : turn === 180 ? [-x, -y] : [x, y]) as [number, number]);
	};
	addEventListener('deviceorientation', hear);
	return () => removeEventListener('deviceorientation', hear);
}
