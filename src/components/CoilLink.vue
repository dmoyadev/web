<script setup lang="ts">
import { useText } from '../i18n';
import { sound } from '../sound';

/** A link underlined with a spring that gets pulled straight when you point at it. */
const props = defineProps<{ href: string }>();
const { t } = useText();
const outside = /^https?:/.test(props.href) ? { target: '_blank', rel: 'noopener' } : { target: undefined };
</script>

<template>
	<a class="coil-link" :href="href" v-bind="outside" @pointerdown="sound.press()" @pointerup="sound.release()" @pointerenter="$event.pointerType === 'mouse' && sound.hover(7)"><slot /><span v-if="outside.target" class="visually-hidden">{{ t.meta.newTab }}</span></a>
</template>
