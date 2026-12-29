<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { sight } from '../../lib/sight';
import { Bouncer } from '../../motion/bouncer';

/** Whatever goes inside stands on two springs, or on one. It pops up the first time it is seen, and gives way to the pointer. */
const props = withDefaults(defineProps<{ single?: boolean; /** Already standing when the page appears. */ first?: boolean }>(), {});
const root = useTemplateRef<HTMLElement>('root');
const up = ref(props.first);
let bouncer: Bouncer | undefined;
let watcher: IntersectionObserver | undefined;

function move(e: PointerEvent) {
	if (e.pointerType === 'mouse') {
		const r = root.value!.getBoundingClientRect();
		bouncer?.push(((e.clientX - r.left) / r.width - 0.5) * 2);
	}
}

onMounted(() => {
	const el = root.value!;
	bouncer = new Bouncer(el, Number.parseFloat(getComputedStyle(el).getPropertyValue('--coil-tall')) || 46);
	watcher = sight(([entry]) => {
		if (entry!.isIntersecting) {
			watcher?.disconnect();
			up.value = true;
			if (!props.first) {
				bouncer?.pop();
			}
		}
	}, '0px 0px -12% 0px');
	watcher.observe(el);
});
onBeforeUnmount(() => {
	watcher?.disconnect();
	bouncer?.dispose();
});
defineExpose({ kick: (x = Math.random() - 0.5) => bouncer?.kick(x) });
</script>

<template>
	<div ref="root" class="stand" :class="{ 'is-up': up, 'is-single': single }" @pointermove="move" @pointerleave="bouncer?.push(0)">
		<div class="stand__body" @pointerdown="bouncer?.press()" @pointerup="bouncer?.release()" @pointercancel="bouncer?.release()" @pointerleave="bouncer?.release()"><slot /></div>
		<div class="stand__base" aria-hidden="true">
			<svg v-for="n in single ? 1 : 2" :key="n" viewBox="0 0 60 46" preserveAspectRatio="none"><path class="is-back" d="M52 13C46 20 14 18 8 23M52 29C46 36 14 34 8 39" /><path d="M8 7C14 0 46 6 52 13M8 23c6-7 38-1 44 6M8 39c6-7 38-3 44 4" /></svg>
		</div>
	</div>
</template>
