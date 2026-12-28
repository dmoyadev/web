import { HEAD, NECK } from './mark';

/** The back of the cards, as an image. It is the same for the ones in 3D and for the ones on the page. */
const coil = (x: number, y: number, turn: number, color: string, scale = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})" fill="none" stroke-width="7" stroke-linecap="round"><path d="M22-27C16-17-14-18-22-8M22-1C16 9-14 8-22 18" stroke="${color}" stroke-opacity=".45"/><path d="M-22-34C-16-44 14-36 22-27M-22-8c6-10 36-2 44 7M-22 18c6-10 36-2 44 9" stroke="${color}"/></g>`;

const springs = [
	coil(62, 70, 24, '#fff05e'),
	coil(240, 66, -32, '#ff5ed6'),
	coil(56, 354, -28, '#7bff5e'),
	coil(246, 352, 30, '#5ebaff'),
	coil(150, 40, 86, '#7bff5e', 0.62),
	coil(150, 382, 94, '#fff05e', 0.62),
	coil(38, 212, 4, '#ff5ed6', 0.62),
	coil(262, 212, -6, '#5ebaff', 0.62),
].join('');

export const CARD_RATIO = 1.4;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="840" viewBox="0 0 300 420"><rect width="300" height="420" rx="17" fill="#131415"/><rect x="9" y="9" width="282" height="402" rx="12" fill="#1c1e20" stroke="#3a3e42" stroke-width="2"/>${springs}<circle cx="150" cy="210" r="84" fill="#fff05e"/><circle cx="150" cy="210" r="84" fill="none" stroke="#131415" stroke-width="5"/><circle cx="150" cy="210" r="91" fill="none" stroke="#fff05e" stroke-width="3"/><svg x="76" y="106" width="148" height="185" viewBox="0 0 32 40">${NECK}${HEAD}</svg><path d="M66 210a84 84 0 0 0 168 0" fill="none" stroke="#131415" stroke-width="5"/></svg>`;

export const cardBack = `data:image/svg+xml,${encodeURIComponent(svg).replaceAll('%20', ' ').replaceAll('%3D', '=').replaceAll('%3A', ':').replaceAll('%2F', '/')}`;
