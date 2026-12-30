import type { Lang } from '../../i18n';

/** From the root of the site, without a leading slash. The build uses them too. */
export const homePath = (lang: Lang) => (lang === 'en' ? 'en/' : '');
export const projectPath = (lang: Lang, id: string) =>
	lang === 'en'
		? `en/projects/${id}/`
		: `proyectos/${id}/`;
