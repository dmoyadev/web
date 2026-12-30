<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { useText } from '../../i18n';
import SpringButton from '../ui/SpringButton.vue';
import TiltTitle from '../ui/TiltTitle.vue';

const { t } = useText();
const section = useTemplateRef<HTMLElement>('section');
const word = useTemplateRef<HTMLElement>('word');
defineExpose({ section, word });
</script>

<template>
	<section
		id="inicio"
		ref="section"
		class="hero"
	>
		<div
			ref="word"
			class="hero__word"
		>
			<!-- First frame of the 3D, see styles/layout.scss and tools/assets/pictures.mjs -->
			<picture>
				<source
					media="(max-aspect-ratio: 4/5)"
					type="image/avif"
					srcset="
						../../assets/img/dani-tall-700.avif 700w,
						../../assets/img/dani-tall-1140.avif 1140w
					"
					sizes="93vw"
					width="1140"
					height="955"
				>
				<source
					media="(max-aspect-ratio: 4/5)"
					srcset="../../assets/img/dani-tall.webp"
					width="1140"
					height="955"
				>
				<source
					type="image/avif"
					srcset="
						../../assets/img/dani-wide-1000.avif 1000w,
						../../assets/img/dani-wide-1860.avif 1860w
					"
					sizes="105vh"
					width="1860"
					height="962"
				>
				<img
					class="hero__poster"
					src="../../assets/img/dani-wide.webp"
					width="1400"
					height="724"
					:alt="t.meta.image"
					fetchpriority="high"
				>
			</picture>
		</div>
		<div class="hero__text">
			<TiltTitle
				tag="h1"
				class="hero__title"
				:text="t.hero.title"
			/>
			<div class="hero__side">
				<p>
					{{ t.hero.text }}
					<span class="hero__more">
						{{ t.hero.more }}
					</span>
				</p>
				<p class="hero__look">
					<svg
						viewBox="0 0 46 22"
						aria-hidden="true"
					>
						<path d="M4 16C13 18 20 15 20 9.500S12 4 12 9.500 19 18 28 16 36 13 36 8.500 28 3.500 28 9.500 34 18 42 16" />
					</svg>{{ t.hero.look }}
				</p>
				<div class="buttons">
					<SpringButton href="#proyectos">
						{{ t.hero.work }}
					</SpringButton>
					<SpringButton
						href="#contacto"
						color="ink"
					>
						{{ t.hero.hello }}
					</SpringButton>
				</div>
			</div>
		</div>
	</section>
</template>
