<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import type { Project } from '../data/projects';
import { useText } from '../i18n';
import { model } from '../lib/models';
import type { Toy } from '../stage/toy';
import CoilLink from './CoilLink.vue';
import SpringButton from './SpringButton.vue';

const props = defineProps<{ project: Project }>();
const { t, pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
const button = useTemplateRef<HTMLButtonElement>('button');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
/** The toy can change the light of its card. */
const lit = ref(false);
const coils = { blue: '#fff05e', yellow: '#ff5ed6', pink: '#fff05e', paper: '#ff5ed6', green: '#ff5ed6', night: '#ffb347' };
const first = { blue: 'ink', yellow: 'ink', pink: 'ink', paper: 'ink', green: 'ink', night: 'yellow' } as const;
let toy: Toy | undefined;
let remove: (() => void) | undefined;
let watch: IntersectionObserver | undefined;

onMounted(() => {
	watch = new IntersectionObserver(async ([entry]) => {
		if (!entry!.isIntersecting) {
			return;
		}
		watch?.disconnect();
		const [{ Toy: Make }, { workshop }, parts, stand] = await Promise.all([import('../stage/toy'), import('../stage/workshop'), model(props.project.toy), model('stand')]);
		const shop = workshop();
		if (!shop || !canvas.value || !button.value) {
			return;
		}
		toy = new Make({
			canvas: canvas.value,
			button: button.value,
			name: props.project.toy,
			parts,
			stand,
			coil: coils[props.project.color],
			notify: (on) => {
				lit.value = on;
			},
		});
		remove = shop.add(toy);
	}, { rootMargin: '1200px' });
	watch.observe(root.value!);
});
onBeforeUnmount(() => {
	watch?.disconnect();
	remove?.();
	toy?.dispose();
});
defineExpose({ root });
</script>

<template>
	<article ref="root" class="card" :class="[`is-${project.color}`, `has-${project.toy}`, { 'is-lit': lit }]">
		<button ref="button" type="button" class="card__toy" :aria-label="pick(project.play)"><canvas ref="canvas" aria-hidden="true" /></button>
		<div class="card__text">
			<h3 :style="{ '--longest': Math.max(4, ...project.name.split(' ').map(w => w.length)) }">{{ project.name }}</h3>
			<p>{{ pick(project.text) }}</p>
			<div class="card__links">
				<SpringButton v-if="project.links[0]" :href="project.links[0].href" :color="lit && project.toy === 'lynx' ? 'yellow' : first[project.color]">{{ pick(project.links[0].label) }}</SpringButton>
				<CoilLink v-for="link in project.links.slice(1)" :key="link.href" :href="link.href">{{ pick(link.label) }}</CoilLink>
				<span v-if="project.webya" class="card__with">{{ t.projects.withWebya }}</span>
			</div>
		</div>
	</article>
</template>
