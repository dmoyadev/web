import '../styles/main.scss';
import { createApp, createSSRApp } from 'vue';
import type { Lang } from '../i18n';
import App from '../pages/HomePage.vue';

const lang: Lang =
	document.documentElement.lang === 'en' ||
	(import.meta.env.DEV && location.pathname.startsWith('/en/'))
		? 'en'
		: 'es';
/* Nothing is prerendered in dev */
const make = document.querySelector('#app')!.childElementCount
	? createSSRApp
	: createApp;
/* Hydrates in a task of its own, so input can get in between */
setTimeout(() => make(App, { lang }).mount('#app'));
