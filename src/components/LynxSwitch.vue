<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useText } from '../i18n';
import { lynxOn as on } from '../lib/lynx';
import { say, stage } from '../lib/say';
import { secrets } from '../lib/secrets';
import { sound } from '../sound';

/**
 * Lynx eyes: the page with its insides showing. The boxes, the measures and the fonts of whatever you point at, and
 * the 3D as a wire frame. It is the prize for finding the seven silly things, so until then there is no button.
 */
const { t } = useText();
const { all } = secrets;
const box = ref<{ x: number; y: number; w: number; h: number; label: string; below: boolean } | null>(null);
const SEE = 'h1, h2, h3, h4, p, a, button, canvas, dt, dd, input, pre, li, header, footer, section, img, svg';
let frame = 0;
let pointer: { x: number; y: number } | null = null;

function look() {
	frame = 0;
	const x = pointer?.x ?? innerWidth / 2;
	const y = pointer?.y ?? innerHeight * 0.42;
	const el = document.elementsFromPoint(x, y).find(e => e.matches(SEE) && !e.closest('.lens, .lynx-switch, .grip')) as HTMLElement | undefined;
	if (!el) {
		box.value = null;
		return;
	}
	const r = el.getBoundingClientRect();
	const style = getComputedStyle(el);
	const name = el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '');
	const isText = !el.matches('canvas, section, svg, img, header, footer');
	const family = style.fontFamily.split(',')[0]!.replaceAll('"', '').replace(' Variable', '');
	const label = `${name}  ${Math.round(r.width)} × ${Math.round(r.height)}${isText ? `  ${family} ${Math.round(Number.parseFloat(style.fontSize))}/${Math.round(Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2)}` : ''}`;
	box.value = { x: r.left, y: r.top, w: r.width, h: r.height, label, below: r.top < 34 };
}

function soon() {
	frame ||= requestAnimationFrame(look);
}

function follow(e: PointerEvent) {
	pointer = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
	soon();
}

watch(on, async (v) => {
	sound.lynx(v);
	document.documentElement.classList.toggle('lynx', v);
	stage.value?.setLynx(v);
	dispatchEvent(new CustomEvent('lynx', { detail: v }));
	if (v) {
		say(t.value.lynx.on);
		addEventListener('pointermove', follow, { passive: true });
		addEventListener('scroll', soon, { passive: true });
		await nextTick();
		soon();
	} else {
		stop();
	}
});

function stop() {
	cancelAnimationFrame(frame);
	frame = 0;
	box.value = null;
	removeEventListener('pointermove', follow);
	removeEventListener('scroll', soon);
}

/* A word for those who know it: type it anywhere */
let typed = '';
function listen(e: KeyboardEvent) {
	if ((e.target as Element).closest?.('input, textarea') || e.key.length !== 1) {
		return;
	}
	typed = (typed + e.key.toLowerCase()).slice(-5);
	if (typed === 'lince' || typed.endsWith('lynx')) {
		typed = '';
		if (all.value) {
			on.value = !on.value;
		} else {
			secrets.cheat();
		}
	}
}
onMounted(() => addEventListener('keydown', listen));
onBeforeUnmount(() => {
	stop();
	removeEventListener('keydown', listen);
});
</script>

<template>
	<Transition name="prize">
		<button v-if="all" type="button" class="lynx-switch pill" role="switch" :aria-label="t.lynx.label" :title="t.lynx.label" :aria-checked="on" @click="on = !on" @pointerdown="sound.press()">
			<svg viewBox="0 0 44 44" aria-hidden="true">
				<path class="lynx-switch__ear" d="M7.500 15.500 6 4.500l9 6M36.500 15.500 38 4.500l-9 6" />
				<path class="lynx-switch__lid" d="M4 24.500C10 14 34 14 40 24.500 34 35 10 35 4 24.500z" />
				<ellipse class="lynx-switch__iris" cx="22" cy="24.500" rx="7.600" ry="7.600" />
				<ellipse class="lynx-switch__slit" cx="22" cy="24.500" rx="2.300" ry="6.200" />
			</svg>
		</button>
	</Transition>
	<Teleport v-if="box" to="body"><div class="lens" aria-hidden="true" :class="{ 'is-below': box.below }" :style="{ transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.w}px`, height: `${box.h}px` }"><span>{{ box.label }}</span></div></Teleport>
</template>
