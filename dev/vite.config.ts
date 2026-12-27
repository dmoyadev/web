import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({ root: '/home/user/dmoyadev', plugins: [vue()], server: { port: 5612, strictPort: true, host: '127.0.0.1' } });
