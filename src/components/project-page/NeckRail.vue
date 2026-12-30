<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { coilPath } from '../../lib/coil';
import { HEAD } from '../../lib/mark';
import { isCalm } from '../../motion/calm';
import { onFrame } from '../../motion/frame';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';

const root = useTemplateRef<HTMLElement>('root');
const long = new Spring(0, { stiffness: 110, damping: 12, own: true });
const swing = new Spring(0, { stiffness: 85, damping: 5 });
const coil = coilPath(12);
let box: HTMLElement | null = null;
let stop: (() => void) | undefined;

function read() {
	const el = box ?? document.documentElement;
	const most = el.scrollHeight - el.clientHeight;
	long.target = most > 40
		? Math.min(1, Math.max(0, el.scrollTop / most))
		: 0;
	if (isCalm()) {
		long.jump(long.target);
		swing.jump(0);
		write();
	} else {
		stop ??= onFrame(step);
	}
}
function step(dt: number) {
	const before = long.value;
	long.step(dt);
	swing.velocity += (long.value - before) * 900 * (Math.random() < 0.5
		? 0.9
		: 1);
	swing.step(dt);
	write();
	if (long.resting && Math.abs(swing.velocity) < 0.2 && Math.abs(swing.value) < 0.05) {
		stop?.();
		stop = undefined;
	}
}
function write() {
	root.value?.style.setProperty('--read', Math.max(0, long.value).toFixed(4));
	root.value?.style.setProperty(
		'--swing',
		`${Math.max(-26, Math.min(26, swing.value)).toFixed(2)}deg`,
	);
}
function rise() {
	sound.boing(0.6, 200);
	(box ?? window).scrollTo({
		top: 0,
		behavior: isCalm() ? 'instant' : 'smooth',
	});
}

onMounted(() => {
	box = root.value!.closest<HTMLElement>('.page.is-sheet');
	(box ?? window).addEventListener('scroll', read, { passive: true });
	read();
});
onBeforeUnmount(() => {
	(box ?? window).removeEventListener('scroll', read);
	stop?.();
});
</script>

<template>
	<!-- eslint-disable vue/no-v-html -->
	<div
		ref="root"
		class="neck"
		aria-hidden="true"
	>
		<div class="neck__track">
			<svg
				class="neck__coil"
				viewBox="0 0 40 100"
				preserveAspectRatio="none"
			>
				<path
					class="is-edge"
					:d="coil"
					vector-effect="non-scaling-stroke"
				/>
				<path
					:d="coil"
					vector-effect="non-scaling-stroke"
				/>
			</svg>
			<button
				type="button"
				class="neck__head"
				tabindex="-1"
				@click="rise"
			>
				<svg
					viewBox="2 0 28 28"
					v-html="HEAD"
				/>
			</button>
		</div>
	</div>
</template>
