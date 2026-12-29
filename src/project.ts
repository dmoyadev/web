import { createApp, createSSRApp } from 'vue';
import ProjectShell from './ProjectShell.vue';
import type { Lang } from './i18n';
import { projectAt } from './lib/routes';
import './styles/main.css';

const root = document.documentElement;
/* In development there is a single file for all of them, so the address is the only one that knows */
const id = root.dataset.project ?? projectAt(location.pathname)!;
const lang: Lang = root.lang === 'en' || (import.meta.env.DEV && location.pathname.startsWith('/en/')) ? 'en' : 'es';
root.lang = lang;
const make = document.querySelector('#app')!.childElementCount ? createSSRApp : createApp;
make(ProjectShell, { id, lang }).mount('#app');
