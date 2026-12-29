<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { pages } from '../../data/pages';
import { type Lang, useText } from '../../i18n';
import { homeUrl, ownsTheBar, projectUrl } from '../../lib/routes';
import { type Step, rest } from '../../lib/visit';
import { isCalm } from '../../motion/calm';
import { glideTo } from '../../motion/glide';
import { sound } from '../../sound';
import ProjectPage from './ProjectPage.vue';

/**
 * The page of a project on top of the front page. The card that somebody touches grows until it is the whole window, and
 * goes back to its place when they are done. The address bar goes along, so the back button does what anyone expects.
 */
const emit = defineEmits<{ language: [Lang]; /** The front page is in front again. */ closed: [] }>();
const { lang, pick } = useText();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const sheets = useTemplateRef<InstanceType<typeof ProjectPage>[]>('sheets');
/** Usually one. Two while the next one covers the one before. */
const pile = ref<{ id: string; key: number }[]>([]);
const front = computed(() => pile.value.at(-1)?.id);
let count = 0;
/** How many steps back the front page is. */
let depth = 0;
let leaving = false;
let card: HTMLElement | null = null;

const hole = (r: DOMRect, round: number) => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${round}px)`;
const inSight = (r: DOMRect) => r.width > 0 && r.bottom > 40 && r.top < innerHeight - 40;

/** From the size of a card to the whole window, or the other way round. */
function grow(el: HTMLElement, from: HTMLElement | null, back = false) {
	const r = from?.getBoundingClientRect();
	const direction = back ? 'reverse' : 'normal';
	if (isCalm() || !r || !inSight(r)) {
		return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, direction, fill: 'both' });
	}
	const round = Number.parseFloat(getComputedStyle(from!).borderTopLeftRadius) || 0;
	return el.animate([{ clipPath: hole(r, round) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: back ? 430 : 560, easing: back ? 'cubic-bezier(.7, 0, .85, .3)' : 'cubic-bezier(.22, .9, .24, 1)', direction, fill: 'both' });
}

function retitle() {
	const page = front.value && pages[front.value];
	if (page) {
		document.title = `${pick(page.title)} · Dani Moya`;
	}
}

/** `silent`: the address bar already says it. */
async function open(id: string, from: HTMLElement | null, silent = false) {
	if (!pages[id] || front.value === id || leaving) {
		return;
	}
	const first = !pile.value.length;
	if (first) {
		card = from;
	}
	const key = ++count;
	pile.value = [...pile.value.slice(-1), { id, key }];
	await nextTick();
	if (first) {
		dialog.value!.showModal();
		document.documentElement.classList.add('has-sheet');
	}
	const el = sheets.value!.map(s => s.root!).find(s => s.dataset.key === String(key))!;
	el.focus({ preventScroll: true });
	if (!silent && ownsTheBar()) {
		history.pushState({ project: id, depth: ++depth } satisfies Step, '', projectUrl(lang.value, id));
	}
	retitle();
	sound.whoosh();
	sound.boing(0.35, 210);
	el.classList.add('is-coming');
	const animation = grow(el, from);
	await animation.finished.catch(() => null);
	animation.cancel();
	/* Whatever was underneath is not needed any more */
	pile.value = pile.value.slice(Math.max(0, pile.value.findIndex(p => p.key === key)));
	if (dialog.value?.open && !leaving) {
		void rest(dialog.value);
	}
	setTimeout(() => el.classList.remove('is-coming'), 700);
}

/** Back to the front page. `silent`: the address bar is already there. `place`: somewhere in particular. */
async function close(silent = false, place?: HTMLElement | null) {
	if (leaving || !dialog.value?.open) {
		return;
	}
	leaving = true;
	void rest(null);
	sound.swish();
	if (!silent && depth && ownsTheBar()) {
		/* The browser puts the front page where it was, and only then it can be moved */
		const back = new Promise(resolve => addEventListener('popstate', () => setTimeout(resolve), { once: true }));
		history.go(-depth);
		await Promise.race([back, new Promise(resolve => setTimeout(resolve, 400))]);
	}
	depth = 0;
	if (place) {
		place.scrollIntoView({ behavior: 'instant' });
	}
	/* The card of the project that is in front now, or the one it came from */
	const home = place ? null : document.querySelector<HTMLElement>(`#proyectos [data-project="${front.value}"]`)?.closest<HTMLElement>('[data-grows]') ?? card;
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

/** The links inside: other projects open here, and places of the front page are gone to. */
function click(e: MouseEvent) {
	const link = (e.target as Element).closest<HTMLElement>('a[data-project], a[data-place]');
	if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
		return;
	}
	e.preventDefault();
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

defineExpose({ open, travel, retitle, address: (to: Lang) => (front.value && !leaving ? projectUrl(to, front.value) : homeUrl(to)) });
</script>

<template>
	<dialog ref="dialog" class="sheet" :aria-label="front && pick(pages[front]!.title)" @cancel.prevent="close()" @click="click">
		<ProjectPage v-for="page in pile" :id="page.id" :key="page.key" ref="sheets" sheet tabindex="-1" :data-key="page.key" :inert="page.id !== front" @close="close()" @language="emit('language', $event)" />
	</dialog>
</template>
