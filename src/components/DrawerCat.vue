<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { useText } from '../i18n';
import { model } from '../lib/models';
import { say } from '../lib/say';
import { secrets } from '../lib/secrets';
import type { Nap } from '../stage/nap';

/** The calico, who sleeps in the last drawer. */
const props = defineProps<{ open: boolean }>();
const { t } = useText();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const button = useTemplateRef<HTMLButtonElement>('button');
let nap: Nap | undefined;
let remove: (() => void) | undefined;
let sight: IntersectionObserver | undefined;

async function wake() {
	const [{ Nap: Make }, { workshop }, body, head] = await Promise.all([import('../stage/nap'), import('../stage/workshop'), model('curl'), model('calico')]);
	const shop = workshop();
	if (!shop || !canvas.value || nap) {
		return;
	}
	nap = new Make(canvas.value, body, head);
	remove = shop.add(nap);
}

function pet() {
	nap?.pet();
	if (!secrets.pet('calico') && !secrets.found.value.includes('cats')) {
		say(t.value.bubbles.calico);
	}
}

/* Sculpted when the chest gets close, so she is already there when the drawer opens */
onMounted(() => {
	sight = new IntersectionObserver(([entry]) => {
		if (entry!.isIntersecting) {
			sight?.disconnect();
			void wake();
		}
	}, { rootMargin: '900px' });
	sight.observe(button.value!.closest('.chest')!);
});
watch(() => props.open, open => open && nap?.stir());
onBeforeUnmount(() => {
	sight?.disconnect();
	remove?.();
	nap?.dispose();
});
</script>

<template>
	<button ref="button" type="button" class="nap" :aria-label="t.projects.cat" @click="pet"><canvas ref="canvas" aria-hidden="true" /></button>
</template>
