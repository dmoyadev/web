<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import type { Star, Text } from '../../data/projects';
import { useText } from '../../i18n';
import CoilLink from '../ui/CoilLink.vue';
import ProjectLink from './ProjectLink.vue';
import ToyButton from './ToyButton.vue';

/** `label` and `sides` are for the main project, `small` for the ones in columns. */
withDefaults(
	defineProps<{
		project: Star;
		label?: string;
		sides?: { title: Text; items: Text[] }[];
		small?: boolean;
	}>(),
	{ label: undefined, sides: undefined },
);
const { t, pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
const lit = ref(false);
const coils = {
	blue: '#fff05e',
	yellow: '#ff5ed6',
	pink: '#fff05e',
	paper: '#ff5ed6',
	green: '#ff5ed6',
};
const longestWord = (name: string) => Math.max(4, ...name.split(' ').map((word) => word.length));
defineExpose({ root });
</script>

<template>
	<article
		ref="root"
		class="card"
		data-grows
		:class="[
			`is-${project.color}`,
			`has-${project.toy}`,
			{
				'is-lit': lit,
				'is-main': sides,
				'is-small': small,
			},
		]"
	>
		<ToyButton
			class="card__toy"
			:piece="project"
			:coil="coils[project.color]"
			@lit="lit = $event"
		/>
		<div class="card__text">
			<p
				v-if="label"
				class="card__label"
			>
				{{ label }}
			</p>
			<component
				:is="small ? 'h4' : 'h3'"
				class="card__name"
				:style="{ '--longest': longestWord(pick(project.name)) }"
			>
				{{ pick(project.name) }}
			</component>
			<p class="card__what">
				{{ pick(project.text) }}
			</p>
			<div
				v-if="sides"
				class="sides"
			>
				<div
					v-for="side in sides"
					:key="side.title.en"
				>
					<h4>
						{{ pick(side.title) }}
					</h4>
					<ul role="list">
						<li
							v-for="item in side.items"
							:key="item.en"
						>
							{{ pick(item) }}
						</li>
					</ul>
				</div>
			</div>
			<div class="card__links">
				<ProjectLink
					:project="project"
					:color="lit && project.toy === 'lynx' ? 'yellow' : 'ink'"
				/>
				<CoilLink
					v-if="project.webya"
					class="card__with"
					href="https://webya.es"
				>
					{{ t.projects.withWebya }}
				</CoilLink>
			</div>
		</div>
	</article>
</template>
