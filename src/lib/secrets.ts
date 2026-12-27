import { computed, ref } from 'vue';

/** The silly things hidden around the page, and which ones this visitor has found. */
export const SECRETS = ['pull', 'dizzy', 'headphones', 'song', 'cat', 'barcode', 'blow', 'lynx', 'asleep', 'fly'] as const;
export type Secret = (typeof SECRETS)[number];

const KEY = 'dmoyadev:secrets';
const found = ref<Secret[]>([]);
const listeners = new Set<(s: Secret, count: number) => void>();

export const secrets = {
	found,
	count: computed(() => found.value.length),
	total: SECRETS.length,
	load() {
		try {
			const kept = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
			if (Array.isArray(kept)) {
				found.value = SECRETS.filter(s => kept.includes(s));
			}
		} catch {
			/* nothing kept, nothing lost */
		}
	},
	find(secret: Secret) {
		if (found.value.includes(secret)) {
			return;
		}
		found.value = [...found.value, secret];
		try {
			localStorage.setItem(KEY, JSON.stringify(found.value));
		} catch {
			/* private mode */
		}
		for (const run of listeners) {
			run(secret, found.value.length);
		}
	},
	on(run: (s: Secret, count: number) => void) {
		listeners.add(run);
		return () => listeners.delete(run);
	},
};
