<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { useText } from '../i18n';
import { model } from '../lib/models';
import { say } from '../lib/say';
import { secrets } from '../lib/secrets';
import { whenNear } from '../lib/wake';
import { isCalm } from '../motion/calm';
import type { Nap } from '../stage/nap';

/** Tokyo, who sleeps in the last drawer. */
const props = defineProps<{ open: boolean }>();
const { t } = useText();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const button = useTemplateRef<HTMLButtonElement>('button');
const sign = useTemplateRef<HTMLElement>('sign');
let nap: Nap | undefined;
let remove: (() => void) | undefined;
let ignore: (() => void) | undefined;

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
	if (!isCalm()) {
		sign.value!.animate([{ rotate: '4deg' }, { rotate: '-7deg' }, { rotate: '10deg' }, { rotate: '1deg' }, { rotate: '4deg' }], { duration: 760, easing: 'ease-in-out' });
	}
	if (!secrets.pet('calico') && !secrets.found.value.includes('cats')) {
		say(t.value.bubbles.calico);
	}
}

/* Sculpted when the chest gets close, so she is already there when the drawer opens */
onMounted(() => {
	ignore = whenNear(button.value!.closest('.chest')!, 900, () => void wake());
});
watch(() => props.open, open => open && nap?.stir());
onBeforeUnmount(() => {
	ignore?.();
	remove?.();
	nap?.dispose();
});
</script>

<template>
	<div class="bed">
		<button ref="button" type="button" class="nap" :aria-label="t.projects.cat" @click="pet"><canvas ref="canvas" aria-hidden="true" /></button>
		<p ref="sign" class="bed__sign"><b>Tokyo</b> {{ t.projects.sign }}</p>
	</div>
</template>
