<script setup lang="ts">
import type { Path } from '../../data/pages';
import { useText } from '../../i18n';

/** The doors of an API and what is behind each of them. */
defineProps<{ paths: Path[] }>();
const { pick } = useText();
</script>

<template>
	<ul class="paths" role="list">
		<li v-for="path in paths" :key="path.path">
			<code><template v-for="(piece, i) in path.path.split(/(?=\/)/)" :key="i">{{ piece }}<wbr></template></code>
			<span class="paths__verbs"><b v-for="verb in path.verbs" :key="verb" :class="`is-${verb.toLowerCase()}`">{{ verb }}</b></span>
			<span class="paths__does">{{ pick(path.does) }}</span>
		</li>
	</ul>
</template>
