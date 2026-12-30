<script setup lang="ts">
import '../../styles/project-page.scss';
import { computed, nextTick, provide, useTemplateRef, watch } from 'vue';
import { pages, type Part } from '../../data/pages';
import { all, type CardColor, find, type Star } from '../../data/projects';
import { type ShotName, shots } from '../../data/shots';
import { type Lang, useText } from '../../i18n';
import { homeUrl, projectUrl } from '../../lib/routing/routes';
import { sound } from '../../sound';
import LangSwitch from '../layout/LangSwitch.vue';
import SoundKnob from '../layout/SoundKnob.vue';
import ToyButton from '../projects/ToyButton.vue';
import CoilLink from '../ui/CoilLink.vue';
import LogoMark from '../ui/LogoMark.vue';
import SpiralBinding from '../ui/SpiralBinding.vue';
import SpringButton from '../ui/SpringButton.vue';
import TiltTitle from '../ui/TiltTitle.vue';
import CommandLine from './CommandLine.vue';
import KeyCaps from './KeyCaps.vue';
import NeckRail from './NeckRail.vue';
import OutfitPicker from './OutfitPicker.vue';
import RichText from './RichText.vue';
import ShotFrame from './ShotFrame.vue';
import ShotZoom from './ShotZoom.vue';
import StickerRow from './StickerRow.vue';
import { ZOOM } from './zoom';

const props = defineProps<{ id: string; sheet?: boolean }>();
const emit = defineEmits<{ language: [Lang]; close: [] }>();
const { t, lang, pick } = useText();
const root = useTemplateRef<HTMLElement>('root');
const lens = useTemplateRef<InstanceType<typeof ShotZoom>>('lens');
provide(ZOOM, (name) => void lens.value?.open(name));

const project = computed(() => find(props.id)!);
const page = computed(() => pages[props.id]!);
const next = computed(() => all[(all.indexOf(project.value) + 1) % all.length]!);
const name = computed(() => pick(project.value.name));
/** Inside the sheet it goes under the title of the home page. */
const sub = computed(() => (props.sheet ? 'h3' : 'h2'));
const longest = (text: string) => Math.max(5, ...text.split(' ').map((word) => word.length));
const addresses = computed(() => ({
	es: projectUrl('es', props.id),
	en: projectUrl('en', props.id),
}));

const coils: Record<CardColor, string> = {
	blue: '#fff05e',
	yellow: '#ff5ed6',
	pink: '#fff05e',
	paper: '#ff5ed6',
	green: '#ff5ed6',
};
const wires = {
	blue: 'yellow',
	yellow: 'pink',
	pink: 'blue',
	paper: 'pink',
	green: 'blue',
} as const;
const TINTS = ['yellow', 'pink', 'blue'] as const;

const shotsOf = (part: Part): ShotName[] =>
	Array.isArray(part.shots)
		? part.shots
		: (part.shots?.[lang.value] ?? []);
const sizesOf = (part: Part) => {
	if (!part.wide) {
		return undefined;
	}
	return shotsOf(part).length > 1
		? '(min-width: 1000px) 42vw, 90vw'
		: '(min-width: 1300px) 1160px, 90vw';
};
const isNote = (part: Part) => !part.shots && !part.outfits && !part.command && !part.keys;
/** Parts with only text are grouped as notes. The rest alternate sides. */
const blocks = computed(() => {
	const out: ({ notes: Part[] } | { part: Part; back: boolean })[] = [];
	let side = false;
	for (const part of page.value.parts) {
		const last = out.at(-1);
		if (isNote(part)) {
			if (last && 'notes' in last) {
				last.notes.push(part);
			} else {
				out.push({ notes: [part] });
			}
		} else {
			out.push({ part, back: side });
			side = part.wide || part.keys ? side : !side;
		}
	}
	return out;
});

watch(
	() => props.id,
	async () => {
		await nextTick();
		root.value?.scrollTo({ top: 0, behavior: 'instant' });
	},
);

defineExpose({ root });
</script>

