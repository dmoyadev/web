<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import type { Key } from '../../data/pages';
import { useText } from '../../i18n';
import { sight } from '../../lib/sight';
import { sound } from '../../sound';

/** Keys on springs. They can be pressed here and, while they are on the screen, on a real keyboard too. */
const props = defineProps<{ keys: Key[] }>();
const { pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
const down = ref(-1);
let watcher: IntersectionObserver | undefined;
let seen = false;

function press(i: number) {
	down.value = i;
	sound.tick(i);
	sound.pluck(i + 2, 0.36);
}
function type(e: KeyboardEvent) {
	if (seen && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
		const i = props.keys.findIndex(k => k.cap.length === 1 && k.cap.toLowerCase() === e.key.toLowerCase());
		if (i >= 0) {
			press(i);
		}
	}
}
const lift = () => {
	down.value = -1;
};

onMounted(() => {
	watcher = sight(([entry]) => {
		seen = entry!.isIntersecting;
	});
	watcher.observe(root.value!);
	addEventListener('keydown', type);
	addEventListener('keyup', lift);
});
onBeforeUnmount(() => {
	watcher?.disconnect();
	removeEventListener('keydown', type);
	removeEventListener('keyup', lift);
});
</script>

<template>
	<ul ref="root" class="keys" :class="{ 'is-grid': keys.length > 6 }" role="list">
		<li v-for="(key, i) in keys" :key="key.cap" :class="{ 'is-wide': key.wide }">
			<button type="button" class="key" :class="{ 'is-down': down === i }" :aria-label="`${key.cap}: ${pick(key.does)}`" @pointerdown="press(i)" @pointerup="lift" @pointercancel="lift" @pointerleave="lift" @click="$event.detail || press(i)" @keyup="lift">
				<kbd>{{ key.cap }}</kbd>
			</button>
			<span aria-hidden="true">{{ pick(key.does) }}</span>
		</li>
	</ul>
</template>
