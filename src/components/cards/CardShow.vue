<script setup lang="ts">
import {
	computed,
	nextTick,
	onBeforeUnmount,
	ref,
	useTemplateRef,
	watch,
} from 'vue';
import { type Card, type CardId, cards as set } from '../../data/cards';
import { useText } from '../../i18n';
import { glowOf } from '../../lib/cards/glow';
import { ask, mustAsk, onTilt } from '../../lib/cards/tilt';
import { stage } from '../../lib/play/say';
import { isCalm } from '../../motion/calm';
import { sound } from '../../sound';
import { Hand, type Spot } from '../../stage/cards/hand';
import type { Pack } from '../../stage/cards/pack';
import type { Show } from '../../stage/cards/show';
import SpringButton from '../ui/SpringButton.vue';
import TradingCard from './TradingCard.vue';

/**
 * Full screen view to open a pack and go through its cards. Also used to see a single card from the
 * table.
 */
const props = defineProps<{
	cards: Card[];
	shiny: CardId | null;
	carry: (canvas: HTMLCanvasElement) => void;
	printing?: boolean;
}>();
const emit = defineEmits<{
	opened: [];
	leaving: [opened: boolean, only: number];
	closed: [opened: boolean];
	another: [];
	share: [index: number];
}>();
const { t, pick, fill } = useText();

type Act =
	'shut' | 'sealed' | 'cutting' | 'burst' | 'pile' | 'last' | 'shown' | 'all' | 'look' | 'leaving';
const act = ref<Act>('shut');
const index = ref(0);
const lost = ref(false);
const mouse = ref(false);
/** Devices that ask for permission before giving the orientation. */
const shy = ref(false);
const tilts = ref(false);
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const layer = useTemplateRef<HTMLElement>('layer');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const items = useTemplateRef<InstanceType<typeof TradingCard>[]>('items');
let hand: Hand | undefined;
let pack: Pack | undefined;
let show: Show | undefined;
let size: ResizeObserver | undefined;
let hintTimer: ReturnType<typeof setTimeout> | undefined;
let steady: (() => void) | undefined;
/** Whether a zoomed card goes back to the other five or to the page. */
let fromPage = false;
let counted = true;

const card = computed(() => props.cards[index.value]!);
const hint = computed(() => {
	const words = t.value.show;
	if (act.value === 'last') {
		return words.heavy;
	}
	if (!lost.value) {
		return '';
	}
	const cut = mouse.value ? words.cutMouse : words.cut;
	return (
		{
			sealed: cut,
			cutting: cut,
			pile: mouse.value ? words.swipeMouse : words.swipe,
			look: mouse.value
				? words.playMouse
				: tilts.value
					? words.playTilt
					: words.play,
		}[act.value as 'sealed'] ?? ''
	);
});
const label = computed(() => {
	const words = t.value.show;
	return (
		{
			sealed: words.auto,
			cutting: words.auto,
			pile: words.next,
			last: words.flip,
			shown: words.all,
			all: words.table,
		}[act.value as 'pile'] ?? ''
	);
});
const count = computed(() => {
	if (act.value === 'look') {
		return fill(t.value.show.count, {
			number: set.indexOf(card.value) + 1,
			total: set.length,
		});
	}
	return ['pile', 'last', 'shown'].includes(act.value)
		? fill(t.value.show.count, { number: index.value + 1, total: props.cards.length })
		: '';
});

function advise(after: number) {
	clearTimeout(hintTimer);
	lost.value = false;
	hintTimer = setTimeout(() => {
		lost.value = true;
	}, after);
}

function light(i: number, strength = 1) {
	const card = props.cards[i]!;
	const [inner, outer, rays] = glowOf(card, props.shiny === card.id);
	show?.light(inner, outer, rays * strength);
}

function sparkle(strength: number, many = 60) {
	if (!pack || !show || !hand || isCalm()) {
		return;
	}
	const { x, y } = pack.at(hand.pile.x, hand.pile.y);
	show.boom(strength);
	show.spark(x, y, 0.2, many, 6.5, 0.12);
}

function take() {
	hand?.dispose();
	hand = new Hand(
		layer.value!,
		props.cards.map((card) => items.value!.find((item) => item.id() === card.id)!),
		{
			turn(i) {
				index.value = i;
				const last = i === props.cards.length - 1;
				act.value = last ? 'last' : 'pile';
				if (last) {
					show?.light('#ffcf2e', '#ff5ed6', 0.9);
				} else {
					light(i);
					if (props.shiny === props.cards[i]!.id) {
						sound.shine();
						sparkle(0.2, 40);
					}
				}
				advise(i ? 6000 : 2200);
			},
			reveal() {
				act.value = 'shown';
				light(index.value, 1.1);
				sound.burst();
				setTimeout(
					() => {
						sparkle(0.42, 130);
						sound.shine();
						const { x, y, width } = hand!.pile;
						show?.party.start(x, y + width * 0.2, innerWidth, true);
						items.value?.[index.value]?.poke();
					},
					isCalm() ? 0 : 260,
				);
			},
			done() {
				act.value = 'all';
				light(props.cards.length - 1, 0.5);
			},
			pick: look,
			away: back,
		},
	);
	fit();
}

