<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { drawer, featured } from '../data/projects';
import { useText } from '../i18n';
import { isCalm } from '../motion/calm';
import { sound } from '../sound';
import CoilLink from './CoilLink.vue';
import ProjectCard from './ProjectCard.vue';
import TiltTitle from './TiltTitle.vue';

const { t, pick } = useText();
const cards = useTemplateRef<InstanceType<typeof ProjectCard>[]>('cards');
const open = ref(false);
let nodes: HTMLElement[] = [];
let resize: ResizeObserver | undefined;

/** Cards pile up at the top. If one is taller than the screen, it stops lower so its links can still be reached. */
function measure() {
	for (const [i, el] of nodes.entries()) {
		const top = Math.min(innerWidth < 760 ? 70 : 84, innerHeight - el.offsetHeight - 14);
		el.style.setProperty('--top', `${top + i * (innerWidth < 760 ? 3 : 6)}px`);
	}
	pile();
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
		const a = el.getBoundingClientRect();
		if (a.bottom < -200 || a.top > innerHeight) {
			continue;
		}
		const covered = Math.max(0, Math.min(1, 1 - (next.getBoundingClientRect().top - a.top) / el.offsetHeight));
		el.style.setProperty('--covered', covered.toFixed(3));
	}
}

/** Going back with the keyboard, the focus can land on a card that is under the next one: pull it out. */
function uncover(index: number) {
	const el = nodes[index];
	const next = nodes[index + 1];
	if (!el || !next || next.getBoundingClientRect().top - el.getBoundingClientRect().top > el.offsetHeight * 0.96) {
		return;
	}
	const list = el.parentElement!;
	const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
	const before = nodes.slice(0, index).reduce((sum, n) => sum + n.offsetHeight + gap, 0);
	scrollTo({ top: list.getBoundingClientRect().top + scrollY + before - Number.parseFloat(getComputedStyle(el).top), behavior: 'instant' });
}

function toggle() {
	open.value = !open.value;
	if (open.value) {
		sound.thud();
		sound.boing(0.3, 150);
	} else {
		sound.thud();
	}
}

onMounted(() => {
	nodes = (cards.value ?? []).map(c => c.root!).filter(Boolean);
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
	<section id="proyectos" class="projects">
		<div class="wrap">
			<TiltTitle class="title" :text="t.projects.title" />
			<p class="lead">{{ t.projects.text }}</p>
			<div class="cards">
				<ProjectCard v-for="(project, i) in featured" :key="project.id" ref="cards" :project="project" @focusin="uncover(i)" />
			</div>
			<div class="drawer" :class="{ 'is-open': open }">
				<div id="cajon" class="drawer__inside" :inert="!open">
					<div class="drawer__clip">
						<ul class="drawer__list" role="list">
							<li v-for="(item, i) in drawer" :key="item.name" :style="{ '--i': i }">
								<h4><a v-if="item.href" :href="item.href" target="_blank" rel="noopener" @pointerenter="$event.pointerType === 'mouse' && sound.hover(i % 9)">{{ item.name }}<span class="visually-hidden">{{ t.meta.newTab }}</span></a><template v-else>{{ item.name }}</template></h4>
								<span class="drawer__year">{{ item.year }}</span>
								<p>{{ pick(item.text) }}</p>
							</li>
						</ul>
						<p class="drawer__all"><CoilLink href="https://github.com/dmoyadev?tab=repositories">{{ t.projects.all }}</CoilLink></p>
					</div>
				</div>
				<div class="drawer__front">
					<div><h3>{{ t.projects.drawer }}</h3><p>{{ t.projects.drawerText }}</p></div>
					<button type="button" class="drawer__knob" :aria-expanded="open" aria-controls="cajon" @click="toggle"><span class="visually-hidden">{{ open ? t.projects.close : t.projects.open }}</span><i aria-hidden="true" /></button>
				</div>
			</div>
		</div>
	</section>
</template>