<template>
	<component
		:is="sheet ? 'article' : 'div'"
		ref="root"
		class="page"
		:class="[`is-${project.color}`, { 'is-sheet': sheet }]"
	>
		<header class="page__top">
			<component
				:is="sheet ? 'button' : 'a'"
				class="page__back pill"
				:type="sheet && 'button'"
				:href="sheet ? undefined : homeUrl(lang, '#proyectos')"
				:aria-label="t.page.backHome"
				@pointerdown="sound.press()"
				@pointerup="sound.release()"
				@click="sheet && emit('close')"
			>
				<svg
					class="page__arrow"
					viewBox="0 0 30 24"
					aria-hidden="true"
				>
					<path d="M11 4 3.500 12l7.500 8" />
					<path d="M4.500 12c3-4.500 5.500-4.500 7 0s4 4.500 5.500 0 4-4.500 5.500 0 3 3.500 5 2.500" />
				</svg>
				<LogoMark />
				<span>
					{{ t.page.back }}
				</span>
			</component>
			<div class="top__tools">
				<LangSwitch
					:to="addresses"
					@language="emit('language', $event)"
				/>
				<SoundKnob />
			</div>
		</header>
		<NeckRail />
		<component :is="sheet ? 'div' : 'main'">
			<section
				class="page__hero"
				:class="{
					'has-toy': project.toy,
					'has-phone': page.cover && shots[page.cover].kind !== 'browser',
				}"
			>
				<div class="page__say">
					<p class="card__label">
						{{ pick(page.kind) }}, {{ project.year }}
					</p>
					<TiltTitle
						:key="name"
						:tag="sheet ? 'h2' : 'h1'"
						class="page__name"
						:text="name"
						:style="{ '--longest': longest(name) }"
					/>
					<p class="page__lead">
						{{ pick(page.lead) }}
					</p>
					<div
						v-if="page.links.length"
						class="buttons"
					>
						<SpringButton
							:href="page.links[0]!.href"
							color="ink"
						>
							{{ pick(page.links[0]!.label) }}
						</SpringButton>
						<CoilLink
							v-for="link in page.links.slice(1)"
							:key="link.href"
							:href="link.href"
						>
							{{ pick(link.label) }}
						</CoilLink>
					</div>
				</div>
				<div class="page__show">
					<ToyButton
						v-if="project.toy"
						class="page__toy"
						:piece="(project as Star)"
						:coil="coils[project.color]"
					/>
					<ShotFrame
						v-else-if="page.cover"
						:name="page.cover"
						first
						sizes="(min-width: 1000px) 46vw, 88vw"
					/>
				</div>
			</section>
			<SpiralBinding :color="wires[project.color]" />

			<div class="page__body">
				<template
					v-for="(block, i) in blocks"
					:key="i"
				>
					<div
						v-if="'notes' in block"
						class="notes"
						:class="{ 'is-alone': block.notes.length === 1 }"
					>
						<section
							v-for="(note, j) in block.notes"
							:key="note.title.en"
							class="note"
							:class="`is-${TINTS[(i + j) % 3]}`"
						>
							<component
								:is="sub"
								class="part__title"
							>
								{{ pick(note.title) }}
							</component>
							<p>
								<RichText :text="pick(note.text)" />
							</p>
						</section>
					</div>
					<section
						v-else
						class="part"
						:class="{
							'is-back': block.back,
							'is-wide': block.part.wide,
							'is-fan': shotsOf(block.part).length > 2,
						}"
					>
						<div class="part__say">
							<component
								:is="sub"
								class="part__title"
							>
								{{ pick(block.part.title) }}
							</component>
							<p>
								<RichText :text="pick(block.part.text)" />
							</p>
						</div>
						<div
							class="part__show"
							:class="{ 'is-pair': shotsOf(block.part).length === 2 }"
						>
							<CommandLine
								v-if="block.part.command"
								:line="block.part.command"
							/>
							<KeyCaps
								v-else-if="block.part.keys"
								:keys="block.part.keys"
							/>
							<OutfitPicker
								v-else-if="block.part.outfits"
								:outfits="block.part.outfits"
							/>
							<template v-else>
								<ShotFrame
									v-for="(shot, j) in shotsOf(block.part)"
									:key="shot"
									:name="shot"
									:tint="TINTS[(i + j) % 3]"
									:sizes="sizesOf(block.part)"
								/>
							</template>
						</div>
					</section>
				</template>

				<div
					v-if="page.stack.length || page.bits"
					class="page__extras"
				>
					<section v-if="page.stack.length">
						<component
							:is="sub"
							class="part__title is-small"
						>
							{{ t.page.stack }}
						</component>
						<StickerRow
							:key="id"
							:names="page.stack"
						/>
					</section>
					<section v-if="page.bits">
						<component
							:is="sub"
							class="part__title is-small"
						>
							{{ t.page.bits }}
						</component>
						<ul
							class="bits"
							role="list"
						>
							<li
								v-for="bit in page.bits"
								:key="bit.en"
							>
								<RichText :text="pick(bit)" />
							</li>
						</ul>
					</section>
				</div>

				<section class="page__bye">
					<component
						:is="sub"
						class="part__title"
					>
						{{ t.page.byeTitle }}
					</component>
					<p>
						{{ t.page.byeText }}
					</p>
					<div class="buttons">
						<SpringButton
							:href="homeUrl(lang, '#contacto')"
							data-place="#contacto"
						>
							{{ t.page.write }}
						</SpringButton>
						<CoilLink
							:href="homeUrl(lang, '#proyectos')"
							data-place="#proyectos"
						>
							{{ t.page.all }}
						</CoilLink>
					</div>
				</section>
			</div>
		</component>
		<component
			:is="sheet ? 'div' : 'nav'"
			class="page__more"
			:aria-label="sheet ? undefined : t.page.more"
		>
			<a
				class="page__next"
				:class="`is-${next.color}`"
				:href="projectUrl(lang, next.id)"
				:data-project="next.id"
				data-grows
				@pointerdown="sound.press()"
				@pointerup="sound.release()"
			>
				<span class="page__next-label">
					{{ t.page.next }}
				</span>
				<span
					class="page__next-name"
					:style="{ '--longest': longest(pick(next.name)) }"
				>
					{{ pick(next.name) }}
				</span>
				<svg
					class="page__next-arrow"
					viewBox="0 0 120 40"
					aria-hidden="true"
				>
					<path d="M3 24c7-18 17-18 21 0s11 18 16 0 12-18 17 0 11 18 16 0 12-18 17 0 9 8 17 2" />
					<path d="m96 12 20 13-22 10" />
				</svg>
			</a>
		</component>
		<ShotZoom ref="lens" />
	</component>
</template>
