<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { cards } from '../data/cards';
import { useText } from '../i18n';
import { bars, digits } from '../lib/barcode';
import { model } from '../lib/models';
import { bubble, hush, say } from '../lib/say';
import { secrets } from '../lib/secrets';
import { isCalm } from '../motion/calm';
import { sound } from '../sound';
import type { ArtView } from '../stage/arts';
import type { Pack } from '../stage/pack';
import type { View } from '../stage/workshop';
import SillyThings from './SillyThings.vue';
import SpringButton from './SpringButton.vue';
import TiltTitle from './TiltTitle.vue';
import TradingCard from './TradingCard.vue';

const { t, lang, fill } = useText();
const table = useTemplateRef<HTMLElement>('table');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const hand = useTemplateRef<HTMLElement>('hand');
const items = useTemplateRef<InstanceType<typeof TradingCard>[]>('items');
/** Closed only once there is a pack to open. Without JavaScript or WebGL the cards are on the table from the start. */
const mounted = ref(false);
const opened = ref(false);
const busy = ref(false);
const count = ref(0);
const shiny = ref(0);
const scanned = ref(false);
/** On narrow windows the cards go by from side to side, and the keyboard has to be able to move them too. */
const rolls = ref(false);
const label = import.meta.env.SSR ? null : document.createElement('canvas');
let pack: Pack | undefined;
let views: ArtView[] = [];
let shop: { add: (v: View) => () => void } | null = null;
let ready: Promise<void> | undefined;
let watcher: IntersectionObserver | undefined;
let size: ResizeObserver | undefined;
const cleanups: (() => void)[] = [];

async function print() {
	const [{ paintLabel }, head] = await Promise.all([import('../stage/label'), model('head'), document.fonts?.load('400 60px "Tilt Warp"').catch(() => null), document.fonts?.load('800 30px "Recursive"').catch(() => null)]);
	paintLabel(label!, head, { title: t.value.box.title, tear: t.value.box.tearHere, cards: t.value.box.inside });
}

async function prepare() {
	const [{ Pack: Make }, { workshop }] = await Promise.all([import('../stage/pack'), import('../stage/workshop')]);
	const all = workshop();
	if (!all || !canvas.value) {
		opened.value = true;
		return;
	}
	shop = all;
	await print();
	if (!canvas.value) {
		return;
	}
	pack = new Make(canvas.value, label!, {
		start: () => {
			busy.value = true;
		},
		open: deal,
	});
	cleanups.push(shop.add(pack), () => pack?.dispose());
	const { ArtView: Art } = await import('../stage/arts');
	views = await Promise.all(items.value!.map((item, i) => Art.make(item.canvas!, cards[i]!.id)));
	views.forEach((v, i) => items.value![i]!.show(v));
	if (opened.value) {
		light();
	}
}

/** The windows of the cards only cost something while they can be seen. */
let lit = false;
function light() {
	if (lit || !shop || !views.length) {
		return;
	}
	lit = true;
	for (const v of views) {
		cleanups.push(shop.add(v), () => v.dispose());
	}
}

const spring = () => {
	const css = getComputedStyle(document.documentElement);
	const easing = css.getPropertyValue('--spring').trim();
	return { easing: CSS.supports('transition-timing-function', easing) ? easing : 'cubic-bezier(.34, 1.56, .64, 1)', time: Math.max(420, Math.min(1500, Number.parseFloat(css.getPropertyValue('--spring-time')) || 700)) };
};

