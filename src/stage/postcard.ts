import * as THREE from 'three';
import type { Card } from '../data/cards';
import { glowOf } from '../lib/glow';
import { HEAD, NECK } from '../lib/mark';
import { printCard } from '../lib/print';
import { Coil, bend } from '../three/coil';
import type { CardView } from './arts';
import { lamps, workshop } from './workshop';

/** The picture that people send each other: the card in the light, some springs around it and where it comes from. */
const W = 1080;
const H = 1350;
const CARD = { x: W / 2, y: 588, w: 748, turn: -0.045 };
const V = THREE.Vector3;

/** Where the springs are, in pixels. The last ones go in front of the card. */
const SPRINGS = [
	{ x: 96, y: 150, turn: 0.5, size: 1.1, color: '#fff05e', turns: 5 },
	{ x: 992, y: 214, turn: -0.7, size: 1.25, color: '#5ebaff', turns: 5 },
	{ x: 58, y: 690, turn: 1.3, size: 0.95, color: '#ff5ed6', turns: 4 },
	{ x: 1030, y: 742, turn: 0.25, size: 1, color: '#7bff5e', turns: 5 },
	{ x: 1000, y: 1196, turn: -0.95, size: 1.15, color: '#ff5ed6', turns: 5 },
	{ x: 92, y: 1186, turn: 0.75, size: 1.25, color: '#7bff5e', turns: 5 },
];

/** All of them at once, in the same 3D as the rest of the page. */
function springs() {
	const scene = new THREE.Scene();
	const tall = 10;
	const camera = new THREE.PerspectiveCamera(18, W / H, 1, 60);
	camera.position.z = tall / 2 / Math.tan((9 * Math.PI) / 180);
	lamps(scene, 1);
	for (const { x, y, turn, size, color, turns } of SPRINGS) {
		const coil = new Coil({ turns, radius: 0.32 * size, wire: 0.105 * size, color, segments: 34, sides: 12 });
		const middle = new V(((x - W / 2) / H) * tall, ((H / 2 - y) / H) * tall, 0);
		const along = new V(Math.sin(turn), Math.cos(turn), 0.35).multiplyScalar(0.62 * size);
		const side = new V(Math.cos(turn), -Math.sin(turn), 0).multiplyScalar(0.2 * size);
		bend(coil.points, middle.clone().sub(along), middle.clone().addScaledVector(along, -0.35).add(side), middle.clone().addScaledVector(along, 0.35).sub(side), middle.clone().add(along));
		scene.add(coil.mesh);
	}
	const picture = workshop()!.shoot(scene, camera, W, H);
	scene.traverse((o) => {
		if (o instanceof THREE.Mesh) {
			o.geometry.dispose();
			(o.material as THREE.Material).dispose();
		}
	});
	return picture;
}

const withAlpha = (color: string, alpha: number) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;

function light(c: CanvasRenderingContext2D, card: Card) {
	const [a, b, power] = glowOf(card, false);
	const { x, y } = CARD;
	c.fillStyle = '#0d0f1c';
	c.fillRect(0, 0, W, H);
	const halo = c.createRadialGradient(x, y, 60, x, y, 900);
	halo.addColorStop(0, withAlpha(a, 0.95));
	halo.addColorStop(0.5, withAlpha(b, 0.42));
	halo.addColorStop(1, withAlpha(b, 0));
	c.fillStyle = halo;
	c.fillRect(0, 0, W, H);
	const rays = c.createConicGradient(0.2, x, y);
	const many = 18;
	for (let i = 0; i < many; i++) {
		const [from, to] = [i / many, (i + 1) / many];
		const color = i % 2 ? a : b;
		rays.addColorStop(from, withAlpha(color, 0));
		rays.addColorStop((from + to) / 2, withAlpha(color, 0.24 + power * 0.22));
		rays.addColorStop(to, withAlpha(color, 0));
	}
	c.fillStyle = rays;
	c.fillRect(0, 0, W, H);
	/* Darker towards the edges, and most of all where the address goes */
	const edge = c.createRadialGradient(x, y, 460, x, y, 1080);
	edge.addColorStop(0, '#0d0f1c00');
	edge.addColorStop(1, '#0d0f1cf2');
	c.fillStyle = edge;
	c.fillRect(0, 0, W, H);
}

async function logo() {
	const image = new Image();
	image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400" viewBox="0 0 32 40">${NECK}${HEAD}</svg>`)}`;
	await image.decode();
	return image;
}

/** The address, underlined with a spring as every link on the page. */
function sign(c: CanvasRenderingContext2D, mark: HTMLImageElement, invite: string) {
	c.textAlign = 'left';
	c.textBaseline = 'alphabetic';
	c.font = '400 78px "Tilt Warp", sans-serif';
	const address = 'dmoya.dev';
	const wide = c.measureText(address).width;
	const [head, gap] = [88, 26];
	const left = (W - wide - head - gap) / 2;
	const base = invite ? 1284 : 1262;
	c.drawImage(mark, left, base - 84, head, 110);
	c.fillStyle = '#f6f2e7';
	c.fillText(address, left + head + gap, base);
	c.strokeStyle = '#fff05e';
	c.lineWidth = 5;
	c.lineCap = c.lineJoin = 'round';
	c.beginPath();
	const loops = 15;
	for (let i = 0; i <= loops * 16; i++) {
		const t = (i / 16) * Math.PI * 2;
		const x = left + head + gap + 4 + ((wide - 8) * i) / (loops * 16) + Math.sin(t) * 9;
		c.lineTo(x, base + 28 - Math.cos(t) * 8);
	}
	c.stroke();
	if (invite) {
		c.textAlign = 'center';
		c.font = '700 34px "Recursive", sans-serif';
		c.fillStyle = '#d9d5ca';
		c.fillText(invite, W / 2, base - 104);
	}
}

/** `invite` goes over the address, in the cards that people make. */
export async function postcard(card: Card, item: HTMLElement, view: CardView, invite = '') {
	const [mark] = await Promise.all([logo(), document.fonts?.load('400 78px "Tilt Warp"', 'dmoya.dev'), document.fonts?.load('700 34px "Recursive"', invite)]);
	const size = 1200;
	const face = await printCard(item, view.print(size));
	const coils = springs();
	workshop()!.trim();
	const paper = document.createElement('canvas');
	paper.width = W;
	paper.height = H;
	const c = paper.getContext('2d')!;
	c.imageSmoothingQuality = 'high';
	light(c, card);
	c.drawImage(coils, 0, 0);
	const { x, w, turn } = CARD;
	const y = invite ? CARD.y - 14 : CARD.y;
	const h = w * 1.4;
	c.save();
	c.translate(x, y);
	c.rotate(turn);
	c.shadowColor = 'rgb(0 0 0 / .55)';
	c.shadowBlur = 70;
	c.shadowOffsetY = 34;
	c.fillStyle = '#131415';
	c.beginPath();
	c.roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, w * 0.05);
	c.fill();
	c.shadowColor = 'transparent';
	c.drawImage(face, -w / 2, -h / 2, w, h);
	c.restore();
	sign(c, mark, invite);
	return paper;
}
