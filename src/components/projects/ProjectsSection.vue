<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { featured, main, shots } from '../../data/projects';
import { useText } from '../../i18n';
import { isCalm } from '../../motion/calm';
import TiltTitle from '../ui/TiltTitle.vue';
import ChestOfDrawers from './ChestOfDrawers.vue';
import ProjectCard from './ProjectCard.vue';
import TwinCard from './TwinCard.vue';

const { t } = useText();
const first = useTemplateRef<InstanceType<typeof ProjectCard>>('first');
const cards =
	useTemplateRef<(InstanceType<typeof ProjectCard> | InstanceType<typeof TwinCard>)[]>('cards');
let nodes: HTMLElement[] = [];
let resize: ResizeObserver | undefined;

/** Cards taller than the screen stick lower, so their links stay reachable. */
function measure() {
	const [most, step] = innerWidth < 760 ? [70, 3] : [84, 6];
	const tops = nodes.map((el, i) => Math.min(most, innerHeight - el.offsetHeight - 14) + i * step);
	for (const [i, el] of nodes.entries()) {
		el.style.setProperty('--top', `${tops[i]}px`);
	}
	requestAnimationFrame(pile);
}

function pile() {
	if (isCalm()) {
		return;
	}
	for (const [i, el] of nodes.entries()) {
		const next = nodes[i + 1];
		if (!next) {
			continue;
		}
		const rect = el.getBoundingClientRect();
		if (rect.bottom < -200 || rect.top > innerHeight) {
			continue;
		}
		const covered = Math.max(
			0,
			Math.min(1, 1 - (next.getBoundingClientRect().top - rect.top) / el.offsetHeight),
		);
		el.style.setProperty('--covered', covered.toFixed(3));
	}
}

/** Tabbing backwards can focus a card that is under the next one. */
function uncover(index: number) {
	const el = nodes[index];
	const next = nodes[index + 1];
	if (
		!el ||
		!next ||
		next.getBoundingClientRect().top - el.getBoundingClientRect().top > el.offsetHeight * 0.96
	) {
		return;
	}
	const list = el.parentElement!;
	const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
	const before = nodes.slice(0, index).reduce((sum, node) => sum + node.offsetHeight + gap, 0);
	scrollTo({
		top:
			list.getBoundingClientRect().top +
			scrollY +
			before -
			Number.parseFloat(getComputedStyle(el).top),
		behavior: 'instant',
	});
}

onMounted(() => {
	nodes = [
		first.value,
		...(cards.value ?? []),
	]
		.map((card) => card?.root)
		.filter((el) => el instanceof HTMLElement);
	resize = new ResizeObserver(measure);
	for (const el of nodes) {
		resize.observe(el);
	}
	addEventListener('scroll', pile, { passive: true });
	addEventListener('resize', measure);
});
onBeforeUnmount(() => {
	resize?.disconnect();
	removeEventListener('scroll', pile);
	removeEventListener('resize', measure);
});
</script>

<template>
	<section
		id="proyectos"
		class="projects"
	>
		<div class="wrap">
			<TiltTitle
				class="title"
				:text="t.projects.title"
			/>
			<p class="lead">
				{{ t.projects.text }}
			</p>
			<div class="cards">
				<ProjectCard
					ref="first"
					:project="main"
					:sides="main.sides"
					:label="t.projects.main"
					@focusin="uncover(0)"
				/>
				<template
					v-for="(project, i) in featured"
					:key="project.id"
				>
					<TwinCard
						v-if="'twins' in project"
						ref="cards"
						:project="project"
						@focusin="uncover(i + 1)"
					/>
					<ProjectCard
						v-else
						ref="cards"
						:project="project"
						@focusin="uncover(i + 1)"
					/>
				</template>
			</div>
			<div class="shots">
				<div class="shots__say">
					<h3>
						{{ t.projects.shots }}
					</h3>
					<p>
						{{ t.projects.shotsText }}
					</p>
				</div>
				<div class="shots__list">
					<ProjectCard
						v-for="project in shots"
						:key="project.id"
						:project="project"
						small
					/>
				</div>
			</div>
			<ChestOfDrawers />
		</div>
	</section>
</template>
