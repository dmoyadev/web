<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, useTemplateRef, watch } from 'vue';
import { type Card, cards, lifeOf, SIGNS } from '../../data/cards';
import { logos } from '../../data/generated/logos';
import { useText } from '../../i18n';
import { isCalm } from '../../motion/calm';
import { sound } from '../../sound';
import type { CardView } from '../../stage/cards/arts';

const props = defineProps<{
	card: Card;
	shiny?: boolean;
	pickable?: boolean;
	/** Moved from outside. */ loose?: boolean;
}>();
const emit = defineEmits<{ pick: [] }>();
const { t, lang, pick, fill } = useText();
const root = useTemplateRef<HTMLElement>('root');
const turn = useTemplateRef<HTMLElement>('turn');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
let view: CardView | undefined;

const number = computed(() => cards.indexOf(props.card) + 1 || cards.length + 1);
const life = computed(() =>
	props.card.life
		? pick(props.card.life)
		: String(lifeOf(props.card, new Date().getFullYear())),
);

const suits = {
	screen: 'M3 5.500h18v13H3zM3 9.200h18M10 12l2 6 1.300-2.500L16 14.300z',
	code: 'M9 4.500c-2.600 0-3 1-3 3v2c0 1.500-.8 2.500-2.500 2.500C5.200 12 6 13 6 14.500v2c0 2 .4 3 3 3M15 4.500c2.600 0 3 1 3 3v2c0 1.500.8 2.500 2.500 2.500-1.700 0-2.500 1-2.500 2.500v2c0 2-.4 3-3 3',
	server:
		'M4.500 6.500c0-3.300 15-3.300 15 0s-15 3.300-15 0zM4.500 6.500v11c0 3.300 15 3.300 15 0v-11M4.500 12c0 3.300 15 3.300 15 0',
	pocket:
		'M7 3h10a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 17 21H7a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 7 3zM10.500 17.800h3',
	street: 'M3 11.500 12 4l9 7.500M5.500 9.600V20h13V9.600M10 20v-5.500h4V20',
	spring:
		'M6.500 5.500C8.500 2.700 16 4 17.300 6.300S9 9 6.500 11.700s9.500.4 10.800 2.800S9 17.200 6.500 20',
} as const;
/** 2D fallback. */
const flat = computed(
	() =>
		(
			({
				typescript: logos.typescript,
				vitest: logos.vitest,
				server: logos.node,
				nuxt: logos.nuxt,
				vue: logos.vue,
				css: logos.css,
			}) as Partial<Record<string, string>>
		)[props.card.id],
);
const COIL =
	'M2.600 4.200C4.600 1.900 11.800 3 12.900 5S5.200 7.300 2.600 9.500s9.200.3 10.300 2.300-7.700 2.300-10.300 4.700';

/** x and y from -1 to 1. */
function lean(x: number, y: number) {
	const el = root.value;
	if (!el) {
		return;
	}
	if (!isCalm()) {
		el.style.setProperty('--ry', `${(x * 14).toFixed(1)}deg`);
		el.style.setProperty('--rx', `${(y * -12).toFixed(1)}deg`);
	}
	el.style.setProperty('--mx', `${(50 + x * 50).toFixed(1)}%`);
	el.style.setProperty('--my', `${(50 + y * 50).toFixed(1)}%`);
	if (view) {
		view.look.x = x;
		view.look.y = -y;
		view.light.x = 50 + x * 50;
		view.light.y = 70 + y * 70;
	}
}

/** Same but in degrees and all the way round, for the cards in the hand. */
let aimed = '';
function aim(rx: number, ry: number, x: number, y: number) {
	const el = root.value;
	const now = [rx, ry, x * 50, y * 50].map((value) => value.toFixed(1)).join();
	if (!el || now === aimed) {
		return;
	}
	aimed = now;
	el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
	el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
	el.style.setProperty('--mx', `${(50 + x * 50).toFixed(1)}%`);
	el.style.setProperty('--my', `${(50 + y * 50).toFixed(1)}%`);
	if (view) {
		const turned = ((((ry + 180) % 360) + 360) % 360) - 180;
		view.look.x = turned / 14;
		view.look.y = rx / 12;
		view.light.x = 50 + x * 50;
		view.light.y = 70 + y * 70;
	}
}

function hold(on: boolean) {
	root.value?.classList.toggle('is-held', on);
	if (view) {
		view.held = on;
	}
}

function sleep(on: boolean) {
	if (view) {
		view.asleep = on;
	}
}

const spot = (event: PointerEvent | MouseEvent) => {
	const rect = root.value!.getBoundingClientRect();
	return {
		x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
		y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
	};
};

function follow(event: PointerEvent) {
	if (props.pickable && !props.loose && event.pointerType === 'mouse') {
		const { x, y } = spot(event);
		hold(true);
		lean(x, y);
	}
}

function leave() {
	if (props.pickable && !props.loose) {
		hold(false);
		lean(0, 0);
	}
}

function poke(event?: PointerEvent | MouseEvent) {
	const { x, y } = event?.clientX
		? spot(event)
		: { x: 0, y: -0.3 };
	view?.poke(50 + x * 50, 70 + y * 70);
	sound.pluck(number.value + 1, 0.26);
	if (props.shiny || props.card.rarity === 'rare' || props.card.rarity === 'legend') {
		sound.shine();
	}
}

