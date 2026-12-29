<script setup lang="ts">
import { useText } from '../i18n';
import { sound } from '../sound';

/** A plastic button on two real springs. They squash when you press it and overshoot when you let go. */
withDefaults(defineProps<{ href?: string; color?: 'yellow' | 'pink' | 'green' | 'blue' | 'paper' | 'ink'; small?: boolean; pressed?: boolean; disabled?: boolean }>(), { href: undefined, color: 'yellow', pressed: undefined });
defineEmits<{ click: [MouseEvent] }>();
const { t } = useText();

/** Other sites and documents open in a tab of their own. */
const outside = (href?: string) => (href && /^https?:|\.pdf$/.test(href) ? { target: '_blank', rel: 'noopener' } : { target: undefined });
</script>

<template>
	<component
		:is="href ? 'a' : 'button'"
		:href="href"
		:type="href ? undefined : 'button'"
		v-bind="outside(href)"
		class="spring-button"
		:class="[`is-${color}`, { 'is-small': small }]"
		:aria-pressed="pressed"
		:aria-disabled="disabled || undefined"
		@pointerdown="sound.press()"
		@pointerup="sound.release()"
		@pointerenter="($event as PointerEvent).pointerType === 'mouse' && sound.hover()"
		@click="$emit('click', $event)"
	>
		<span class="spring-button__cap"><slot /><span v-if="outside(href).target" class="visually-hidden">{{ t.meta.newTab }}</span></span>
		<span class="spring-button__base" aria-hidden="true">
			<svg v-for="n in 2" :key="n" viewBox="0 0 34 20" preserveAspectRatio="none"><path class="is-back" d="M31 6.500C28 9.500 6 8.500 3 11M31 14C28 17 6 16 3 18" /><path d="M3 3C6 .5 28 3 31 6.500M3 11c3-3 25 0 28 3" /></svg>
		</span>
	</component>
</template>
