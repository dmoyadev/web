<script setup lang="ts">
import { type ComponentPublicInstance, nextTick, onBeforeMount, onBeforeUnmount, onMounted, provide, ref, useTemplateRef, watch } from 'vue';
import type End from '../components/layout/EndSection.vue';
import Hero from '../components/layout/HeroSection.vue';
import Lab from '../components/layout/LabPanel.vue';
import type Pack from '../components/cards/PackSection.vue';
import SpeechBubble from '../components/layout/SpeechBubble.vue';
import SpiralBinding from '../components/ui/SpiralBinding.vue';
import Header from '../components/layout/TheHeader.vue';
import type Work from '../components/work/WorkSection.vue';
import { LANG, type Lang, dictionaries } from '../i18n';
import { lynxOn } from '../lib/play/lynx';
import { model } from '../lib/loading/models';
import { isFree } from '../lib/play/room';
import { homeUrl, ownsTheBar } from '../lib/routing/routes';
import { bubble, hush, say, stage } from '../lib/play/say';
import { secrets } from '../lib/play/secrets';
import { inTurn, settled, unfold } from '../lib/loading/turns';
import { type Sheet, receiveVisits, sheetView } from '../lib/routing/visit';
import { initCalm, isCalm } from '../motion/calm';
import { glideLinks, isGliding } from '../motion/glide';
import { isSoundOn, onSound, setSound, sound } from '../sound';

const props = defineProps<{ lang: Lang }>();
const lang = ref<Lang>(props.lang);
provide(LANG, lang);

/* What's above the fold goes first */
const TheHeader = inTurn(async () => Header);
const HeroSection = inTurn(async () => Hero);
const LabPanel = inTurn(async () => Lab);
const PackSection = inTurn(() => import('../components/cards/PackSection.vue'));
const ProjectsSection = inTurn(() => import('../components/projects/ProjectsSection.vue'));
const WorkSection = inTurn(() => import('../components/work/WorkSection.vue'));
const TalksSection = inTurn(() => import('../components/talks/TalksSection.vue'));
const EndSection = inTurn(() => import('../components/layout/EndSection.vue'));

const hero = useTemplateRef<InstanceType<typeof Hero>>('hero');
const pack = useTemplateRef<InstanceType<typeof Pack>>('pack');
const projects = useTemplateRef<ComponentPublicInstance>('projects');
const work = useTemplateRef<InstanceType<typeof Work>>('work');
const talks = useTemplateRef<ComponentPublicInstance>('talks');
const end = useTemplateRef<InstanceType<typeof End>>('end');
const sheet = useTemplateRef<ComponentPublicInstance & Sheet>('sheet');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const handle = useTemplateRef<HTMLButtonElement>('handle');
const cleanups: (() => void)[] = [];
/** Everything is hydrated. Until then it has to match the server's HTML, so nothing can change. */
const whole = new Promise<void>((resolve) => {
	watch([hero, pack, projects, work, talks, end], all => all.every(Boolean) && void settled().then(resolve), { flush: 'post' });
});
const text = () => dictionaries[lang.value];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** Only where the address bar is ours. */
function keepAddress() {
	const address = sheet.value?.address(lang.value) ?? homeUrl(lang.value);
	if (ownsTheBar() && location.pathname !== address) {
		history.replaceState(history.state, '', address + location.hash);
	}
}
function comeBack() {
	document.title = text().meta.title;
	keepAddress();
}

async function change(to: Lang) {
	await whole;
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
	keepAddress();
	await nextTick();
	sheet.value?.retitle();
	/* The gaps change with the text, so the loose springs are placed again */
	stage.value?.measure();
	if (!isCalm()) {
		root.classList.remove('is-switching');
		void root.offsetWidth;
		root.classList.add('is-switching');
		setTimeout(() => root.classList.remove('is-switching'), 900);
	}
}

