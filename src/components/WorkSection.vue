<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { type Job, jobs } from '../data/work';
import { useText } from '../i18n';
import { stage } from '../lib/say';
import { onFrame } from '../motion/frame';
import CampBlock from './CampBlock.vue';
import TiltTitle from './TiltTitle.vue';

/** A staircase: today is at the top, and a spring goes down it as you read. */
const { t, lang, pick } = useText();
const stairs = useTemplateRef<HTMLElement>('stairs');

const month = computed(() => {
	const f = new Intl.DateTimeFormat(lang.value === 'es' ? 'es-ES' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
	return (date: string) => (date.length > 4 ? f.format(new Date(`${date}-01`)).replace('.', '') : date);
});
const when = (job: Job) => [month.value(job.from), job.to ? month.value(job.to) : t.value.work.now] as const;

/** The spring is painted by the stage; this is the button that goes with it. */
const push = useTemplateRef<HTMLButtonElement>('push');
let watcher: IntersectionObserver | undefined;
let stop: (() => void) | undefined;
function follow() {
	if (push.value && stage.value) {
		const { x, y, r } = stage.value.slinky;
		const home = stairs.value!.getBoundingClientRect();
		const size = Math.max(46, r * 3);
		push.value.style.width = push.value.style.height = `${size}px`;
		push.value.style.transform = `translate(${x - home.left - scrollX - size / 2}px, ${y - home.top - scrollY - size / 2}px)`;
	}
}
onMounted(() => {
	watcher = new IntersectionObserver(([entry]) => {
		stop?.();
		stop = entry!.isIntersecting ? onFrame(follow) : undefined;
	});
	watcher.observe(stairs.value!);
});
onBeforeUnmount(() => {
	watcher?.disconnect();
	stop?.();
});
defineExpose({ stairs });
</script>

<template>
	<section id="experiencia" class="work">
		<div class="wrap">
			<TiltTitle class="title" :text="t.work.title" />
			<p class="lead">{{ t.work.text }}</p>
			<div ref="stairs" class="stairs" :style="{ '--steps': jobs.length }">
				<ol role="list">
					<li v-for="(job, i) in jobs" :key="job.id" class="step" :class="`is-${job.color}`" :style="{ '--i': i }">
						<div class="step__head">
							<h3>{{ pick(job.name) }}</h3>
							<p class="step__role">{{ pick(job.role) }}</p>
							<p class="step__when"><time :datetime="job.from">{{ when(job)[0] }}</time> – <time v-if="job.to" :datetime="job.to">{{ when(job)[1] }}</time><template v-else>{{ when(job)[1] }}</template></p>
						</div>
						<div class="step__body">
							<p>{{ pick(job.text) }}</p>
							<p v-for="side in job.meanwhile" :key="side.name" class="step__side"><b>{{ t.work.meanwhile }}, {{ side.name }}</b> ({{ side.years }}): {{ pick(side.text) }}</p>
							<p class="step__with">{{ job.with }}</p>
						</div>
					</li>
				</ol>
				<button v-if="stage" ref="push" type="button" class="stairs__push" :aria-label="t.work.slinky" @click="stage.pushSlinky()" />
			</div>
			<CampBlock />
		</div>
	</section>
</template>
