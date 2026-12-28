import { sight } from './sight';

/**
 * The page is complete before any of the 3D starts: every word is in the HTML and the name is there as a picture. The heavy
 * part waits until there is somebody around, which is the first time the mouse moves or something is touched, scrolled or
 * pressed. And if nobody does anything, it starts by itself a moment after everything else has loaded.
 */
const SIGNS = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown'] as const;
/** Milliseconds, once the page has loaded, before it stops waiting for them. */
const PATIENCE = 2600;

let up: Promise<void> | undefined;

export function awake() {
	return up ??= new Promise<void>((resolve) => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		let still = '';
		const rise = () => {
			clearTimeout(timer);
			removeEventListener('load', wait);
			for (const sign of SIGNS) {
				removeEventListener(sign, notice, { capture: true });
			}
			resolve();
		};
		const notice = (e: Event) => {
			/* Browsers make up a first move when a page appears under a mouse that is not moving, so one is not enough */
			if (e.type === 'pointermove') {
				const place = `${(e as PointerEvent).clientX} ${(e as PointerEvent).clientY}`;
				if (!still || still === place) {
					still = place;
					return;
				}
			}
			rise();
		};
		const wait = () => {
			/* A tab in the background does not draw frames, so there it keeps waiting until somebody looks at it */
			timer = setTimeout(() => requestAnimationFrame(rise), PATIENCE);
		};
		for (const sign of SIGNS) {
			addEventListener(sign, notice, { capture: true, passive: true });
		}
		if (document.readyState === 'complete') {
			wait();
		} else {
			addEventListener('load', wait);
		}
	});
}

/** Runs something once, when an element is less than `margin` pixels away from being seen and there is somebody around. */
export function whenNear(el: Element, margin: number, run: () => void) {
	let watcher: IntersectionObserver | undefined;
	let gone = false;
	void awake().then(() => {
		if (gone) {
			return;
		}
		watcher = sight(([entry]) => {
			if (entry!.isIntersecting) {
				watcher?.disconnect();
				run();
			}
		}, `${margin}px`);
		watcher.observe(el);
	});
	return () => {
		gone = true;
		watcher?.disconnect();
	};
}
