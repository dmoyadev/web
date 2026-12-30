<script setup lang="ts">
import '../../styles/talk-console.scss';
import {
	computed,
	nextTick,
	onBeforeUnmount,
	ref,
	shallowRef,
	useTemplateRef,
} from 'vue';
import { type Slide, slidesOf } from '../../data/deck';
import type { Talk } from '../../data/talks';
import { useText } from '../../i18n';
import { stage } from '../../lib/play/say';
import { secrets } from '../../lib/play/secrets';
import { isCalm } from '../../motion/calm';
import { sound } from '../../sound';
import type { Cartridge } from '../../stage/talks/cartridge';
import { Rig } from '../../stage/talks/rig';
import { workshop } from '../../stage/workshop';
import LogoMark from '../ui/LogoMark.vue';
import SpringButton from '../ui/SpringButton.vue';

export interface Lent {
	take: (to: HTMLCanvasElement) => Cartridge | undefined;
	back: () => void;
}
const emit = defineEmits<{ closed: [] }>();
const { t, fill } = useText();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const coils = useTemplateRef<HTMLCanvasElement>('coils');
const slot = useTemplateRef<HTMLCanvasElement>('slot');
const unit = useTemplateRef<HTMLElement>('unit');
const left = useTemplateRef<HTMLElement>('left');
const right = useTemplateRef<HTMLElement>('right');

type Act = 'shut' | 'empty' | 'fault' | 'blowing' | 'boot' | 'on' | 'off';
const act = ref<Act>('shut');
const talk = shallowRef<Talk>();
const slides = shallowRef<Slide[]>([]);
const index = ref(0);
const way = ref(1);
const big = ref(false);
const fresh = ref(true);
const slide = computed(() => slides.value[index.value]);
const progress = computed(() =>
	act.value === 'on'
		? (index.value + 1) / slides.value.length
		: 0);

let rig: Rig | undefined;
let cartridge: Cartridge | undefined;
let lent: Lent | undefined;
let exit: (() => void) | undefined;
let size: ResizeObserver | undefined;
/** Where it's going, which can be ahead of the slide on screen. */
let wanted = 0;
/** Goes up on every open and close, so pending awaits know they're stale. */
let turn = 0;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, isCalm() ? 0 : ms));
const loads = new Map<string, Promise<void>>();
function load(i: number) {
	const url = slides.value[i]?.url;
	if (!url) {
		return Promise.resolve();
	}
	const kept =
		loads.get(url) ??
		(async () => {
			const image = new Image();
			image.src = url;
			await image.decode().catch(() => null);
		})();
	loads.set(url, kept);
	return kept;
}

async function open(which: Talk, from: Lent) {
	const mine = ++turn;
	const late = () => mine !== turn;
	talk.value = which;
	lent = from;
	slides.value = slidesOf(which.id);
	index.value = wanted = 0;
	big.value = false;
	act.value = 'empty';
	dialog.value!.showModal();
	/* On the document, because some browsers don't focus a button when you click it */
	document.addEventListener('keydown', keys);
	await nextTick();
	rig = new Rig(
		coils.value!,
		dialog.value!,
		{
			unit: unit.value!,
			left: left.value!,
			right: right.value!,
		},
		slot.value!,
	);
	rig.arrive();
	sound.whoosh();
	size = new ResizeObserver(() => rig?.measure());
	size.observe(dialog.value!);
	void load(0).then(() => load(1));
	const shop = workshop();
	cartridge = from.take(slot.value!);
	if (shop) {
		exit = shop.add(rig);
		shop.focus((view) => view === rig || view === cartridge);
	}
	setTimeout(() => !late() && stage.value?.stop(), 420);
	if (cartridge) {
		cartridge.plugged = true;
		await wait(620);
		if (late()) {
			return;
		}
		rig.put('over');
		sound.swish();
		await wait(560);
		if (late()) {
			return;
		}
		await plug();
		if (late()) {
			return;
		}
		if (!isCalm() && !secrets.found.value.includes('blow')) {
			act.value = 'fault';
			sound.fault();
			return;
		}
	}
	await boot(mine);
}

async function plug() {
	rig?.put('in');
	await wait(110);
	sound.click();
	sound.thud();
	rig?.knock();
	await wait(420);
}

async function blow() {
	const mine = turn;
	if (act.value !== 'fault') {
		return;
	}
	act.value = 'blowing';
	/* The focused button is gone */
	right.value?.querySelector('button')?.focus({ preventScroll: true });
	rig?.put('over');
	sound.pop();
	await wait(260);
	rig?.put('hand');
	await wait(420);
	cartridge?.blow();
	secrets.find('blow');
	await wait(1900);
	if (mine !== turn) {
		return;
	}
	rig?.put('over');
	await wait(460);
	if (mine === turn) {
		await plug();
	}
	if (mine === turn) {
		await boot(mine);
	}
}

