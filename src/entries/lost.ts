import { createApp, createSSRApp } from 'vue';
import LostPage from '../pages/LostPage.vue';
import '../styles/main.scss';

const make = document.querySelector('#app')!.childElementCount ? createSSRApp : createApp;
make(LostPage).mount('#app');
