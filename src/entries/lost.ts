import '../styles/main.scss';
import { createApp, createSSRApp } from 'vue';
import LostPage from '../pages/LostPage.vue';

const make = document.querySelector('#app')!.childElementCount
	? createSSRApp
	: createApp;
make(LostPage).mount('#app');
