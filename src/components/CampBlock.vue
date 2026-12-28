<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { useText } from '../i18n';
import { model } from '../lib/models';
import type { Camp } from '../stage/camp';
import SpringButton from './SpringButton.vue';

/** Fifteen years of scouts, by the fire. */
const { t } = useText();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const root = useTemplateRef<HTMLElement>('root');
let camp: Camp | undefined;
let remove: (() => void) | undefined;
let watcher: IntersectionObserver | undefined;

onMounted(() => {
	watcher = new IntersectionObserver(async ([entry]) => {
		if (!entry!.isIntersecting) {
			return;
		}
		watcher?.disconnect();
		const [{ Camp: Make }, { workshop }, camping, scarf, lis] = await Promise.all([import('../stage/camp'), import('../stage/workshop'), model('camp'), model('scarf'), model('lis')]);
		const shop = workshop();
		if (!shop || !canvas.value) {
			return;
		}
		camp = new Make(canvas.value, camping, scarf, lis);
		remove = shop.add(camp);
	}, { rootMargin: '900px' });
	watcher.observe(root.value!);
});
onBeforeUnmount(() => {
	watcher?.disconnect();
	remove?.();
	camp?.dispose();
});
</script>

<template>
	<div id="scouts" ref="root" class="camp">
		<canvas ref="canvas" class="camp__view" aria-hidden="true" @click="camp?.stoke()" />
		<div class="camp__say">
			<h3>{{ t.camp.title }}</h3>
			<p>{{ t.camp.text }}</p>
			<p>{{ t.camp.rule }}</p>
			<SpringButton color="yellow" class="camp__button" @click="camp?.stoke()">{{ t.camp.fire }}</SpringButton>
		</div>
	</div>
</template>
