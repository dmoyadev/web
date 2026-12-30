<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import type { Piece } from '../../data/projects';
import { useText } from '../../i18n';
import { model } from '../../lib/loading/models';
import { whenNear } from '../../lib/loading/wake';
import type { Toy } from '../../stage/scenes/toy';

/** The model is built when it's about to come into view. */
const props = defineProps<{ piece: Piece; coil: string }>();
const emit = defineEmits<{ lit: [boolean] }>();
const { pick } = useText();
const button = useTemplateRef<HTMLButtonElement>('button');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
let toy: Toy | undefined;
let remove: (() => void) | undefined;
let ignore: (() => void) | undefined;

onMounted(() => {
	ignore = whenNear(button.value!, 1200, async () => {
		const [
			{ Toy: Make },
			{ workshop },
			parts,
			stand,
		] = await Promise.all([
			import('../../stage/scenes/toy'),
			import('../../stage/workshop'),
			model(props.piece.toy),
			model('stand'),
			document.fonts?.load('400 60px "Tilt Warp"').catch(() => null),
		]);
		const shop = workshop();
		if (!shop || !canvas.value || !button.value) {
			return;
		}
		toy = new Make({
			canvas: canvas.value,
			button: button.value,
			name: props.piece.toy,
			parts,
			stand,
			coil: props.coil,
			notify: (on) => emit('lit', on),
		});
		remove = shop.add(toy);
	});
});
onBeforeUnmount(() => {
	ignore?.();
	remove?.();
	toy?.dispose();
});
</script>

<template>
	<button
		ref="button"
		type="button"
		class="toy"
		:aria-label="pick(piece.play)"
	>
		<canvas
			ref="canvas"
			aria-hidden="true"
		/>
	</button>
</template>