function fit() {
	hand?.measure();
	if (hand && pack) {
		pack.pile = hand.pile;
	}
}

async function up(nextPack: Pack | undefined, nextShow: Show | undefined) {
	pack = nextPack;
	show = nextShow;
	mouse.value = matchMedia('(hover: hover) and (pointer: fine)').matches;
	index.value = 0;
	if (!dialog.value!.open) {
		dialog.value!.showModal();
		show?.clear();
		size = new ResizeObserver(fit);
		size.observe(layer.value!);
	}
	await nextTick();
	focus();
	if (show) {
		show.veil = 1;
	}
	take();
	shy.value = mustAsk();
	feel();
	setTimeout(() => act.value !== 'shut' && act.value !== 'leaving' && stage.value?.stop(), 420);
}

function feel() {
	steady?.();
	steady = onTilt((x, y) => {
		/* No permission needed on this one */
		tilts.value = true;
		shy.value = false;
		hand?.lean(x, y);
	});
}

async function open(nextPack: Pack, nextShow: Show, fresh: boolean) {
	act.value = 'sealed';
	counted = false;
	await up(nextPack, nextShow);
	nextShow.light('#ff5ed6', '#5ebaff', 0.35);
	props.carry(canvas.value!);
	if (fresh) {
		nextPack.refill();
	}
	advise(fresh ? 3400 : 2400);
}

async function peek(nextPack: Pack | undefined, nextShow: Show | undefined, i: number, from: Spot) {
	fromPage = true;
	act.value = 'look';
	await up(nextPack, nextShow);
	if (nextPack) {
		props.carry(canvas.value!);
		nextPack.vanish();
	}
	index.value = i;
	light(i);
	hand!.look(i, from);
	sound.swish();
	advise(1500);
}

function look(i: number) {
	fromPage = act.value === 'look' ? fromPage : false;
	act.value = 'look';
	index.value = i;
	light(i);
	hand?.look(i);
	sound.swish();
	advise(1500);
}

function step(way: number) {
	look((index.value + way + props.cards.length) % props.cards.length);
}

function flip() {
	hand?.flip();
}

async function wonder() {
	if (await ask()) {
		feel();
	}
	shy.value = false;
}

const events = {
	touch: () => advise(0),
	start: () => {
		act.value = 'cutting';
		advise(3400);
	},
	bang: () => {
		act.value = 'burst';
		counted = true;
		emit('opened');
	},
	open: () => {
		light(0);
		hand?.deal();
	},
};

function go() {
	if (act.value === 'sealed' || act.value === 'cutting') {
		pack?.open();
	} else if (act.value === 'pile') {
		hand?.next();
	} else if (act.value === 'last') {
		hand?.reveal();
	} else if (act.value === 'shown') {
		all();
	} else if (act.value === 'all') {
		void leave();
	}
}

function all() {
	hand?.spread();
	act.value = 'all';
	light(props.cards.length - 1, 0.5);
}

function back() {
	if (act.value === 'look' && !fromPage) {
		all();
	} else {
		void leave();
	}
}

/** `spots` is a function because the table can only be measured once it's back in place. */
let spots: (() => (Spot | null)[]) | undefined;
async function leave() {
	if (act.value === 'leaving' || act.value === 'shut') {
		return;
	}
	const opened = pack?.spent ?? true;
	const only = act.value === 'look' && fromPage
		? index.value
		: -1;
	act.value = 'leaving';
	clearTimeout(hintTimer);
	stage.value?.start();
	if (opened && !counted) {
		counted = true;
		emit('opened');
	}
	emit('leaving', opened, only);
	await nextTick();
	if (show) {
		show.veil = 0;
	}
	if (opened) {
		pack?.vanish();
		const places = spots?.() ?? [];
		[0, 0.07, 0.14].forEach((delay) => sound.card(delay + 0.18));
		await hand?.leave(places.map((spot, i) => (only < 0 || i === only ? spot : null)));
	}
	shut();
	emit('closed', opened);
}

function shut() {
	act.value = 'shut';
	fromPage = false;
	hand?.dispose();
	hand = undefined;
	steady?.();
	steady = undefined;
	size?.disconnect();
	dialog.value?.close();
}

async function another() {
	act.value = 'burst';
	await hand?.sweep();
	if (act.value === 'burst') {
		emit('another');
	}
}

function keys(event: KeyboardEvent) {
	const way = {
		ArrowRight: 1,
		ArrowDown: 1,
		ArrowLeft: -1,
		ArrowUp: -1,
	}[event.key];
	if (way) {
		event.preventDefault();
		if (act.value === 'look') {
			step(way);
		} else if (way > 0 && ['pile', 'last', 'shown'].includes(act.value)) {
			go();
		}
	} else if (
		['PageUp', 'PageDown', 'Home', 'End'].includes(event.key) ||
		(event.key === ' ' && event.target === dialog.value)
	) {
		event.preventDefault();
	}
}

