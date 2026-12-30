<script setup lang="ts">
import { HEAD, NECK } from '../../lib/mark';
</script>

<template>
	<!-- eslint-disable vue/no-v-html -->
	<svg
		class="logo-mark"
		viewBox="0 0 32 40"
		aria-hidden="true"
	>
		<g
			class="logo-mark__neck"
			v-html="NECK"
		/>
		<g
			class="logo-mark__head"
			v-html="HEAD"
		/>
	</svg>
</template>
