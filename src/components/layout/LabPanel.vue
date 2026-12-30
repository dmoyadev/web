<script setup lang="ts">
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	reactive,
	ref,
	useTemplateRef,
	watch,
} from 'vue';
import { useText } from '../../i18n';
import { model } from '../../lib/loading/models';
import { labOpen, toggleLab } from '../../lib/play/lab';
import { isCalm, onCalm, setCalm } from '../../motion/calm';
import { factory, type Feel, setFeel, springEasing } from '../../motion/feel';
import { sound } from '../../sound';
import type { Pendulum } from '../../stage/scenes/pendulum';
import CoilSlider from '../ui/CoilSlider.vue';
import SpringButton from '../ui/SpringButton.vue';

const { t } = useText();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const shut = useTemplateRef<HTMLButtonElement>('shut');
const code = useTemplateRef<HTMLElement>('code');
const now = reactive<Feel>({ ...factory });
const copied = ref<'' | 'yes' | 'no'>('');
const moving = ref(true);
let bench: Pendulum | undefined;
let remove: (() => void) | undefined;
let uncalm: (() => void) | undefined;

const presets = {
	factory: { ...factory },
	jelly: { stiffness: 120, damping: 3.4, mass: 1.2 },
	bed: { stiffness: 90, damping: 2.2, mass: 2.6 },
	monday: { stiffness: 26, damping: 15, mass: 3 },
} satisfies Record<string, Feel>;
type Preset = keyof typeof presets;
const names = Object.keys(presets) as Preset[];
const current = computed(() =>
	names.find(
		(name) =>
			presets[name].stiffness === now.stiffness &&
			presets[name].damping === now.damping &&
			presets[name].mass === now.mass,
	),
);

const css = computed(() => {
	const { time, easing } = springEasing(now);
	return `transition: translate ${Math.round(time * 1000)}ms\n  ${easing};`;
});

function change(next: Partial<Feel>, push = true) {
	Object.assign(now, next);
	setFeel(now);
	if (push) {
		bench?.kick(0.8);
	}
}

function choose(name: Preset) {
	change(presets[name], false);
	bench?.kick(1.3);
	setTimeout(
		() =>
			sound.boing(
				{
					factory: 0.4,
					jelly: 0.9,
					bed: 1,
					monday: 0.2,
				}[name],
				{
					factory: 190,
					jelly: 150,
					bed: 85,
					monday: 70,
				}[name],
			),
		90,
	);
}

async function copy() {
	try {
		await navigator.clipboard.writeText(css.value);
		copied.value = 'yes';
		sound.tada();
	} catch {
		copied.value = 'no';
		getSelection()?.selectAllChildren(code.value!);
	}
	setTimeout(() => {
		copied.value = '';
	}, 2600);
}

function freeze() {
	setCalm(!isCalm());
	if (isCalm()) {
		sound.thud();
	} else {
		sound.boing(0.4, 240);
	}
}

function close() {
	toggleLab(false);
	sound.boing(0.2, 160);
}

watch(labOpen, async (open) => {
	if (!open) {
		remove?.();
		bench?.dispose();
		remove = bench = undefined;
		return;
	}
	await nextTick();
	shut.value?.focus({ preventScroll: true });
	const [
		{ Pendulum: Make },
		{ workshop },
		stand,
	] = await Promise.all([
		import('../../stage/scenes/pendulum'),
		import('../../stage/workshop'),
		model('stand'),
	]);
	const shop = workshop();
	if (!shop || !canvas.value || bench) {
		return;
	}
	bench = new Make(canvas.value, stand);
	remove = shop.add(bench);
	bench.kick(1);
});

function key(event: KeyboardEvent) {
	if (event.key === 'Escape' && labOpen.value) {
		close();
	}
}
onMounted(() => {
	moving.value = !isCalm();
	uncalm = onCalm((still) => {
		moving.value = !still;
	});
	addEventListener('keydown', key);
});
onBeforeUnmount(() => {
	remove?.();
	bench?.dispose();
	uncalm?.();
	removeEventListener('keydown', key);
});
</script>

<template>
	<Transition name="panel">
		<section
			v-if="labOpen"
			id="taller"
			class="panel"
			role="dialog"
			aria-labelledby="taller-title"
		>
			<div class="panel__head">
				<h2 id="taller-title">
					{{ t.lab.title }}
				</h2>
				<button
					ref="shut"
					type="button"
					class="panel__close"
					:aria-label="t.lab.close"
					@click="close"
					@pointerdown="sound.press()"
				>
					<svg
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="M5.500 5.500l13 13M18.500 5.500l-13 13" />
					</svg>
				</button>
			</div>
			<div class="panel__body">
				<p>
					{{ t.lab.text }}
				</p>
				<button
					type="button"
					class="switch"
					role="switch"
					:aria-checked="moving"
					@click="freeze"
				>
					<span>
						{{ t.lab.motion }}
					</span>
					<i aria-hidden="true" />
				</button>
				<div class="panel__view">
					<canvas
						ref="canvas"
						role="img"
						:aria-label="t.lab.curve"
					/>
					<p aria-hidden="true">
						{{ t.lab.pull }}
					</p>
				</div>
				<div
					class="presets"
					role="group"
					:aria-label="t.lab.presets"
				>
					<SpringButton
						v-for="name in names"
						:key="name"
						small
						:color="current === name ? 'yellow' : 'ink'"
						:pressed="current === name"
						@click="choose(name)"
					>
						{{ t.lab[name] }}
					</SpringButton>
				</div>
				<CoilSlider
					:label="t.lab.stiffness"
					:min="20"
					:max="600"
					:step="2"
					:model-value="now.stiffness"
					color="#7bff5e"
					@update:model-value="change({ stiffness: $event })"
				/>
				<CoilSlider
					:label="t.lab.damping"
					:min="1"
					:max="40"
					:step="0.2"
					:model-value="now.damping"
					color="#ff5ed6"
					@update:model-value="change({ damping: $event })"
				/>
				<CoilSlider
					:label="t.lab.mass"
					:min="0.4"
					:max="4"
					:step="0.1"
					:model-value="now.mass"
					color="#5ebaff"
					@update:model-value="change({ mass: $event })"
				/>
				<div class="code">
					<pre
						tabindex="0"
						role="group"
						:aria-label="t.lab.code"
					><code ref="code">{{ css }}</code></pre>
					<SpringButton
						small
						color="green"
						@click="copy"
					>
						{{ t.lab.copy }}
					</SpringButton>
					<p
						class="code__done"
						role="status"
					>
						{{
							copied === 'yes'
								? t.lab.copied
								: copied === 'no'
									? t.lab.copyFailed
									: ''
						}}
					</p>
				</div>
			</div>
		</section>
	</Transition>
</template>
