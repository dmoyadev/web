<script setup lang="ts">
import '../../styles/card-maker.scss';
import {
	computed,
	nextTick,
	onBeforeUnmount,
	ref,
	useTemplateRef,
	watch,
} from 'vue';
import type { Card } from '../../data/cards';
import { gear, gearNames, guest, NAME_LENGTH } from '../../data/gear';
import { gearLogos, type GearName } from '../../data/generated/gear-logos';
import { useText } from '../../i18n';
import { glowOf } from '../../lib/cards/glow';
import { onTilt } from '../../lib/cards/tilt';
import { stage } from '../../lib/play/say';
import { sound } from '../../sound';
import { CardView } from '../../stage/cards/arts';
import { Hand } from '../../stage/cards/hand';
import { workshop } from '../../stage/workshop';
import SpringButton from '../ui/SpringButton.vue';
import TradingCard from './TradingCard.vue';

defineProps<{ printing?: boolean }>();
const emit = defineEmits<{
	keep: [card: Card, root: HTMLElement, view: CardView];
	closed: [];
}>();
const { t, fill } = useText();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const layer = useTemplateRef<HTMLElement>('layer');
const place = useTemplateRef<HTMLElement>('place');
const item = useTemplateRef<InstanceType<typeof TradingCard>>('item');
const field = useTemplateRef<HTMLInputElement>('field');

const name = ref('');
const picked = ref<GearName[]>(three());
const seat = ref(0);
const missing = ref(false);
const rolling = ref(false);
const card = computed(() => guest(name.value, picked.value));
const glow = computed(() => glowOf(card.value));

let hand: Hand | undefined;
let view: CardView | undefined;
let exit: (() => void) | undefined;
let steady: (() => void) | undefined;
let size: ResizeObserver | undefined;

function three(but: GearName[] = []) {
	const rest = gearNames.filter((name) => !but.includes(name));
	return Array.from(
		{ length: 3 },
		() => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]!,
	);
}

function room() {
	const rect = place.value!.getBoundingClientRect();
	return {
		x: rect.left + rect.width / 2,
		y: rect.top + rect.height / 2,
		width: rect.width,
		height: rect.height,
	};
}

async function open() {
	dialog.value!.showModal();
	await nextTick();
	hand = new Hand(
		layer.value!,
		[item.value!],
		{
			turn() {},
			reveal() {},
			done() {},
			pick() {},
			away() {},
		},
		room,
	);
	const { x, y, width } = room();
	hand.look(0, { x, y: y + innerHeight, width: width * 0.4 });
	sound.swish();
	size = new ResizeObserver(() => hand?.measure());
	size.observe(place.value!);
	steady = onTilt((dx, dy) => hand?.lean(dx, dy));
	const shop = workshop();
	view ??= await CardView.make(item.value!.canvas!, card.value, 12);
	if (!shop || !dialog.value?.open) {
		return;
	}
	item.value!.show(view);
	item.value!.hold(true);
	exit = shop.add(view);
	shop.focus((candidate) => candidate === view);
	shop.paint(view);
	setTimeout(() => dialog.value?.open && stage.value?.stop(), 420);
}

function closed() {
	workshop()?.focus(null);
	stage.value?.start();
	exit?.();
	steady?.();
	size?.disconnect();
	hand?.dispose();
	exit = steady = size = hand = undefined;
	emit('closed');
}

function wear(names: GearName[]) {
	picked.value = names;
	void nextTick(() => view?.dress(card.value));
}

function tag(which: GearName) {
	const at = picked.value.indexOf(which);
	return at < 0
		? gearLogos[which].label
		: `${gearLogos[which].label}, ${fill(t.value.yours.seat, { number: at + 1 })}`;
}

function sit(at: number) {
	seat.value = at;
	sound.tick(at * 2);
}

function choose(which: GearName) {
	const names = [...picked.value];
	const at = names.indexOf(which);
	if (at === seat.value) {
		sound.tick(at);
	} else {
		if (at >= 0) {
			names[at] = names[seat.value]!;
		}
		names[seat.value] = which;
		sound.pluck(seat.value * 2 + 2, 0.24);
		wear(names);
	}
	seat.value = (seat.value + 1) % 3;
}

function roll() {
	rolling.value = true;
	setTimeout(() => {
		rolling.value = false;
	}, 600);
	seat.value = 0;
	[0, 0.07, 0.14].forEach((delay) => sound.card(delay));
	wear(three(picked.value));
}

