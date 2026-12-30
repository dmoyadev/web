<script setup lang="ts">
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useTemplateRef,
	watch,
} from 'vue';
import { type Card as CardData, type CardId, cards, PACK, packOf } from '../../data/cards';
import { useText } from '../../i18n';
import { bars, digits } from '../../lib/cards/barcode';
import { cardBack } from '../../lib/cards/cardback';
import { model } from '../../lib/loading/models';
import { inTurn, settled } from '../../lib/loading/turns';
import { whenNear } from '../../lib/loading/wake';
import { hush, say } from '../../lib/play/say';
import { secrets } from '../../lib/play/secrets';
import { isCalm } from '../../motion/calm';
import { sound } from '../../sound';
import type { CardView } from '../../stage/cards/arts';
import type { Pack } from '../../stage/cards/pack';
import type { Show } from '../../stage/cards/show';
import type { workshop } from '../../stage/workshop';
import SpringButton from '../ui/SpringButton.vue';
import TiltTitle from '../ui/TiltTitle.vue';
import type CardMaker from './CardMaker.vue';
import CardShow from './CardShow.vue';
import type PostCard from './PostCard.vue';
import Things from './SillyThings.vue';
import Card from './TradingCard.vue';

const TradingCard = inTurn(async () => Card);
const SillyThings = inTurn(async () => Things);

const { t, pick, lang, fill } = useText();
const table = useTemplateRef<HTMLElement>('table');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const deck = useTemplateRef<HTMLElement>('deck');
const items = useTemplateRef<InstanceType<typeof Card>[]>('items');
const theatre = useTemplateRef<InstanceType<typeof CardShow>>('theatre');
/** Without JS or WebGL all the cards are on the table from the start. */
const mounted = ref(false);
const bare = ref(false);
const staged = ref(false);
const busy = ref(false);
const count = ref(0);
const half = ref(0);
const inHand = ref(0);
const showing = ref(false);
const away = ref<'all' | CardId | null>(null);
const shiny = ref<CardId | null>(null);
const scanned = ref(false);
/**
 * On narrow windows the table scrolls sideways, so the keyboard has to be able to scroll it too.
 */
const rolls = ref(false);
const [front, back] = import.meta.env.SSR
	? []
	: [
		document.createElement('canvas'),
		document.createElement('canvas'),
	];
const opened = computed(() => bare.value || count.value > 0);
const progress = computed(() => {
	const { box } = t.value;
	return [box.tear, box.half, box.full][count.value] ?? fill(box.opened, { number: count.value });
});
const drawn = computed(() => cards.slice(inHand.value * PACK, (inHand.value + 1) * PACK));
const onTable = (i: number) => bare.value || !mounted.value || packOf(i) === half.value;

let pack: Pack | undefined;
let show: Show | undefined;
let shop: ReturnType<typeof workshop> = null;
let ready: Promise<void> | undefined;
const loads: (Promise<void> | undefined)[] = [];
const views: (CardView | undefined)[] = [];
const exits: ((() => void) | undefined)[] = [];
let exit: (() => void) | undefined;
let last: HTMLElement | null = null;
let ignore: (() => void) | undefined;
let size: ResizeObserver | undefined;

const idle = () =>
	new Promise<void>((resolve) =>
		'requestIdleCallback' in window
			? requestIdleCallback(() => resolve(), { timeout: 260 })
			: setTimeout(resolve, 40),
	);

async function print() {
	const [
		{ paintLabel, paintBack },
		head,
	] = await Promise.all([
		import('../../stage/cards/label'),
		model('head'),
		document.fonts?.load('400 60px "Tilt Warp"').catch(() => null),
		document.fonts?.load('800 30px "Recursive"').catch(() => null),
	]);
	const {
		title,
		tearHere,
		inside,
		set,
		traces,
	} = t.value.box;
	paintLabel(front!, head, { title, tear: tearHere, cards: inside });
	paintBack(back!, {
		title: set,
		tear: tearHere,
		small: traces,
		cards: cards.map(({ name, suit, rarity }) => ({ name: pick(name), suit, rarity })),
	});
}

async function prepare() {
	const [
		{ Pack: Make },
		{ Show: Lights },
		{ workshop: all },
	] = await Promise.all([
		import('../../stage/cards/pack'),
		import('../../stage/cards/show'),
		import('../../stage/workshop'),
	]);
	shop = all();
	if (!shop || !canvas.value) {
		bare.value = true;
		return;
	}
	staged.value = true;
	await print();
	if (!canvas.value) {
		return;
	}
	pack = new Make(canvas.value, front!, back!, { ...theatre.value!.events, pick: open });
	exit = shop.add(pack);
	if (import.meta.env.DEV) {
		Object.assign(window, { pack });
	}
	show = new Lights(2);
	/* In the scene from the start, so its shaders get compiled with the rest */
	pack.scene.add(show.group);
	void shop
		.warm(pack.scene, pack.camera)
		.then(() => idle())
		.then(() => load(0));
}

