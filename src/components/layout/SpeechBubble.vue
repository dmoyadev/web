<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from 'vue';
import { hasRoom } from '../../lib/play/room';
import { bubble, hush, stage } from '../../lib/play/say';
import { onFrame } from '../../motion/frame';
import { sound } from '../../sound';

const root = useTemplateRef<HTMLElement>('root');
let stop: (() => void) | undefined;

function follow() {
	const place = stage.value?.place;
	const el = root.value;
	if (!place || !el) {
		return;
	}
	const {
		x,
		y,
		size,
		mode,
		nook,
	} = place;
	const inner = el.firstElementChild as HTMLElement | null;
	const height = inner?.offsetHeight ?? 60;
	const width = inner?.offsetWidth ?? 200;
	/*
	 * On the rail, towards the page. On the i, over his shoulder, or above his head if it doesn't fit
	 */
	const right = x - size * (mode === 'rail' ? 1.35 : 1.42);
	const above = right < 150;
	/* There are no letters on the other side, so use it if there's room */
	const beyond = innerWidth - x - size * 1.42;
	const after = mode === 'end'
		? beyond > 212
		: mode === 'hero' && hasRoom(beyond);
	const bx = after
		? x + size * 1.42
		: above
			? Math.max(12 + width, Math.min(innerWidth - 12, x + width * 0.4))
			: right;
	const by =
		above && !after
			? Math.max(66, y - size * 1.75 - height)
			: Math.max(
				70,
				Math.min(
					innerHeight - height - 12,
					y - height * (mode === 'hero'
						? 0.8
						: nook
							? 0.1
							: 0.5),
				),
			);
	el.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
	el.dataset.side = after
		? 'right'
		: above
			? 'top'
			: 'left';
	stage.value!.makeRoom(
		bubble.value && mode === 'hero'
			? {
				x: after ? bx : bx - width,
				y: by,
				width,
				height,
			}
			: null,
	);
	el.style.setProperty('--tail', above
		? `${Math.round(width - (bx - x))}px`
		: '');
	/* The d reaches his mouth, so the bubble gets narrower */
	const delay = mode === 'hero' && !after && !above
		? stage.value!.tallest
		: null;
	const wall = delay && by + height > delay.y && right - delay.x > 160
		? delay.x + 6
		: 12;
	el.style.setProperty(
		'--room',
		after
			? `${Math.round(beyond - 12)}px`
			: above
				? '62vw'
				: `${Math.round(right - wall)}px`,
	);
}

watch(
	bubble,
	(showing) => {
		if (showing && !stop) {
			stop = onFrame(follow);
		} else if (!showing) {
			setTimeout(() => {
				if (!bubble.value) {
					stop?.();
					stop = undefined;
				}
			}, 400);
		}
	},
	{ flush: 'post' },
);
onBeforeUnmount(() => stop?.());

function act() {
	bubble.value?.action?.run();
	sound.release();
	hush();
}
</script>

<template>
	<div
		ref="root"
		class="talk"
	>
		<Transition
			name="talk"
			mode="out-in"
		>
			<div
				v-if="bubble"
				:key="bubble.id"
				class="talk__bubble"
				role="status"
			>
				<span>
					{{ bubble.text }}
				</span>
				<button
					v-if="bubble.action"
					type="button"
					@click="act"
				>
					{{ bubble.action.label }}
				</button>
			</div>
		</Transition>
	</div>
</template>
