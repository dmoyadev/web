import { createApp, createSSRApp } from 'vue';
import App from './App.vue';
import type { Lang } from './i18n';
import './styles/main.css';

const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'es';
/* In development there is nothing rendered yet */
const make = document.querySelector('#app')!.childElementCount ? createSSRApp : createApp;
make(App, { lang }).mount('#app');
