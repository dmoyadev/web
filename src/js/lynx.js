/** The lynx of lnx follows the pointer with its eyes, as it does in the lnx docs. */
export function initLynx() {
	if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
		return;
	}
	const lynxes = [...document.querySelectorAll('.lynx--looks')];
	if (!lynxes.length) {
		return;
	}
	let frame = 0;
	let point = { x: 0, y: 0 };
	addEventListener('pointermove', (event) => {
		point = { x: event.clientX, y: event.clientY };
		frame ||= requestAnimationFrame(() => {
			frame = 0;
			for (const lynx of lynxes) {
				const box = lynx.getBoundingClientRect();
				const dx = point.x - (box.left + box.width / 2);
				const dy = point.y - (box.top + box.height / 2);
				const distance = Math.hypot(dx, dy) || 1;
				/* Close to the face the pupils barely move, so they don't jitter */
				const reach = Math.min(1, distance / 160);
				const move = `translate(${dx / distance * 5 * reach}px, ${dy / distance * 3.5 * reach}px)`;
				for (const pupil of lynx.querySelectorAll('.pupil')) {
					pupil.style.transform = move;
				}
			}
		});
	}, { passive: true });
}
