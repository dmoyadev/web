import * as THREE from 'three';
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

export function paintLabel(canvas: HTMLCanvasElement, meshes: HeadMeshes, words: { title: string; tear: string; cards: string }) {
	portrait ??= pose(meshes);
	const { w, h, tear, crimp } = LABEL;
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

	/* The strip that comes off */
	c.fillStyle = '#fff05e';
	c.fillRect(0, 0, w, top);
	c.fillStyle = '#131415';
	c.font = '400 38px "Tilt Warp", sans-serif';
	const label = c.measureText(words.tear).width;
	const y = h * crimp + (top - h * crimp) / 2 + 12;
	c.fillText(words.tear, cx, y);
	for (const side of [-1, 1]) {
		c.beginPath();
		const x = cx + side * (label / 2 + 26);
		c.moveTo(x, y - 27);
		c.lineTo(x + side * 24, y - 13);
		c.lineTo(x, y + 1);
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

	/* The two welds, in bare foil */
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
