<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useText } from '../i18n';
import { stage } from '../lib/say';
import { sound } from '../sound';
import CoilLink from './CoilLink.vue';
import SpringButton from './SpringButton.vue';

const { t, lang, fill } = useText();
const section = useTemplateRef<HTMLElement>('section');
const word = useTemplateRef<HTMLElement>('word');
const neck = ref(9600);
const lost = ref('404.html');
let timer: ReturnType<typeof setInterval> | undefined;

const line = computed(() => {
	const n = new Intl.NumberFormat(lang.value === 'es' ? 'es-ES' : 'en-GB', { useGrouping: 'always' } as Intl.NumberFormatOptions);
	const m = new Intl.NumberFormat(lang.value === 'es' ? 'es-ES' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	return fill(t.value.end.neck, { px: n.format(neck.value), m: m.format((neck.value / 96) * 0.0254) });
});

function letGo() {
	if (stage.value) {
		stage.value.letGo();
	} else {
		scrollTo({ top: 0, behavior: 'smooth' });
		sound.whoosh();
	}
}

onMounted(() => {
	/* From wherever the scripts are, because the page can be at / or at /en/ */
	lost.value = import.meta.env.DEV ? '/404.html' : new URL(/* @vite-ignore */ '../404.html', import.meta.url).href;
	timer = setInterval(() => {
		const length = stage.value?.neckLength ?? document.documentElement.scrollHeight - innerHeight;
		if (length > 300) {
			neck.value = length;
		}
	}, 250);
});
onBeforeUnmount(() => clearInterval(timer));
defineExpose({ section, word });
</script>

<template>
	<footer id="contacto" ref="section" class="end">
		<div ref="word" class="end__word" aria-hidden="true"><img class="end__poster" src="../assets/img/ea.webp" width="1200" height="700" alt="" decoding="async" loading="lazy"></div>
		<div class="end__text">
			<div class="end__say">
				<h2>{{ t.end.title }}</h2>
				<p>{{ t.end.what }}</p>
				<p class="end__ask">{{ t.end.text }}</p>
				<div class="buttons">
					<SpringButton href="https://www.linkedin.com/in/dmoyadev/">{{ t.end.linkedin }}</SpringButton>
					<CoilLink href="https://github.com/dmoyadev">{{ t.end.github }}</CoilLink>
					<CoilLink href="https://buymeacoffee.com/dmoyadev">{{ t.end.coffee }}</CoilLink>
				</div>
			</div>
			<div class="end__neck">
				<p>{{ line }}</p>
				<SpringButton color="pink" @click="letGo">{{ t.end.letGo }}</SpringButton>
			</div>
		</div>
		<p class="end__made">{{ t.end.made }} <a :href="lost" @pointerdown="sound.press()" @pointerup="sound.release()">{{ t.end.lost }}</a></p>
	</footer>
</template>
