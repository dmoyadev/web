<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { picture, type ShotName, shots } from '../../data/shots';
import { useText } from '../../i18n';
import { isCalm } from '../../motion/calm';
import { sound } from '../../sound';

const { t, pick } = useText();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const name = ref<ShotName>();
const file = computed(() => name.value && picture(name.value));
let down = { x: 0, y: 0 };

async function open(next: ShotName) {
	name.value = next;
	await nextTick();
	dialog.value!.showModal();
	sound.swish();
	if (!isCalm()) {
		dialog.value!.animate(
			[
				{ transform: 'scale(.86)', opacity: 0 },
				{ transform: 'none', opacity: 1 },
			],
			{
				duration: 420,
				easing:
					getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out',
			},
		);
	}
}

function close() {
	if (dialog.value?.open) {
		sound.pop(1);
		dialog.value.close();
	}
}

/** Closes on click, but not at the end of a drag. */
function click(event: MouseEvent) {
	if (Math.hypot(event.clientX - down.x, event.clientY - down.y) < 8 || !event.detail) {
		close();
	}
}
defineExpose({ open });
</script>

<template>
	<dialog
		ref="dialog"
		class="zoom"
		:aria-label="name && pick(shots[name].alt)"
		@click="click"
		@pointerdown="down = { x: $event.clientX, y: $event.clientY }"
		@close="name = undefined"
	>
		<div
			v-if="name && file"
			class="zoom__room"
			:class="`is-${shots[name].kind}`"
		>
			<img
				:src="file.src"
				:width="file.width"
				:height="file.height"
				:alt="pick(shots[name].alt)"
			>
		</div>
		<button
			type="button"
			class="zoom__close"
			:aria-label="t.page.shut"
			@click.stop="close"
		>
			<svg
				viewBox="0 0 24 24"
				aria-hidden="true"
			>
				<path d="M5 5l14 14M19 5 5 19" />
			</svg>
		</button>
	</dialog>
</template>
