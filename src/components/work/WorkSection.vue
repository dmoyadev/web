<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import first from '../../assets/cv/cv-1.webp';
import second from '../../assets/cv/cv-2.webp';
import { type Job, jobs } from '../../data/work';
import { useText } from '../../i18n';
import { month } from '../../i18n/format';
import { sight } from '../../lib/loading/sight';
import { stage } from '../../lib/play/say';
import { root } from '../../lib/routing/routes';
import { onFrame } from '../../motion/frame';
import { sound } from '../../sound';
import SpringButton from '../ui/SpringButton.vue';
import TiltTitle from '../ui/TiltTitle.vue';
import CampBlock from './CampBlock.vue';

const { t, lang, pick } = useText();
const stairs = useTemplateRef<HTMLElement>('stairs');

const cv = `${root}cv-dani-moya.pdf`;
const when = (job: Job) =>
	[
		month(lang.value, job.from, true),
		job.to
			? month(lang.value, job.to, true)
			: t.value.work.now,
	] as const;

/** The stage paints the spring, this is only its button. */
const push = useTemplateRef<HTMLButtonElement>('push');
let watcher: IntersectionObserver | undefined;
let stop: (() => void) | undefined;
function follow() {
	if (push.value && stage.value) {
		const { x, y, radius } = stage.value.slinky;
		const home = stairs.value!.getBoundingClientRect();
		const size = Math.max(46, radius * 3);
		push.value.style.width = push.value.style.height = `${size}px`;
		push.value.style.transform = `translate(${x - home.left - scrollX - size / 2}px, ${y - home.top - scrollY - size / 2}px)`;
	}
}
onMounted(() => {
	watcher = sight(([entry]) => {
		stop?.();
		stop = entry!.isIntersecting
			? onFrame(follow)
			: undefined;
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
	<section
		id="experiencia"
		class="work"
	>
		<div class="wrap">
			<TiltTitle
				class="title"
				:text="t.work.title"
			/>
			<p class="lead">
				{{ t.work.text }}
			</p>
			<div
				ref="stairs"
				class="stairs"
				:style="{ '--steps': jobs.length }"
			>
				<ol role="list">
					<li
						v-for="(job, i) in jobs"
						:key="job.id"
						class="step"
						:class="`is-${job.color}`"
						:style="{ '--i': i }"
					>
						<div class="step__head">
							<h3>
								{{ pick(job.name) }}
							</h3>
							<p class="step__role">
								{{ pick(job.role) }}
							</p>
							<p class="step__when">
								<time :datetime="job.from">
									{{ when(job)[0] }}
								</time>
								–
								<time
									v-if="job.to"
									:datetime="job.to"
								>
									{{ when(job)[1] }}
								</time>
								<template v-else>
									{{ when(job)[1] }}
								</template>
							</p>
						</div>
						<div class="step__body">
							<p>
								{{ pick(job.text) }}
							</p>
							<p class="step__with">
								{{ job.with }}
							</p>
						</div>
					</li>
				</ol>
				<button
					v-if="stage"
					ref="push"
					type="button"
					class="stairs__push"
					:aria-label="t.work.slinky"
					@click="stage.pushSlinky()"
				/>
			</div>
			<div class="cv">
				<!-- Same link as the button, so it's only for the mouse -->
				<a
					class="cv__sheets"
					:href="cv"
					target="_blank"
					tabindex="-1"
					aria-hidden="true"
					@pointerenter="$event.pointerType === 'mouse' && sound.page()"
				>
					<span class="cv__sheet">
						<img
							:src="second"
							alt=""
							width="360"
							height="509"
							loading="lazy"
							decoding="async"
						>
					</span>
					<span class="cv__sheet is-front">
						<img
							:src="first"
							alt=""
							width="360"
							height="509"
							loading="lazy"
							decoding="async"
						>
					</span>
					<svg
						class="cv__wire"
						viewBox="0 0 24 223"
						aria-hidden="true"
					>
						<g
							v-for="n in 9"
							:key="n"
							:transform="`translate(0 ${n * 22})`"
						>
							<circle
								cx="19"
								cy="0"
								r="3"
							/>
							<path d="M19 0C9 5 1 0 3-5s12-6 16-2" />
						</g>
					</svg>
				</a>
				<div class="cv__say">
					<p>
						{{ t.work.cvText }}
					</p>
					<SpringButton
						:href="cv"
						color="paper"
					>
						{{ t.work.cv }}
					</SpringButton>
				</div>
			</div>
			<CampBlock />
		</div>
	</section>
</template>
