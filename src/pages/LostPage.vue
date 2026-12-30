<script setup lang="ts">
import {
	computed,
	onBeforeMount,
	onBeforeUnmount,
	onMounted,
	provide,
	ref,
	useTemplateRef,
	watch,
} from 'vue';
import LangSwitch from '../components/layout/LangSwitch.vue';
import LogoMark from '../components/ui/LogoMark.vue';
import SpringButton from '../components/ui/SpringButton.vue';
import TiltTitle from '../components/ui/TiltTitle.vue';
import { dictionaries, LANG, type Lang } from '../i18n';
import { model } from '../lib/loading/models';
import { initCalm } from '../motion/calm';
import { initSound, sound } from '../sound';
import type { Dark } from '../stage/scenes/dark';

/** One file for every 404, so the language is worked out here. */
const lang = ref<Lang>('es');
provide(LANG, lang);
const t = computed(() => dictionaries[lang.value]);
const root = import.meta.env.BASE_URL;
const home = computed(() => (lang.value === 'en' ? `${root}en/` : root));
const lit = ref(false);
const section = useTemplateRef<HTMLElement>('section');
const word = useTemplateRef<HTMLElement>('word');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
let dark: Dark | undefined;

function guess(): Lang {
	try {
		const kept = localStorage.getItem('dmoyadev:lang');
		if (kept === 'es' || kept === 'en') {
			return kept;
		}
	} catch {
		/* private mode */
	}
	return location.pathname.includes('/en/') || !/^(es|ca|gl|eu)/.test(navigator.language)
		? 'en'
		: 'es';
}

function toggle() {
	lit.value = !lit.value;
	dark?.light(lit.value);
	sound.click();
}

onBeforeMount(initCalm);
onMounted(async () => {
	initSound();
	watch(lang, (to) => {
		document.documentElement.lang = to;
		document.title = t.value.lost.meta;
	});
	lang.value = guess();
	const [
		{ Dark: Make },
		head,
		orange,
		calico,
	] = await Promise.all([
		import('../stage/scenes/dark'),
		model('head'),
		model('orange'),
		model('calico'),
	]);
	try {
		dark = new Make(canvas.value!, word.value!, section.value!);
	} catch {
		document.documentElement.classList.add('no-webgl');
		return;
	}
	dark.arrive(head, [calico, orange]);
	document.documentElement.classList.add('is-ready');
});
onBeforeUnmount(() => dark?.dispose());
</script>

<template>
	<header class="top">
		<a
			class="top__logo pill"
			:href="home"
			:aria-label="t.header.home"
			@pointerdown="sound.press()"
			@pointerup="sound.release()"
		>
			<LogoMark />
			<span>
				dmoyadev
			</span>
		</a>
		<LangSwitch @language="lang = $event" />
	</header>
	<main
		ref="section"
		class="hero lost"
		:class="{ 'is-lit': lit }"
	>
		<canvas
			ref="canvas"
			class="lost__canvas"
			aria-hidden="true"
		/>
		<div
			ref="word"
			class="hero__word"
		/>
		<div
			class="hero__text"
			aria-live="polite"
		>
			<TiltTitle
				tag="h1"
				class="hero__title"
				:text="lit ? t.lost.litTitle : t.lost.title"
			/>
			<div class="hero__side">
				<p>
					{{ lit ? t.lost.litText : t.lost.text }}
				</p>
				<div class="buttons">
					<SpringButton
						:color="lit ? 'ink' : 'yellow'"
						@click="toggle"
					>
						{{ lit ? t.lost.off : t.lost.on }}
					</SpringButton>
					<SpringButton
						:href="home"
						:color="lit ? 'yellow' : 'ink'"
					>
						{{ t.lost.back }}
					</SpringButton>
				</div>
			</div>
		</div>
	</main>
</template>
