<script setup lang="ts">
import { nextTick, onBeforeMount, onBeforeUnmount, onMounted, provide, ref, useTemplateRef } from 'vue';
import EndSection from './components/EndSection.vue';
import HeroSection from './components/HeroSection.vue';
import LabPanel from './components/LabPanel.vue';
import PackSection from './components/PackSection.vue';
import ProjectsSection from './components/ProjectsSection.vue';
import SpeechBubble from './components/SpeechBubble.vue';
import SpiralBinding from './components/SpiralBinding.vue';
import TalksSection from './components/TalksSection.vue';
import TheHeader from './components/TheHeader.vue';
import WorkSection from './components/WorkSection.vue';
import { LANG, type Lang, dictionaries } from './i18n';
import { lynxOn } from './lib/lynx';
import { model } from './lib/models';
import { isFree } from './lib/room';
import { bubble, hush, say, stage } from './lib/say';
import { secrets } from './lib/secrets';
import { initCalm, isCalm } from './motion/calm';
import { setFeel } from './motion/feel';
import { glideLinks, isGliding } from './motion/glide';
import { isSoundOn, onSound, setSound, sound } from './sound';

const props = defineProps<{ lang: Lang }>();
const lang = ref<Lang>(props.lang);
provide(LANG, lang);

const hero = useTemplateRef<InstanceType<typeof HeroSection>>('hero');
const work = useTemplateRef<InstanceType<typeof WorkSection>>('work');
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
	await nextTick();
	/* Other words, other gaps: the loose springs have to look for their place again */
	stage.value?.measure();
	if (!isCalm()) {
		root.classList.remove('is-switching');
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

/** He has something to say about each section, once, and only when there is an empty spot next to him to say it in. */
const lines = [['quien-soy', 'about'], ['proyectos', 'projects'], ['experiencia', 'work'], ['scouts', 'camp'], ['charlas', 'talks']] as const;
/** When somebody last went by in a hurry. He waits for them to stop before he says anything about it. */
let hurry = 0;
function comment() {
	const said = new Set<string>();
	let since = 0;
	let current = '';
	let from = 0;
	let before = 0;
	const timer = setInterval(() => {
		const s = stage.value;
		if (!s || document.hidden) {
			return;
		}
		if (bubble.value?.passing && Math.abs(scrollY - from) > 170) {
			hush();
		}
		/* The camp is inside the work section, so the last one that matches wins */
		const line = lines.findLast(([id]) => {
			const r = document.getElementById(id)!.getBoundingClientRect();
			return r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45;
		});
		if (line?.[0] !== current) {
			current = line?.[0] ?? '';
			since = Date.now();
		}
		const still = scrollY === before;
		before = scrollY;
		const late = hurry && Date.now() - hurry < 2500;
		const { x, y, size, mode } = s.place;
		if (!still || bubble.value || s.flying || isGliding() || mode !== 'rail' || !(late || (line && !said.has(current) && Date.now() - since > 700))) {
			return;
		}
		hurry = 0;
		const small = innerWidth < 700;
		const right = x - size * 1.35;
		if (isFree(right - (small ? 212 : 262), y - 42, right, y + 42)) {
			from = scrollY;
			if (!late) {
				said.add(current);
			}
			say(late ? text().bubbles.fast : text().bubbles[line![1]], { gentle: true, passing: true, seconds: 4 });
		}
	}, 350);
	return () => clearInterval(timer);
}

onBeforeMount(initCalm);
onMounted(async () => {
	setFeel({});
	secrets.load();
	cleanups.push(glideLinks());
	cleanups.push(secrets.on((_, n) => {
		setTimeout(() => {
			sound.tada();
			if (n === secrets.total) {
				stage.value?.party();
				say(text().lynx.prize, { seconds: 11, action: { label: text().lynx.wear, run: () => {
					lynxOn.value = true;
				} } });
			} else {
				say(fill(text().bubbles.found, { n, total: secrets.total }), { seconds: 3.6 });
			}
		}, 1500);
	}));

	const { Stage } = await import('./stage/stage');
	try {
		stage.value = new Stage({
			canvas: canvas.value!,
			hero: hero.value!.section!,
			word: hero.value!.word!,
			end: end.value!.section!,
			endWord: end.value!.word!,
			strip: end.value!.strip!,
			stairs: work.value!.stairs!,
			camp: document.getElementById('scouts')!,
			handle: handle.value!,
		});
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
	void document.fonts?.ready.then(() => s.measure());

	let pulled = false;
	let hint = 0;
	cleanups.push(s.on((e) => {
		const b = text().bubbles;
		if (e.type === 'pull') {
			if (!pulled || (e.strain > 1 && Math.random() < 0.35)) {
				say(b.pulled);
			}
			pulled = true;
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
			if (!secrets.pet('orange') && !secrets.found.value.includes('cats')) {
				say(b.orange, { seconds: 4.5 });
			}
		} else if (e.type === 'home') {
			say(b.home);
		} else if (e.type === 'fast') {
			if (!isGliding()) {
				hurry = Date.now();
			}
		} else if (e.type === 'mode' && (bubble.value?.id === hint || bubble.value?.passing)) {
			hush();
		}
	}));
	cleanups.push(comment());

	const [head, light] = await Promise.all([model('head'), model('headLight')]);
	s.arrive(head, light);
	s.wear(isSoundOn());
	document.documentElement.classList.add('is-ready');
	setTimeout(() => {
		if (!pulled && scrollY < innerHeight * 0.3) {
			const foreign = lang.value === 'es' && !/^(es|ca|gl|eu)/.test(navigator.language);
			say(foreign ? dictionaries.en.bubbles.english : text().hero.hint, { seconds: 7, action: foreign ? { label: 'English', run: () => void change('en') } : undefined });
			hint = bubble.value?.id ?? 0;
		}
	}, 1700);
	s.arriveCat(await model('orange'));
	s.dress(await model('scarf'));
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
	<LabPanel />
	<main>
		<HeroSection ref="hero" />
		<SpiralBinding color="blue" />
		<PackSection />
		<SpiralBinding color="pink" />
		<ProjectsSection />
		<WorkSection ref="work" />
		<SpiralBinding color="yellow" />
		<TalksSection />
		<SpiralBinding color="green" />
	</main>
	<EndSection ref="end" />
	<canvas ref="canvas" class="stage" aria-hidden="true" />
	<button ref="handle" type="button" class="grip" data-mode="hero" :aria-label="dictionaries[lang].hero.head" />
	<SpeechBubble />
</template>
