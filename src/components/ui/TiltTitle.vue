<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { sight } from '../../lib/loading/sight';
import { isCalm, onCalm } from '../../motion/calm';
import { onFrame } from '../../motion/frame';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';

/**
 * Letters that turn towards the pointer using the two variable axes of Tilt Warp. The loose letters
 * are painted with CSS, so screen readers get the whole text once.
 */
const props = withDefaults(defineProps<{ text: string; tag?: 'h1' | 'h2' | 'p' }>(), { tag: 'h2' });
const root = useTemplateRef<HTMLElement>('root');
const words = computed(() => {
	let count = 0;
	return props.text.split(' ').map((word) => {
		const letters = [...word];
		const start = count;
		count += letters.length;
		return { letters, start };
	});
});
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
const pointer = { x: 0, y: 0, near: false };
let box = {
	left: 0,
	top: 0,
	width: 0,
	height: 0,
};

function measure() {
	const el = root.value;
	if (!el) {
		return;
	}
	const rect = el.getBoundingClientRect();
	box = {
		left: rect.left + scrollX,
		top: rect.top + scrollY,
		width: rect.width,
		height: rect.height,
	};
	const old = letters;
	letters = [...el.querySelectorAll<HTMLElement>('.tilt__letter')].map((node, i) => {
		const letterRect = node.getBoundingClientRect();
		return {
			el: node,
			x: letterRect.left + letterRect.width / 2 - rect.left,
			y: letterRect.top + letterRect.height / 2 - rect.top,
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
	const near =
		pointer.near && px > -reach && py > -reach && px < box.width + reach && py < box.height + reach;
	for (const [i, letter] of letters.entries()) {
		let tx = 0;
		let ty = 0;
		if (near) {
			const dx = px - letter.x;
			const dy = py - letter.y;
			const strength = Math.max(0, 1 - Math.hypot(dx, dy) / reach);
			ty = Math.max(-1, Math.min(1, dx / 90)) * 38 * strength;
			tx = Math.max(-1, Math.min(1, -dy / 70)) * 34 * strength;
		} else {
			/* Nobody around: a slow wave */
			ty = Math.sin(time * 0.9 - i * 0.42) * 13;
			tx = Math.cos(time * 0.7 - i * 0.35) * 7;
		}
		letter.rx.target = tx;
		letter.ry.target = ty;
		letter.rx.step(dt);
		letter.ry.step(dt);
		letter.hop.step(dt);
		const x = Math.max(-45, Math.min(45, Math.round(letter.rx.value)));
		const y = Math.max(-45, Math.min(45, Math.round(letter.ry.value)));
		const hop = Math.round(letter.hop.value * 10) / 10;
		const next = `${x}/${y}/${hop}`;
		if (next !== letter.wrote) {
			letter.wrote = next;
			letter.el.style.fontVariationSettings = `"XROT" ${x}, "YROT" ${y}`;
			letter.el.style.translate = hop ? `0 ${hop}px` : '';
		}
	}
}

function touch(event: PointerEvent) {
	const node = (event.target as HTMLElement).closest('.tilt__letter');
	const i = letters.findIndex((letter) => letter.el === node);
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

function follow(event: PointerEvent) {
	Object.assign(pointer, {
		x: event.clientX,
		y: event.clientY,
		near: event.pointerType === 'mouse',
	});
}

function play() {
	const go = visible && !isCalm();
	if (go && !stop) {
		measure();
		stop = onFrame(frame);
	} else if (!go && stop) {
		stop();
		stop = undefined;
		for (const letter of letters) {
			letter.el.style.fontVariationSettings = letter.el.style.translate = letter.wrote = '';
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
	<component
		:is="tag"
		ref="root"
		class="tilt"
		:class="{ 'is-shown': shown }"
		@pointerdown="touch"
	>
		<span class="visually-hidden">
			{{ text }}
		</span>
		<span
			class="tilt__text"
			aria-hidden="true"
		>
			<template
				v-for="({ letters: word, start }, index) in words"
				:key="`${text}-${index}`"
			>
				<span class="tilt__word">
					<span
						v-for="(letter, i) in word"
						:key="i"
						class="tilt__letter"
						:data-letter="letter"
						:style="{ '--i': start + i }"
					/>
				</span>{{ ' ' }}
			</template>
		</span>
	</component>
</template>
