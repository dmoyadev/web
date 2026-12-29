import type { Lang } from '../i18n';

/** Where each page is, from the root of the site and with nothing in front. The build uses them too. */
export const homePath = (lang: Lang) => (lang === 'en' ? 'en/' : '');
export const projectPath = (lang: Lang, id: string) => (lang === 'en' ? `en/projects/${id}/` : `proyectos/${id}/`);
