import * as THREE from 'three';
import type { Card } from '../../data/cards';
import { glowOf } from '../../lib/cards/glow';
import { printCard } from '../../lib/cards/print';
import { HEAD, NECK } from '../../lib/mark';
import { bend, Coil } from '../../three/coil';
import { lamps, workshop } from '../workshop';
import type { CardView } from './arts';

/** Shareable picture of a card. */
const WIDTH = 1080;
const HEIGHT = 1350;
const CARD = {
	x: WIDTH / 2,
	y: 588,
	width: 748,
	turn: -0.045,
};
const Vector3 = THREE.Vector3;

/** In pixels. The last ones go in front of the card. */
const SPRINGS = [
	{
		x: 96,
		y: 150,
		turn: 0.5,
		size: 1.1,
		color: '#fff05e',
		turns: 5,
	},
	{
		x: 992,
		y: 214,
		turn: -0.7,
		size: 1.25,
		color: '#5ebaff',
		turns: 5,
	},
	{
		x: 58,
		y: 690,
		turn: 1.3,
		size: 0.95,
		color: '#ff5ed6',
		turns: 4,
	},
	{
		x: 1030,
		y: 742,
		turn: 0.25,
		size: 1,
		color: '#7bff5e',
		turns: 5,
	},
	{
		x: 1000,
		y: 1196,
		turn: -0.95,
		size: 1.15,
		color: '#ff5ed6',
		turns: 5,
	},
	{
		x: 92,
		y: 1186,
		turn: 0.75,
		size: 1.25,
		color: '#7bff5e',
		turns: 5,
	},
];

function springs() {
	const scene = new THREE.Scene();
	const tall = 10;
	const camera = new THREE.PerspectiveCamera(18, WIDTH / HEIGHT, 1, 60);
	camera.position.z = tall / 2 / Math.tan((9 * Math.PI) / 180);
	lamps(scene, 1);
	for (const {
		x,
		y,
		turn,
		size,
		color,
		turns,
	} of SPRINGS) {
		const coil = new Coil({
			turns,
			radius: 0.32 * size,
			wire: 0.105 * size,
			color,
			segments: 34,
			sides: 12,
		});
		const middle = new Vector3(
			((x - WIDTH / 2) / HEIGHT) * tall,
			((HEIGHT / 2 - y) / HEIGHT) * tall,
			0,
		);
		const along = new Vector3(Math.sin(turn), Math.cos(turn), 0.35).multiplyScalar(0.62 * size);
		const side = new Vector3(Math.cos(turn), -Math.sin(turn), 0).multiplyScalar(0.2 * size);
		bend(
			coil.points,
			middle.clone().sub(along),
			middle.clone().addScaledVector(along, -0.35).add(side),
			middle.clone().addScaledVector(along, 0.35).sub(side),
			middle.clone().add(along),
		);
		scene.add(coil.mesh);
	}
	const picture = workshop()!.shoot(scene, camera, WIDTH, HEIGHT);
	scene.traverse((object) => {
		if (object instanceof THREE.Mesh) {
			object.geometry.dispose();
			(object.material as THREE.Material).dispose();
		}
	});
	return picture;
}

const withAlpha = (color: string, alpha: number) =>
	`${color}${Math.round(alpha * 255)
		.toString(16)
		.padStart(2, '0')}`;

