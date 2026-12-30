<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { type Lang, useText } from '../../i18n';
import { sight } from '../../lib/loading/sight';
import { sound } from '../../sound';
import LogoMark from '../ui/LogoMark.vue';
import LangSwitch from './LangSwitch.vue';
import LynxSwitch from './LynxSwitch.vue';
import NeckMenu from './NeckMenu.vue';
import SoundKnob from './SoundKnob.vue';

const emit = defineEmits<{ language: [Lang] }>();
const { t } = useText();
const active = ref('');
const places = [
	['about', 'quien-soy'],
	['projects', 'proyectos'],
	['work', 'experiencia'],
	['talks', 'charlas'],
	['contact', 'contacto'],
] as const;
const sections = computed(() => places.map(([key, id]) => [t.value.header[key], id] as const));

onMounted(() => {
	const watch = sight((entries) => {
		for (const entry of entries) {
			if (entry.isIntersecting) {
				active.value = entry.target.id;
			} else if (active.value === entry.target.id) {
				active.value = '';
			}
		}
	}, '-45% 0px -50% 0px');
	for (const [, id] of places) {
		const el = document.getElementById(id);
		if (el) {
			watch.observe(el);
		}
	}
});
</script>

<template>
	<header class="top">
		<a
			class="top__logo pill"
			href="#inicio"
			:aria-label="t.header.home"
			@pointerdown="sound.press()"
			@pointerup="sound.release()"
		>
			<LogoMark />
			<span>
				dmoyadev
			</span>
		</a>
		<NeckMenu
			:sections="[[t.header.top, 'inicio'], ...sections]"
			:active="active"
		/>
		<nav
			class="top__nav pill"
			:aria-label="t.header.nav"
		>
			<a
				v-for="[label, id] in sections"
				:key="id"
				:href="`#${id}`"
				:aria-current="active === id ? 'location' : undefined"
				@pointerenter="$event.pointerType === 'mouse' && sound.hover(6)"
				@pointerdown="sound.press()"
				@pointerup="sound.release()"
			>
				{{ label }}
			</a>
		</nav>
		<div class="top__tools">
			<LynxSwitch />
			<LangSwitch @language="emit('language', $event)" />
			<SoundKnob />
		</div>
	</header>
</template>
