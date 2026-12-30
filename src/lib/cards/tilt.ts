import { isCalm } from '../../motion/calm';

/**
 * Orientation of the phone, for the shine of the cards. x and y go from -1 to 1 around however it's
 * being held.
 */
type Run = (x: number, y: number) => void;

/** iPhones need permission, and only from a tap. */
type Shy = typeof DeviceOrientationEvent & {
	requestPermission?: () => Promise<'granted' | 'denied'>;
};
const sensor = () =>
	typeof DeviceOrientationEvent === 'undefined'
		? undefined
		: (DeviceOrientationEvent as Shy);

/** Degrees from the middle to the end. */
const REACH = 24;
/** Seconds to get used to a new way of holding it. */
const PATIENCE = 3.2;
const clamp = (value: number) => Math.max(-1, Math.min(1, value));
/** Wraps to -180..180. */
const short = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

let granted = false;
/** Not inside an iframe, where it's always denied. */
export const mustAsk = () =>
	!granted &&
	!isCalm() &&
	window.top === window &&
	matchMedia('(pointer: coarse)').matches &&
	typeof sensor()?.requestPermission === 'function';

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
		/* Desktops send one empty event */
		if (beta === null || gamma === null || isCalm()) {
			return;
		}
		rest ??= { beta, gamma };
		const slow = Math.min(1, (timeStamp - (last || timeStamp)) / 1000 / PATIENCE);
		last = timeStamp;
		const [front, side] = [
			short(beta - rest.beta),
			short(gamma - rest.gamma),
		];
		if (Math.abs(front) > 70 || Math.abs(side) > 70) {
			/* Turned over or left on the table, start again */
			rest = { beta, gamma };
			run(0, 0);
			return;
		}
		rest.beta += front * slow;
		rest.gamma += side * slow;
		const [x, y] = [
			clamp(side / REACH),
			clamp(-front / REACH),
		];
		/* In landscape the axes are swapped */
		const turn = screen.orientation?.angle ?? 0;
		run(
			...((turn === 90
				? [-y, x]
				: turn === 270
					? [y, -x]
					: turn === 180
						? [-x, -y]
						: [x, y]) as [
				number,
				number,
			]),
		);
	};
	addEventListener('deviceorientation', hear);
	return () => removeEventListener('deviceorientation', hear);
}
