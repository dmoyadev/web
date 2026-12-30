import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { Lang } from '../i18n';
import App from '../pages/HomePage.vue';
import LostPage from '../pages/LostPage.vue';
import ProjectShell from '../pages/ProjectShell.vue';

export const render = (lang: Lang) => renderToString(createSSRApp(App, { lang }));
export const renderProject = (lang: Lang, id: string) =>
	renderToString(createSSRApp(ProjectShell, { id, lang }));
export const renderLost = () => renderToString(createSSRApp(LostPage));
