<script setup lang="ts">
import { type StickerName, stickers } from '../../data/stickers';
import { sound } from '../../sound';

/** What a project is made of, stuck on the page. With a mouse they can be moved around; with a finger they just wobble. */
defineProps<{ names: StickerName[] }>();
/** Nobody sticks them straight. */
const TILTS = [-5, 3, -2, 6, -4, 2, 5];
let held: { el: HTMLElement; x: number; y: number } | null = null;

function grab(e: PointerEvent) {
	const el = e.currentTarget as HTMLElement;
	sound.pop(4);
	if (e.pointerType === 'mouse' && !e.button) {
		el.setPointerCapture(e.pointerId);
		held = { el, x: e.clientX - (Number(el.dataset.x) || 0), y: e.clientY - (Number(el.dataset.y) || 0) };
		el.classList.add('is-held');
	} else {
		el.classList.remove('is-poked');
		void el.offsetWidth;
		el.classList.add('is-poked');
	}
}
function drag(e: PointerEvent) {
	if (held) {
		const { el } = held;
		el.dataset.x = String(e.clientX - held.x);
		el.dataset.y = String(e.clientY - held.y);
		el.style.translate = `${el.dataset.x}px ${el.dataset.y}px`;
	}
}
function drop() {
	if (held) {
		held.el.classList.remove('is-held');
		sound.card();
		held = null;
	}
}
</script>

<template>
	<ul class="stickers" role="list">
		<li v-for="(name, i) in names" :key="name" class="sticker" :style="{ '--tilt': `${TILTS[i % TILTS.length]}deg`, '--ink-of': stickers[name].color }" @pointerdown="grab" @pointermove="drag" @pointerup="drop" @pointercancel="drop" @dragstart.prevent>
			<svg v-if="stickers[name].path" viewBox="0 0 24 24" aria-hidden="true"><path :d="stickers[name].path" /></svg>
			<span>{{ stickers[name].label }}</span>
		</li>
	</ul>
</template>
