import { createApp, createSSRApp } from 'vue';
import App from './App.vue';
import type { Lang } from './i18n';
import './styles/main.css';

const lang: Lang = document.documentElement.lang === 'en' || (import.meta.env.DEV && location.pathname.startsWith('/en/')) ? 'en' : 'es';
/* In development there is nothing rendered yet */
const make = document.querySelector('#app')!.childElementCount ? createSSRApp : createApp;
/* A task for reading the code and another one for this, so there is room for whatever comes up in between */
setTimeout(() => make(App, { lang }).mount('#app'));