function load(which: number) {
	return (loads[which] ??= (async () => {
		const { CardView: Make } = await import('../../stage/cards/arts');
		for (let i = which * PACK; i < (which + 1) * PACK; i++) {
			const item = home(i);
			if (!item?.canvas) {
				return;
			}
			views[i] = await Make.make(item.canvas, cards[i]!, i);
			await idle();
			place(i);
		}
	})());
}

function home(i: number) {
	if (i < 0) {
		return;
	}
	const list = showing.value && packOf(i) === inHand.value
		? theatre.value?.items
		: items.value;
	return list?.find((item) => item.id() === cards[i]!.id);
}

/** There's one 3D view per card. When it goes to the big stage it leaves a picture behind. */
function place(i: number) {
	const view = views[i];
	const item = home(i);
	if (!view || !item?.canvas || !shop) {
		return;
	}
	exits[i]?.();
	view.canvas = item.canvas;
	exits[i] = shop.add(view);
	item.show(view);
	shop.paint(view);
}

const six = (which: number) => Array.from({ length: PACK }, (_, i) => which * PACK + i);

function carry(to: HTMLCanvasElement) {
	exit?.();
	pack!.move(to, to === canvas.value ? null : show!);
	exit = shop!.add(pack!);
	shop!.paint(pack!);
}

async function raise(which: number, first = -1) {
	inHand.value = which;
	await nextTick();
	showing.value = true;
	shop?.focus((view) => view === pack || six(inHand.value).some((i) => views[i] === view));
	place(first);
	void (async () => {
		await load(which);
		for (const i of six(which)) {
			if (i !== first) {
				await idle();
				if (!showing.value || inHand.value !== which) {
					return;
				}
				place(i);
			}
		}
	})();
	theatre.value!.where(() =>
		six(half.value).map((i) => {
			const rect = home0(i)?.root?.getBoundingClientRect();
			return rect?.width
				? {
					x: rect.left + rect.width / 2,
					y: rect.top + rect.height / 2,
					width: rect.width,
				}
				: null;
		}),
	);
}

const home0 = (i: number) => items.value?.find((item) => item.id() === cards[i]!.id);

async function open() {
	if (busy.value) {
		return;
	}
	busy.value = true;
	hush();
	await (ready ??= prepare());
	if (!pack || !show || isCalm()) {
		if (!bare.value) {
			pack?.vanish();
			half.value = inHand.value = count.value % 2;
			lucky();
			count.value++;
			void load(half.value);
		}
		busy.value = false;
		return;
	}
	const next = count.value % 2;
	lucky();
	await raise(next);
	await theatre.value!.open(pack, show, count.value > 0);
}

/** From the second pack on, one card is shiny. Never the best one. */
function lucky() {
	const from = (count.value % 2) * PACK;
	shiny.value = count.value
		? cards[from + Math.floor(Math.random() * (PACK - 1))]!.id
		: null;
}

async function look(i: number) {
	if (busy.value) {
		return;
	}
	busy.value = true;
	const rect = home0(i)!.root!.getBoundingClientRect();
	const spot = {
		x: rect.left + rect.width / 2,
		y: rect.top + rect.height / 2,
		width: rect.width,
	};
	await raise(packOf(i), i);
	await theatre.value!.peek(pack, show, i % PACK, spot);
	away.value = cards[i]!.id;
}

function counted() {
	count.value++;
	if (count.value === 1) {
		setTimeout(() => void idle().then(() => load(1)), 2600);
	}
}

async function receive(wasOpened: boolean, only: number) {
	shop?.focus(null);
	if (!wasOpened) {
		return;
	}
	half.value = inHand.value;
	away.value = only < 0
		? 'all'
		: cards[half.value * PACK + only]!.id;
	await nextTick();
	const el = deck.value!;
	const rect = el.getBoundingClientRect();
	const top = Math.max(76, 76 + (innerHeight - 92 - rect.height) / 2);
	if (
		rect.top < 60 ||
		rect.top > innerHeight * 0.5 ||
		(rect.bottom > innerHeight && rect.top > top + 40)
	) {
		scrollTo({ top: rect.top + scrollY - top, behavior: 'instant' });
	}
	if (only < 0) {
		el.scrollLeft = 0;
	} else {
		const item = home0(half.value * PACK + only)!.root!;
		el.scrollLeft = item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2;
		last = item.querySelector<HTMLElement>('.tcg__pick');
	}
}

