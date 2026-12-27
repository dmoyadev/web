<script setup lang="ts">
import { type Lang, useText } from '../i18n';
import { sound } from '../sound';

/** Two links, so each language can be opened on its own, that change the page on the spot when they can. */
const emit = defineEmits<{ language: [Lang] }>();
const { t, lang } = useText();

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
		<a :href="lang === 'es' ? './' : '../'" hreflang="es" lang="es" :aria-current="lang === 'es' ? 'true' : undefined" @click="change('es', $event)"><span aria-hidden="true">ES</span><span class="visually-hidden">Español</span></a>
		<a :href="lang === 'en' ? './' : './en/'" hreflang="en" lang="en" :aria-current="lang === 'en' ? 'true' : undefined" @click="change('en', $event)"><span aria-hidden="true">EN</span><span class="visually-hidden">English</span></a>
	</div>
</template>
