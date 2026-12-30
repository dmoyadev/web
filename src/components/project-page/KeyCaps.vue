<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import type { Key } from '../../data/pages';
import { useText } from '../../i18n';
import { sight } from '../../lib/loading/sight';
import { sound } from '../../sound';

/** Keys that work with a click or with the real keyboard while they're on screen. */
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
function type(event: KeyboardEvent) {
	if (seen && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
		const i = props.keys.findIndex(
			(key) => key.cap.length === 1 && key.cap.toLowerCase() === event.key.toLowerCase(),
		);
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
	<ul
		ref="root"
		class="keys"
		:class="{ 'is-grid': keys.length > 6 }"
		role="list"
	>
		<li
			v-for="(key, i) in keys"
			:key="key.cap"
			:class="{ 'is-wide': key.wide }"
		>
			<button
				type="button"
				class="key"
				:class="{ 'is-down': down === i }"
				:aria-label="`${key.cap}: ${pick(key.does)}`"
				@pointerdown="press(i)"
				@pointerup="lift"
				@pointercancel="lift"
				@pointerleave="lift"
				@click="$event.detail || press(i)"
				@keyup="lift"
			>
				<kbd>
					{{ key.cap }}
				</kbd>
			</button>
			<span aria-hidden="true">
				{{ pick(key.does) }}
			</span>
		</li>
	</ul>
</template>
