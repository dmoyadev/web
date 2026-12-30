import '../styles/main.scss';
import { createApp, createSSRApp } from 'vue';
import type { Lang } from '../i18n';
import { projectAt } from '../lib/routing/routes';
import ProjectShell from '../pages/ProjectShell.vue';

const root = document.documentElement;
/* In dev there's one HTML for all of them, so take it from the URL */
const id = root.dataset.project ?? projectAt(location.pathname)!;
const lang: Lang =
	root.lang === 'en' || (import.meta.env.DEV && location.pathname.startsWith('/en/'))
		? 'en'
		: 'es';
root.lang = lang;
const make = document.querySelector('#app')!.childElementCount
	? createSSRApp
	: createApp;
make(ProjectShell, { id, lang }).mount('#app');
