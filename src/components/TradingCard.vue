<script setup lang="ts">
import { useTemplateRef } from 'vue';
import type { Card } from '../data/cards';
import { useText } from '../i18n';
import { cardBack } from '../lib/cardback';
import { isCalm } from '../motion/calm';
import { sound } from '../sound';
import type { ArtView } from '../stage/arts';

/** One card of the pack. It leans towards the pointer, and what it has inside looks at you. */
const props = defineProps<{ card: Card; number: number; total: number; shiny: boolean }>();
const { t, pick, fill } = useText();
const root = useTemplateRef<HTMLElement>('root');
const turn = useTemplateRef<HTMLElement>('turn');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
let view: ArtView | undefined;

/** x and y go from -1 to 1 across the card. */
function lean(x: number, y: number) {
	const el = root.value;
	if (!el) {
		return;
	}
	if (!isCalm()) {
		el.style.setProperty('--ry', `${(x * 13).toFixed(1)}deg`);
		el.style.setProperty('--rx', `${(y * -11).toFixed(1)}deg`);
	}
	el.style.setProperty('--mx', `${(50 + x * 50).toFixed(1)}%`);
	el.style.setProperty('--my', `${(50 + y * 50).toFixed(1)}%`);
	if (view) {
		view.look.x = x;
		view.look.y = -y;
	}
}

function follow(e: PointerEvent) {
	if (e.pointerType === 'mouse') {
		const r = root.value!.getBoundingClientRect();
		root.value!.classList.add('is-held');
		lean(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
	}
}

function leave() {
	root.value?.classList.remove('is-held');
	lean(0, 0);
}

function poke() {
	view?.poke();
	sound.pluck(props.number * 2, 0.3);
	if (props.shiny) {
		sound.shine();
	}
}

defineExpose({
	root,
	turn,
	canvas,
	lean,
	show(v: ArtView) {
		view = v;
	},
});
</script>

<template>
	<li ref="root" class="tcg" :class="[`is-${card.color}`, { 'is-shiny': shiny }]" @pointermove="follow" @pointerleave="leave" @click="poke">
		<div ref="turn" class="tcg__turn">
			<div class="tcg__back" :style="{ backgroundImage: `url(&quot;${cardBack}&quot;)` }" aria-hidden="true" />
			<article class="tcg__front">
				<div class="tcg__head">
					<h3 :style="{ '--chars': pick(card.name).length }">{{ pick(card.name) }}</h3>
					<p class="tcg__cost"><span class="visually-hidden">{{ fill(t.box.cost, { n: card.cost }) }}</span><b aria-hidden="true">{{ card.cost }}</b><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M3 4.500C5 2 12 3.200 13 5.300S5.500 7.600 3 10s9 .4 10 2.500-7.500 2.300-10 4.700" /></svg></p>
				</div>
				<div class="tcg__art"><canvas ref="canvas" aria-hidden="true" /></div>
				<p class="tcg__kind"><span>{{ pick(card.kind) }}</span><span v-if="shiny" class="tcg__shiny">{{ t.box.shiny }}</span></p>
				<ul class="tcg__skills" role="list">
					<li v-for="skill in card.skills" :key="skill.name.en"><strong>{{ pick(skill.name) }}</strong> {{ pick(skill.text) }}</li>
				</ul>
				<p class="tcg__figure"><b>{{ card.figure.value }}</b> <span>{{ pick(card.figure.label) }}</span></p>
				<span class="tcg__number" aria-hidden="true">{{ number }}/{{ total }}</span>
				<span class="tcg__gloss" aria-hidden="true" />
			</article>
		</div>
	</li>
</template>
