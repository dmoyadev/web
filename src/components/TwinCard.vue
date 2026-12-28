<script setup lang="ts">
import { useTemplateRef } from 'vue';
import type { Twins } from '../data/projects';
import { useText } from '../i18n';
import CoilLink from './CoilLink.vue';
import SpringButton from './SpringButton.vue';
import ToyButton from './ToyButton.vue';

/** Two projects in one card, held together by a spiral. */
defineProps<{ project: Twins }>();
const { pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
const coils = ['#ff5ed6', '#5ebaff'];
defineExpose({ root });
</script>

<template>
	<article ref="root" class="card twins" :class="`is-${project.color}`">
		<div class="twins__head">
			<h3 class="card__name" :style="{ '--longest': 11 }">multi-<wbr>extensions</h3>
			<p class="card__what">{{ pick(project.text) }}</p>
		</div>
		<div class="twins__pair">
			<section v-for="(twin, i) in project.twins" :key="twin.name" class="twin">
				<ToyButton class="twin__toy" :piece="twin" :coil="coils[i]!" />
				<div class="twin__text">
					<h4>{{ twin.name }}</h4>
					<p>{{ pick(twin.text) }}</p>
					<div class="card__links">
						<SpringButton small color="ink" :href="twin.links[0]!.href">{{ pick(twin.links[0]!.label) }}</SpringButton>
						<CoilLink v-for="link in twin.links.slice(1)" :key="link.href" :href="link.href">{{ pick(link.label) }}</CoilLink>
					</div>
				</div>
			</section>
			<span class="twins__rings" aria-hidden="true" />
		</div>
	</article>
</template>
