import { ref } from 'vue';

export const labOpen = ref(false);
let from: HTMLElement | null = null;

export function toggleLab(open = !labOpen.value) {
	if (open === labOpen.value) {
		return;
	}
	if (open) {
		from = document.activeElement as HTMLElement | null;
	}
	labOpen.value = open;
	if (!open) {
		from?.focus({ preventScroll: true });
	}
}
