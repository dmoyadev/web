<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { pages } from '../../data/pages';
import { type Lang, useText } from '../../i18n';
import { homeUrl, ownsTheBar, projectUrl } from '../../lib/routing/routes';
import { rest, type Step } from '../../lib/routing/visit';
import { isCalm } from '../../motion/calm';
import { glideTo } from '../../motion/glide';
import { sound } from '../../sound';
import ProjectPage from './ProjectPage.vue';

/**
 * Opens a project over the home page: the card grows into the page, and the history is kept in
 * sync.
 */
const emit = defineEmits<{ language: [Lang]; closed: [] }>();
const { lang, pick } = useText();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const sheets = useTemplateRef<InstanceType<typeof ProjectPage>[]>('sheets');
const pile = ref<{ id: string; key: number }[]>([]);
const front = computed(() => pile.value.at(-1)?.id);
let count = 0;
/** Steps back to the home page in the history. */
let depth = 0;
let leaving = false;
let card: HTMLElement | null = null;

const hole = (rect: DOMRect, round: number) =>
	`inset(${rect.top}px ${innerWidth - rect.right}px ${innerHeight - rect.bottom}px ${rect.left}px round ${round}px)`;
const inSight = (rect: DOMRect) =>
	rect.width > 0 && rect.bottom > 40 && rect.top < innerHeight - 40;

function grow(el: HTMLElement, from: HTMLElement | null, back = false) {
	const rect = from?.getBoundingClientRect();
	const direction = back ? 'reverse' : 'normal';
	if (isCalm() || !rect || !inSight(rect)) {
		return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, direction, fill: 'both' });
	}
	const round = Number.parseFloat(getComputedStyle(from!).borderTopLeftRadius) || 0;
	return el.animate(
		[
			{ clipPath: hole(rect, round) },
			{ clipPath: 'inset(0px 0px 0px 0px round 0px)' },
		],
		{
			duration: back ? 430 : 560,
			easing: back
				? 'cubic-bezier(.7, 0, .85, .3)'
				: 'cubic-bezier(.22, .9, .24, 1)',
			direction,
			fill: 'both',
		},
	);
}

function retitle() {
	const page = front.value && pages[front.value];
	if (page) {
		document.title = `${pick(page.title)} · Dani Moya`;
	}
}

/** `silent`: the URL is already right. */
async function open(id: string, from: HTMLElement | null, silent = false) {
	if (!pages[id] || front.value === id || leaving) {
		return;
	}
	const first = !pile.value.length;
	if (first) {
		card = from;
	}
	const key = ++count;
	pile.value = [
		...pile.value.slice(-1),
		{ id, key },
	];
	await nextTick();
	if (first) {
		dialog.value!.showModal();
		document.documentElement.classList.add('has-sheet');
	}
	const el = sheets
		.value!.map((sheet) => sheet.root!)
		.find((sheet) => sheet.dataset.key === String(key))!;
	el.focus({ preventScroll: true });
	if (!silent && ownsTheBar()) {
		history.pushState(
			{
				project: id,
				depth: ++depth,
			} satisfies Step,
			'',
			projectUrl(lang.value, id),
		);
	}
	retitle();
	sound.whoosh();
	sound.boing(0.35, 210);
	el.classList.add('is-coming');
	const animation = grow(el, from);
	await animation.finished.catch(() => null);
	animation.cancel();
	pile.value = pile.value.slice(
		Math.max(
			0,
			pile.value.findIndex((page) => page.key === key),
		),
	);
	if (dialog.value?.open && !leaving) {
		void rest(dialog.value);
	}
	setTimeout(() => el.classList.remove('is-coming'), 700);
}

/** `silent`: the URL is already right. `place`: where to scroll to. */
async function close(silent = false, place?: HTMLElement | null) {
	if (leaving || !dialog.value?.open) {
		return;
	}
	leaving = true;
	void rest(null);
	sound.swish();
	if (!silent && depth && ownsTheBar()) {
		/* The browser restores the scroll first, and only then it can be moved */
		const back = new Promise((resolve) =>
			addEventListener('popstate', () => setTimeout(resolve), { once: true }),
		);
		history.go(-depth);
		await Promise.race([
			back,
			new Promise((resolve) => setTimeout(resolve, 400)),
		]);
	}
	depth = 0;
	if (place) {
		place.scrollIntoView({ behavior: 'instant' });
	}
	const home = place
		? null
		: (document
			.querySelector<HTMLElement>(`#proyectos [data-project="${front.value}"]`)
			?.closest<HTMLElement>('[data-grows]') ?? card);
	await grow(sheets.value!.at(-1)!.root!, home, true).finished.catch(() => null);
	dialog.value?.close();
	document.documentElement.classList.remove('has-sheet');
	pile.value = [];
	leaving = false;
	emit('closed');
	if (place) {
		glideTo(place);
	} else {
		sound.thud();
		home?.querySelector<HTMLElement>('a[data-project]')?.focus({ preventScroll: true });
	}
}

function click(event: MouseEvent) {
	const link = (event.target as Element).closest<HTMLElement>('a[data-project], a[data-place]');
	if (
		!link ||
		event.defaultPrevented ||
		event.button ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey
	) {
		return;
	}
	event.preventDefault();
	if (link.dataset.project) {
		void open(link.dataset.project, link.matches('[data-grows]') ? link : null);
	} else {
		void close(false, document.querySelector<HTMLElement>(link.dataset.place!));
	}
}

function travel(step: Step | null) {
	if (step) {
		depth = step.depth;
		void open(step.project, null, true);
	} else if (pile.value.length) {
		void close(true);
	}
}

defineExpose({
	open,
	travel,
	retitle,
	address: (to: Lang) =>
		front.value && !leaving
			? projectUrl(to, front.value)
			: homeUrl(to),
});
</script>

<template>
	<dialog
		ref="dialog"
		class="sheet"
		:aria-label="front && pick(pages[front]!.title)"
		@cancel.prevent="close()"
		@click="click"
	>
		<ProjectPage
			v-for="page in pile"
			:id="page.id"
			:key="page.key"
			ref="sheets"
			sheet
			tabindex="-1"
			:data-key="page.key"
			:inert="page.id !== front"
			@close="close()"
			@language="emit('language', $event)"
		/>
	</dialog>
</template>