function closed(wasOpened: boolean) {
	showing.value = false;
	six(inHand.value).forEach(place);
	exit?.();
	exit = undefined;
	away.value = null;
	busy.value = false;
	void nextTick(() => {
		last?.focus({ preventScroll: true });
		last = null;
	});
	if (!wasOpened && !count.value) {
		carry(canvas.value!);
		pack!.refill();
	} else if (wasOpened && count.value === 3) {
		setTimeout(() => say(t.value.bubbles.repeat), 500);
	}
	shop?.trim();
}

async function another() {
	showing.value = false;
	half.value = inHand.value;
	six(inHand.value).forEach(place);
	const next = count.value % 2;
	lucky();
	await raise(next);
	await theatre.value!.open(pack!, show!, true);
}

async function swap(which: number) {
	if (which === half.value || busy.value) {
		return;
	}
	const turn = (out: boolean) =>
		Promise.all(
			six(half.value)
				.map((i, order) => {
					const el = home0(i)?.turn;
					sound.card(order * 0.04);
					return el?.animate(
						out
							? [
								{ transform: 'rotateY(0)' },
								{ transform: 'rotateY(90deg)' },
							]
							: [
								{ transform: 'rotateY(-90deg)' },
								{ transform: 'rotateY(0)' },
							],
						{
							duration: out ? 170 : 320,
							delay: order * 40,
							easing: out
								? 'ease-in'
								: 'cubic-bezier(.34, 1.56, .64, 1)',
							fill: 'both',
						},
					);
				})
				.map((animation) => animation?.finished.then(() => !out && animation.cancel())),
		);
	if (isCalm()) {
		half.value = which;
		return;
	}
	busy.value = true;
	const old = six(half.value);
	await turn(true);
	half.value = which;
	await nextTick();
	deck.value!.scrollLeft = 0;
	old.forEach((i) =>
		home0(i)
			?.turn?.getAnimations()
			.forEach((animation) => animation.cancel()),
	);
	await turn(false);
	busy.value = false;
}

const Printer = shallowRef<typeof PostCard>();
const printer = useTemplateRef<InstanceType<typeof PostCard>>('printer');
const printing = ref(false);

async function send(
	card: CardData,
	root: HTMLElement | null | undefined,
	view: CardView | undefined,
) {
	if (printing.value || !root || !view) {
		return;
	}
	printing.value = true;
	try {
		const [
			{ postcard },
			post,
		] = await Promise.all([
			import('../../stage/cards/postcard'),
			import('./PostCard.vue'),
		]);
		Printer.value = post.default;
		const own = card.id === 'guest';
		const name = pick(card.name);
		const picture = await postcard(card, root, view, own ? t.value.yours.invite : '');
		await printer.value!.open(picture, {
			name: `dmoyadev-${own ? 'mia' : card.id}`,
			alt: fill(t.value.share.alt, { name }),
			text: own
				? t.value.yours.share
				: fill(t.value.share.text, { name }),
		});
	} finally {
		printing.value = false;
	}
}

async function share(index: number) {
	const i = inHand.value * PACK + index;
	await load(packOf(i));
	await send(cards[i]!, home(i)?.root, views[i]);
}

async function picture(i: number) {
	await (ready ??= prepare());
	await load(packOf(i));
	const [root, view] = [home(i)?.root, views[i]];
	return root && view
		? (await import('../../stage/cards/postcard')).postcard(cards[i]!, root, view)
		: null;
}
defineExpose({ picture });

const Maker = shallowRef<typeof CardMaker>();
const maker = useTemplateRef<InstanceType<typeof CardMaker>>('maker');

async function make() {
	if (busy.value) {
		return;
	}
	busy.value = true;
	hush();
	sound.card();
	try {
		Maker.value ??= (await import('./CardMaker.vue')).default;
		await nextTick();
		await maker.value!.open();
	} finally {
		busy.value = false;
	}
}

let frame = 0;
function slide() {
	frame ||= requestAnimationFrame(() => {
		frame = 0;
		const el = deck.value;
		if (!el || el.scrollWidth <= el.clientWidth + 4) {
			return;
		}
		const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
		for (const i of six(half.value)) {
			const item = home0(i)!;
			const rect = item.root!.getBoundingClientRect();
			item.lean(
				Math.max(-1, Math.min(1, (rect.left + rect.width / 2 - middle) / rect.width)) * 0.9,
				0,
			);
		}
	});
}

