<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { useText } from '../../i18n';
import { model } from '../../lib/loading/models';
import { whenNear } from '../../lib/loading/wake';
import type { Camp } from '../../stage/scenes/camp';
import SpringButton from '../ui/SpringButton.vue';

const { t } = useText();
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const root = useTemplateRef<HTMLElement>('root');
let camp: Camp | undefined;
let remove: (() => void) | undefined;
let ignore: (() => void) | undefined;

onMounted(() => {
	ignore = whenNear(root.value!, 900, async () => {
		const [
			{ Camp: Make },
			{ workshop },
			camping,
			scarf,
			lis,
		] = await Promise.all([
			import('../../stage/scenes/camp'),
			import('../../stage/workshop'),
			model('camp'),
			model('scarf'),
			model('lis'),
		]);
		const shop = workshop();
		if (!shop || !canvas.value) {
			return;
		}
		camp = new Make(canvas.value, camping, scarf, lis);
		remove = shop.add(camp);
	});
});
onBeforeUnmount(() => {
	ignore?.();
	remove?.();
	camp?.dispose();
});
</script>

<template>
	<div
		id="scouts"
		ref="root"
		class="camp"
	>
		<canvas
			ref="canvas"
			class="camp__view"
			aria-hidden="true"
			@click="camp?.stoke()"
		/>
		<div class="camp__say">
			<h3>
				{{ t.camp.title }}
			</h3>
			<p>
				{{ t.camp.text }}
			</p>
			<p>
				{{ t.camp.rule }}
			</p>
			<SpringButton
				color="yellow"
				class="camp__button"
				@click="camp?.stoke()"
			>
				{{ t.camp.fire }}
			</SpringButton>
		</div>
	</div>
</template>
