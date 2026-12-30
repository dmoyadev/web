<script setup lang="ts">
import { type Lang, useText } from '../../i18n';
import { sound } from '../../sound';

const props = defineProps<{
	/** This page in each language. Defaults to the home page. */ to?: Record<Lang, string>;
}>();
const emit = defineEmits<{ language: [Lang] }>();
const { t, lang } = useText();
const names = { es: 'Español', en: 'English' };
const href = (to: Lang) =>
	props.to?.[to] ?? (to === lang.value
		? './'
		: { es: '../', en: './en/' }[to]);

function change(to: Lang, event: MouseEvent) {
	if (event.metaKey || event.ctrlKey) {
		return;
	}
	event.preventDefault();
	if (to !== lang.value) {
		sound.boing(0.3, 260);
		emit('language', to);
	}
}
</script>

<template>
	<div
		class="lang pill"
		role="group"
		:aria-label="t.header.language"
		:class="`is-${lang}`"
	>
		<span
			class="lang__thumb"
			aria-hidden="true"
		/>
		<a
			v-for="(name, code) in names"
			:key="code"
			:href="href(code)"
			:hreflang="code"
			:lang="code"
			:aria-current="lang === code ? 'true' : undefined"
			@click="change(code, $event)"
		>
			<span aria-hidden="true">
				{{ code.toUpperCase() }}
			</span>
			<span class="visually-hidden">
				{{ name }}
			</span>
		</a>
	</div>
</template>
