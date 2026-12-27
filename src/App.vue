<script setup lang="ts">
import { nextTick, onBeforeMount, onBeforeUnmount, onMounted, provide, ref, useTemplateRef } from 'vue';
import BoxSection from './components/BoxSection.vue';
import EndSection from './components/EndSection.vue';
import HeroSection from './components/HeroSection.vue';
import LabSection from './components/LabSection.vue';
import ProjectsSection from './components/ProjectsSection.vue';
import SpeechBubble from './components/SpeechBubble.vue';
import SpiralBinding from './components/SpiralBinding.vue';
import TalksSection from './components/TalksSection.vue';
import TheHeader from './components/TheHeader.vue';
import { LANG, type Lang, dictionaries } from './i18n';
import { model } from './lib/models';
import { bubble, hush, say, stage } from './lib/say';
import { secrets } from './lib/secrets';
import { initCalm, isCalm } from './motion/calm';
import { setFeel } from './motion/feel';
import { isSoundOn, onSound, setSound, sound } from './sound';

const props = defineProps<{ lang: Lang }>();
const lang = ref<Lang>(props.lang);
provide(LANG, lang);

const hero = useTemplateRef<InstanceType<typeof HeroSection>>('hero');
const end = useTemplateRef<InstanceType<typeof EndSection>>('end');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const handle = useTemplateRef<HTMLButtonElement>('handle');
const cleanups: (() => void)[] = [];
const text = () => dictionaries[lang.value];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

async function change(to: Lang) {
	lang.value = to;
	const root = document.documentElement;
	root.lang = to;
	document.title = text().meta.title;
	document.querySelector('meta[name="description"]')?.setAttribute('content', text().meta.description);
	stage.value?.setLanguage(to);
	hush();
	try {
		localStorage.setItem('dmoyadev:lang', to);
	} catch {
		/* private mode */
	}
	/* Each language has its own address, but only where the page owns the address bar */
	if (window.top === window && /\/(en\/)?$/.test(location.pathname)) {
		history.replaceState(null, '', (to === 'en' ? location.pathname.replace(/(en\/)?$/, 'en/') : location.pathname.replace(/en\/$/, '')) + location.hash);
	}
	if (!isCalm()) {
		root.classList.remove('is-switching');
		await nextTick();
		void root.offsetWidth;
		root.classList.add('is-switching');
		setTimeout(() => root.classList.remove('is-switching'), 900);
	}
}

/** d, a, n and i, in that order. */
const song: number[] = [];
function play(index: number) {
	song.push(index);
	if (song.slice(-4).join('') === '0123') {
		secrets.find('song');
		song.length = 0;
	}
}

onBeforeMount(initCalm);
onMounted(async () => {
	setFeel({});
	secrets.load();
	cleanups.push(secrets.on((_, n) => {
		setTimeout(() => {
			sound.tada();
			say(n === secrets.total ? fill(text().box.foundAll, { total: n }) : fill(text().bubbles.found, { n, total: secrets.total }), { seconds: 3.4 });
		}, 1500);
	}));

	const { Stage } = await import('./stage/stage');
	try {
		stage.value = new Stage({ canvas: canvas.value!, hero: hero.value!.section!, word: hero.value!.word!, end: end.value!.section!, endWord: end.value!.word!, handle: handle.value! });
	} catch {
		document.documentElement.classList.add('no-webgl');
		return;
	}
	const s = stage.value;
	if (import.meta.env.DEV) {
		Object.assign(window, { stage: s });
	}
	s.setLanguage(lang.value);
	s.start();
	s.enter();
	cleanups.push(() => s.dispose());
	cleanups.push(onSound(on => s.wear(on)));

	let pulled = false;
	let hint = 0;
	cleanups.push(s.on((e) => {
		const b = text().bubbles;
		if (e.type === 'pull') {
			if (!pulled || (e.strain > 1 && Math.random() < 0.35)) {
				say(b.pulled);
			}
			pulled = true;
			if (e.strain > 0.8) {
				secrets.find('pull');
			}
		} else if (e.type === 'headphones') {
			setSound(!isSoundOn());
			say(isSoundOn() ? b.unmuted : b.muted);
			sound.pop(4);
			secrets.find('headphones');
		} else if (e.type === 'dizzy') {
			say(b.dizzy);
			secrets.find('dizzy');
		} else if (e.type === 'asleep') {
			say('Zzz…', { seconds: 6 });
			secrets.find('asleep');
		} else if (e.type === 'awake') {
			say(b.awake);
		} else if (e.type === 'letter') {
			play(e.index);
		} else if (e.type === 'poke') {
			play(3);
			sound.pluck(6);
		} else if (e.type === 'cat') {
			secrets.find('cat');
		} else if (e.type === 'home') {
			say(b.home);
			secrets.find('fly');
		} else if (e.type === 'fast') {
			say(b.fast, { gentle: true });
		} else if (e.type === 'mode' && (bubble.value?.id === hint || (e.mode === 'end' && bubble.value?.passing))) {
			hush();
		}
	}));

	/* First visit: a line in each section, once */
	const lines = [['quien-soy', 'about'], ['proyectos', 'projects'], ['taller', 'lab'], ['charlas', 'talks']] as const;
	const watch = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			const line = lines.find(([id]) => id === entry.target.id);
			if (entry.isIntersecting && line && !s.flying) {
				watch.unobserve(entry.target);
				setTimeout(() => say(text().bubbles[line[1]], { gentle: true, passing: true, seconds: 4 }), 500);
			}
		}
	}, { rootMargin: '-40% 0px -45% 0px' });
	for (const [id] of lines) {
		watch.observe(document.getElementById(id)!);
	}
	cleanups.push(() => watch.disconnect());

	const [head, light] = await Promise.all([model('head'), model('headLight')]);
	s.arrive(head, light);
	s.wear(isSoundOn());
	document.documentElement.classList.add('is-ready');
	setTimeout(() => {
		if (!pulled && scrollY < innerHeight * 0.3) {
			const foreign = lang.value === 'es' && !/^(es|ca|gl|eu)/.test(navigator.language);
			say(foreign ? dictionaries.en.bubbles.english : text().hero.hint, { seconds: 7, action: foreign ? { label: 'English', run: () => void change('en') } : undefined, passing: true });
			hint = bubble.value?.id ?? 0;
		}
	}, 1700);
	s.arriveCat(await model('cat'));
});
onBeforeUnmount(() => {
	for (const run of cleanups) {
		run();
	}
});
</script>

<template>
	<a class="skip" href="#quien-soy">{{ dictionaries[lang].meta.skip }}</a>
	<TheHeader @language="change" />
	<main>
		<HeroSection ref="hero" />
		<SpiralBinding color="blue" />
		<BoxSection />
		<SpiralBinding color="pink" />
		<ProjectsSection />
		<LabSection />
		<SpiralBinding color="yellow" />
		<TalksSection />
		<SpiralBinding color="green" />
	</main>
	<EndSection ref="end" />
	<canvas ref="canvas" class="stage" aria-hidden="true" />
	<button ref="handle" type="button" class="grip" data-mode="hero" :aria-label="dictionaries[lang].hero.head" />
	<SpeechBubble />
</template>
