/**
 * The lens over the name: an x-ray copy of the heading, clipped to a circle that follows the pointer.
 * Without JS the lens and the x-ray stay hidden. With reduced motion it rests on the M without travelling.
 */
export function initLens() {
	const box = document.querySelector('.hero__name');
	const wide = matchMedia('(min-width: 60rem)');
	const spot = () => box?.querySelector(wide.matches ? 'h1 .rest' : 'h1 .rest-sm');
	if (!box || !spot()) {
		return;
	}
	const root = document.documentElement;
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	let rest = { x: 0, y: 0 };
	let following = false;
	let frame = 0;
	let target = { x: 0, y: 0 };

	/** @param {number} x @param {number} y */
	const place = (x, y) => {
		box.style.setProperty('--x', `${x}px`);
		box.style.setProperty('--y', `${y}px`);
	};
	/* The lens rests on a letter of Daniel (n on wide screens, e on phones, so the handle leaves Moya alone) and the tufted M stays in sight */
	const measure = () => {
		const b = box.getBoundingClientRect();
		const r = spot().getBoundingClientRect();
		rest = { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height * .58 };
	};
	const settle = () => {
		measure();
		if (!following) {
			place(rest.x, rest.y);
		}
	};

	measure();
	if (still) {
		place(rest.x, rest.y);
	} else {
		/* Opening moment: the lens slides in from the right edge and stops on the M */
		place(box.clientWidth + 260, rest.y);
		requestAnimationFrame(() => requestAnimationFrame(() => {
			box.classList.add('is-easing');
			place(rest.x, rest.y);
		}));
	}

	box.addEventListener('pointermove', (event) => {
		if ('lince' in root.dataset) {
			return;
		}
		const b = box.getBoundingClientRect();
		target = { x: event.clientX - b.left, y: event.clientY - b.top };
		if (!following) {
			following = true;
			box.classList.remove('is-easing');
			box.classList.toggle('is-following', !still);
		}
		frame ||= requestAnimationFrame(() => {
			frame = 0;
			place(target.x, target.y);
		});
	});
	box.addEventListener('pointerleave', (event) => {
		if (event.pointerType !== 'mouse') {
			return;
		}
		following = false;
		box.classList.remove('is-following');
		box.classList.toggle('is-easing', !still);
		place(rest.x, rest.y);
	});
	addEventListener('resize', settle, { passive: true });
	document.fonts?.ready.then(settle);
}
