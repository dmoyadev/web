import { type InjectionKey, type Ref, computed, inject, ref } from 'vue';
import { en } from './en';
import { es } from './es';

export type Lang = 'es' | 'en';
export const dictionaries = { es, en };
export const LANG: InjectionKey<Ref<Lang>> = Symbol('lang');

export function useText() {
	const lang = inject(LANG, ref<Lang>('es'));
	const t = computed(() => dictionaries[lang.value]);
	/** Picks the right side of a { es, en } pair, for texts that live next to their data. */
	const pick = <T>(pair: { es: T; en: T }) => pair[lang.value];
	const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
	return { lang, t, pick, fill };
}
