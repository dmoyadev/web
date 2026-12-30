import * as THREE from 'three';
import { type Rarity, SIGNS, type Suit } from '../../data/cards';
import { bars, digits } from '../../lib/cards/barcode';
import { bend, Coil } from '../../three/coil';
import { Mascot } from '../../three/mascot';
import type { HeadMeshes } from '../../three/models/head';
import { lamps, workshop } from '../workshop';

/** Wrapper of the pack, painted here so it can be in both languages. */
export const LABEL = {
	width: 720,
	height: 1044,
	tear: 0.128,
	crimp: 0.062,
} as const;

let portrait: HTMLCanvasElement | undefined;

function pose(meshes: HeadMeshes) {
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
	camera.position.set(0, -0.1, 11.4);
	camera.lookAt(0, -0.42, 0);
	const mascot = new Mascot(meshes);
	mascot.set('happy');
	mascot.look(0, 0.1);
	for (let i = 0; i < 70; i++) {
		mascot.update(1 / 60, true);
	}
	mascot.group.rotation.set(0.04, -0.3, 0.12, 'ZYX');
	const neck = new Coil({
		turns: 7,
		radius: 0.4,
		wire: 0.115,
		color: '#5ebaff',
		segments: 34,
		sides: 12,
	});
	bend(
		neck.points,
		new THREE.Vector3(0.05, -3.4, 0),
		new THREE.Vector3(0.1, -2.6, 0),
		new THREE.Vector3(-0.1, -1.7, 0),
		new THREE.Vector3(0.06, -0.72, 0),
	);
	scene.add(mascot.group, neck.mesh);
	lamps(scene, 1);
	return workshop()!.shoot(scene, camera, 620, 620);
}

/** Two strokes: the part behind, darker, and the part in front. */
function squiggle(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	turn: number,
	size: number,
	color: string,
	turns = 3,
) {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(turn);
	ctx.scale(size, size);
	ctx.lineWidth = 9;
	ctx.lineCap = 'round';
	const step = 25;
	const top = -(turns * step) / 2;
	for (const front of [false, true]) {
		ctx.strokeStyle = color;
		ctx.globalAlpha = front ? 1 : 0.5;
		ctx.beginPath();
		for (let i = 0; i < turns + (front ? 1 : 0); i++) {
			const at = top + i * step;
			if (front) {
				ctx.moveTo(-24, at);
				ctx.bezierCurveTo(-18, at - 11, 16, at - 3, 24, at + 8);
			} else {
				ctx.moveTo(24, at + 8);
				ctx.bezierCurveTo(18, at + 18, -16, at + 14, -24, at + 25);
			}
		}
		ctx.stroke();
	}
	ctx.restore();
}

function strip(ctx: CanvasRenderingContext2D, words: string) {
	const {
		width,
		height,
		tear,
		crimp,
	} = LABEL;
	const top = height * tear;
	ctx.fillStyle = '#fff05e';
	ctx.fillRect(0, 0, width, top);
	ctx.fillStyle = '#131415';
	ctx.textAlign = 'center';
	ctx.font = '400 40px "Tilt Warp", sans-serif';
	const label = ctx.measureText(words).width;
	const y = height * crimp + (top - height * crimp) / 2 + 11;
	ctx.fillText(words, width / 2, y);
	for (const side of [-1, 1]) {
		ctx.beginPath();
		const x = width / 2 + side * (label / 2 + 26);
		ctx.moveTo(x, y - 28);
		ctx.lineTo(x + side * 25, y - 14);
		ctx.lineTo(x, y);
		ctx.fill();
	}
	ctx.strokeStyle = '#131415';
	ctx.lineWidth = 4;
	ctx.setLineDash([15, 11]);
	ctx.beginPath();
	ctx.moveTo(0, top - 1);
	ctx.lineTo(width, top - 1);
	ctx.stroke();
	ctx.setLineDash([]);
}

