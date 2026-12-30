<script setup lang="ts">
import { type StickerName, stickers } from '../../data/generated/stickers';
import { sound } from '../../sound';

defineProps<{ names: StickerName[] }>();
const TILTS = [-5, 3, -2, 6, -4, 2, 5];
let held: { el: HTMLElement; x: number; y: number } | null = null;

function grab(event: PointerEvent) {
	const el = event.currentTarget as HTMLElement;
	sound.pop(4);
	if (event.pointerType === 'mouse' && !event.button) {
		el.setPointerCapture(event.pointerId);
		held = {
			el,
			x: event.clientX - (Number(el.dataset.x) || 0),
			y: event.clientY - (Number(el.dataset.y) || 0),
		};
		el.classList.add('is-held');
	} else {
		el.classList.remove('is-poked');
		void el.offsetWidth;
		el.classList.add('is-poked');
	}
}
function drag(event: PointerEvent) {
	if (held) {
		const { el } = held;
		el.dataset.x = String(event.clientX - held.x);
		el.dataset.y = String(event.clientY - held.y);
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
	<ul
		class="stickers"
		role="list"
	>
		<li
			v-for="(name, i) in names"
			:key="name"
			class="sticker"
			:style="{
				'--tilt': `${TILTS[i % TILTS.length]}deg`,
				'--ink-of': stickers[name].color,
			}"
			@pointerdown="grab"
			@pointermove="drag"
			@pointerup="drop"
			@pointercancel="drop"
			@dragstart.prevent
		>
			<svg
				viewBox="0 0 24 24"
				aria-hidden="true"
			>
				<path :d="stickers[name].path" />
			</svg>
			<span>
				{{ stickers[name].label }}
			</span>
		</li>
	</ul>
</template>
