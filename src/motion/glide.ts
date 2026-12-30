import { isCalm } from './calm';

/** Smooth scroll for the links inside the page. The wheel cancels it. */
let handle = 0;
let stopListening: (() => void) | undefined;

export const isGliding = () => handle !== 0;

export function stopGlide() {
	cancelAnimationFrame(handle);
	handle = 0;
	stopListening?.();
	stopListening = undefined;
}

const place = (el: Element) => {
	const room = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
	const own = Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
	const most = document.documentElement.scrollHeight - innerHeight;
	return el.id === 'inicio'
		? 0
		: Math.max(0, Math.min(most, el.getBoundingClientRect().top + scrollY - room - own));
};

export function glideTo(el: HTMLElement, done?: () => void) {
	stopGlide();
	const from = scrollY;
	const far = Math.abs(place(el) - from);
	if (isCalm() || far < 2) {
		scrollTo({ top: place(el), behavior: 'instant' });
		done?.();
		return;
	}
	const length = Math.min(1900, 520 + Math.sqrt(far) * 13);
	const start = performance.now();
	const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
	for (const name of events) {
		addEventListener(name, stopGlide, { passive: true });
	}
	stopListening = () => events.forEach((name) => removeEventListener(name, stopGlide));
	const step = (now: number) => {
		const progress = Math.min(1, Math.max(0, (now - start) / length));
		const ease = 1 - (1 - progress ** 1.8) ** 3;
		/* Measured on every frame, in case the page changes size on the way */
		scrollTo({
			top: from + (place(el) - from) * ease,
			behavior: 'instant',
		});
		if (progress < 1) {
			handle = requestAnimationFrame(step);
		} else {
			stopGlide();
			done?.();
		}
	};
	handle = requestAnimationFrame(step);
}

/** Moves the focus too. */
export function glideLinks() {
	const click = (event: MouseEvent) => {
		if (
			event.defaultPrevented ||
			event.button ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		) {
			return;
		}
		const link = (event.target as Element).closest?.('a[href^="#"]');
		const id = link?.getAttribute('href')?.slice(1);
		const el = id ? document.getElementById(id) : null;
		if (!el) {
			return;
		}
		event.preventDefault();
		if (window.top === window && location.hash !== `#${id}`) {
			history.pushState(null, '', `#${id}`);
		}
		glideTo(el);
		if (!el.hasAttribute('tabindex')) {
			el.setAttribute('tabindex', '-1');
		}
		el.focus({ preventScroll: true });
	};
	document.addEventListener('click', click);
	return () => {
		stopGlide();
		document.removeEventListener('click', click);
	};
}
