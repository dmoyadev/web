<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from 'vue';
import { hasRoom } from '../lib/room';
import { bubble, hush, stage } from '../lib/say';
import { onFrame } from '../motion/frame';
import { sound } from '../sound';

/** What he says, always next to his head. */
const root = useTemplateRef<HTMLElement>('root');
let stop: (() => void) | undefined;

function follow() {
	const place = stage.value?.place;
	const el = root.value;
	if (!place || !el) {
		return;
	}
	const { x, y, size, mode, nook } = place;
	const inner = el.firstElementChild as HTMLElement | null;
	const h = inner?.offsetHeight ?? 60;
	const w = inner?.offsetWidth ?? 200;
	/* On the rail he talks towards the page; on the i, over his shoulder. If there is no room, from above his head */
	const right = x - size * (mode === 'rail' ? 1.35 : 1.42);
	const above = right < 150;
	/* On the other side there are no letters, so that one is better if there is room */
	const beyond = innerWidth - x - size * 1.42;
	const after = mode === 'end' ? beyond > 212 : mode === 'hero' && hasRoom(beyond);
	const bx = after ? x + size * 1.42 : above ? Math.max(12 + w, Math.min(innerWidth - 12, x + w * 0.4)) : right;
	const by = above && !after ? Math.max(66, y - size * 1.75 - h) : Math.max(70, Math.min(innerHeight - h - 12, y - h * (mode === 'hero' ? 0.8 : nook ? 0.1 : 0.5)));
	el.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
	el.dataset.side = after ? 'right' : above ? 'top' : 'left';
	stage.value!.makeRoom(bubble.value && mode === 'hero' ? { x: after ? bx : bx - w, y: by, w, h } : null);
	el.style.setProperty('--tail', above ? `${Math.round(w - (bx - x))}px` : '');
	/* The d reaches up to his mouth: a narrower bubble does not cover it */
	const d = mode === 'hero' && !after && !above ? stage.value!.tallest : null;
	const wall = d && by + h > d.y && right - d.x > 160 ? d.x + 6 : 12;
	el.style.setProperty('--room', after ? `${Math.round(beyond - 12)}px` : above ? '62vw' : `${Math.round(right - wall)}px`);
}

watch(bubble, (b) => {
	if (b && !stop) {
		stop = onFrame(follow);
	} else if (!b) {
		setTimeout(() => {
			if (!bubble.value) {
				stop?.();
				stop = undefined;
			}
		}, 400);
	}
}, { flush: 'post' });
onBeforeUnmount(() => stop?.());

function act() {
	bubble.value?.action?.run();
	sound.release();
	hush();
}
</script>

<template>
	<div ref="root" class="talk">
		<Transition name="talk" mode="out-in">
			<div v-if="bubble" :key="bubble.id" class="talk__bubble" role="status">
				<span>{{ bubble.text }}</span>
				<button v-if="bubble.action" type="button" @click="act">{{ bubble.action.label }}</button>
			</div>
		</Transition>
	</div>
</template>