function scan() {
	scanned.value = true;
	sound.beep();
	if (!secrets.find('barcode')) {
		say(t.value.box.barcodeRead);
	} else {
		say(t.value.box.barcodeRead, { seconds: 1.4 });
	}
	setTimeout(() => {
		scanned.value = false;
	}, 900);
}

watch(
	lang,
	async () => {
		if (pack) {
			await print();
			pack.reprint();
		}
	},
	{ flush: 'post' },
);

onMounted(() => {
	/* Until hydration ends the cards have to match the server's HTML */
	void settled().then(() => {
		if (!deck.value) {
			return;
		}
		mounted.value = true;
		size = new ResizeObserver(() => {
			rolls.value = deck.value!.scrollWidth > deck.value!.clientWidth + 4;
		});
		size.observe(deck.value);
	});
	ignore = whenNear(table.value!, 900, () => {
		ready ??= prepare();
	});
});
onBeforeUnmount(() => {
	ignore?.();
	size?.disconnect();
	cancelAnimationFrame(frame);
	exit?.();
	exits.forEach((run) => run?.());
	views.forEach((view) => view?.dispose());
	pack?.dispose();
});
</script>

<template>
	<section
		id="quien-soy"
		class="box is-field"
		:style="{ '--card-back': `url(&quot;${cardBack}&quot;)` }"
	>
		<div class="box__inner">
			<div class="box__say">
				<TiltTitle
					class="title"
					:text="t.box.title"
				/>
				<p class="lead">
					{{ t.box.text }}
				</p>
				<div
					v-if="!bare"
					class="box__open"
				>
					<SpringButton
						color="ink"
						:disabled="busy"
						@click="open"
					>
						{{ count ? t.box.again : t.box.open }}
					</SpringButton>
					<p role="status">
						{{ progress }}
					</p>
					<div
						v-if="count > 1"
						class="halves"
						role="group"
						:aria-label="t.box.which"
					>
						<button
							v-for="(name, i) in [t.box.first, t.box.second]"
							:key="i"
							type="button"
							:aria-pressed="half === i"
							@click="swap(i)"
						>
							{{ name }}
						</button>
					</div>
				</div>
			</div>
			<div
				ref="table"
				class="table"
				:class="{ 'is-open': opened, 'is-ready': mounted }"
			>
				<ul
					ref="deck"
					class="table__cards"
					role="list"
					:aria-label="t.box.cards"
					:inert="mounted && !opened"
					:tabindex="rolls ? 0 : undefined"
					@scroll.passive="slide"
				>
					<TradingCard
						v-for="(card, i) in cards"
						v-show="onTable(i)"
						:key="card.id"
						ref="items"
						:class="{ 'is-away': away === 'all' || away === card.id }"
						:card="card"
						:shiny="shiny === card.id"
						:pickable="mounted"
						@pick="look(i)"
					/>
				</ul>
				<canvas
					ref="canvas"
					class="table__pack"
					aria-hidden="true"
				/>
			</div>
			<div class="box__small">
				<div class="box__extras">
					<button
						type="button"
						class="barcode"
						:class="{ 'is-scanned': scanned }"
						:aria-label="`${t.box.barcode} ${digits}`"
						@click="scan"
					>
						<svg
							viewBox="-11 -4 113 62"
							aria-hidden="true"
						>
							<path :d="bars" />
							<text
								x="-9"
								y="54"
							>
								{{ digits[0] }}
							</text>
							<text
								x="4"
								y="54"
								textLength="40"
							>
								{{ digits.slice(1, 7) }}
							</text>
							<text
								x="51"
								y="54"
								textLength="40"
							>
								{{ digits.slice(7) }}
							</text>
						</svg>
						<i aria-hidden="true" />
					</button>
					<button
						type="button"
						class="yours"
						@click="make"
					>
						<b>
							{{ t.yours.ask }}
						</b>
						<svg
							viewBox="0 0 60 40"
							aria-hidden="true"
						>
							<path d="M30 12v16M22 20h16" />
						</svg>
						<span>
							{{ t.yours.title }}
						</span>
					</button>
				</div>
				<SillyThings />
			</div>
		</div>
		<CardShow
			v-if="staged"
			ref="theatre"
			:cards="drawn"
			:shiny="shiny"
			:carry="carry"
			:printing="printing"
			@opened="counted"
			@leaving="receive"
			@closed="closed"
			@another="another"
			@share="share"
		/>
		<component
			:is="Maker"
			v-if="Maker"
			ref="maker"
			:printing="printing"
			@keep="send"
		/>
		<component
			:is="Printer"
			v-if="Printer"
			ref="printer"
		/>
	</section>
</template>
