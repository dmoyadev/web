<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useText } from '../../i18n';
import { lynxOn } from '../../lib/play/lynx';
import { type Secret, SECRETS, secrets } from '../../lib/play/secrets';
import { isSoundOn, onSound, sound } from '../../sound';

const { t, fill } = useText();
const { found, count, total, all } = secrets;
const list = useTemplateRef<HTMLElement>('list');
const tip = ref<{ index: number; left: number; arrow: number } | null>(null);
const colors = ['yellow', 'pink', 'green', 'orange', 'blue'];

const PRIZE = SECRETS.length;

const icons: Record<Secret, string> = {
	dizzy:
		'M16.300 16.200c-.3-1.700 2.700-1.700 2.700.8 0 3-4.200 3.700-6 .8-2.100-3.600.9-7.800 5-7.300 4.900.5 7.300 5.700 5 10-2.600 4.700-9 5.300-12.700 1.800',
	headphones:
		'M8 19.500v-3a8 8 0 0 1 16 0v3M8 18.500h1.500a1.500 1.500 0 0 1 1.500 1.500v3a1.500 1.500 0 0 1-1.500 1.500H9a1.500 1.500 0 0 1-1.500-1.500v-4zM24 18.500h-1.500A1.500 1.500 0 0 0 21 20v3a1.500 1.500 0 0 0 1.500 1.500h.500a1.500 1.500 0 0 0 1.500-1.500v-4z',
	barcode: 'M7.500 9v14M11 9v14M13.500 9v14M17.500 9v14M20 9v14M24.500 9v14',
	cats: 'M8.500 14.500 7.500 7l5 3.300a12 12 0 0 1 7 0l5-3.300-1 7.500c1 6-2.500 9.700-7.500 9.700s-8.500-3.700-7.500-9.700zM12.700 15.800v1.200M19.300 15.800v1.200M14.500 20.300c.700.700 1.500.2 1.500-.5 0 .700.800 1.200 1.500.5',
	blow: 'M6.500 13h11.500a2.800 2.800 0 1 0-2.800-2.800M6.500 17h16a2.900 2.900 0 1 1-2.900 2.900M6.500 21h7a2.500 2.500 0 1 1-2.500 2.500',
};

/** Without sound he takes the headphones off, so the clue changes. */
const quiet = ref(false);
const clueOf = (secret: Secret) => {
	const [, clue, other] = t.value.secrets[secret]!;
	return quiet.value && other ? other : clue;
};

const current = computed(() => {
	const at = tip.value;
	if (!at) {
		return null;
	}
	const secret = SECRETS[at.index];
	if (!secret) {
		return {
			kind: '',
			text: all.value
				? t.value.box.prizeOpen
				: t.value.box.prize,
		};
	}
	return found.value.includes(secret)
		? {
			kind: t.value.box.foundOne,
			text: t.value.secrets[secret]![0],
		}
		: { kind: t.value.box.clue, text: clueOf(secret) };
});
const label = (secret: Secret) =>
	found.value.includes(secret)
		? `${t.value.box.foundOne}: ${t.value.secrets[secret]![0]}`
		: `${t.value.box.clue}: ${clueOf(secret)}`;

function show(index: number, event: Event) {
	const home = list.value!.getBoundingClientRect();
	const icon = (event.currentTarget as HTMLElement).getBoundingClientRect();
	const x = icon.left + icon.width / 2;
	const half = Math.min(260, innerWidth - 24) / 2;
	const middle = Math.max(12 + half, Math.min(innerWidth - 12 - half, x));
	if (tip.value?.index !== index) {
		sound.tick(index * 2);
	}
	tip.value = { index, left: middle - home.left, arrow: x - middle };
}
const hide = () => {
	tip.value = null;
};

function press(index: number, event: Event) {
	show(index, event);
	if (index === PRIZE && all.value) {
		lynxOn.value = !lynxOn.value;
	}
}

function outside(event: Event) {
	if (tip.value && !list.value?.contains(event.target as Node)) {
		hide();
	}
}
const key = (event: KeyboardEvent) => event.key === 'Escape' && hide();
let still: (() => void) | undefined;
onMounted(() => {
	quiet.value = !isSoundOn();
	still = onSound((on) => {
		quiet.value = !on;
	});
	addEventListener('pointerdown', outside, { passive: true });
	addEventListener('keydown', key);
});
onBeforeUnmount(() => {
	still?.();
	removeEventListener('pointerdown', outside);
	removeEventListener('keydown', key);
});
</script>

<template>
	<div class="pieces">
		<p>
			{{ t.box.warning }}
		</p>
		<ul
			ref="list"
			class="pieces__list"
			role="list"
		>
			<li
				v-for="(secret, i) in SECRETS"
				:key="secret"
				:class="[`is-${colors[i]}`, { 'is-found': found.includes(secret) }]"
			>
				<button
					type="button"
					:aria-label="label(secret)"
					@pointerenter="$event.pointerType === 'mouse' && show(i, $event)"
					@pointerleave="$event.pointerType === 'mouse' && hide()"
					@focus="show(i, $event)"
					@blur="hide"
					@click="press(i, $event)"
				>
					<svg
						viewBox="0 0 32 32"
						aria-hidden="true"
					>
						<circle
							cx="16"
							cy="16"
							r="14"
						/>
						<path
							v-if="found.includes(secret)"
							:d="icons[secret]"
						/>
						<path
							v-else
							class="is-unknown"
							d="M12.500 13a3.600 3.600 0 1 1 5.500 3c-1.400.9-2 1.700-2 3M16 22.700v.1"
						/>
					</svg>
				</button>
			</li>
			<li
				class="pieces__prize"
				:class="{ 'is-found': all }"
			>
				<button
					type="button"
					:aria-label="all ? t.box.prizeOpen : t.box.prize"
					:aria-pressed="all ? lynxOn : undefined"
					@pointerenter="$event.pointerType === 'mouse' && show(PRIZE, $event)"
					@pointerleave="$event.pointerType === 'mouse' && hide()"
					@focus="show(PRIZE, $event)"
					@blur="hide"
					@click="press(PRIZE, $event)"
				>
					<svg
						viewBox="0 0 44 32"
						aria-hidden="true"
					>
						<path d="M4 16C11 5.500 33 5.500 40 16 33 26.500 11 26.500 4 16z" />
						<template v-if="all">
							<circle
								cx="22"
								cy="16"
								r="7"
							/>
							<ellipse
								cx="22"
								cy="16"
								rx="1.900"
								ry="5.700"
							/>
						</template>
						<path
							v-else
							class="is-shut"
							d="M4 16C11 24 33 24 40 16M10.500 21.500 8 25M18 23.700l-1 4M26 23.700l1 4M33.500 21.500 36 25"
						/>
					</svg>
				</button>
			</li>
			<li
				v-if="current"
				class="tip"
				aria-hidden="true"
				:style="{ left: `${tip!.left}px`, '--arrow': `${tip!.arrow}px` }"
			>
				<b v-if="current.kind">
					{{ current.kind }}
				</b>
				{{ current.text }}
			</li>
		</ul>
		<p class="pieces__count">
			{{
				all
					? fill(t.box.foundAll, { total })
					: fill(t.box.found, { number: count, total })
			}}
		</p>
	</div>
</template>
