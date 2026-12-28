<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import type { Project, Text } from '../data/projects';
import { useText } from '../i18n';
import CoilLink from './CoilLink.vue';
import SpringButton from './SpringButton.vue';
import ToyButton from './ToyButton.vue';

/** `label` and `sides` are for the main project, and `small` for the ones that go in columns. */
withDefaults(defineProps<{ project: Project; label?: string; sides?: { title: Text; items: Text[] }[]; small?: boolean }>(), { label: undefined, sides: undefined });
const { t, pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
/** The toy can change the light of its card. */
const lit = ref(false);
const coils = { blue: '#fff05e', yellow: '#ff5ed6', pink: '#fff05e', paper: '#ff5ed6', green: '#ff5ed6' };
defineExpose({ root });
</script>

<template>
	<article ref="root" class="card" :class="[`is-${project.color}`, `has-${project.toy}`, { 'is-lit': lit, 'is-main': sides, 'is-small': small }]">
		<ToyButton class="card__toy" :piece="project" :coil="coils[project.color]" @lit="lit = $event" />
		<div class="card__text">
			<p v-if="label" class="card__label">{{ label }}</p>
			<component :is="small ? 'h4' : 'h3'" class="card__name" :style="{ '--longest': Math.max(4, ...project.name.split(' ').map(w => w.length)) }">{{ project.name }}</component>
			<p class="card__what">{{ pick(project.text) }}</p>
			<div v-if="sides" class="sides">
				<div v-for="side in sides" :key="side.title.en">
					<h4>{{ pick(side.title) }}</h4>
					<ul role="list"><li v-for="item in side.items" :key="item.en">{{ pick(item) }}</li></ul>
				</div>
			</div>
			<div class="card__links">
				<SpringButton v-if="project.links[0]" :href="project.links[0].href" :color="lit && project.toy === 'lynx' ? 'yellow' : 'ink'">{{ pick(project.links[0].label) }}</SpringButton>
				<CoilLink v-for="link in project.links.slice(1)" :key="link.href" :href="link.href">{{ pick(link.label) }}</CoilLink>
				<span v-if="project.webya" class="card__with">{{ t.projects.withWebya }}</span>
			</div>
		</div>
	</article>
</template>
