<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { type Card as CardData, type CardId, PACK, cards, packOf } from '../data/cards';
import { useText } from '../i18n';
import { bars, digits } from '../lib/barcode';
import { cardBack } from '../lib/cardback';
import { model } from '../lib/models';
import { hush, say } from '../lib/say';
import { secrets } from '../lib/secrets';
import { inTurn, settled } from '../lib/turns';
import { whenNear } from '../lib/wake';
import { isCalm } from '../motion/calm';
import { sound } from '../sound';
import type { CardView } from '../stage/arts';
import type { Pack } from '../stage/pack';
import type { Show } from '../stage/show';
import type { workshop } from '../stage/workshop';
import type CardMaker from './CardMaker.vue';
import CardShow from './CardShow.vue';
import type PostCard from './PostCard.vue';
import Things from './SillyThings.vue';
import SpringButton from './SpringButton.vue';
import TiltTitle from './TiltTitle.vue';
import Card from './TradingCard.vue';

const TradingCard = inTurn(async () => Card);
const SillyThings = inTurn(async () => Things);

const { t, pick, lang, fill } = useText();
const table = useTemplateRef<HTMLElement>('table');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const deck = useTemplateRef<HTMLElement>('deck');
const items = useTemplateRef<InstanceType<typeof Card>[]>('items');
const theatre = useTemplateRef<InstanceType<typeof CardShow>>('theatre');
/** Closed only once there is a pack to open. Without JavaScript or WebGL all the cards are on the table from the start. */
const mounted = ref(false);
const bare = ref(false);
/** The big stage is not built until there is something to show on it. */
const staged = ref(false);
const busy = ref(false);
/** How many packs have been opened. */
const count = ref(0);
/** Which six are on the table, and which six are on the big stage or on their way to it. */
const half = ref(0);
const inHand = ref(0);
const showing = ref(false);
/** The ones that have left a gap on the table. */
const away = ref<'all' | CardId | null>(null);
const shiny = ref<CardId | null>(null);
const scanned = ref(false);
/** On narrow windows the cards go by from side to side, and the keyboard has to be able to move them too. */
const rolls = ref(false);
const [front, back] = import.meta.env.SSR ? [] : [document.createElement('canvas'), document.createElement('canvas')];
const opened = computed(() => bare.value || count.value > 0);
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
/** The card that was up close, so the keyboard carries on from there. */
let last: HTMLElement | null = null;
let ignore: (() => void) | undefined;
let size: ResizeObserver | undefined;

const idle = () => new Promise<void>(resolve => ('requestIdleCallback' in window ? requestIdleCallback(() => resolve(), { timeout: 260 }) : setTimeout(resolve, 40)));

async function print() {
	const [{ paintLabel, paintBack }, head] = await Promise.all([import('../stage/label'), model('head'), document.fonts?.load('400 60px "Tilt Warp"').catch(() => null), document.fonts?.load('800 30px "Recursive"').catch(() => null)]);
	const { title, tearHere, inside, set, traces } = t.value.box;
	paintLabel(front!, head, { title, tear: tearHere, cards: inside });
	paintBack(back!, { title: set, tear: tearHere, small: traces, cards: cards.map(({ name, suit, rarity }) => ({ name: pick(name), suit, rarity })) });
}

async function prepare() {
	const [{ Pack: Make }, { Show: Lights }, { workshop: all }] = await Promise.all([import('../stage/pack'), import('../stage/show'), import('../stage/workshop')]);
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
	/* So that nothing stops the first time the lights go on */
	pack.scene.add(show.group);
	void shop.warm(pack.scene, pack.camera).then(() => idle()).then(() => load(0));
}

/** The 3D of six cards. It takes a while, so it is done before anybody asks for it. */
function load(which: number) {
	return loads[which] ??= (async () => {
		const { CardView: Make } = await import('../stage/arts');
		for (let i = which * PACK; i < (which + 1) * PACK; i++) {
			const item = home(i);
			if (!item?.canvas) {
				return;
			}
			views[i] = await Make.make(item.canvas, cards[i]!, i);
			await idle();
			place(i);
		}
	})();
}

/** Where each card is being shown right now. */
function home(i: number) {
	if (i < 0) {
		return;
	}
	const list = showing.value && packOf(i) === inHand.value ? theatre.value?.items : items.value;
	return list?.find(item => item.id() === cards[i]!.id);
}

