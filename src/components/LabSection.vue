<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue';
import { useText } from '../i18n';
import { model } from '../lib/models';
import { type Feel, factory, setFeel, springEasing } from '../motion/feel';
import { sound } from '../sound';
import type { Pendulum } from '../stage/pendulum';
import CoilSlider from './CoilSlider.vue';
import SpringButton from './SpringButton.vue';
import TiltTitle from './TiltTitle.vue';

const { t } = useText();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const root = useTemplateRef<HTMLElement>('root');
const code = useTemplateRef<HTMLElement>('code');
const now = reactive<Feel>({ ...factory });
const copied = ref<'' | 'yes' | 'no'>('');
let bench: Pendulum | undefined;
let remove: (() => void) | undefined;
let watch: IntersectionObserver | undefined;

const presets = {
	factory: { ...factory },
	jelly: { k: 120, c: 3.4, m: 1.2 },
	bed: { k: 90, c: 2.2, m: 2.6 },
	monday: { k: 26, c: 15, m: 3 },
} satisfies Record<string, Feel>;
type Preset = keyof typeof presets;
const names = Object.keys(presets) as Preset[];
const current = computed(() => names.find(n => presets[n].k === now.k && presets[n].c === now.c && presets[n].m === now.m));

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
	setTimeout(() => sound.boing({ factory: 0.4, jelly: 0.9, bed: 1, monday: 0.2 }[name], { factory: 190, jelly: 150, bed: 85, monday: 70 }[name]), 90);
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

onMounted(() => {
	watch = new IntersectionObserver(async ([entry]) => {
		if (!entry!.isIntersecting) {
			return;
		}
		watch?.disconnect();
		const [{ Pendulum: Make }, { workshop }, stand] = await Promise.all([import('../stage/pendulum'), import('../stage/workshop'), model('stand')]);
		const shop = workshop();
		if (!shop || !canvas.value) {
			return;
		}
		bench = new Make(canvas.value, stand);
		remove = shop.add(bench);
		bench.kick(1);
	}, { rootMargin: '900px' });
	watch.observe(root.value!);
});
onBeforeUnmount(() => {
	watch?.disconnect();
	remove?.();
	bench?.dispose();
});
</script>

<template>
	<section id="taller" ref="root" class="lab">
		<div class="wrap">
			<TiltTitle class="title" :text="t.lab.title" />
			<p class="lead">{{ t.lab.text }}</p>
			<div class="bench">
				<div class="bench__view">
					<canvas ref="canvas" role="img" :aria-label="t.lab.curve" />
					<p class="bench__hint" aria-hidden="true">{{ t.lab.pull }}</p>
				</div>
				<div class="bench__panel">
					<CoilSlider :label="t.lab.stiffness" :min="20" :max="600" :step="2" :model-value="now.k" color="#7bff5e" @update:model-value="change({ k: $event })" />
					<CoilSlider :label="t.lab.damping" :min="1" :max="40" :step="0.2" :model-value="now.c" color="#ff5ed6" @update:model-value="change({ c: $event })" />
					<CoilSlider :label="t.lab.mass" :min="0.4" :max="4" :step="0.1" :model-value="now.m" color="#5ebaff" @update:model-value="change({ m: $event })" />
					<div class="presets" role="group" :aria-label="t.lab.presets">
						<SpringButton v-for="name in names" :key="name" small :color="current === name ? 'yellow' : 'ink'" :pressed="current === name" @click="choose(name)">{{ t.lab[name] }}</SpringButton>
					</div>
					<div class="code">
						<pre tabindex="0" :aria-label="t.lab.code"><code ref="code">{{ css }}</code></pre>
						<SpringButton small color="green" @click="copy">{{ t.lab.copy }}</SpringButton>
						<p class="code__done" role="status">{{ copied === 'yes' ? t.lab.copied : copied === 'no' ? t.lab.copyFailed : '' }}</p>
					</div>
				</div>
			</div>
		</div>
	</section>
</template>