/** Each act has its own buttons. If the focused one is gone, focus the main one. */
function focus() {
	const at = document.activeElement;
	if (
		dialog.value?.open &&
		act.value !== 'leaving' &&
		(!at || !dialog.value.contains(at) || at === dialog.value || at.matches('.show__close'))
	) {
		(
			[
				...dialog.value.querySelectorAll<HTMLElement>('.show__buttons button'),
			].at(-1) ??
			dialog.value.querySelector<HTMLElement>('.show__close')
		)?.focus({ preventScroll: true });
	}
}
watch(act, focus, { flush: 'post' });

onBeforeUnmount(() => {
	clearTimeout(hintTimer);
	steady?.();
	hand?.dispose();
	size?.disconnect();
});

defineExpose({
	canvas,
	items,
	events,
	open,
	peek,
	where: (run: typeof spots) => {
		spots = run;
	},
});
</script>

<template>
	<dialog
		ref="dialog"
		class="show"
		:class="[`is-${act}`, { 'is-lost': lost }]"
		:aria-label="act === 'look' ? pick(card.name) : t.show.name"
		@cancel.prevent="back"
		@keydown="keys"
		@wheel.prevent
		@contextmenu.prevent
	>
		<canvas
			ref="canvas"
			class="show__stage"
			aria-hidden="true"
		/>
		<ul
			ref="layer"
			class="show__hand"
			role="list"
			:aria-label="t.box.cards"
		>
			<TradingCard
				v-for="handCard in cards"
				:key="handCard.id"
				ref="items"
				:card="handCard"
				:shiny="shiny === handCard.id"
				:pickable="act === 'all'"
				loose
				@pick="look(cards.indexOf(handCard))"
			/>
		</ul>
		<header class="show__top">
			<h2 v-if="act === 'all'">
				{{ t.show.what }}
			</h2>
			<p
				v-else
				class="show__count"
				role="status"
			>
				<span>
					{{ count }}
				</span>
				<span
					v-if="count && act !== 'last'"
					class="visually-hidden"
				>
					{{ `: ${pick(card.name)}` }}
				</span>
			</p>
			<button
				type="button"
				class="show__close"
				:aria-label="t.show.close"
				@click="back"
			>
				<svg
					viewBox="0 0 24 24"
					aria-hidden="true"
				>
					<path d="M6 6l12 12M18 6 6 18" />
				</svg>
			</button>
		</header>
		<footer class="show__bottom">
			<p
				class="show__hint"
				role="status"
			>
				<span
					v-if="hint"
					:key="hint"
				>
					{{ hint }}
				</span>
			</p>
			<div
				v-if="act === 'look'"
				class="show__buttons is-round"
			>
				<button
					type="button"
					:aria-label="t.show.previous"
					@click="step(-1)"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="M14.500 5 8 12l6.500 7" />
					</svg>
				</button>
				<button
					type="button"
					:aria-label="t.show.flip"
					@click="flip"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="M4 12a8 8 0 0 1 14-5.200L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.200L4 15M4 20v-5h5" />
					</svg>
				</button>
				<button
					v-if="shy"
					type="button"
					class="is-new"
					:aria-label="t.show.tilt"
					@click="wonder"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="m9.200 4.300 7.300 2a1.500 1.500 0 0 1 1 1.800l-3.300 11.400a1.500 1.500 0 0 1-1.900 1l-6-1.700a1.500 1.500 0 0 1-1-1.900L7.400 5.300a1.500 1.500 0 0 1 1.800-1zM2.500 11.500A12 12 0 0 1 3.500 7M21.500 12.500a12 12 0 0 1-1 4.500" />
					</svg>
				</button>
				<button
					type="button"
					class="show__share"
					:class="{ 'is-busy': printing }"
					:aria-busy="printing"
					:aria-label="t.show.share"
					@click="emit('share', index)"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="M12 14.500V3.500M7.500 7.500 12 3l4.500 4.500M5 11.500V19a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-7.500" />
					</svg>
				</button>
				<button
					type="button"
					:aria-label="t.show.next"
					@click="step(1)"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="M9.500 5 16 12l-6.500 7" />
					</svg>
				</button>
			</div>
			<div
				v-else-if="label"
				class="show__buttons"
			>
				<button
					v-if="act === 'pile'"
					type="button"
					class="show__ghost"
					@click="all"
				>
					{{ t.show.skip }}
				</button>
				<button
					v-if="act === 'all'"
					type="button"
					class="show__ghost"
					@click="another"
				>
					{{ t.show.another }}
				</button>
				<button
					v-if="act === 'sealed' || act === 'cutting'"
					type="button"
					class="show__ghost"
					@click="go"
				>
					{{ label }}
				</button>
				<SpringButton
					v-else
					@click="go"
				>
					{{ label }}
				</SpringButton>
			</div>
		</footer>
	</dialog>
</template>
