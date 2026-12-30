/** Stiffness, damping and mass for the whole site. The workshop panel changes them. */
export interface Feel {
	k: number;
	c: number;
	m: number;
}

export const factory: Feel = { k: 260, c: 14, m: 1 };

export const feel: Feel = { ...factory };

/** Current / default. Other springs scale by this. */
export const ratio = { k: 1, c: 1, m: 1 };

const listeners = new Set<(f: Feel) => void>();

export function onFeel(run: (f: Feel) => void) {
	listeners.add(run);
	return () => listeners.delete(run);
}

export function setFeel(next: Partial<Feel>) {
	Object.assign(feel, next);
	ratio.k = feel.k / factory.k;
	ratio.c = feel.c / factory.c;
	ratio.m = feel.m / factory.m;
	writeCss();
	for (const run of listeners) {
		run(feel);
	}
}

/** Position after t seconds of a spring released at 0 and pulled towards 1. */
export function springAt(t: number, { k, c, m }: Feel) {
	const w0 = Math.sqrt(k / m);
	const zeta = c / (2 * Math.sqrt(k * m));
	if (zeta < 0.999) {
		const wd = w0 * Math.sqrt(1 - zeta * zeta);
		return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
	}
	return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/** Seconds until what's left of the movement is under epsilon. */
export function settleTime({ k, c, m }: Feel, epsilon = 0.006) {
	const w0 = Math.sqrt(k / m);
	const zeta = Math.min(1, c / (2 * Math.sqrt(k * m)));
	return Math.min(4, Math.max(0.12, -Math.log(epsilon) / (zeta * w0)));
}

/** As a CSS easing. */
export function springEasing(f: Feel) {
	const time = settleTime(f);
	const points = Math.min(64, Math.max(18, Math.round(time * 34)));
	const stops = Array.from({ length: points + 1 }, (_, i) => (i === points ? 1 : springAt((time * i) / points, f)));
	return { time, easing: `linear(${stops.map(v => String(Math.round(v * 1000) / 1000)).join(', ')})` };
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
