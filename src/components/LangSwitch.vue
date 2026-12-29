<script setup lang="ts">
import { type Lang, useText } from '../i18n';
import { sound } from '../sound';

/** Two links, so each language can be opened on its own, that change the page on the spot when they can. */
const props = defineProps<{ /** The address of this page in each language. Without them, this is the front page. */ to?: Record<Lang, string> }>();
const emit = defineEmits<{ language: [Lang] }>();
const { t, lang } = useText();
const names = { es: 'Español', en: 'English' };
const href = (to: Lang) => props.to?.[to] ?? (to === lang.value ? './' : { es: '../', en: './en/' }[to]);

function change(to: Lang, e: MouseEvent) {
	if (e.metaKey || e.ctrlKey) {
		return;
	}
	e.preventDefault();
	if (to !== lang.value) {
		sound.boing(0.3, 260);
		emit('language', to);
	}
}
</script>

<template>
	<div class="lang pill" role="group" :aria-label="t.header.language" :class="`is-${lang}`">
		<span class="lang__thumb" aria-hidden="true" />
		<a v-for="(name, code) in names" :key="code" :href="href(code)" :hreflang="code" :lang="code" :aria-current="lang === code ? 'true' : undefined" @click="change(code, $event)"><span aria-hidden="true">{{ code.toUpperCase() }}</span><span class="visually-hidden">{{ name }}</span></a>
	</div>
</template>
