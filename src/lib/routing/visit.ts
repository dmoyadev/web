import { type Component, markRaw, nextTick, shallowRef } from 'vue';
import type { Lang } from '../../i18n';
import { hush, stage } from '../play/say';

export interface Sheet {
	open: (id: string, from: HTMLElement | null) => Promise<void>;
	travel: (state: Step | null) => void;
	address: (lang: Lang) => string | undefined;
	retitle: () => void;
}
/** What goes in history.state. */
export interface Step {
	project: string;
	/** Steps back to the home page. */
	depth: number;
}

/** Loaded when somebody gets close to a card. */
export const sheetView = shallowRef<Component>();
let fetching: Promise<void> | undefined;
const fetchSheet = () =>
	(fetching ??= import('../../components/project-page/ProjectSheet.vue')
		.then(async (module) => {
			sheetView.value = markRaw(module.default);
			await nextTick();
		})
		.catch(() => {
			fetching = undefined;
		}));

/** Clicks anywhere on a card count as its link, except on other controls. */
function linkAt(target: EventTarget | null) {
	const el = target as Element;
	const card = el.closest?.('[data-grows]');
	return (
		el.closest?.<HTMLAnchorElement>('a[data-project]') ??
		(card && !el.closest('a, button')
			? card.querySelector<HTMLAnchorElement>('a[data-project]')
			: null)
	);
}

/** Opens cards in the sheet instead of navigating. New tabs still work. */
export function receiveVisits(sheet: () => Sheet | null | undefined) {
	const near = (event: Event) => void (linkAt(event.target) && fetchSheet());
	const click = async (event: MouseEvent) => {
		const link = linkAt(event.target);
		if (
			!link ||
			link.closest('dialog') ||
			event.defaultPrevented ||
			event.button ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey ||
			getSelection()?.toString()
		) {
			return;
		}
		event.preventDefault();
		hush();
		await fetchSheet();
		const window = sheet();
		if (window) {
			await window.open(link.dataset.project!, link.closest<HTMLElement>('[data-grows]'));
		} else {
			location.href = link.href;
		}
	};
	const travel = async (event: PopStateEvent) => {
		const step = (event.state as Partial<Step> | null)?.project
			? (event.state as Step)
			: null;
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

/** Pauses everything under an open project. */
export async function rest(only: HTMLElement | null) {
	if (only) {
		stage.value?.stop();
	} else {
		stage.value?.start();
	}
	const { workshop } = await import('../../stage/workshop');
	workshop()?.focus(only && ((view) => only.contains(view.canvas)));
}
