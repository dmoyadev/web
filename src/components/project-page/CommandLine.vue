<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useText } from '../../i18n';
import { sound } from '../../sound';
import OnSprings from './OnSprings.vue';

const props = defineProps<{ line: string }>();
const { t } = useText();
const said = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
	try {
		await navigator.clipboard.writeText(props.line);
		said.value = t.value.page.copied;
		sound.tada();
	} catch {
		said.value = t.value.page.copyFailed;
		sound.pop(1);
	}
	clearTimeout(timer);
	timer = setTimeout(() => {
		said.value = '';
	}, 2600);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
	<OnSprings class="command">
		<div class="command__box">
			<code>
				<i aria-hidden="true">
					{{ '$ ' }}
				</i>{{ line }}<i
					class="command__caret"
					aria-hidden="true"
				/>
			</code>
			<button
				type="button"
				@click="copy"
			>
				<span aria-live="polite">
					{{ said || t.page.copy }}
				</span>
			</button>
		</div>
	</OnSprings>
</template>
