import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import App from './App.vue';
import LostPage from './LostPage.vue';
import ProjectShell from './ProjectShell.vue';
import type { Lang } from './i18n';

export const render = (lang: Lang) => renderToString(createSSRApp(App, { lang }));
export const renderProject = (lang: Lang, id: string) => renderToString(createSSRApp(ProjectShell, { id, lang }));
export const renderLost = () => renderToString(createSSRApp(LostPage));