/** There is only one of each. When a card goes to the big stage, its 3D goes along and leaves a picture behind. */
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

/** Up to the big stage with those six. The one that is needed first goes first, and the rest when there is a moment. */
async function raise(which: number, first = -1) {
	inHand.value = which;
	await nextTick();
	showing.value = true;
	shop?.focus(view => view === pack || six(inHand.value).some(i => views[i] === view));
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
	theatre.value!.where(() => six(half.value).map((i) => {
		const r = home0(i)?.root?.getBoundingClientRect();
		return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } : null;
	}));
}

/** The one on the table, wherever its 3D is. */
const home0 = (i: number) => items.value?.find(item => item.id() === cards[i]!.id);

async function open() {
	if (busy.value) {
		return;
	}
	busy.value = true;
	/* Whatever he was saying, it would end up on top of the cards */
	hush();
	await (ready ??= prepare());
	if (!pack || !show || isCalm()) {
		/* Straight to the table */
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

/** From the second one on, one of them shines. Never the best one, that shines enough. */
function lucky() {
	const from = (count.value % 2) * PACK;
	shiny.value = count.value ? cards[from + Math.floor(Math.random() * (PACK - 1))]!.id : null;
}

async function look(i: number) {
	if (busy.value) {
		return;
	}
	busy.value = true;
	const r = home0(i)!.root!.getBoundingClientRect();
	const spot = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
	await raise(packOf(i), i);
	await theatre.value!.peek(pack, show, i % PACK, spot);
	away.value = cards[i]!.id;
}

function counted() {
	count.value++;
	/* While he goes through the first ones, the other six get ready */
	if (count.value === 1) {
		setTimeout(() => void idle().then(() => load(1)), 2600);
	}
}

/** The table gets ready to have them back: in sight, and with a gap for each one. */
async function receive(wasOpened: boolean, only: number) {
	shop?.focus(null);
	if (!wasOpened) {
		return;
	}
	half.value = inHand.value;
	away.value = only < 0 ? 'all' : cards[half.value * PACK + only]!.id;
	await nextTick();
	const el = deck.value!;
	/* Under the header, and in the middle if there is room to spare */
	const r = el.getBoundingClientRect();
	const top = Math.max(76, 76 + (innerHeight - 92 - r.height) / 2);
	if (r.top < 60 || r.top > innerHeight * 0.5 || (r.bottom > innerHeight && r.top > top + 40)) {
		scrollTo({ top: r.top + scrollY - top, behavior: 'instant' });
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

/** From the big stage: the old ones stay on the table and another pack falls. */
async function another() {
	showing.value = false;
	half.value = inHand.value;
	six(inHand.value).forEach(place);
	const next = count.value % 2;
	lucky();
	await raise(next);
	await theatre.value!.open(pack!, show!, true);
}

/** The other six. The ones on the table turn over, one after the other, and when they come round they are different. */
async function swap(which: number) {
	if (which === half.value || busy.value) {
		return;
	}
	const turn = (out: boolean) => Promise.all(six(half.value).map((i, n) => {
		const el = home0(i)?.turn;
		sound.card(n * 0.04);
		return el?.animate(out ? [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }] : [{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0)' }], { duration: out ? 170 : 320, delay: n * 40, easing: out ? 'ease-in' : 'cubic-bezier(.34, 1.56, .64, 1)', fill: 'both' });
	}).map(a => a?.finished.then(() => !out && a.cancel())));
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
	old.forEach(i => home0(i)?.turn?.getAnimations().forEach(a => a.cancel()));
	await turn(false);
	busy.value = false;
}

/** What makes the pictures, that only comes when somebody asks for the first one. */
const Printer = shallowRef<typeof PostCard>();
const printer = useTemplateRef<InstanceType<typeof PostCard>>('printer');
const printing = ref(false);

/** A picture of a card, to take it somewhere else. The ones that people make come with an invitation. */
async function send(card: CardData, root: HTMLElement | null | undefined, view: CardView | undefined) {
	if (printing.value || !root || !view) {
		return;
	}
	printing.value = true;
	try {
		const [{ postcard }, post] = await Promise.all([import('../stage/postcard'), import('./PostCard.vue')]);
		Printer.value = post.default;
		const own = card.id === 'guest';
		const name = pick(card.name);
		const picture = await postcard(card, root, view, own ? t.value.yours.invite : '');
		await printer.value!.open(picture, { name: `dmoyadev-${own ? 'mia' : card.id}`, alt: fill(t.value.share.alt, { name }), text: own ? t.value.yours.share : fill(t.value.share.text, { name }) });
	} finally {
		printing.value = false;
	}
}

async function share(n: number) {
	const i = inHand.value * PACK + n;
	await load(packOf(i));
	await send(cards[i]!, home(i)?.root, views[i]);
}

/** The picture of one of them, for those who ask for it from the console of the browser. */
async function picture(i: number) {
	await (ready ??= prepare());
	await load(packOf(i));
	const [root, view] = [home(i)?.root, views[i]];
	return root && view ? (await import('../stage/postcard')).postcard(cards[i]!, root, view) : null;
}
defineExpose({ picture });

/** Where visitors make theirs. */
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

/** The cards turn a little as they go by. */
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
			const r = item.root!.getBoundingClientRect();
			item.lean(Math.max(-1, Math.min(1, (r.left + r.width / 2 - middle) / r.width)) * 0.9, 0);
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

watch(lang, async () => {
	if (pack) {
		await print();
		pack.reprint();
	}
}, { flush: 'post' });

onMounted(() => {
	/* The cards have a turn of their own, and until then they still have to be as the server wrote them */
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
	exits.forEach(run => run?.());
	views.forEach(v => v?.dispose());
	pack?.dispose();
});
</script>

<template>
	<section id="quien-soy" class="box is-field" :style="{ '--card-back': `url(&quot;${cardBack}&quot;)` }">
		<div class="box__inner">
			<div class="box__say">
				<TiltTitle class="title" :text="t.box.title" />
				<p class="lead">{{ t.box.text }}</p>
				<div v-if="!bare" class="box__open">
					<SpringButton color="ink" :disabled="busy" @click="open">{{ count ? t.box.again : t.box.open }}</SpringButton>
					<p role="status">{{ !count ? t.box.tear : count === 1 ? t.box.half : count === 2 ? t.box.full : fill(t.box.opened, { n: count }) }}</p>
					<div v-if="count > 1" class="halves" role="group" :aria-label="t.box.which">
						<button v-for="(name, i) in [t.box.first, t.box.second]" :key="i" type="button" :aria-pressed="half === i" @click="swap(i)">{{ name }}</button>
					</div>
				</div>
			</div>
			<div ref="table" class="table" :class="{ 'is-open': opened, 'is-ready': mounted }">
				<ul ref="deck" class="table__cards" role="list" :aria-label="t.box.cards" :inert="mounted && !opened" :tabindex="rolls ? 0 : undefined" @scroll.passive="slide">
					<TradingCard v-for="(card, i) in cards" v-show="onTable(i)" :key="card.id" ref="items" :class="{ 'is-away': away === 'all' || away === card.id }" :card="card" :shiny="shiny === card.id" :pickable="mounted" @pick="look(i)" />
				</ul>
				<canvas ref="canvas" class="table__pack" aria-hidden="true" />
			</div>
			<div class="box__small">
				<div class="box__extras">
					<button type="button" class="barcode" :class="{ 'is-scanned': scanned }" :aria-label="`${t.box.barcode} ${digits}`" @click="scan">
						<svg viewBox="-11 -4 113 62" aria-hidden="true"><path :d="bars" /><text x="-9" y="54">{{ digits[0] }}</text><text x="4" y="54" textLength="40">{{ digits.slice(1, 7) }}</text><text x="51" y="54" textLength="40">{{ digits.slice(7) }}</text></svg>
						<i aria-hidden="true" />
					</button>
					<button type="button" class="yours" @click="make">
						<b>{{ t.yours.ask }}</b>
						<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M30 12v16M22 20h16" /></svg>
						<span>{{ t.yours.title }}</span>
					</button>
				</div>
				<SillyThings />
			</div>
		</div>
		<CardShow v-if="staged" ref="theatre" :cards="drawn" :shiny="shiny" :carry="carry" :printing="printing" @opened="counted" @leaving="receive" @closed="closed" @another="another" @share="share" />
		<component :is="Maker" v-if="Maker" ref="maker" :printing="printing" @keep="send" />
		<component :is="Printer" v-if="Printer" ref="printer" />
	</section>
</template>
