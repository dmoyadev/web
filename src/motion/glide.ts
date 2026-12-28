import { isCalm } from './calm';

/**
 * Smooth scroll for the links inside the page. It slows down before it arrives, takes longer for longer trips, and lets
 * go as soon as somebody touches the wheel. Dani's head runs along the rail with it.
 */
let handle = 0;
let stopListening: (() => void) | undefined;

/** True while the page is taking somebody somewhere. */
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
	return el.id === 'inicio' ? 0 : Math.max(0, Math.min(most, el.getBoundingClientRect().top + scrollY - room - own));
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
	for (const e of events) {
		addEventListener(e, stopGlide, { passive: true });
	}
	stopListening = () => events.forEach(e => removeEventListener(e, stopGlide));
	const step = (now: number) => {
		const t = Math.min(1, Math.max(0, (now - start) / length));
		/* Quick to leave and slow to arrive */
		const ease = 1 - (1 - t ** 1.8) ** 3;
		/* The target is measured again on every frame, in case the page changes size on the way */
		scrollTo({ top: from + (place(el) - from) * ease, behavior: 'instant' });
		if (t < 1) {
			handle = requestAnimationFrame(step);
		} else {
			stopGlide();
			done?.();
		}
	};
	handle = requestAnimationFrame(step);
}

/** Every link that starts with # glides, and the focus goes along so the keyboard carries on from there. */
export function glideLinks() {
	const click = (e: MouseEvent) => {
		if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
			return;
		}
		const link = (e.target as Element).closest?.('a[href^="#"]');
		const id = link?.getAttribute('href')?.slice(1);
		const el = id ? document.getElementById(id) : null;
		if (!el) {
			return;
		}
		e.preventDefault();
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
