import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import App from './App.vue';
import LostPage from './LostPage.vue';
import { type Lang, dictionaries } from './i18n';

export const render = (lang: Lang) => renderToString(createSSRApp(App, { lang }));
export const renderLost = () => renderToString(createSSRApp(LostPage));
export { dictionaries };
