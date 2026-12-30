/** Stiffness, damping and mass for the whole site. The workshop panel changes them. */
export interface Feel {
	stiffness: number;
	damping: number;
	mass: number;
}

export const factory: Feel = { stiffness: 260, damping: 14, mass: 1 };

export const feel: Feel = { ...factory };

/** Current / default. Other springs scale by this. */
export const ratio = { stiffness: 1, damping: 1, mass: 1 };

const listeners = new Set<(now: Feel) => void>();

export function onFeel(run: (now: Feel) => void) {
	listeners.add(run);
	return () => listeners.delete(run);
}

export function setFeel(next: Partial<Feel>) {
	Object.assign(feel, next);
	ratio.stiffness = feel.stiffness / factory.stiffness;
	ratio.damping = feel.damping / factory.damping;
	ratio.mass = feel.mass / factory.mass;
	writeCss();
	for (const run of listeners) {
		run(feel);
	}
}

/** Position after t seconds of a spring released at 0 and pulled towards 1. */
export function springAt(
	time: number,
	{ stiffness, damping, mass }: Feel,
) {
	const w0 = Math.sqrt(stiffness / mass);
	const zeta = damping / (2 * Math.sqrt(stiffness * mass));
	if (zeta < 0.999) {
		const wd = w0 * Math.sqrt(1 - zeta * zeta);
		return (
			1 -
			Math.exp(-zeta * w0 * time) * (Math.cos(wd * time) + ((zeta * w0) / wd) * Math.sin(wd * time))
		);
	}
	return 1 - Math.exp(-w0 * time) * (1 + w0 * time);
}

/** Seconds until what's left of the movement is under epsilon. */
export function settleTime(
	{ stiffness, damping, mass }: Feel,
	epsilon = 0.006,
) {
	const w0 = Math.sqrt(stiffness / mass);
	const zeta = Math.min(1, damping / (2 * Math.sqrt(stiffness * mass)));
	return Math.min(4, Math.max(0.12, -Math.log(epsilon) / (zeta * w0)));
}

/** As a CSS easing. */
export function springEasing(wanted: Feel) {
	const time = settleTime(wanted);
	const points = Math.min(64, Math.max(18, Math.round(time * 34)));
	const stops = Array.from({ length: points + 1 }, (_, i) =>
		i === points
			? 1
			: springAt((time * i) / points, wanted),
	);
	return {
		time,
		easing: `linear(${stops.map((stop) => String(Math.round(stop * 1000) / 1000)).join(', ')})`,
	};
}

function writeCss() {
	if (typeof document === 'undefined') {
		return;
	}
	const { time, easing } = springEasing(feel);
	const root = document.documentElement.style;
	if (typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', easing)) {
		root.setProperty('--spring', easing);
		root.setProperty('--spring-time', `${Math.round(time * 1000)}ms`);
	}
}
