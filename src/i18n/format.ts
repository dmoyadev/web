import type { Lang } from './index';

/** Dates and numbers, by hand: `Intl` writes the same, but starting it takes longer than bringing its whole section to life. */
const MONTHS: Record<Lang, string[]> = {
	es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
	en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

/** `2019-06` is "junio de 2019", or "jun 2019" if it has to be short. A year on its own stays as it is. */
export function month(lang: Lang, date: string, short = false) {
	const [year, number] = date.split('-');
	if (!number) {
		return date;
	}
	const name = MONTHS[lang][Number(number) - 1]!;
	if (short) {
		return `${name.slice(0, number === '09' ? 4 : 3)} ${year}`;
	}
	return `${name}${lang === 'es' ? ' de' : ''} ${year}`;
}

/** 9600 is "9.600" in Spanish and "9,600" in English. */
export function number(lang: Lang, value: number, decimals = 0) {
	const [group, point] = lang === 'es' ? ['.', ','] : [',', '.'];
	const [whole, rest] = value.toFixed(decimals).split('.');
	return whole!.replace(/\B(?=(\d{3})+$)/g, group) + (rest ? point + rest : '');
}
