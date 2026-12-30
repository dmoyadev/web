import { computed, ref } from 'vue';

export const SECRETS = ['dizzy', 'headphones', 'barcode', 'cats', 'blow'] as const;
export type Secret = (typeof SECRETS)[number];
export type CatName = 'orange' | 'calico';

const KEY = 'dmoyadev:secrets';
const PETTED = 'dmoyadev:cats';
const found = ref<Secret[]>([]);
const cats = new Set<CatName>();
const listeners = new Set<(s: Secret, count: number) => void>();

const read = (key: string) => {
	try {
		const kept = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown;
		return Array.isArray(kept) ? kept : [];
	} catch {
		/* private mode, or something odd stored */
		return [];
	}
};
const keep = (key: string, value: unknown) => {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* private mode */
	}
};

export const secrets = {
	found,
	count: computed(() => found.value.length),
	total: SECRETS.length,
	all: computed(() => found.value.length === SECRETS.length),
	load() {
		const kept = read(KEY);
		found.value = SECRETS.filter(s => kept.includes(s));
		for (const cat of read(PETTED)) {
			cats.add(cat as CatName);
		}
	},
	find(secret: Secret) {
		if (found.value.includes(secret)) {
			return false;
		}
		found.value = SECRETS.filter(s => s === secret || found.value.includes(s));
		keep(KEY, found.value);
		for (const run of listeners) {
			run(secret, found.value.length);
		}
		return true;
	},
	/** True if this one completes the pair. */
	pet(cat: CatName) {
		cats.add(cat);
		keep(PETTED, [...cats]);
		return cats.size === 2 && this.find('cats');
	},
	cheat() {
		for (const s of SECRETS) {
			found.value = SECRETS.filter(x => x === s || found.value.includes(x));
		}
		keep(KEY, found.value);
		for (const run of listeners) {
			run('blow', found.value.length);
		}
	},
	on(run: (s: Secret, count: number) => void) {
		listeners.add(run);
		return () => listeners.delete(run);
	},
};
