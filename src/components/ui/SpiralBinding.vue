<script setup lang="ts">
defineProps<{ color: 'yellow' | 'pink' | 'green' | 'blue' }>();
</script>

<template>
	<div
		class="binding"
		:class="`is-${color}`"
		aria-hidden="true"
	>
		<div class="binding__holes" />
		<div class="binding__wire" />
	</div>
</template>