/** One line per section, once, and only if there's an empty spot next to him. */
const lines = [['quien-soy', 'about'], ['proyectos', 'projects'], ['experiencia', 'work'], ['scouts', 'camp'], ['charlas', 'talks']] as const;
/** Last time somebody scrolled past in a hurry. */
let hurry = 0;
function comment() {
	const said = new Set<string>();
	let since = 0;
	let current = '';
	let from = 0;
	let before = 0;
	const timer = setInterval(() => {
		const s = stage.value;
		if (!s || document.hidden || document.querySelector('dialog[open]')) {
			return;
		}
		if (bubble.value?.passing && Math.abs(scrollY - from) > 170) {
			hush();
		}
		/* The camp is inside the work section, so the last match wins */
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

async function welcome() {
	const { greet } = await import('../lib/play/hello');
	watch(lang, to => greet(to, { card: async i => (await pack.value?.picture(i)) ?? null }), { immediate: true });
}

onBeforeMount(initCalm);
onMounted(async () => {
	cleanups.push(glideLinks(), receiveVisits(() => sheet.value));
	unfold();
	/* Until the 3D is ready the name is a picture, so it gets ready while the rest hydrates */
	const parts = Promise.all([import('../stage/home/stage'), model('head'), model('headLight')]);
	await whole;
	secrets.load();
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

	const [{ Stage }, head, light] = await parts;
	try {
		stage.value = new Stage({
			canvas: canvas.value!,
			hero: hero.value!.section!,
			word: hero.value!.word!,
			end: end.value!.section!,
			endWord: end.value!.word!,
			strip: end.value!.strip!,
			nook: end.value!.nook!,
			stairs: work.value!.stairs!,
			camp: document.getElementById('scouts')!,
			handle: handle.value!,
		});
	} catch {
		document.documentElement.classList.add('no-webgl');
		void welcome();
		return;
	}
	const s = stage.value;
	if (import.meta.env.DEV) {
		Object.assign(window, { stage: s });
	}
	cleanups.push(() => s.dispose());
	s.setLanguage(lang.value);
	s.arrive(head, light);
	s.wear(isSoundOn());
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
		} else if (e.type === 'awake') {
			say(b.awake);
		} else if (e.type === 'poke') {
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

	await s.warm();
	/* Ends the current bounce, so the picture and the 3D are in the same place */
	const [bounce] = hero.value!.word!.querySelector('img')!.getAnimations();
	if (bounce) {
		bounce.effect!.updateTiming({ iterations: bounce.effect!.getComputedTiming().currentIteration! + 1 });
		await bounce.finished;
	}
	s.enter();
	document.documentElement.classList.add('is-ready');
	if (lynxOn.value) {
		s.setLynx(true);
	}
	setTimeout(() => {
		if (!pulled && scrollY < innerHeight * 0.3) {
			const foreign = lang.value === 'es' && !/^(es|ca|gl|eu)/.test(navigator.language);
			say(foreign ? dictionaries.en.bubbles.english : text().hero.hint, { seconds: 7, action: foreign ? { label: 'English', run: () => void change('en') } : undefined });
			hint = bubble.value?.id ?? 0;
		}
	}, 1700);
	s.arriveCat(await model('orange'));
	s.dress(await model('scarf'));
	void welcome();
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
		<PackSection ref="pack" />
		<SpiralBinding color="pink" />
		<ProjectsSection ref="projects" />
		<WorkSection ref="work" />
		<SpiralBinding color="yellow" />
		<TalksSection ref="talks" />
		<SpiralBinding color="green" />
	</main>
	<EndSection ref="end" />
	<canvas ref="canvas" class="stage" aria-hidden="true" />
	<button ref="handle" type="button" class="grip" data-mode="hero" :aria-label="dictionaries[lang].hero.head" />
	<SpeechBubble />
	<component :is="sheetView" v-if="sheetView" ref="sheet" @language="change" @closed="comeBack" />
</template>
