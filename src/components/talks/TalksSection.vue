<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef } from 'vue';
import { type Talk, talks } from '../../data/talks';
import { useText } from '../../i18n';
import { hush } from '../../lib/play/say';
import CoilLink from '../ui/CoilLink.vue';
import TiltTitle from '../ui/TiltTitle.vue';
import TalkCartridge from './TalkCartridge.vue';
import type { default as TalkConsole, Lent } from './TalkConsole.vue';

const { t } = useText();

const Console = shallowRef<typeof TalkConsole>();
const unit = useTemplateRef<InstanceType<typeof TalkConsole>>('unit');
let busy = false;

async function play(talk: Talk, lent: Lent) {
	if (busy) {
		return;
	}
	busy = true;
	try {
		hush();
		Console.value ??= (await import('./TalkConsole.vue')).default;
		await nextTick();
		await unit.value!.open(talk, lent);
	} finally {
		busy = false;
	}
}
</script>

<template>
	<section
		id="charlas"
		class="talks is-field"
	>
		<div class="wrap">
			<TiltTitle
				class="title"
				:text="t.talks.title"
			/>
			<p class="lead">
				{{ t.talks.text }} {{ t.talks.blowHint }}
			</p>
			<ul
				class="talks__list"
				role="list"
			>
				<TalkCartridge
					v-for="talk in talks"
					:key="talk.id"
					:talk="talk"
					@play="play(talk, $event)"
				/>
			</ul>
			<component
				:is="Console"
				v-if="Console"
				ref="unit"
			/>
			<p class="talks__ask">
				{{ t.talks.ask }}
				<CoilLink href="#contacto">
					{{ t.talks.askLink }}
				</CoilLink>
			</p>
		</div>
	</section>
</template>
