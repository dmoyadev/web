<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { type Lang, useText } from '../i18n';
import { isCalm, onCalm, setCalm } from '../motion/calm';
import { initSound, isSoundOn, onSound, setSound, sound } from '../sound';
import LangSwitch from './LangSwitch.vue';
import LogoMark from './LogoMark.vue';
import LynxSwitch from './LynxSwitch.vue';

const emit = defineEmits<{ language: [Lang] }>();
const { t } = useText();
const on = ref(true);
const still = ref(false);
const active = ref('');
const sections = [['about', 'quien-soy'], ['projects', 'proyectos'], ['lab', 'taller'], ['talks', 'charlas'], ['contact', 'contacto']] as const;

onMounted(() => {
	on.value = initSound();
	onSound((v) => {
		on.value = v;
	});
	still.value = isCalm();
	onCalm((v) => {
		still.value = v;
	});
	const watch = new IntersectionObserver((entries) => {
		for (const e of entries) {
			if (e.isIntersecting) {
				active.value = e.target.id;
			} else if (active.value === e.target.id) {
				active.value = '';
			}
		}
	}, { rootMargin: '-45% 0px -50% 0px' });
	for (const [, id] of sections) {
		const el = document.getElementById(id);
		if (el) {
			watch.observe(el);
		}
	}
});

function toggle() {
	setSound(!isSoundOn());
	sound.pop(3);
}

function freeze() {
	setCalm(!isCalm());
	if (isCalm()) {
		sound.thud();
	} else {
		sound.boing(0.4, 240);
	}
}
</script>

<template>
	<header class="top">
		<a class="top__logo pill" href="#inicio" :aria-label="t.header.home" @pointerdown="sound.press()" @pointerup="sound.release()">
			<LogoMark /><span>dmoyadev</span>
		</a>
		<nav class="top__nav pill" :aria-label="t.header.nav">
			<a v-for="[key, id] in sections" :key="id" :href="`#${id}`" :aria-current="active === id ? 'location' : undefined" @pointerenter="$event.pointerType === 'mouse' && sound.hover(6)" @pointerdown="sound.press()" @pointerup="sound.release()">{{ t.header[key] }}</a>
		</nav>
		<div class="top__tools">
			<LynxSwitch />
			<LangSwitch @language="emit('language', $event)" />
			<div class="knobs pill">
				<button class="knob" type="button" :aria-pressed="!still" :aria-label="t.header.motion" :title="still ? t.header.motionOff : t.header.motionOn" @click="freeze">
					<svg class="wobble" :class="{ 'is-still': still }" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 21h13M8 17.500l8-3-8-3.400 8-3.400L8 4.300" /></svg>
				</button>
				<button class="knob" type="button" :aria-pressed="on" :aria-label="t.header.sound" :title="on ? t.header.soundOn : t.header.soundOff" @click="toggle">
					<span class="bars" :class="{ 'is-on': on }" aria-hidden="true"><i /><i /><i /><i /></span>
				</button>
			</div>
		</div>
	</header>
</template>
