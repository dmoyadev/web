/** Who wants things to stay still: the system, or whoever presses the button in the header. */
const KEY = 'dmoyadev:still';
const listeners = new Set<(calm: boolean) => void>();
let system = false;
let chosen: boolean | null = null;

/** The choice made here wins over the one made in the system. */
export const isCalm = () => chosen ?? system;

function spread() {
	document.documentElement.classList.toggle('calm', isCalm());
	for (const run of listeners) {
		run(isCalm());
	}
}

export function initCalm() {
	const media = matchMedia('(prefers-reduced-motion: reduce)');
	system = media.matches;
	media.addEventListener('change', () => {
		system = media.matches;
		spread();
	});
	try {
		const kept = localStorage.getItem(KEY);
		chosen = kept === null ? null : kept === 'yes';
	} catch {
		/* private mode */
	}
	spread();
}

export function setCalm(on: boolean) {
	chosen = on;
	try {
		localStorage.setItem(KEY, on ? 'yes' : 'no');
	} catch {
		/* private mode */
	}
	spread();
}

export function onCalm(run: (calm: boolean) => void) {
	listeners.add(run);
	return () => listeners.delete(run);
}
