/* dmoyadev · progressive enhancement only: the page reads complete without this file */
import { initLens } from './lens.js';
import { initLince } from './lince.js';
import { initMenu } from './menu.js';
import { initLynx } from './lynx.js';

document.documentElement.classList.add('js');

initMenu();
initLens();
initLince();
initLynx();

console.log('%c   /\\      /\\\n  /  \\____/  \\\n |  (o)  (o)  |\n  \\    __    /\n   \'-.____.-\'', 'font: 13px/1.2 monospace; color: #e17c2c');
console.log(
	'%c¿Tú también tienes vista de lince? Esta web es HTML, CSS y un poco de JavaScript, sin frameworks. Pulsa L para verla por dentro.',
	'font: 600 13px/1.4 system-ui, sans-serif; color: #191919; background: #ec9c5d; padding: 6px 10px; border-radius: 6px',
);
