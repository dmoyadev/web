/** Phone menu (native popover) and the section being read, marked in the menu. */
export function initMenu() {
	const nav = document.getElementById('menu');
	const button = document.querySelector('.menu-btn');
	if (!nav || !button) {
		return;
	}
	nav.addEventListener('toggle', (event) => {
		button.setAttribute('aria-expanded', String(event.newState === 'open'));
	});
	nav.addEventListener('click', (event) => {
		if (event.target instanceof Element && event.target.closest('a') && nav.matches(':popover-open')) {
			nav.hidePopover();
		}
	});

	const links = [...nav.querySelectorAll('a[href^="#"]')];
	const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
	const spy = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			if (!entry.isIntersecting) {
				continue;
			}
			for (const a of links) {
				a.removeAttribute('aria-current');
			}
			byId.get(entry.target.id)?.setAttribute('aria-current', 'true');
		}
	}, { rootMargin: '-45% 0px -50% 0px' });
	for (const id of byId.keys()) {
		const section = document.getElementById(id);
		if (section) {
			spy.observe(section);
		}
	}
}
