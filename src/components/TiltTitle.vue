<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { sight } from '../lib/sight';
import { awake } from '../lib/wake';
import { sound } from '../sound';
import { isCalm, onCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { onFrame } from '../motion/frame';

/**
 * A headline whose letters are mounted like the ones on a shop sign: each one turns towards the pointer in 3D.
 * It is the font doing the work (Tilt Warp has two axes for it). The loose letters are painted by the CSS, so whoever reads
 * the page without looking at it, a screen reader or a search engine, finds the text whole and only once.
 */
const props = withDefaults(defineProps<{ text: string; tag?: 'h1' | 'h2' | 'p' }>(), { tag: 'h2' });
const root = useTemplateRef<HTMLElement>('root');
const words = computed(() => props.text.split(' ').map(word => [...word]));
const shown = ref(false);

interface Letter {
	el: HTMLElement;
	x: number;
	y: number;
	rx: Spring;
	ry: Spring;
	hop: Spring;
	wrote: string;
}
let letters: Letter[] = [];
let stop: (() => void) | undefined;
let observer: IntersectionObserver | undefined;
let resize: ResizeObserver | undefined;
let uncalm: (() => void) | undefined;
let visible = false;
let up = false;
const pointer = { x: 0, y: 0, near: false };
let box = { left: 0, top: 0, width: 0, height: 0 };

function measure() {
	const el = root.value;
	if (!el) {
		return;
	}
	const r = el.getBoundingClientRect();
	box = { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height };
	const old = letters;
	letters = [...el.querySelectorAll<HTMLElement>('.tilt__letter')].map((node, i) => {
		const l = node.getBoundingClientRect();
		return {
			el: node,
			x: l.left + l.width / 2 - r.left,
			y: l.top + l.height / 2 - r.top,
			rx: old[i]?.rx ?? new Spring(0, { stiffness: 170, damping: 11 }),
			ry: old[i]?.ry ?? new Spring(0, { stiffness: 170, damping: 11 }),
			hop: old[i]?.hop ?? new Spring(0, { stiffness: 260, damping: 9 }),
			wrote: '',
		};
	});
}

function frame(dt: number, time: number) {
	const px = pointer.x + scrollX - box.left;
	const py = pointer.y + scrollY - box.top;
	const reach = 260;
	const near = pointer.near && px > -reach && py > -reach && px < box.width + reach && py < box.height + reach;
	for (const [i, l] of letters.entries()) {
		let tx = 0;
		let ty = 0;
		if (near) {
			const dx = px - l.x;
			const dy = py - l.y;
			const f = Math.max(0, 1 - Math.hypot(dx, dy) / reach);
			ty = Math.max(-1, Math.min(1, dx / 90)) * 38 * f;
			tx = Math.max(-1, Math.min(1, -dy / 70)) * 34 * f;
		} else {
			/* Nobody around: a slow wave goes through it, just enough to see that they are loose */
			ty = Math.sin(time * 0.9 - i * 0.42) * 13;
			tx = Math.cos(time * 0.7 - i * 0.35) * 7;
		}
		l.rx.target = tx;
		l.ry.target = ty;
		l.rx.step(dt);
		l.ry.step(dt);
		l.hop.step(dt);
		const x = Math.max(-45, Math.min(45, Math.round(l.rx.value)));
		const y = Math.max(-45, Math.min(45, Math.round(l.ry.value)));
		const h = Math.round(l.hop.value * 10) / 10;
		const next = `${x}/${y}/${h}`;
		if (next !== l.wrote) {
			l.wrote = next;
			l.el.style.fontVariationSettings = `"XROT" ${x}, "YROT" ${y}`;
			l.el.style.translate = h ? `0 ${h}px` : '';
		}
	}
}

function touch(e: PointerEvent) {
	const node = (e.target as HTMLElement).closest('.tilt__letter');
	const i = letters.findIndex(l => l.el === node);
	if (i >= 0) {
		letters[i]!.hop.velocity -= 420;
		letters[i]!.ry.velocity += (Math.random() - 0.5) * 900;
		if (letters[i - 1]) {
			letters[i - 1]!.hop.velocity -= 170;
		}
		if (letters[i + 1]) {
			letters[i + 1]!.hop.velocity -= 170;
		}
		sound.pluck(i % 11, 0.34);
	}
}

function follow(e: PointerEvent) {
	Object.assign(pointer, { x: e.clientX, y: e.clientY, near: e.pointerType === 'mouse' });
}

/** Only while it can be seen, and only if things are allowed to move. */
function play() {
	const go = up && visible && !isCalm();
	if (go && !stop) {
		measure();
		stop = onFrame(frame);
	} else if (!go && stop) {
		stop();
		stop = undefined;
		for (const l of letters) {
			l.el.style.fontVariationSettings = l.el.style.translate = l.wrote = '';
		}
	}
}

onMounted(() => {
	observer = sight(([entry]) => {
		visible = entry!.isIntersecting;
		shown.value ||= visible;
		play();
	}, '0px 0px -8% 0px');
	uncalm = onCalm(play);
	void awake().then(() => {
		up = true;
		play();
	});
	observer.observe(root.value!);
	resize = new ResizeObserver(() => stop && measure());
	resize.observe(root.value!);
	addEventListener('pointermove', follow, { passive: true });
});
onBeforeUnmount(() => {
	stop?.();
	uncalm?.();
	observer?.disconnect();
	resize?.disconnect();
	removeEventListener('pointermove', follow);
});
</script>

<template>
	<component :is="tag" ref="root" class="tilt" :class="{ 'is-shown': shown }" @pointerdown="touch">
		<span class="visually-hidden">{{ text }}</span>
		<span class="tilt__text" aria-hidden="true"><template v-for="(word, w) in words" :key="`${text}-${w}`"><span class="tilt__word"><span v-for="(letter, i) in word" :key="i" class="tilt__letter" :data-letter="letter" :style="{ '--i': words.slice(0, w).reduce((n, x) => n + x.length, 0) + i }" /></span>{{ ' ' }}</template></span>
	</component>
</template>
