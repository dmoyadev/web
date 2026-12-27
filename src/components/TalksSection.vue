<script setup lang="ts">
import { talks } from '../data/talks';
import { useText } from '../i18n';
import TalkCartridge from './TalkCartridge.vue';
import TiltTitle from './TiltTitle.vue';

const { t } = useText();
</script>

<template>
	<section id="charlas" class="talks is-field">
		<div class="wrap">
			<TiltTitle class="title" :text="t.talks.title" />
			<p class="lead">{{ t.talks.text }} {{ t.talks.blowHint }}</p>
			<ul class="talks__list" role="list">
				<TalkCartridge v-for="talk in talks" :key="talk.id" :talk="talk" />
			</ul>
		</div>
	</section>
</template>
