import { sight } from './sight';

/**
 * What's below the fold waits for the first move, touch, scroll or key. If there's none, it starts
 * a bit after load.
 */
const SIGNS = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown'] as const;
/** ms after load. */
const PATIENCE = 2600;

let up: Promise<void> | undefined;

function awake() {
	return (up ??= new Promise<void>((resolve) => {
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
		const notice = (event: Event) => {
			/*
			 * Browsers fire a pointermove when the page appears under a still mouse, so one is not enough
			 */
			if (event.type === 'pointermove') {
				const place = `${(event as PointerEvent).clientX} ${(event as PointerEvent).clientY}`;
				if (!still || still === place) {
					still = place;
					return;
				}
			}
			rise();
		};
		const wait = () => {
			/* Background tabs don't get frames, so this waits until it's visible */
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
	}));
}

/** Runs once, when `el` is within `margin` px of the viewport and somebody is around. */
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