watch(lang, async () => {
	await nextTick();
	view?.measure();
});
watch(
	() => props.shiny,
	(on) => {
		if (view) {
			view.face.shiny = Boolean(on);
		}
	},
);
onBeforeUnmount(() => {
	view = undefined;
});

defineExpose({
	id: () => props.card.id,
	root,
	turn,
	canvas,
	lean,
	aim,
	hold,
	poke,
	sleep,
	show(next: CardView | undefined) {
		view = next;
		if (next) {
			next.face.shiny = Boolean(props.shiny);
			next.held = next.asleep = false;
		}
	},
});
</script>

<template>
	<li
		ref="root"
		class="tcg"
		:class="[`is-${card.suit}`, `is-${card.rarity}`, { 'is-shiny': shiny }]"
		@pointermove="follow"
		@pointerleave="leave"
	>
		<div
			ref="turn"
			class="tcg__turn"
		>
			<div
				class="tcg__back"
				aria-hidden="true"
			/>
			<article class="tcg__front">
				<canvas
					ref="canvas"
					class="tcg__paint"
					aria-hidden="true"
				/>
				<div class="tcg__head">
					<p class="tcg__stage">
						<b>
							{{ pick(card.stage) }}
						</b>{{ ' ' }}
						<span v-if="card.from">
							{{ pick(card.from) }}
						</span>
					</p>
					<h3 :style="{ '--chars': Math.max(pick(card.name).length, card.wide ?? 0) }">
						{{ pick(card.name) }}
					</h3>
					<p class="tcg__life">
						<abbr :title="t.box.lifeName">
							{{ t.box.life }}
						</abbr>{{ ' ' }}
						<b>
							{{ life }}
						</b>
					</p>
					<svg
						class="tcg__suit"
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path :d="suits[card.suit]" />
					</svg>
				</div>
				<div class="tcg__art">
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path
							v-if="flat"
							:d="flat"
						/>
						<path
							v-else
							class="is-line"
							:d="suits[card.suit]"
						/>
					</svg>
				</div>
				<p class="tcg__line">
					<span>
						{{ pick(card.line) }}
					</span>
				</p>
				<div class="tcg__panel">
					<ul
						class="tcg__attacks"
						role="list"
					>
						<li
							v-for="attack in card.attacks"
							:key="attack.name.en"
						>
							<p class="tcg__cost">
								<span class="visually-hidden">
									{{
										attack.cost
											? fill(t.box.cost, { number: attack.cost })
											: t.box.free
									}}
								</span>
								<svg
									v-for="n in attack.cost"
									:key="n"
									viewBox="0 0 16 19"
									aria-hidden="true"
								>
									<path :d="COIL" />
								</svg>
								<i
									v-if="!attack.cost"
									aria-hidden="true"
								>
									0
								</i>
							</p>
							<strong>
								{{ pick(attack.name) }}
							</strong>
							<b
								v-if="attack.hit"
								class="tcg__hit"
							>
								{{ pick(attack.hit) }}
							</b>
							<p class="tcg__text">
								{{ pick(attack.text) }}
							</p>
						</li>
					</ul>
					<dl class="tcg__stats">
						<div>
							<dt>
								{{ t.box.weak }}
							</dt>
							<dd>
								{{ pick(card.weak) }}
							</dd>
						</div>
						<div>
							<dt>
								{{ t.box.tough }}
							</dt>
							<dd>
								{{ pick(card.tough) }}
							</dd>
						</div>
						<div v-if="card.combo">
							<dt>
								{{ t.box.combo }}
							</dt>
							<dd>
								<svg
									v-for="logo in card.combo"
									:key="logo"
									viewBox="0 0 24 24"
									role="img"
									:aria-label="t.box.logos[logo]"
								>
									<path :d="logos[logo]" />
								</svg>
							</dd>
						</div>
						<div>
							<dt>
								{{ t.box.flee }}
							</dt>
							<dd>
								<span class="visually-hidden">
									{{ fill(t.box.springs, { number: card.flee }) }}
								</span>
								<svg
									v-for="n in card.flee"
									:key="n"
									class="is-coil"
									viewBox="0 0 16 19"
									aria-hidden="true"
								>
									<path :d="COIL" />
								</svg>
								<i
									v-if="!card.flee"
									aria-hidden="true"
								>
									0
								</i>
							</dd>
						</div>
					</dl>
					<p class="tcg__story">
						{{ pick(card.story) }}
					</p>
				</div>
				<p class="tcg__foot">
					<span :style="{ '--chars': (card.credit ? pick(card.credit) : t.box.drawn).length }">
						{{ card.credit ? pick(card.credit) : t.box.drawn }}
					</span>
					<span class="tcg__number">
						<b>
							{{ String(number).padStart(3, '0') }}/{{ String(cards.length).padStart(3, '0') }}
						</b>
						<svg
							viewBox="0 0 12 12"
							role="img"
							:aria-label="shiny ? t.box.shiny : t.box.rarity[card.rarity]"
						>
							<path :d="SIGNS[card.rarity]" />
						</svg>
					</span>
				</p>
				<span
					class="tcg__gloss"
					aria-hidden="true"
				/>
			</article>
		</div>
		<button
			v-if="pickable"
			type="button"
			class="tcg__pick"
			:aria-label="fill(t.box.look, { name: pick(card.name) })"
			@click="emit('pick')"
		/>
	</li>
</template>
