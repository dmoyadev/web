<script setup lang="ts">
import { computed } from 'vue';
import { useText } from '../../i18n';
import { homeUrl, projectUrl } from '../../lib/routing/routes';

/**
 * [[id|words]] links to a project, [words](#place) to a section of the home page and [words](url)
 * outside.
 */
const props = defineProps<{ text: string }>();
const { t, lang } = useText();
const bits = computed(() =>
	props.text
		.split(/(\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\))/)
		.filter(Boolean)
		.map((bit) => {
			const [, id, name] = bit.match(/^\[\[([^|]+)\|(.+)\]\]$/) ?? [];
			if (id) {
				return {
					text: name!,
					project: id,
					href: projectUrl(lang.value, id),
				};
			}
			const [, words, address] = bit.match(/^\[(.+)\]\((.+)\)$/) ?? [];
			if (address) {
				return address.startsWith('#')
					? {
						text: words!,
						href: homeUrl(lang.value, address),
						place: address,
					}
					: { text: words!, href: address, outside: true };
			}
			return { text: bit };
		}),
);
</script>

<template>
	<template
		v-for="(bit, i) in bits"
		:key="i"
	>
		<a
			v-if="bit.href"
			class="inline"
			:href="bit.href"
			:data-project="bit.project"
			:data-place="bit.place"
			:target="bit.outside ? '_blank' : undefined"
			:rel="bit.outside ? 'noopener' : undefined"
		>
			{{ bit.text }}<span
				v-if="bit.outside"
				class="visually-hidden"
			>
				{{ t.meta.newTab }}
			</span>
		</a>
		<template v-else>
			{{ bit.text }}
		</template>
	</template>
</template>
