import type { Lang } from '../../i18n';
import { homePath, projectPath } from './paths';

/**
 * /proyectos/lnx/ and /en/projects/lnx/. On the server they start with a slash and scripts/build.ts
 * makes them relative. In the browser they hang from the scripts, because the site may live in a
 * folder.
 */
const up = '../';
export const root =
	import.meta.env.SSR || import.meta.env.DEV
		? '/'
		: new URL(/* @vite-ignore */ up, import.meta.url).pathname;

export const homeUrl = (lang: Lang, place = '') => `${root}${homePath(lang)}${place}`;
export const projectUrl = (lang: Lang, id: string) => `${root}${projectPath(lang, id)}`;

export const projectAt = (path: string) =>
	path.match(/\/(?:proyectos|en\/projects)\/([\w-]+)\/?$/)?.[1];

/** Inside an iframe the address bar isn't ours. */
export const ownsTheBar = () =>
	window.top === window &&
	(projectAt(location.pathname) !== undefined ||
		location.pathname === homeUrl('es') ||
		location.pathname === homeUrl('en'));
