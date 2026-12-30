<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useText } from '../../i18n';
import { number } from '../../i18n/format';
import { email, hasEmail } from '../../lib/email';
import { labOpen, toggleLab } from '../../lib/play/lab';
import { stage } from '../../lib/play/say';
import { sound } from '../../sound';
import CoilLink from '../ui/CoilLink.vue';
import SpringButton from '../ui/SpringButton.vue';

const { t, lang, fill } = useText();
const section = useTemplateRef<HTMLElement>('section');
const word = useTemplateRef<HTMLElement>('word');
const strip = useTemplateRef<HTMLElement>('strip');
const nook = useTemplateRef<HTMLElement>('nook');
const neck = ref(9600);
const lost = ref('/404.html');
const copied = ref('');
let timer: ReturnType<typeof setInterval> | undefined;
let forget: ReturnType<typeof setTimeout> | undefined;

const line = computed(() =>
	fill(t.value.end.neck, {
		px: number(lang.value, neck.value),
		cm: number(lang.value, (neck.value / 96) * 2.54),
	}),
);

function letGo() {
	if (stage.value) {
		stage.value.letGo();
	} else {
		scrollTo({ top: 0, behavior: 'smooth' });
		sound.whoosh();
	}
}

async function copy() {
	const mail = email();
	try {
		await navigator.clipboard.writeText(mail);
		copied.value = fill(t.value.end.mailCopied, { mail });
		sound.tada();
	} catch {
		copied.value = mail;
		sound.pop(3);
	}
	clearTimeout(forget);
	forget = setTimeout(() => {
		copied.value = '';
	}, 6000);
}

function lab() {
	toggleLab(true);
	sound.boing(0.45, 220);
}

onMounted(() => {
	/* Relative to the scripts, because the page can be / or /en/ */
	lost.value = import.meta.env.DEV
		? '/404.html'
		: new URL(/* @vite-ignore */ '../404.html', import.meta.url).href;
	timer = setInterval(() => {
		const length = stage.value?.neckLength ?? document.documentElement.scrollHeight - innerHeight;
		if (length > 300) {
			neck.value = length;
		}
	}, 250);
});
onBeforeUnmount(() => {
	clearInterval(timer);
	clearTimeout(forget);
});
defineExpose({ section, word, strip, nook });
</script>

<template>
	<footer
		id="contacto"
		ref="section"
		class="end"
	>
		<div
			ref="word"
			class="end__word"
			aria-hidden="true"
		>
			<img
				class="end__poster"
				src="../../assets/img/ea.webp"
				width="1108"
				height="612"
				alt=""
				decoding="async"
				loading="lazy"
			>
		</div>
		<div class="end__text">
			<div class="end__say">
				<h2>
					{{ t.end.title }}
				</h2>
				<p>
					{{ t.end.what }}
				</p>
				<p class="end__ask">
					{{ t.end.text }}
				</p>
				<div class="buttons">
					<SpringButton
						href="https://www.linkedin.com/in/dmoyadev/"
						rel="me noopener"
					>
						{{ t.end.linkedin }}
					</SpringButton>
					<SpringButton
						v-if="hasEmail"
						class="end__mail"
						color="ink"
						@click="copy"
					>
						{{ copied || t.end.mail }}
					</SpringButton>
					<span
						class="visually-hidden"
						role="status"
					>
						{{ copied }}
					</span>
					<CoilLink
						href="https://github.com/dmoyadev"
						rel="me noopener"
					>
						{{ t.end.github }}
					</CoilLink>
					<CoilLink href="https://buymeacoffee.com/dmoyadev">
						{{ t.end.treat }}
					</CoilLink>
				</div>
			</div>
			<div class="end__neck">
				<p>
					{{ line }}
				</p>
				<SpringButton
					color="pink"
					@pointerdown="stage?.brace(true)"
					@pointerup="stage?.brace(false)"
					@pointercancel="stage?.brace(false)"
					@pointerleave="stage?.brace(false)"
					@click="letGo"
				>
					{{ t.end.letGo }}
				</SpringButton>
				<!-- On small windows his head comes down here -->
				<div
					ref="nook"
					class="end__nook"
					aria-hidden="true"
				/>
			</div>
		</div>
		<div
			ref="strip"
			class="strip"
		>
			<p>
				{{ t.end.made }}
				<button
					type="button"
					:aria-expanded="labOpen"
					:aria-controls="labOpen ? 'taller' : undefined"
					@click="lab"
				>
					{{ t.end.springs }}
				</button>. {{ t.end.rest }}
			</p>
			<p>
				<a
					:href="lost"
					@pointerdown="sound.press()"
					@pointerup="sound.release()"
				>
					{{ t.end.lost }}
				</a>
			</p>
		</div>
	</footer>
</template>
