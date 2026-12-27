<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useText } from '../i18n';
import { bars, digits } from '../lib/barcode';
import { model } from '../lib/models';
import { say } from '../lib/say';
import { SECRETS, secrets } from '../lib/secrets';
import { sound } from '../sound';
import type { PartName, Unboxed } from '../stage/unboxed';
import TiltTitle from './TiltTitle.vue';

const { t, fill } = useText();
const section = useTemplateRef<HTMLElement>('section');
const view = useTemplateRef<HTMLElement>('view');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const lines = useTemplateRef<SVGSVGElement>('lines');
const list = useTemplateRef<HTMLElement>('list');
const names: PartName[] = ['hair', 'headphones', 'brows', 'eyes', 'spring'];
const active = ref<PartName | null>(null);
const ready = ref(false);
const scanned = ref(false);
const { count, total, found } = secrets;
let unboxed: Unboxed | undefined;
let remove: (() => void) | undefined;
let watch: IntersectionObserver | undefined;

function pop(part: PartName | null) {
	active.value = part;
	unboxed?.pop(part);
}

function spread() {
	const el = view.value;
	if (!el || !unboxed) {
		return;
	}
	const r = el.getBoundingClientRect();
	const vh = innerHeight;
	const into = (vh * 0.82 - r.top) / (vh * 0.62);
	const out = (section.value!.getBoundingClientRect().bottom - vh * 0.25) / (vh * 0.4);
	unboxed.amount = Math.max(0, Math.min(1, into, out));
}

/** The leader lines go from each label to its part, wherever the part is now. */
function draw(at: Record<PartName, { x: number; y: number }>) {
	if (!lines.value || !list.value || !view.value) {
		return;
	}
	const home = view.value.getBoundingClientRect();
	names.forEach((name, i) => {
		const label = (list.value!.children[i] as HTMLElement).getBoundingClientRect();
		const isLeft = label.left + label.width / 2 < home.left + home.width / 2;
		const x = (isLeft ? label.right + 6 : label.left - 6) - home.left;
		const y = label.top + 13 - home.top;
		const p = at[name];
		const path = lines.value!.children[i * 2]!;
		const dot = lines.value!.children[i * 2 + 1]!;
		path.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}C${(x + (p.x - x) * 0.55).toFixed(1)} ${y.toFixed(1)} ${(x + (p.x - x) * 0.6).toFixed(1)} ${p.y.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
		dot.setAttribute('cx', p.x.toFixed(1));
		dot.setAttribute('cy', p.y.toFixed(1));
	});
}

function scan() {
	scanned.value = true;
	sound.beep();
	secrets.find('barcode');
	say(t.value.box.barcodeRead);
	setTimeout(() => {
		scanned.value = false;
	}, 900);
}

onMounted(() => {
	watch = new IntersectionObserver(async ([entry]) => {
		if (!entry!.isIntersecting) {
			return;
		}
		watch?.disconnect();
		const [{ Unboxed: Box }, { workshop }, meshes] = await Promise.all([import('../stage/unboxed'), import('../stage/workshop'), model('head')]);
		const shop = workshop();
		if (!shop || !canvas.value) {
			return;
		}
		unboxed = new Box(canvas.value, meshes);
		unboxed.onPlace = draw;
		remove = shop.add(unboxed);
		ready.value = true;
		spread();
	}, { rootMargin: '900px' });
	watch.observe(section.value!);
	addEventListener('scroll', spread, { passive: true });
});
onBeforeUnmount(() => {
	watch?.disconnect();
	remove?.();
	unboxed?.dispose();
	removeEventListener('scroll', spread);
});
</script>

<template>
	<section id="quien-soy" ref="section" class="box is-field">
		<div class="box__inner">
			<div class="box__head">
				<TiltTitle class="title" :text="t.box.title" />
				<p class="lead">{{ t.box.text }}</p>
			</div>
			<div ref="view" class="box__view" :class="{ 'is-ready': ready }">
				<canvas ref="canvas" class="box__canvas" aria-hidden="true" />
				<svg ref="lines" class="box__lines" aria-hidden="true"><template v-for="name in names" :key="name"><path :class="{ 'is-active': active === name }" /><circle r="5" :class="{ 'is-active': active === name }" /></template></svg>
				<ul ref="list" class="box__parts">
					<li v-for="name in names" :key="name" :class="[`part-${name}`, { 'is-active': active === name }]" @pointerenter="$event.pointerType === 'mouse' && pop(name)" @pointerleave="$event.pointerType === 'mouse' && pop(null)" @click="pop(active === name ? null : name)">
						<strong>{{ t.box.parts[name][0] }}</strong>
						<span>{{ t.box.parts[name][1] }}</span>
					</li>
				</ul>
			</div>
			<div class="box__side">
				<h3 class="visually-hidden">{{ t.box.spec }}</h3>
				<dl class="spec">
					<div v-for="[label, value] in t.box.specs" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
				</dl>
				<div class="box__foot">
					<button type="button" class="barcode" :class="{ 'is-scanned': scanned }" :aria-label="`${t.box.barcode} ${digits}`" @click="scan">
						<svg viewBox="-11 -4 113 62" aria-hidden="true"><path :d="bars" /><text x="-9" y="54">{{ digits[0] }}</text><text x="4" y="54" textLength="40">{{ digits.slice(1, 7) }}</text><text x="51" y="54" textLength="40">{{ digits.slice(7) }}</text></svg>
						<i aria-hidden="true" />
					</button>
					<div class="pieces">
						<p>{{ t.box.warning }}</p>
						<ul class="pieces__list" role="list">
							<li v-for="(secret, i) in SECRETS" :key="secret" :class="[{ 'is-found': found.includes(secret) }, `is-${['yellow', 'pink', 'green', 'blue'][i % 4]}`]" :title="found.includes(secret) ? t.secrets[secret] : t.box.hidden">
								<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M4 5C9 2 19 3 20 5.500S9 8.500 4 11s15 0 16 2.500S9 16.500 4 19s15 0 16 2.500S9 24.500 4 26" /></svg>
								<span class="visually-hidden">{{ found.includes(secret) ? t.secrets[secret] : t.box.hidden }}</span>
							</li>
						</ul>
						<p class="pieces__count">{{ count === total ? fill(t.box.foundAll, { total }) : fill(t.box.found, { n: count, total }) }}</p>
					</div>
				</div>
			</div>
		</div>
	</section>
</template>
