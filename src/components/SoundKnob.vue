<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useText } from '../i18n';
import { initSound, isSoundOn, onSound, setSound, sound } from '../sound';

/** The switch for the sound: four bars that dance while it is on. */
const { t } = useText();
const on = ref(true);
let forget: (() => void) | undefined;
onMounted(() => {
	on.value = initSound();
	forget = onSound((v) => {
		on.value = v;
	});
});
onBeforeUnmount(() => forget?.());

function toggle() {
	setSound(!isSoundOn());
	sound.pop(3);
}
</script>

<template>
	<button class="knob pill" type="button" :aria-pressed="on" :aria-label="t.header.sound" :title="on ? t.header.soundOn : t.header.soundOff" @click="toggle">
		<span class="bars" :class="{ 'is-on': on }" aria-hidden="true"><i /><i /><i /><i /></span>
	</button>
</template>
