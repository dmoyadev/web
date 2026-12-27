import { ref, shallowRef } from 'vue';
import type { Stage } from '../stage/stage';

/** The stage, once there is one. Null without WebGL. */
export const stage = shallowRef<Stage | null>(null);

export interface Bubble {
	text: string;
	id: number;
	action?: { label: string; run: () => void };
	/** What he says about a section makes way for the next one. */
	passing?: boolean;
}

/** What he is saying right now. */
export const bubble = ref<Bubble | null>(null);
let count = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let since = 0;

/** `gentle` lines wait their turn: they never cut off another one. */
export function say(text: string, options: { seconds?: number; gentle?: boolean; passing?: boolean; action?: Bubble['action'] } = {}) {
	if (!text || (options.gentle && bubble.value && !bubble.value.passing && Date.now() - since < 2600)) {
		return;
	}
	const seconds = options.seconds ?? 1.6 + text.length * 0.055;
	since = Date.now();
	bubble.value = { text, id: ++count, action: options.action, passing: options.passing };
	stage.value?.speak(Math.min(1.8, text.length * 0.04));
	clearTimeout(timer);
	timer = setTimeout(() => {
		bubble.value = null;
	}, seconds * 1000);
}

export function hush() {
	clearTimeout(timer);
	bubble.value = null;
}
