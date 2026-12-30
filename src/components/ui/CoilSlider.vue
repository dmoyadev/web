<script setup lang="ts">
import {
	computed,
	onBeforeUnmount,
	onMounted,
	ref,
	useId,
	useTemplateRef,
} from 'vue';
import { sound } from '../../sound';

const props = defineProps<{
	label: string;
	min: number;
	max: number;
	step: number;
	modelValue: number;
	color: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [number] }>();
const id = useId();
const track = useTemplateRef<HTMLElement>('track');
const width = ref(320);
let observer: ResizeObserver | undefined;
let last = 0;

const share = computed(() => (props.modelValue - props.min) / (props.max - props.min));
const at = computed(() => 24 + share.value * (width.value - 48));

const coil = computed(() => {
	const loops = 13;
	const from = 10;
	const length = at.value - from - 14;
	let front = '';
	let back = '';
	for (let i = 0; i < loops; i++) {
		const x = (offset: number) => (from + ((i + offset) / loops) * length).toFixed(1);
		front += `M${x(0)} 33C${x(-0.25)} 12 ${x(0.55)} 5 ${x(0.62)} 14`;
		back += `M${x(0.62)} 14C${x(0.72)} 24 ${x(0.95)} 40 ${x(1)} 33`;
	}
	return { front, back };
});

function input(event: Event) {
	const value = Number((event.target as HTMLInputElement).value);
	const notch = Math.round(((value - props.min) / (props.max - props.min)) * 18);
	if (notch !== last) {
		last = notch;
		sound.tick(notch);
	}
	emit('update:modelValue', value);
}

onMounted(() => {
	observer = new ResizeObserver(([entry]) => {
		width.value = entry!.contentRect.width;
	});
	observer.observe(track.value!);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
	<div
		class="slider"
		:style="{ '--tint': color }"
	>
		<label :for="id">
			{{ label }}
		</label>
		<output :for="id">
			{{ modelValue }}
		</output>
		<div
			ref="track"
			class="slider__track"
		>
			<svg
				:width="width"
				height="44"
				:viewBox="`0 0 ${width} 44`"
				aria-hidden="true"
			>
				<path
					class="slider__rod"
					:d="`M${at} 22H${width - 6}`"
				/>
				<path
					class="slider__back"
					:d="coil.back"
				/>
				<path
					class="slider__front"
					:d="coil.front"
				/>
			</svg>
			<span
				class="slider__knob"
				:style="{ translate: `${at - 17}px 0` }"
				aria-hidden="true"
			/>
			<input
				:id="id"
				type="range"
				:min="min"
				:max="max"
				:step="step"
				:value="modelValue"
				@input="input"
				@pointerdown="sound.press()"
				@pointerup="sound.release()"
			>
		</div>
	</div>
</template>
