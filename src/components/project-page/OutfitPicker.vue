<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import type { Text } from '../../data/projects';
import { picture, type ShotName } from '../../data/shots';
import { useText } from '../../i18n';
import { isCalm } from '../../motion/calm';
import { sound } from '../../sound';
import ShotFrame from './ShotFrame.vue';

const props = defineProps<{ outfits: { name: Text; shot: ShotName }[] }>();
const { t, pick } = useText();
const on = ref(0);
const shown = ref(0);
const mirror = useTemplateRef<HTMLElement>('mirror');

function fetch(i: number) {
	const img = new Image();
	const { src, srcset } = picture(props.outfits[i]!.shot);
	Object.assign(img, { sizes: '360px', srcset, src });
	return img.decode().catch(() => null);
}

async function wear(i: number) {
	if (i === on.value) {
		return;
	}
	const way = i > on.value ? 1 : -1;
	on.value = i;
	sound.page();
	const ready = fetch(i);
	const el = mirror.value!;
	const turn = (deg: number) => `perspective(1200px) rotateY(${deg}deg)`;
	if (!isCalm()) {
		await el.animate([
			{ transform: turn(0) },
			{ transform: turn(88 * way) },
		], {
			duration: 150,
			easing: 'ease-in',
			fill: 'forwards',
		}).finished;
	}
	await ready;
	/* Another one may have been picked while this one loaded */
	shown.value = on.value;
	if (!isCalm()) {
		el.getAnimations().forEach((animation) => animation.cancel());
		el.animate([
			{ transform: turn(-88 * way) },
			{ transform: turn(0) },
		], {
			duration: 640,
			easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out',
		});
	}
}
</script>

<template>
	<div class="outfits">
		<div
			class="outfits__list"
			role="group"
			:aria-label="t.page.outfits"
		>
			<button
				v-for="(outfit, i) in outfits"
				:key="outfit.shot"
				type="button"
				:aria-pressed="on === i"
				@click="wear(i)"
				@pointerenter="fetch(i)"
			>
				{{ pick(outfit.name) }}
			</button>
		</div>
		<div
			ref="mirror"
			class="outfits__mirror"
		>
			<ShotFrame :name="outfits[shown]!.shot" />
		</div>
	</div>
</template>
