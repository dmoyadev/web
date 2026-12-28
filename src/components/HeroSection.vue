<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { useText } from '../i18n';
import SpringButton from './SpringButton.vue';
import TiltTitle from './TiltTitle.vue';

const { t } = useText();
const section = useTemplateRef<HTMLElement>('section');
const word = useTemplateRef<HTMLElement>('word');
defineExpose({ section, word });
</script>

<template>
	<section id="inicio" ref="section" class="hero">
		<div ref="word" class="hero__word">
			<img class="hero__poster" src="../assets/img/dani.webp" width="1600" height="572" alt="" decoding="async" loading="lazy">
		</div>
		<div class="hero__text">
			<TiltTitle tag="h1" class="hero__title" :text="t.hero.title" />
			<div class="hero__side">
				<p>{{ t.hero.text }}</p>
				<div class="buttons">
					<SpringButton href="#proyectos">{{ t.hero.work }}</SpringButton>
					<SpringButton href="#contacto" color="ink">{{ t.hero.hello }}</SpringButton>
				</div>
			</div>
		</div>
	</section>
</template>
