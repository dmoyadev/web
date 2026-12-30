import { type AsyncComponentLoader, defineAsyncComponent } from 'vue';

/**
 * Hydrating everything in one go blocks slow phones for too long, so components queue up and each
 * frame takes as many as fit in SHARE ms. Same for the layout below the fold.
 */
const SHARE = 3;
const list: (() => void)[] = [];
let busy = false;
let done = Promise.resolve();

const frame = () =>
	new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

async function go() {
	busy = true;
	/* Components can queue more components, so it ends after a whole frame with nothing new */
	for (await frame(); list.length; await frame()) {
		const start = performance.now();
		do {
			list.shift()!();
		} while (list.length && performance.now() - start < SHARE);
	}
	busy = false;
}

function signUp(run: () => void) {
	list.push(run);
	if (!busy) {
		done = go();
	}
}

export const inTurn = <T extends AsyncComponentLoader>(loader: T) =>
	defineAsyncComponent({ loader, hydrate: signUp });

/** Lays out the `.brief` sections (styles/base.scss) one at a time. */
export function unfold() {
	const root = document.documentElement;
	if (root.classList.contains('brief')) {
		const sections = [
			...document.querySelectorAll<HTMLElement>('main > section:not(.hero), footer'),
		];
		for (const el of sections) {
			signUp(() => {
				el.style.contentVisibility = 'visible';
				/* Forces the layout now, so it counts against this turn */
				void el.offsetHeight;
			});
		}
		signUp(() => {
			root.classList.remove('brief');
			for (const el of sections) {
				el.style.contentVisibility = '';
			}
		});
	}
}

export const settled = () => done;
