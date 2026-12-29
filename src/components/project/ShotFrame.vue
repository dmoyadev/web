<script setup lang="ts">
import { computed, inject } from 'vue';
import { picture, shots, type ShotName } from '../../data/shots';
import { useText } from '../../i18n';
import { sound } from '../../sound';
import { ZOOM } from './zoom';
import OnSprings from './OnSprings.vue';

/** A screenshot inside a plastic window, a plastic phone or the side panel of the browser. Click on it to see it bigger. */
const props = withDefaults(defineProps<{ name: ShotName; tint?: string; /** The one at the top of the page: it cannot wait. */ first?: boolean; sizes?: string }>(), { tint: 'ink', sizes: undefined });
const { t, pick } = useText();
const zoom = inject(ZOOM, undefined);
const shot = computed(() => shots[props.name]);
const file = computed(() => picture(props.name));
const wide = computed(() => props.sizes ?? { browser: '(min-width: 1000px) 58vw, 90vw', phone: '320px', panel: '360px' }[shot.value.kind]);
</script>

<template>
	<OnSprings class="shot" :class="[`is-${shot.kind}`, `has-${tint}`]" :single="shot.kind !== 'browser'" :first="first">
		<button type="button" class="shot__frame" @click="zoom?.(name)" @pointerdown="sound.press()" @pointerup="sound.release()">
			<span class="shot__bar" aria-hidden="true"><i /><i /><i /><b v-if="shot.bar">{{ shot.bar }}</b></span>
			<img :src="file.src" :srcset="file.srcset" :sizes="wide" :width="file.width" :height="file.height" :alt="pick(shot.alt)" :loading="first ? 'eager' : 'lazy'" :fetchpriority="first ? 'high' : undefined" decoding="async">
			<span class="visually-hidden">{{ t.page.zoom }}</span>
		</button>
	</OnSprings>
</template>