function keep() {
	if (!name.value.trim()) {
		missing.value = true;
		field.value!.focus();
		sound.boing(0.3, 210);
		return;
	}
	if (view) {
		emit('keep', card.value, item.value!.root!, view);
	}
}

/** The shine runs once per name, when the typing stops. */
let written: ReturnType<typeof setTimeout> | undefined;
watch(name, () => {
	missing.value = false;
	clearTimeout(written);
	written = setTimeout(() => view?.face.sweep(), 500);
});

onBeforeUnmount(() => {
	clearTimeout(written);
	exit?.();
	steady?.();
	size?.disconnect();
	hand?.dispose();
	view?.dispose();
});
defineExpose({ open });
</script>

<template>
	<dialog
		ref="dialog"
		class="maker"
		:style="{ '--a': glow[0], '--b': glow[1] }"
		:aria-label="t.yours.title"
		@close="closed"
	>
		<div
			class="maker__light"
			aria-hidden="true"
		/>
		<ul
			ref="layer"
			class="maker__hand"
			role="list"
			:aria-label="t.yours.card"
			@contextmenu.prevent
		>
			<TradingCard
				ref="item"
				:card="card"
				loose
			/>
		</ul>
		<div
			ref="place"
			class="maker__place"
			aria-hidden="true"
		/>
		<form
			class="maker__form"
			autocomplete="off"
			@submit.prevent="keep"
		>
			<div class="maker__scroll">
				<h2
					tabindex="-1"
					autofocus
				>
					{{ t.yours.title }}
				</h2>
				<label
					class="maker__name"
					:class="{ 'is-missing': missing }"
				>
					<span>
						{{ missing ? t.yours.missing : t.yours.name }}
					</span>
					<input
						ref="field"
						v-model="name"
						type="text"
						:maxlength="NAME_LENGTH"
						spellcheck="false"
						autocapitalize="words"
						enterkeyhint="done"
						:aria-invalid="missing || undefined"
					>
				</label>
				<p class="maker__text">
					{{ t.yours.text }}
				</p>
				<div
					class="seats"
					role="group"
					:aria-label="t.yours.seats"
				>
					<button
						v-for="(which, i) in picked"
						:key="i"
						type="button"
						class="seat"
						:aria-pressed="seat === i"
						@click="sit(i)"
					>
						<svg
							:key="which"
							viewBox="0 0 24 24"
							aria-hidden="true"
							:style="{ '--logo': gearLogos[which].color }"
						>
							<path :d="gearLogos[which].path" />
						</svg>
						<span class="visually-hidden">
							{{ fill(t.yours.seat, { number: i + 1 }) }}:
						</span>
						<span>
							{{ gearLogos[which].label }}
						</span>
						<b aria-hidden="true">
							{{ i + 1 }}
						</b>
					</button>
				</div>
				<div
					class="chips"
					role="group"
					:aria-label="t.yours.things"
				>
					<button
						v-for="which in gearNames"
						:key="which"
						type="button"
						class="chip"
						:class="[`is-${gear[which].suit}`, { 'is-on': picked.includes(which) }]"
						:aria-label="tag(which)"
						:data-label="gearLogos[which].label"
						@click="choose(which)"
					>
						<svg
							viewBox="0 0 24 24"
							aria-hidden="true"
							:style="{ '--logo': gearLogos[which].color }"
						>
							<path :d="gearLogos[which].path" />
						</svg>
						<b
							v-if="picked.includes(which)"
							aria-hidden="true"
						>
							{{ picked.indexOf(which) + 1 }}
						</b>
					</button>
				</div>
				<p class="maker__note">
					{{ t.yours.note }}
				</p>
			</div>
			<div class="maker__buttons">
				<button
					type="button"
					class="maker__dice"
					:class="{ 'is-rolling': rolling }"
					@click="roll"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<rect
							x="3.500"
							y="3.500"
							width="17"
							height="17"
							rx="5"
						/>
						<path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" />
					</svg>
					{{ t.yours.dice }}
				</button>
				<button
					type="submit"
					class="visually-hidden"
					tabindex="-1"
					aria-hidden="true"
				/>
				<SpringButton
					:class="{ 'is-busy': printing }"
					:disabled="printing"
					@click="keep"
				>
					{{ t.yours.keep }}
				</SpringButton>
			</div>
		</form>
		<button
			type="button"
			class="zoom__close"
			:aria-label="t.show.close"
			@click="dialog!.close()"
		>
			<svg
				viewBox="0 0 24 24"
				aria-hidden="true"
			>
				<path d="M6 6l12 12M18 6 6 18" />
			</svg>
		</button>
	</dialog>
</template>
