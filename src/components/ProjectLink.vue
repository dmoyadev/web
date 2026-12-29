<script setup lang="ts">
import type { Project } from '../data/projects';
import { useText } from '../i18n';
import { projectUrl } from '../lib/routes';
import SpringButton from './SpringButton.vue';

/** The way into the page of a project. It is a link like any other, but where it can, App.vue makes the card grow into the page. */
defineProps<{ project: Project; color?: 'ink' | 'yellow'; small?: boolean }>();
const { t, lang, pick } = useText();
</script>

<template>
	<SpringButton :href="projectUrl(lang, project.id)" :data-project="project.id" :color="color ?? 'ink'" :small="small"><template v-if="small"><span class="is-short">{{ t.page.openShort }}</span><span class="is-long">{{ t.page.open }}</span></template><template v-else>{{ t.page.open }}</template><span class="visually-hidden">: {{ pick(project.name) }}</span></SpringButton>
</template>
