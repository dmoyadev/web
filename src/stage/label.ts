import * as THREE from 'three';
import { type Rarity, SIGNS, type Suit } from '../data/cards';
import { bars, digits } from '../lib/barcode';
import { Coil, bend } from '../three/coil';
import { Mascot } from '../three/mascot';
import type { HeadMeshes } from '../three/models/head';
import { lamps, workshop } from './workshop';

/** What is printed on the pack. It is painted in the page, so it can say it in both languages. */
export const LABEL = { w: 720, h: 1044, tear: 0.128, crimp: 0.062 } as const;

let portrait: HTMLCanvasElement | undefined;

/** A photo of him laughing, to print on the front. */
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
	const neck = new Coil({ turns: 7, radius: 0.4, wire: 0.115, color: '#5ebaff', segments: 34, sides: 12 });
	bend(neck.points, new THREE.Vector3(0.05, -3.4, 0), new THREE.Vector3(0.1, -2.6, 0), new THREE.Vector3(-0.1, -1.7, 0), new THREE.Vector3(0.06, -0.72, 0));
	scene.add(mascot.group, neck.mesh);
	lamps(scene, 1);
	return workshop()!.shoot(scene, camera, 620, 620);
}

/** A spring drawn with two strokes: the part behind, darker, and the part in front. */
function squiggle(c: CanvasRenderingContext2D, x: number, y: number, turn: number, size: number, color: string, turns = 3) {
	c.save();
	c.translate(x, y);
	c.rotate(turn);
	c.scale(size, size);
	c.lineWidth = 9;
	c.lineCap = 'round';
	const step = 25;
	const top = -(turns * step) / 2;
	for (const front of [false, true]) {
		c.strokeStyle = color;
		c.globalAlpha = front ? 1 : 0.5;
		c.beginPath();
		for (let i = 0; i < turns + (front ? 1 : 0); i++) {
			const a = top + i * step;
			if (front) {
				c.moveTo(-24, a);
				c.bezierCurveTo(-18, a - 11, 16, a - 3, 24, a + 8);
			} else {
				c.moveTo(24, a + 8);
				c.bezierCurveTo(18, a + 18, -16, a + 14, -24, a + 25);
			}
		}
		c.stroke();
	}
	c.restore();
}

/** The strip that comes off, on both sides: a dashed line to cut along and a pair of scissors at each end. */
function strip(c: CanvasRenderingContext2D, words: string) {
	const { w, h, tear, crimp } = LABEL;
	const top = h * tear;
	c.fillStyle = '#fff05e';
	c.fillRect(0, 0, w, top);
	c.fillStyle = '#131415';
	c.textAlign = 'center';
	c.font = '400 40px "Tilt Warp", sans-serif';
	const label = c.measureText(words).width;
	const y = h * crimp + (top - h * crimp) / 2 + 11;
	c.fillText(words, w / 2, y);
	for (const side of [-1, 1]) {
		c.beginPath();
		const x = w / 2 + side * (label / 2 + 26);
		c.moveTo(x, y - 28);
		c.lineTo(x + side * 25, y - 14);
		c.lineTo(x, y);
		c.fill();
	}
	c.strokeStyle = '#131415';
	c.lineWidth = 4;
	c.setLineDash([15, 11]);
	c.beginPath();
	c.moveTo(0, top - 1);
	c.lineTo(w, top - 1);
	c.stroke();
	c.setLineDash([]);
}

/** The two welds, in bare foil. */
function welds(c: CanvasRenderingContext2D) {
	const { w, h, crimp } = LABEL;
	for (const from of [0, h * (1 - crimp)]) {
		const g = c.createLinearGradient(0, 0, w, 0);
		['#c9ced6', '#ffffff', '#aeb6c2', '#f4f6fa', '#b9c1cc', '#ffffff', '#c3c9d2'].forEach((color, i) => g.addColorStop(i / 6, color));
		c.fillStyle = g;
		c.fillRect(0, from, w, h * crimp);
		c.fillStyle = 'rgb(19 20 21 / .12)';
		for (let x = 4; x < w; x += 12) {
			c.fillRect(x, from, 5, h * crimp);
		}
	}
}