async function boot(mine: number) {
	act.value = 'boot';
	[0, 2, 4, 7].forEach((note, i) => sound.pluck(note + 2, 0.24, 0.12 + i * 0.09));
	await Promise.all([wait(1250), load(0)]);
	if (mine === turn) {
		act.value = 'on';
		sound.tick(4);
	}
}

async function go(step: number) {
	const side = Math.sign(step);
	rig?.press(side);
	if (act.value !== 'on' || !step) {
		return;
	}
	const to = wanted + step;
	if (!slides.value[to]) {
		sound.boing(0.24, 230);
		rig?.knock(0.4);
		return;
	}
	fresh.value = false;
	wanted = to;
	sound.tick(step > 0 ? 6 : 2);
	await load(to);
	if (wanted === to && act.value === 'on') {
		way.value = side;
		index.value = to;
		void load(to + side);
	}
}

function grow(on = !big.value) {
	if (act.value === 'on' || !on) {
		big.value = on;
		sound.pop(on ? 4 : 1);
	}
}

async function leave() {
	if (act.value === 'shut' || act.value === 'off') {
		return;
	}
	const mine = ++turn;
	big.value = false;
	act.value = 'off';
	stage.value?.start();
	sound.click();
	rig?.knock(-0.7);
	rig?.put('over');
	await wait(300);
	rig?.put('away');
	sound.swish();
	await wait(260);
	if (mine === turn) {
		dialog.value?.close();
	}
}

function closed() {
	turn++;
	document.removeEventListener('keydown', keys);
	act.value = 'shut';
	workshop()?.focus(null);
	stage.value?.start();
	exit?.();
	size?.disconnect();
	rig?.dispose();
	if (cartridge) {
		cartridge.plugged = false;
	}
	lent?.back();
	exit = size = rig = cartridge = lent = undefined;
	emit('closed');
}

const back = () => (big.value ? grow(false) : void leave());

function keys(event: KeyboardEvent) {
	const step =
		{
			ArrowRight: 1,
			ArrowDown: 1,
			PageDown: 1,
			ArrowLeft: -1,
			ArrowUp: -1,
			PageUp: -1,
		}[event.key] ?? (event.key === ' ' && !(event.target as Element).closest('button')
			? 1
			: 0);
	if (step) {
		event.preventDefault();
		void go(step);
	} else if (event.key === 'Home' || event.key === 'End') {
		event.preventDefault();
		if (act.value === 'on') {
			const to = event.key === 'Home' ? 0 : slides.value.length - 1;
			void go(to - wanted);
		}
	} else if (event.key === 'f') {
		grow();
	}
}

const drag = ref(0);
let finger: { id: number; x: number; y: number } | null = null;
/** In portrait the big slide is rotated, and so is the swipe. */
const sideways = () => big.value && innerHeight > innerWidth;
function touch(event: PointerEvent) {
	if (act.value === 'on' && !(event.target as Element).closest('button')) {
		finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
	}
}
function pull(event: PointerEvent) {
	if (finger?.id === event.pointerId) {
		drag.value = sideways()
			? event.clientY - finger.y
			: event.clientX - finger.x;
	}
}
function drop(event: PointerEvent) {
	if (finger?.id !== event.pointerId) {
		return;
	}
	const far = drag.value;
	finger = null;
	drag.value = 0;
	if (event.type === 'pointerup' && (Math.abs(far) > 36 || Math.abs(far) < 8)) {
		void go(far > 36 ? -1 : 1);
	}
}

onBeforeUnmount(() => {
	turn++;
	document.removeEventListener('keydown', keys);
	exit?.();
	size?.disconnect();
	rig?.dispose();
});
defineExpose({ open });
</script>