/** From the deck in 3D to its place on the table, face down first. */
async function deal(deck: { x: number; y: number; w: number }) {
	count.value++;
	opened.value = true;
	busy.value = false;
	light();
	hand.value!.scrollLeft = 0;
	await nextTick();
	if (isCalm()) {
		return;
	}
	const home = canvas.value!.getBoundingClientRect();
	const { easing, time } = spring();
	items.value!.forEach((item, i) => {
		const el = item.root!;
		const r = el.getBoundingClientRect();
		const dx = home.left + deck.x - (r.left + r.width / 2);
		const dy = home.top + deck.y - (r.top + r.height / 2);
		const delay = i * 115;
		el.style.zIndex = String(20 - i);
		el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${deck.w / r.width}) rotate(${(i % 3) - 1}deg)` }, { transform: 'none' }], { duration: time * 1.15, delay, easing, fill: 'backwards' }).onfinish = () => {
			el.style.zIndex = '';
		};
		item.turn!.animate([{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(-180deg)', offset: 0.18 }, { transform: 'rotateY(8deg)', offset: 0.72 }, { transform: 'rotateY(0)' }], { duration: 760, delay: delay + 60, easing: 'ease-in-out', fill: 'backwards' });
		sound.card(delay / 1000 + 0.12);
	});
	setTimeout(() => sound.shine(), shiny.value * 115 + 640);
	if (count.value === 2) {
		setTimeout(() => say(t.value.bubbles.repeat), 1500);
	}
}

async function open() {
	if (busy.value) {
		return;
	}
	if (bubble.value?.passing) {
		hush();
	}
	if (!opened.value) {
		busy.value = true;
		await (ready ??= prepare());
		if (isCalm() && pack) {
			void deal({ x: 0, y: 0, w: 100 });
			return;
		}
		if (pack) {
			pack.open();
		} else {
			busy.value = false;
		}
		return;
	}
	if (!pack) {
		return;
	}
	/* Another one: the cards go back to the middle and down, and a new pack comes from above */
	shiny.value = (shiny.value + 1 + Math.floor(Math.random() * (cards.length - 1))) % cards.length;
	if (isCalm()) {
		count.value++;
		return;
	}
	busy.value = true;
	hand.value!.scrollTo({ left: 0, behavior: 'smooth' });
	const home = table.value!.getBoundingClientRect();
	const leaving = items.value!.map((item, i) => {
		const r = item.root!.getBoundingClientRect();
		const dx = home.left + home.width / 2 - (r.left + r.width / 2);
		const dy = home.top + home.height / 2 - (r.top + r.height / 2);
		return item.root!.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.9)`, opacity: 1, offset: 0.7 }, { transform: `translate(${dx}px, ${dy + 90}px) scale(.7)`, opacity: 0 }], { duration: 430, delay: i * 30, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'both' });
	});
	sound.page();
	await Promise.all(leaving.map(a => a.finished));
	opened.value = false;
	leaving.forEach(a => a.cancel());
	pack.refill(() => setTimeout(() => pack?.open(), 260));
}

/** The cards turn a little as they go by. */
let frame = 0;
function slide() {
	frame ||= requestAnimationFrame(() => {
		frame = 0;
		const el = hand.value;
		if (!el || el.scrollWidth <= el.clientWidth + 4) {
			return;
		}
		const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
		for (const item of items.value ?? []) {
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
	mounted.value = true;
	watcher = new IntersectionObserver(([entry]) => {
		if (entry!.isIntersecting) {
			watcher?.disconnect();
			ready ??= prepare();
		}
	}, { rootMargin: '900px' });
	watcher.observe(table.value!);
	size = new ResizeObserver(() => {
		rolls.value = hand.value!.scrollWidth > hand.value!.clientWidth + 4;
	});
	size.observe(hand.value!);
});
onBeforeUnmount(() => {
	watcher?.disconnect();
	size?.disconnect();
	cancelAnimationFrame(frame);
	for (const run of cleanups) {
		run();
	}
});
</script>

<template>
	<section id="quien-soy" class="box is-field">
		<div class="box__inner">
			<div class="box__say">
				<TiltTitle class="title" :text="t.box.title" />
				<p class="lead">{{ t.box.text }}</p>
				<div class="box__open">
					<SpringButton color="ink" :disabled="busy" @click="open">{{ opened && count ? t.box.again : t.box.open }}</SpringButton>
					<p role="status">{{ count > 1 ? fill(t.box.opened, { n: count }) : count ? '' : t.box.tear }}</p>
				</div>
			</div>
			<div ref="table" class="table" :class="{ 'is-open': opened, 'is-ready': mounted }">
				<ul ref="hand" class="table__cards" role="list" :aria-label="t.box.cards" :inert="mounted && !opened" :tabindex="rolls ? 0 : undefined" @scroll.passive="slide">
					<TradingCard v-for="(card, i) in cards" :key="card.id" ref="items" :card="card" :number="i + 1" :total="cards.length" :shiny="count > 0 && shiny === i" />
				</ul>
				<canvas ref="canvas" class="table__pack" aria-hidden="true" />
			</div>
			<div class="box__small">
				<button type="button" class="barcode" :class="{ 'is-scanned': scanned }" :aria-label="`${t.box.barcode} ${digits}`" @click="scan">
					<svg viewBox="-11 -4 113 62" aria-hidden="true"><path :d="bars" /><text x="-9" y="54">{{ digits[0] }}</text><text x="4" y="54" textLength="40">{{ digits.slice(1, 7) }}</text><text x="51" y="54" textLength="40">{{ digits.slice(7) }}</text></svg>
					<i aria-hidden="true" />
				</button>
				<p class="box__print">{{ t.box.small }}</p>
				<SillyThings />
			</div>
		</div>
	</section>
</template>
