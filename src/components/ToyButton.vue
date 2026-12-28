<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import type { Piece } from '../data/projects';
import { useText } from '../i18n';
import { model } from '../lib/models';
import type { Toy } from '../stage/toy';

/** A toy on its spring. It is sculpted when it is about to come into view. */
const props = defineProps<{ piece: Piece; coil: string }>();
const emit = defineEmits<{ lit: [boolean] }>();
const { pick } = useText();
const button = useTemplateRef<HTMLButtonElement>('button');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
let toy: Toy | undefined;
let remove: (() => void) | undefined;
let watch: IntersectionObserver | undefined;

onMounted(() => {
	watch = new IntersectionObserver(async ([entry]) => {
		if (!entry!.isIntersecting) {
			return;
		}
		watch?.disconnect();
		const [{ Toy: Make }, { workshop }, parts, stand] = await Promise.all([import('../stage/toy'), import('../stage/workshop'), model(props.piece.toy), model('stand'), document.fonts?.load('400 60px "Tilt Warp"').catch(() => null)]);
		const shop = workshop();
		if (!shop || !canvas.value || !button.value) {
			return;
		}
		toy = new Make({ canvas: canvas.value, button: button.value, name: props.piece.toy, parts, stand, coil: props.coil, notify: on => emit('lit', on) });
		remove = shop.add(toy);
	}, { rootMargin: '1200px' });
	watch.observe(button.value!);
});
onBeforeUnmount(() => {
	watch?.disconnect();
	remove?.();
	toy?.dispose();
});
</script>

<template>
	<button ref="button" type="button" class="toy" :aria-label="pick(piece.play)"><canvas ref="canvas" aria-hidden="true" /></button>
</template>
