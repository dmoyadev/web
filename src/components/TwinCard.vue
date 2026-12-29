<script setup lang="ts">
import { useTemplateRef } from 'vue';
import type { Twins } from '../data/projects';
import { useText } from '../i18n';
import ProjectLink from './ProjectLink.vue';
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
			<section v-for="(twin, i) in project.twins" :key="twin.id" class="twin" data-grows>
				<ToyButton class="twin__toy" :piece="twin" :coil="coils[i]!" />
				<div class="twin__text">
					<h4><span v-for="(word, w) in pick(twin.name).split(/(?<=-)/)" :key="w">{{ word }}</span></h4>
					<p>{{ pick(twin.text) }}</p>
					<div class="card__links"><ProjectLink :project="twin" small /></div>
				</div>
			</section>
			<span class="twins__rings" aria-hidden="true" />
		</div>
	</article>
</template>
