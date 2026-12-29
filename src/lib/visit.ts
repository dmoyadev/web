import { type Component, markRaw, nextTick, shallowRef } from 'vue';
import type { Lang } from '../i18n';
import { hush, stage } from './say';

/** What the window of the projects knows how to do. */
export interface Sheet {
	open: (id: string, from: HTMLElement | null) => Promise<void>;
	/** Somebody used the back or forward buttons. */
	travel: (state: Step | null) => void;
	/** The address of what is in front, in another language. */
	address: (lang: Lang) => string | undefined;
	retitle: () => void;
}
/** What is kept in each step of the history. */
export interface Step {
	project: string;
	/** How many steps back the front page is. */
	depth: number;
}

/** The window where the page of a project opens on top of the front page. It is fetched when somebody gets close to a card. */
export const sheetView = shallowRef<Component>();
let fetching: Promise<void> | undefined;
const fetchSheet = () => fetching ??= import('../components/project/ProjectSheet.vue').then(async (m) => {
	sheetView.value = markRaw(m.default);
	await nextTick();
}).catch(() => {
	fetching = undefined;
});

/** The link that a card leads to, for a click anywhere on it that is not on something else to play with. */
function linkAt(target: EventTarget | null) {
	const el = target as Element;
	const card = el.closest?.('[data-grows]');
	return el.closest?.<HTMLAnchorElement>('a[data-project]') ?? (card && !el.closest('a, button') ? card.querySelector<HTMLAnchorElement>('a[data-project]') : null);
}

/** Cards grow into their page instead of going to another address. Whoever wants a new tab still gets one. */
export function receiveVisits(sheet: () => Sheet | null | undefined) {
	const near = (e: Event) => void (linkAt(e.target) && fetchSheet());
	const click = async (e: MouseEvent) => {
		const link = linkAt(e.target);
		if (!link || link.closest('dialog') || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || getSelection()?.toString()) {
			return;
		}
		e.preventDefault();
		hush();
		await fetchSheet();
		const window = sheet();
		if (window) {
			await window.open(link.dataset.project!, link.closest<HTMLElement>('[data-grows]'));
		} else {
			location.href = link.href;
		}
	};
	const travel = async (e: PopStateEvent) => {
		const step = (e.state as Partial<Step> | null)?.project ? e.state as Step : null;
		if (step) {
			await fetchSheet();
		}
		sheet()?.travel(step);
	};
	document.addEventListener('pointerover', near, { passive: true });
	document.addEventListener('focusin', near);
	document.addEventListener('click', click);
	addEventListener('popstate', travel);
	return () => {
		document.removeEventListener('pointerover', near);
		document.removeEventListener('focusin', near);
		document.removeEventListener('click', click);
		removeEventListener('popstate', travel);
	};
}

/** With a project in front, nobody sees the rest: it can stop. */
export async function rest(only: HTMLElement | null) {
	if (only) {
		stage.value?.stop();
	} else {
		stage.value?.start();
	}
	const { workshop } = await import('../stage/workshop');
	workshop()?.focus(only && (view => only.contains(view.canvas)));
}
