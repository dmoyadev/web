<script setup lang="ts">
import { ref } from 'vue';
import { chest } from '../../data/projects';
import { useText } from '../../i18n';
import { projectUrl } from '../../lib/routing/routes';
import { sound } from '../../sound';
import CoilLink from '../ui/CoilLink.vue';
import DrawerCat from './DrawerCat.vue';

const { t, lang, pick } = useText();
const open = ref<string[]>([]);
const shaking = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

function toggle(id: string, index: number) {
	const isOpen = open.value.includes(id);
	open.value = isOpen
		? open.value.filter((openId) => openId !== id)
		: [...open.value, id];
	sound.thud();
	if (!isOpen) {
		sound.boing(0.3, 190 - index * 22);
	}
	shaking.value = false;
	clearTimeout(timer);
	requestAnimationFrame(() => {
		shaking.value = true;
		timer = setTimeout(() => {
			shaking.value = false;
		}, 900);
	});
}
</script>

<template>
	<div
		class="chest"
		:class="{ 'is-shaking': shaking }"
	>
		<div class="chest__say">
			<h3>
				{{ t.projects.chest }}
			</h3>
			<p>
				{{ t.projects.chestText }}
			</p>
			<CoilLink href="https://github.com/dmoyadev?tab=repositories">
				{{ t.projects.all }}
			</CoilLink>
		</div>
		<div class="chest__body">
			<div
				class="chest__top"
				aria-hidden="true"
			/>
			<div class="chest__frame">
				<div
					v-for="(drawer, i) in chest"
					:key="drawer.id"
					class="drawer"
					:class="[`is-${drawer.color}`, { 'is-open': open.includes(drawer.id) }]"
				>
					<h4 class="drawer__front">
						<button
							type="button"
							:aria-expanded="open.includes(drawer.id)"
							:aria-controls="`cajon-${drawer.id}`"
							@click="toggle(drawer.id, i)"
							@pointerenter="$event.pointerType === 'mouse' && sound.hover(i + 2)"
						>
							<span class="drawer__label">
								{{ pick(drawer.name) }}
							</span>
							<i
								class="drawer__knob"
								aria-hidden="true"
							/>
						</button>
					</h4>
					<div
						:id="`cajon-${drawer.id}`"
						class="drawer__inside"
						:inert="!open.includes(drawer.id)"
					>
						<div class="drawer__clip">
							<ul
								class="drawer__list"
								role="list"
							>
								<li
									v-for="(item, row) in drawer.items"
									:key="item.name.en"
									:data-grows="'id' in item ? '' : undefined"
									:style="{ '--i': row }"
								>
									<a
										v-if="'id' in item"
										class="drawer__name"
										:href="projectUrl(lang, item.id)"
										:data-project="item.id"
										@pointerenter="$event.pointerType === 'mouse' && sound.hover(row + 4)"
										@pointerdown="sound.press()"
										@pointerup="sound.release()"
									>
										{{ pick(item.name) }}&#8288;<svg
											viewBox="0 0 30 16"
											aria-hidden="true"
										>
											<path d="M2 10c2-6 5-6 6 0s3 5 5 0 4-6 5 0 3 2 6-1" />
											<path d="m19 3 8 5-6 6" />
										</svg>
									</a>
									<span
										v-else
										class="drawer__name"
									>
										{{ pick(item.name) }}
									</span>
									<span class="drawer__year">
										{{ item.year }}
									</span>
									<p>
										{{ pick(item.text) }}
									</p>
								</li>
							</ul>
							<DrawerCat
								v-if="drawer.cat"
								:open="open.includes(drawer.id)"
							/>
						</div>
					</div>
				</div>
			</div>
			<div
				class="chest__legs"
				aria-hidden="true"
			>
				<svg
					v-for="n in 2"
					:key="n"
					viewBox="0 0 60 64"
					preserveAspectRatio="none"
				>
					<path
						class="is-back"
						d="M52 17C46 26 14 24 8 31M52 38C46 47 14 45 8 52"
					/>
					<path d="M8 9C14 1 46 8 52 17M8 31c6-8 38-1 44 7M8 52c6-8 38-3 44 5" />
				</svg>
			</div>
		</div>
	</div>
</template>
