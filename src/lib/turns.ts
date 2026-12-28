import { type AsyncComponentLoader, defineAsyncComponent } from 'vue';

/**
 * The page arrives already written, and Vue has to go through all of it to bring it to life. In one go that is long enough
 * for a slow phone to miss a tap, so the parts sign up in a list and every frame deals with the few that fit in its share.
 * The same goes for working out where everything below the first screen is.
 */
const SHARE = 3;
const list: (() => void)[] = [];
let busy = false;
let done = Promise.resolve();

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve)));

async function go() {
	busy = true;
	/* What comes to life may bring parts of its own, so it only ends when a whole frame goes by without anybody signing up */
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

/** A component that waits for its turn. */
export const inTurn = <T extends AsyncComponentLoader>(loader: T) => defineAsyncComponent({ loader, hydrate: signUp });

/** Lays out the sections that were left for later (`.brief`, in main.css), one at a time. */
export function unfold() {
	const root = document.documentElement;
	if (root.classList.contains('brief')) {
		const sections = [...document.querySelectorAll<HTMLElement>('main > section:not(.hero), footer')];
		for (const el of sections) {
			signUp(() => {
				el.style.contentVisibility = 'visible';
				/* Asking for its size makes the browser work it out now, so that it counts against this turn */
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

/** Resolves when everybody has had theirs. */
export const settled = () => done;
