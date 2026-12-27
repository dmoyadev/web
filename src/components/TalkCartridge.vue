<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import type { Talk } from '../data/talks';
import { useText } from '../i18n';
import { model } from '../lib/models';
import { secrets } from '../lib/secrets';
import type { Cartridge } from '../stage/cartridge';
import CoilLink from './CoilLink.vue';

const props = defineProps<{ talk: Talk }>();
const { t, lang, pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
const button = useTemplateRef<HTMLButtonElement>('button');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const tints = { yellow: '#fff05e', pink: '#ff5ed6', green: '#7bff5e', blue: '#5ebaff' };
let cartridge: Cartridge | undefined;
let remove: (() => void) | undefined;
let watch: IntersectionObserver | undefined;

const date = computed(() => new Intl.DateTimeFormat(lang.value === 'es' ? 'es-ES' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(props.talk.date)));

function blow() {
	cartridge?.blow();
	secrets.find('blow');
}

onMounted(() => {
	watch = new IntersectionObserver(async ([entry]) => {
		if (!entry!.isIntersecting) {
			return;
		}
		watch?.disconnect();
		const [{ Cartridge: Make }, { workshop }, meshes] = await Promise.all([import('../stage/cartridge'), import('../stage/workshop'), model('cartridge'), document.fonts?.load('400 60px "Tilt Warp"').catch(() => null), document.fonts?.load('700 38px "Recursive"').catch(() => null)]);
		const shop = workshop();
		if (!shop || !canvas.value || !button.value) {
			return;
		}
		cartridge = new Make(canvas.value, button.value, meshes, props.talk.label, tints[props.talk.color], props.talk.date.slice(0, 4));
		remove = shop.add(cartridge);
	}, { rootMargin: '700px' });
	watch.observe(root.value!);
});
onBeforeUnmount(() => {
	watch?.disconnect();
	remove?.();
	cartridge?.dispose();
});
</script>

<template>
	<li ref="root" class="cartridge">
		<button ref="button" type="button" class="cartridge__view" :aria-label="`${t.talks.blow}: ${talk.title}`" @click="blow"><canvas ref="canvas" aria-hidden="true" /><span class="cartridge__blow" aria-hidden="true">{{ t.talks.blow }}</span></button>
		<h3 lang="es">{{ talk.title }}</h3>
		<p class="cartridge__date"><time :datetime="talk.date">{{ date }}</time></p>
		<p>{{ pick(talk.text) }}</p>
		<p class="cartridge__links">
			<CoilLink v-if="talk.slides" :href="talk.slides">{{ t.talks.slides }}</CoilLink>
			<CoilLink :href="talk.pdf">{{ talk.slides ? t.talks.pdf : `${t.talks.slides} (${t.talks.pdf})` }}</CoilLink>
		</p>
	</li>
</template>
