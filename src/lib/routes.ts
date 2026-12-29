import type { Lang } from '../i18n';
import { homePath, projectPath } from './paths';

/**
 * The page of each project has an address of its own in each language: /proyectos/lnx/ and /en/projects/lnx/.
 * On the server everything starts with a slash and scripts/build.ts makes it relative. In the browser it hangs from
 * wherever the scripts are, because the site may live in a folder.
 */
const up = '../';
export const root = import.meta.env.SSR || import.meta.env.DEV ? '/' : new URL(/* @vite-ignore */ up, import.meta.url).pathname;

export const homeUrl = (lang: Lang, place = '') => `${root}${homePath(lang)}${place}`;
export const projectUrl = (lang: Lang, id: string) => `${root}${projectPath(lang, id)}`;

/** Which project an address belongs to, if any. */
export const projectAt = (path: string) => path.match(/\/(?:proyectos|en\/projects)\/([\w-]+)\/?$/)?.[1];

/** Whether the address bar is ours to write in. Inside another page it is not. */
export const ownsTheBar = () => window.top === window && (projectAt(location.pathname) !== undefined || location.pathname === homeUrl('es') || location.pathname === homeUrl('en'));