function welds(ctx: CanvasRenderingContext2D) {
	const { width, height, crimp } = LABEL;
	for (const from of [0, height * (1 - crimp)]) {
		const shine = ctx.createLinearGradient(0, 0, width, 0);
		['#c9ced6', '#ffffff', '#aeb6c2', '#f4f6fa', '#b9c1cc', '#ffffff', '#c3c9d2'].forEach(
			(color, i) => shine.addColorStop(i / 6, color),
		);
		ctx.fillStyle = shine;
		ctx.fillRect(0, from, width, height * crimp);
		ctx.fillStyle = 'rgb(19 20 21 / .12)';
		for (let x = 4; x < width; x += 12) {
			ctx.fillRect(x, from, 5, height * crimp);
		}
	}
}

/** Same as in the cards. */
const TINTS: Record<Suit, string> = {
	screen: '#5fd98a',
	code: '#63b6ff',
	server: '#a793ff',
	pocket: '#ff86dc',
	street: '#ffb15c',
	spring: '#ffd83d',
};

export function paintBack(
	canvas: HTMLCanvasElement,
	words: {
		title: string;
		tear: string;
		small: string;
		cards: { name: string; suit: Suit; rarity: Rarity }[];
	},
) {
	const { width, height, tear } = LABEL;
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d')!;
	const top = height * tear;
	ctx.fillStyle = '#ff5ed6';
	ctx.fillRect(0, 0, width, height);
	const colors = ['#f23fc4', '#ff86e1'];
	for (let j = 0; j < 9; j++) {
		for (let i = 0; i < 6; i++) {
			squiggle(
				ctx,
				(i + (j % 2 ? 0.5 : 0)) * 142,
				top + 40 + j * 118,
				0.5 + ((i * 7 + j * 3) % 5) * 0.35,
				0.72,
				colors[(i + j) % 2]!,
				2,
			);
		}
	}

	const [x, y, wide, tall] = [width * 0.08, top + 34, width * 0.84, height * 0.752];
	ctx.fillStyle = '#131415';
	ctx.beginPath();
	ctx.roundRect(x - 7, y - 7, wide + 14, tall + 14, 40);
	ctx.fill();
	ctx.fillStyle = '#f6f2e7';
	ctx.beginPath();
	ctx.roundRect(x, y, wide, tall, 34);
	ctx.fill();
	ctx.fillStyle = '#131415';
	ctx.textAlign = 'left';
	ctx.font = '400 56px "Tilt Warp", sans-serif';
	const fits = Math.min(1, (wide - 72) / ctx.measureText(words.title).width);
	ctx.font = `400 ${56 * fits}px "Tilt Warp", sans-serif`;
	ctx.fillText(words.title, x + 32, y + 68);

	const row = 38;
	words.cards.forEach(({ name, suit, rarity }, i) => {
		const line = y + 122 + i * row;
		if (i % 2 === 0) {
			ctx.fillStyle = 'rgb(19 20 21 / .07)';
			ctx.beginPath();
			ctx.roundRect(x + 20, line - 27, wide - 40, row, 11);
			ctx.fill();
		}
		ctx.fillStyle = '#131415';
		ctx.font = '600 21px "Recursive", monospace';
		ctx.fillText(String(i + 1).padStart(3, '0'), x + 36, line);
		ctx.beginPath();
		ctx.arc(x + 105, line - 8, 12, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = TINTS[suit];
		ctx.beginPath();
		ctx.arc(x + 105, line - 8, 8.5, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#131415';
		ctx.font = '700 28px "Recursive", sans-serif';
		ctx.fillText(name, x + 132, line);
		ctx.save();
		ctx.translate(x + wide - 60, line - 20);
		ctx.scale(2, 2);
		const sign = new Path2D(SIGNS[rarity]);
		if (rarity === 'legend') {
			ctx.fillStyle = '#f2b705';
			ctx.lineWidth = 1.6;
			ctx.stroke(sign);
		}
		ctx.fill(sign);
		ctx.restore();
	});

	/* The barcode is a real one */
	const size = 2.6;
	ctx.save();
	ctx.translate(x + wide - 124 * size, y + tall - 66 * size);
	ctx.rotate(-0.035);
	ctx.scale(size, size);
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(-14, -5, 121, 62, 4);
	ctx.fill();
	ctx.fillStyle = '#131415';
	ctx.fill(new Path2D(bars));
	ctx.font = '600 11px "Recursive", monospace';
	ctx.fillText(digits[0]!, -9, 54);
	ctx.textAlign = 'center';
	ctx.fillText(digits.slice(1, 7), 24.5, 54);
	ctx.fillText(digits.slice(7), 71, 54);
	ctx.restore();
	ctx.fillStyle = '#131415';
	ctx.font = '600 23px "Recursive", sans-serif';
	wrap(ctx, words.small, wide - 124 * size - 84).forEach((text, i, all) =>
		ctx.fillText(text, x + 34, y + tall - 34 - (all.length - 1 - i) * 30),
	);
	strip(ctx, words.tear);
	welds(ctx);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
	const lines = [''];
	for (const word of text.split(' ')) {
		const longer = `${lines.at(-1)} ${word}`.trim();
		if (ctx.measureText(longer).width > width && lines.at(-1)) {
			lines.push(word);
		} else {
			lines[lines.length - 1] = longer;
		}
	}
	return lines;
}

export function paintLabel(
	canvas: HTMLCanvasElement,
	meshes: HeadMeshes,
	words: { title: string; tear: string; cards: string },
) {
	portrait ??= pose(meshes);
	const { width, height, tear } = LABEL;
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d')!;
	const top = height * tear;
	ctx.fillStyle = '#ff5ed6';
	ctx.fillRect(0, 0, width, height);

	/* Rays */
	const cx = width * 0.5;
	const cy = height * 0.46;
	for (let i = 0; i < 22; i++) {
		const angle = (i / 22) * Math.PI * 2;
		ctx.fillStyle = i % 2 ? '#ff86e1' : '#f23fc4';
		ctx.beginPath();
		ctx.moveTo(cx, cy);
		ctx.arc(cx, cy, height, angle, angle + Math.PI / 11);
		ctx.fill();
	}
	const springs: [number, number, number, number, string][] = [
		[0.13, 0.27, 0.5, 1.15, '#fff05e'],
		[0.88, 0.25, -0.6, 1.05, '#7bff5e'],
		[0.1, 0.56, -0.3, 0.95, '#5ebaff'],
		[0.91, 0.52, 0.4, 1.1, '#fff05e'],
		[0.16, 0.9, 0.9, 0.9, '#7bff5e'],
		[0.86, 0.9, -0.8, 1, '#5ebaff'],
	];
	for (const [x, y, turn, size, color] of springs) {
		squiggle(ctx, x * width, y * height, turn, size, color);
	}

	/* Hole in the wrapper */
	const radius = width * 0.335;
	ctx.fillStyle = '#131415';
	ctx.beginPath();
	ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = '#5ebaff';
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.fill();
	ctx.save();
	ctx.beginPath();
	ctx.rect(0, 0, width, cy);
	ctx.arc(cx, cy, radius, 0, Math.PI);
	ctx.clip();
	const size = width * 0.93;
	ctx.drawImage(portrait, cx - size / 2, cy - size * 0.565, size, size);
	ctx.restore();

	/* Title, as big as it fits */
	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	ctx.save();
	ctx.translate(cx, height * 0.79);
	ctx.rotate(-0.055);
	const lines =
		words.title.split(' ').length > 2
			? [
				words.title.split(' ').slice(0, 1).join(' '),
				words.title.split(' ').slice(1).join(' '),
			]
			: [words.title];
	lines.forEach((line, i) => {
		let px = i === lines.length - 1 ? 142 : 104;
		ctx.font = `400 ${px}px "Tilt Warp", sans-serif`;
		px *= Math.min(1, (width * 0.86) / ctx.measureText(line).width);
		ctx.font = `400 ${px}px "Tilt Warp", sans-serif`;
		const y = i ? 104 : -8;
		ctx.strokeStyle = '#131415';
		ctx.lineWidth = 30;
		ctx.strokeText(line, 0, y + 7);
		ctx.fillStyle = i ? '#fff05e' : '#ffffff';
		ctx.fillText(line, 0, y);
	});
	ctx.restore();

	/* Contents */
	ctx.font = '800 30px "Recursive", sans-serif';
	const wide = ctx.measureText(words.cards).width + 52;
	ctx.fillStyle = '#131415';
	ctx.beginPath();
	ctx.roundRect(cx - wide / 2, top + 30, wide, 56, 28);
	ctx.fill();
	ctx.fillStyle = '#ffffff';
	ctx.fillText(words.cards, cx, top + 69);

	strip(ctx, words.tear);
	welds(ctx);
}
