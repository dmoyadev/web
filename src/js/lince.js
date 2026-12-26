/**
 * «Vista de lince»: the switch that shows how the page is built.
 * Every element with data-i gets a label with its real size, and its font when it carries data-i-font.
 */
const KEY = 'dmoyadev:atajo';

export function initLince() {
	const root = document.documentElement;
	const toggles = [...document.querySelectorAll('[data-lince-toggle]')];
	const floating = document.getElementById('lince');
	const panel = document.getElementById('inspector');
	const status = document.getElementById('lince-status');
	const heroLabel = document.querySelector('.hero__actions [data-lince-toggle] span');
	if (!floating || !panel || !status) {
		return;
	}
	floating.hidden = false;

	const round = (/** @type {number} */ n) => Math.round(n);
	const ruler = document.createElement('canvas').getContext('2d');
	const measure = () => {
		const edge = root.clientWidth - 8;
		for (const el of document.querySelectorAll('[data-i]')) {
			const box = el.getBoundingClientRect();
			let label = `${el.dataset.i} · ${round(box.width)} × ${round(box.height)}`;
			if ('iFont' in el.dataset) {
				const css = getComputedStyle(el);
				const family = css.fontFamily.split(',')[0].replace(/["']/g, '').trim();
				const leading = css.lineHeight === 'normal' ? '' : `/${round(parseFloat(css.lineHeight))}`;
				label += ` · ${family} ${css.fontWeight} · ${round(parseFloat(css.fontSize))}${leading}`;
			}
			const img = el.querySelector('img');
			if (img?.naturalWidth) {
				label += ` · archivo de ${img.naturalWidth} × ${img.naturalHeight}`;
			}
			el.dataset.iLabel = label;
			/* A label that would run past the right edge hangs from the element's right side instead */
			const tag = getComputedStyle(el, '::before');
			if (ruler) {
				ruler.font = `${tag.fontSize} ${tag.fontFamily}`;
			}
			const width = (ruler?.measureText(label).width ?? label.length * 8) + parseFloat(tag.paddingLeft) * 2;
			el.toggleAttribute('data-i-end', box.left + width > edge);
		}
	};

	/** @param {boolean} on */
	const set = (on) => {
		if (on) {
			root.dataset.lince = '';
			measure();
		} else {
			delete root.dataset.lince;
		}
		floating.setAttribute('aria-pressed', String(on));
		panel.hidden = !on;
		if (heroLabel) {
			heroLabel.textContent = on ? 'Apaga la vista de lince' : 'Activa la vista de lince';
		}
		status.textContent = on
			? 'Vista de lince activada: cada pieza enseña sus medidas y su fuente.'
			: 'Vista de lince desactivada.';
	};
	const flip = () => set(!('lince' in root.dataset));

	for (const toggle of toggles) {
		toggle.addEventListener('click', flip);
	}
	/* The panel can be put away while the labels stay, so it never covers the page for long */
	panel.querySelector('[data-inspector-close]')?.addEventListener('click', () => {
		panel.hidden = true;
		floating.focus();
	});

	/* Single-key shortcut (WCAG 2.1.4): it can be turned off from the footer */
	let shortcut = true;
	try {
		shortcut = sessionStorage.getItem(KEY) !== 'off';
	} catch {
		/* storage blocked: keep the default */
	}
	const off = document.querySelector('[data-shortcut-off]');
	const syncOff = () => {
		if (off) {
			off.textContent = shortcut ? 'Desactivar el atajo' : 'Activar el atajo';
		}
	};
	syncOff();
	off?.addEventListener('click', () => {
		shortcut = !shortcut;
		try {
			sessionStorage.setItem(KEY, shortcut ? 'on' : 'off');
		} catch {
			/* storage blocked: the choice lasts until reload */
		}
		syncOff();
	});
	addEventListener('keydown', (event) => {
		if (!shortcut || event.key.toLowerCase() !== 'l' || event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
			return;
		}
		if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) {
			return;
		}
		flip();
	});
	addEventListener('resize', () => {
		if ('lince' in root.dataset) {
			measure();
		}
	}, { passive: true });
}