function light(ctx: CanvasRenderingContext2D, card: Card) {
	const [inner, outer, power] = glowOf(card, false);
	const { x, y } = CARD;
	ctx.fillStyle = '#0d0f1c';
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	const halo = ctx.createRadialGradient(x, y, 60, x, y, 900);
	halo.addColorStop(0, withAlpha(inner, 0.95));
	halo.addColorStop(0.5, withAlpha(outer, 0.42));
	halo.addColorStop(1, withAlpha(outer, 0));
	ctx.fillStyle = halo;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	const rays = ctx.createConicGradient(0.2, x, y);
	const many = 18;
	for (let i = 0; i < many; i++) {
		const [from, to] = [i / many, (i + 1) / many];
		const color = i % 2 ? inner : outer;
		rays.addColorStop(from, withAlpha(color, 0));
		rays.addColorStop((from + to) / 2, withAlpha(color, 0.24 + power * 0.22));
		rays.addColorStop(to, withAlpha(color, 0));
	}
	ctx.fillStyle = rays;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
	/* Darker at the edges and behind the address */
	const edge = ctx.createRadialGradient(x, y, 460, x, y, 1080);
	edge.addColorStop(0, '#0d0f1c00');
	edge.addColorStop(1, '#0d0f1cf2');
	ctx.fillStyle = edge;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

async function logo() {
	const image = new Image();
	image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400" viewBox="0 0 32 40">${NECK}${HEAD}</svg>`)}`;
	await image.decode();
	return image;
}

function sign(ctx: CanvasRenderingContext2D, mark: HTMLImageElement, invite: string) {
	ctx.textAlign = 'left';
	ctx.textBaseline = 'alphabetic';
	ctx.font = '400 78px "Tilt Warp", sans-serif';
	const address = 'dmoya.dev';
	const wide = ctx.measureText(address).width;
	const [head, gap] = [88, 26];
	const left = (WIDTH - wide - head - gap) / 2;
	const base = invite ? 1284 : 1262;
	ctx.drawImage(mark, left, base - 84, head, 110);
	ctx.fillStyle = '#f6f2e7';
	ctx.fillText(address, left + head + gap, base);
	ctx.strokeStyle = '#fff05e';
	ctx.lineWidth = 5;
	ctx.lineCap = ctx.lineJoin = 'round';
	ctx.beginPath();
	const loops = 15;
	for (let i = 0; i <= loops * 16; i++) {
		const angle = (i / 16) * Math.PI * 2;
		const x = left + head + gap + 4 + ((wide - 8) * i) / (loops * 16) + Math.sin(angle) * 9;
		ctx.lineTo(x, base + 28 - Math.cos(angle) * 8);
	}
	ctx.stroke();
	if (invite) {
		ctx.textAlign = 'center';
		ctx.font = '700 34px "Recursive", sans-serif';
		ctx.fillStyle = '#d9d5ca';
		ctx.fillText(invite, WIDTH / 2, base - 104);
	}
}

/** `invite` goes above the address, on the cards that visitors make. */
export async function postcard(card: Card, item: HTMLElement, view: CardView, invite = '') {
	const [mark] = await Promise.all([
		logo(),
		document.fonts?.load('400 78px "Tilt Warp"', 'dmoya.dev'),
		document.fonts?.load('700 34px "Recursive"', invite),
	]);
	const size = 1200;
	const face = await printCard(item, view.print(size));
	const coils = springs();
	workshop()!.trim();
	const paper = document.createElement('canvas');
	paper.width = WIDTH;
	paper.height = HEIGHT;
	const ctx = paper.getContext('2d')!;
	ctx.imageSmoothingQuality = 'high';
	light(ctx, card);
	ctx.drawImage(coils, 0, 0);
	const { x, width, turn } = CARD;
	const y = invite ? CARD.y - 14 : CARD.y;
	const height = width * 1.4;
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(turn);
	ctx.shadowColor = 'rgb(0 0 0 / .55)';
	ctx.shadowBlur = 70;
	ctx.shadowOffsetY = 34;
	ctx.fillStyle = '#131415';
	ctx.beginPath();
	ctx.roundRect(-width / 2 + 3, -height / 2 + 3, width - 6, height - 6, width * 0.05);
	ctx.fill();
	ctx.shadowColor = 'transparent';
	ctx.drawImage(face, -width / 2, -height / 2, width, height);
	ctx.restore();
	sign(ctx, mark, invite);
	return paper;
}