/** The colour of each suit, the same ones the cards have. */
const TINTS: Record<Suit, string> = { screen: '#5fd98a', code: '#63b6ff', server: '#a793ff', pocket: '#ff86dc', street: '#ffb15c', spring: '#ffd83d' };

/** The side with the list of everything that can come out. */
export function paintBack(canvas: HTMLCanvasElement, words: { title: string; tear: string; small: string; cards: { name: string; suit: Suit; rarity: Rarity }[] }) {
	const { w, h, tear } = LABEL;
	canvas.width = w;
	canvas.height = h;
	const c = canvas.getContext('2d')!;
	const top = h * tear;
	c.fillStyle = '#ff5ed6';
	c.fillRect(0, 0, w, h);
	const colors = ['#f23fc4', '#ff86e1'];
	for (let j = 0; j < 9; j++) {
		for (let i = 0; i < 6; i++) {
			squiggle(c, (i + (j % 2 ? 0.5 : 0)) * 142, top + 40 + j * 118, 0.5 + ((i * 7 + j * 3) % 5) * 0.35, 0.72, colors[(i + j) % 2]!, 2);
		}
	}

	const [x, y, wide, tall] = [w * 0.08, top + 34, w * 0.84, h * 0.752];
	c.fillStyle = '#131415';
	c.beginPath();
	c.roundRect(x - 7, y - 7, wide + 14, tall + 14, 40);
	c.fill();
	c.fillStyle = '#f6f2e7';
	c.beginPath();
	c.roundRect(x, y, wide, tall, 34);
	c.fill();
	c.fillStyle = '#131415';
	c.textAlign = 'left';
	c.font = '400 56px "Tilt Warp", sans-serif';
	const fits = Math.min(1, (wide - 72) / c.measureText(words.title).width);
	c.font = `400 ${56 * fits}px "Tilt Warp", sans-serif`;
	c.fillText(words.title, x + 32, y + 68);

	/* One line for each card, with its number, its suit and how hard it is to get */
	const row = 38;
	words.cards.forEach(({ name, suit, rarity }, i) => {
		const line = y + 122 + i * row;
		if (i % 2 === 0) {
			c.fillStyle = 'rgb(19 20 21 / .07)';
			c.beginPath();
			c.roundRect(x + 20, line - 27, wide - 40, row, 11);
			c.fill();
		}
		c.fillStyle = '#131415';
		c.font = '600 21px "Recursive", monospace';
		c.fillText(String(i + 1).padStart(3, '0'), x + 36, line);
		c.beginPath();
		c.arc(x + 105, line - 8, 12, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = TINTS[suit];
		c.beginPath();
		c.arc(x + 105, line - 8, 8.5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#131415';
		c.font = '700 28px "Recursive", sans-serif';
		c.fillText(name, x + 132, line);
		c.save();
		c.translate(x + wide - 60, line - 20);
		c.scale(2, 2);
		const sign = new Path2D(SIGNS[rarity]);
		if (rarity === 'legend') {
			c.fillStyle = '#f2b705';
			c.lineWidth = 1.6;
			c.stroke(sign);
		}
		c.fill(sign);
		c.restore();
	});

	/* The barcode is a real one */
	const size = 2.6;
	c.save();
	c.translate(x + wide - 124 * size, y + tall - 66 * size);
	c.rotate(-0.035);
	c.scale(size, size);
	c.fillStyle = '#ffffff';
	c.beginPath();
	c.roundRect(-14, -5, 121, 62, 4);
	c.fill();
	c.fillStyle = '#131415';
	c.fill(new Path2D(bars));
	c.font = '600 11px "Recursive", monospace';
	c.fillText(digits[0]!, -9, 54);
	c.textAlign = 'center';
	c.fillText(digits.slice(1, 7), 24.5, 54);
	c.fillText(digits.slice(7), 71, 54);
	c.restore();
	c.fillStyle = '#131415';
	c.font = '600 23px "Recursive", sans-serif';
	wrap(c, words.small, wide - 124 * size - 84).forEach((text, i, all) => c.fillText(text, x + 34, y + tall - 34 - (all.length - 1 - i) * 30));
	strip(c, words.tear);
	welds(c);
}

/** Cuts a text into lines that fit. */
function wrap(c: CanvasRenderingContext2D, text: string, width: number) {
	const lines = [''];
	for (const word of text.split(' ')) {
		const longer = `${lines.at(-1)} ${word}`.trim();
		if (c.measureText(longer).width > width && lines.at(-1)) {
			lines.push(word);
		} else {
			lines[lines.length - 1] = longer;
		}
	}
	return lines;
}

export function paintLabel(canvas: HTMLCanvasElement, meshes: HeadMeshes, words: { title: string; tear: string; cards: string }) {
	portrait ??= pose(meshes);
	const { w, h, tear } = LABEL;
	canvas.width = w;
	canvas.height = h;
	const c = canvas.getContext('2d')!;
	const top = h * tear;
	c.fillStyle = '#ff5ed6';
	c.fillRect(0, 0, w, h);

	/* Rays from behind his head */
	const cx = w * 0.5;
	const cy = h * 0.46;
	for (let i = 0; i < 22; i++) {
		const a = (i / 22) * Math.PI * 2;
		c.fillStyle = i % 2 ? '#ff86e1' : '#f23fc4';
		c.beginPath();
		c.moveTo(cx, cy);
		c.arc(cx, cy, h, a, a + Math.PI / 11);
		c.fill();
	}
	const springs: [number, number, number, number, string][] = [
		[0.13, 0.27, 0.5, 1.15, '#fff05e'],
		[0.88, 0.25, -0.6, 1.05, '#7bff5e'],
		[0.1, 0.56, -0.3, 0.95, '#5ebaff'],
		[0.91, 0.52, 0.4, 1.1, '#fff05e'],
		[0.16, 0.9, 0.9, 0.9, '#7bff5e'],
		[0.86, 0.9, -0.8, 1, '#5ebaff'],
	];
	for (const [x, y, a, s, color] of springs) {
		squiggle(c, x * w, y * h, a, s, color);
	}

	/* A hole in the wrapper, with him coming out of it */
	const r = w * 0.335;
	c.fillStyle = '#131415';
	c.beginPath();
	c.arc(cx, cy, r + 16, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#5ebaff';
	c.beginPath();
	c.arc(cx, cy, r, 0, Math.PI * 2);
	c.fill();
	c.save();
	c.beginPath();
	c.rect(0, 0, w, cy);
	c.arc(cx, cy, r, 0, Math.PI);
	c.clip();
	const size = w * 0.93;
	c.drawImage(portrait, cx - size / 2, cy - size * 0.565, size, size);
	c.restore();

	/* The name of the thing, as big as it fits */
	c.textAlign = 'center';
	c.lineJoin = 'round';
	c.save();
	c.translate(cx, h * 0.79);
	c.rotate(-0.055);
	const lines = words.title.split(' ').length > 2 ? [words.title.split(' ').slice(0, 1).join(' '), words.title.split(' ').slice(1).join(' ')] : [words.title];
	lines.forEach((line, i) => {
		let px = i === lines.length - 1 ? 142 : 104;
		c.font = `400 ${px}px "Tilt Warp", sans-serif`;
		px *= Math.min(1, (w * 0.86) / c.measureText(line).width);
		c.font = `400 ${px}px "Tilt Warp", sans-serif`;
		const y = i ? 104 : -8;
		c.strokeStyle = '#131415';
		c.lineWidth = 30;
		c.strokeText(line, 0, y + 7);
		c.fillStyle = i ? '#fff05e' : '#ffffff';
		c.fillText(line, 0, y);
	});
	c.restore();

	/* What is inside */
	c.font = '800 30px "Recursive", sans-serif';
	const wide = c.measureText(words.cards).width + 52;
	c.fillStyle = '#131415';
	c.beginPath();
	c.roundRect(cx - wide / 2, top + 30, wide, 56, 28);
	c.fill();
	c.fillStyle = '#ffffff';
	c.fillText(words.cards, cx, top + 69);

	strip(c, words.tear);
	welds(c);
}