<template>
	<dialog
		ref="dialog"
		class="console"
		:class="[`is-${act}`, `has-${talk?.color ?? 'green'}`, { 'is-big': big }]"
		:aria-label="fill(t.console.name, { title: talk?.title ?? '' })"
		@cancel.prevent="back"
		@close="closed"
		@contextmenu.prevent
	>
		<canvas
			ref="coils"
			class="console__coils"
			aria-hidden="true"
		/>
		<canvas
			ref="slot"
			class="console__cartridge"
			aria-hidden="true"
		/>
		<div class="console__parts">
			<div
				ref="unit"
				class="console__unit"
			>
				<div
					class="console__glass"
					:style="{ '--drag': `${drag}px`, '--way': way }"
					@pointerdown="touch"
					@pointermove="pull"
					@pointerup="drop"
					@pointercancel="drop"
				>
					<Transition name="flick">
						<img
							v-if="act === 'on' && slide"
							:key="index"
							class="console__slide"
							:src="slide.url"
							:alt="slide.text"
							lang="es"
							width="1280"
							height="720"
							draggable="false"
						>
					</Transition>
					<div
						v-if="act === 'fault' || act === 'blowing'"
						class="console__fault"
					>
						<p role="status">
							{{ t.console.fault }}
						</p>
						<SpringButton
							v-if="act === 'fault'"
							small
							@click="blow"
						>
							{{ t.talks.blow }}
						</SpringButton>
					</div>
					<div
						v-if="act === 'boot'"
						class="console__boot"
						aria-hidden="true"
					>
						<LogoMark />
						<b>
							<i
								v-for="(letter, i) in 'dmoyadev'"
								:key="i"
								:style="{ '--i': i }"
							>
								{{ letter }}
							</i>
						</b>
					</div>
				</div>
				<div class="console__rim">
					<span
						class="console__light"
						aria-hidden="true"
					/>
					<span
						class="console__brand"
						aria-hidden="true"
					>
						dmoyadev
					</span>
					<span
						class="console__far"
						aria-hidden="true"
					>
						<svg
							viewBox="0 0 200 16"
							preserveAspectRatio="none"
							:style="{ scale: `${progress} 1` }"
						>
							<path d="M2 8C2 1 12 1 12 8S4 15 4 8 22 1 22 8 14 15 14 8 32 1 32 8 24 15 24 8 42 1 42 8 34 15 34 8 52 1 52 8 44 15 44 8 62 1 62 8 54 15 54 8 72 1 72 8 64 15 64 8 82 1 82 8 74 15 74 8 92 1 92 8 84 15 84 8 102 1 102 8 94 15 94 8 112 1 112 8 104 15 104 8 122 1 122 8 114 15 114 8 132 1 132 8 124 15 124 8 142 1 142 8 134 15 134 8 152 1 152 8 144 15 144 8 162 1 162 8 154 15 154 8 172 1 172 8 164 15 164 8 182 1 182 8 174 15 174 8 192 1 192 8 184 15 184 8 198 4 198 8" />
						</svg>
					</span>
					<span
						class="console__count"
						role="status"
					>
						<span class="visually-hidden">
							{{
								act === 'on'
									? fill(t.console.count, { number: index + 1, total: slides.length })
									: ''
							}}
						</span>
						<span aria-hidden="true">
							{{ act === 'on' ? `${index + 1}/${slides.length}` : '--' }}
						</span>
					</span>
				</div>
			</div>
			<div
				ref="left"
				class="console__grip"
			>
				<button
					type="button"
					class="console__knob is-pink"
					:aria-label="t.console.previous"
					@click="go(-1)"
				>
					<span>
						<svg
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path d="M14.500 5 8 12l6.500 7" />
						</svg>
					</span>
				</button>
				<button
					type="button"
					class="console__knob is-small"
					:aria-label="t.console.eject"
					@click="leave"
				>
					<span>
						<svg
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path d="M5.500 14 12 6l6.500 8zM5.500 18.500h13" />
						</svg>
					</span>
				</button>
			</div>
			<div
				ref="right"
				class="console__grip"
			>
				<button
					type="button"
					class="console__knob is-yellow"
					:aria-label="t.console.next"
					autofocus
					@click="go(1)"
				>
					<span>
						<svg
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path d="M9.500 5 16 12l-6.500 7" />
						</svg>
					</span>
				</button>
				<button
					type="button"
					class="console__knob is-small"
					:aria-label="t.console.grow"
					@click="grow(true)"
				>
					<span>
						<svg
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
						</svg>
					</span>
				</button>
			</div>
		</div>
		<p
			class="console__hint"
			role="status"
		>
			{{
				act === 'fault'
					? t.console.faultHint
					: act === 'on' && fresh
						? t.console.hint
						: ''
			}}
		</p>
		<Transition name="cinema">
			<div
				v-if="big && slide"
				class="cinema"
				:style="{ '--drag': `${drag}px`, '--way': way }"
				@pointerdown="touch"
				@pointermove="pull"
				@pointerup="drop"
				@pointercancel="drop"
			>
				<Transition name="flick">
					<img
						:key="index"
						class="console__slide"
						:src="slide.url"
						:alt="slide.text"
						lang="es"
						width="1280"
						height="720"
						draggable="false"
					>
				</Transition>
			</div>
		</Transition>
		<button
			type="button"
			class="zoom__close"
			:aria-label="big ? t.console.shrink : t.show.close"
			@click="back"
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
