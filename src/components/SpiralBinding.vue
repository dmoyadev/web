<script setup lang="ts">
/** The spiral that sews one section to the next, as if the page were a notebook. */
defineProps<{ color: 'yellow' | 'pink' | 'green' | 'blue' }>();
</script>

<template>
	<div class="binding" :class="`is-${color}`" aria-hidden="true"><div class="binding__holes" /><div class="binding__wire" /></div>
</template>
