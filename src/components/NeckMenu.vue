<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useText } from '../i18n';
import { coilPath } from '../lib/coil';
import { HEAD } from '../lib/mark';
import { sound } from '../sound';
import LogoMark from './LogoMark.vue';

/** The menu for small windows: touch his head and it drops on its neck, with every section hanging along it. */
defineProps<{ sections: readonly (readonly [string, string])[]; active: string }>();
const { t } = useText();
const open = ref(false);
const root = useTemplateRef<HTMLElement>('root');
const button = useTemplateRef<HTMLButtonElement>('button');
const list = useTemplateRef<HTMLElement>('list');
const neck = coilPath(9);
/** Where the page was when it opened: reading on closes it. */
let from = 0;

function toggle(to = !open.value) {
	if (to !== open.value) {
		open.value = to;
		sound.boing(to ? 0.5 : 0.22, to ? 210 : 165);
	}
}
function away(e: Event) {
	if (!root.value?.contains(e.target as Node)) {
		toggle(false);
	}
}
function key(e: KeyboardEvent) {
	if (e.key === 'Escape') {
		toggle(false);
		button.value?.focus();
	}
}
const read = () => Math.abs(scrollY - from) > 120 && toggle(false);
/** The keyboard has gone on to something else. */
const leave = (e: FocusEvent) => e.relatedTarget && !root.value?.contains(e.relatedTarget as Node) && toggle(false);

function listen(on: boolean) {
	const change = on ? addEventListener : removeEventListener;
	change('pointerdown', away);
	change('keydown', key as EventListener);
	change('scroll', read);
}
watch(open, async (on) => {
	from = scrollY;
	listen(on);
	if (on && button.value?.matches(':focus-visible')) {
		await nextTick();
		list.value?.querySelector('a')?.focus({ preventScroll: true });
	}
});
onBeforeUnmount(() => listen(false));
</script>

<template>
	<div ref="root" class="menu" :class="{ 'is-open': open }" @focusout="leave">
		<button ref="button" type="button" class="menu__button pill" :aria-expanded="open" aria-controls="menu" @click="toggle()" @pointerdown="sound.press()">
			<LogoMark /><span>{{ t.header.menu }}</span>
		</button>
		<nav id="menu" ref="list" class="menu__drop" :aria-label="t.header.nav" :inert="!open">
			<!-- eslint-disable vue/no-v-html -->
			<div class="menu__neck" aria-hidden="true">
				<svg class="menu__coil" viewBox="0 0 40 100" preserveAspectRatio="none"><path :d="neck" vector-effect="non-scaling-stroke" /></svg>
				<svg class="menu__head" viewBox="2 0 28 28" v-html="HEAD" />
			</div>
			<ul role="list">
				<li v-for="([label, id], i) in sections" :key="id" :style="{ '--i': i }"><a :href="`#${id}`" :aria-current="active === id ? 'location' : undefined" @click="toggle(false)" @pointerdown="sound.press()" @pointerup="sound.release()">{{ label }}</a></li>
			</ul>
		</nav>
	</div>
</template>
