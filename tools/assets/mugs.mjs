/**
 * Two portraits of the mascot for the slides, instead of the photos. Needs npm run dev and
 * Playwright, like pictures.mjs.
 * node tools/assets/mugs.mjs && python3 tools/assets/slides.py /path/to/talks
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('./raw/slides/', import.meta.url);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
	args: [
		'--use-gl=angle',
		'--use-angle=swiftshader',
		'--enable-unsafe-swiftshader',
		'--ignore-gpu-blocklist',
	],
});
const page = await browser.newPage({
	viewport: { width: 800, height: 600 },
});
await page.goto('http://127.0.0.1:5611/humans.txt');
const pictures = await page.evaluate(async () => {
	const [
		{ Mascot },
		{ model },
		{ Coil, bend },
		{ workshop, lamps },
	] = await Promise.all(
		[
			'/src/three/mascot.ts',
			'/src/lib/loading/models.ts',
			'/src/three/coil.ts',
			'/src/stage/workshop.ts',
		].map((from) => import(from)),
	);
	const THREE = await import('/node_modules/.vite/deps/three.js');
	const vector = (x, y, z) => new THREE.Vector3(x, y, z);
	const taken = {};
	for (const [name, mood, turn, tilt, x, y] of [
		['hello', 'happy', -0.16, 0.05, 0.1, 0],
		['what', 'surprised', 0.24, -0.16, 0.7, 0.5],
	]) {
		const scene = new THREE.Scene();
		const mascot = new Mascot(await model('head'));
		const neck = new Coil({
			turns: 5,
			radius: 0.36,
			wire: 0.1,
			color: '#5ebaff',
			segments: 34,
			sides: 14,
		});
		scene.add(mascot.group, neck.mesh);
		lamps(scene, 1);
		mascot.set(mood);
		mascot.group.rotation.set(0, turn, tilt, 'ZYX');
		for (let i = 0; i < 60; i++) {
			mascot.look(x, y);
			mascot.update(1 / 60, false);
		}
		bend(
			neck.points,
			vector(0, -3.4, 0),
			vector(0, -2.4, 0),
			vector(0.05, -1.4, 0),
			vector(0, -0.62, -0.1),
		);
		const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
		camera.position.set(0, 0.1, 11.6);
		taken[name] = workshop().shoot(scene, camera, 1000, 1000).toDataURL('image/png');
	}
	return taken;
});
for (const [name, data] of Object.entries(pictures)) {
	writeFileSync(new URL(`mug-${name}.png`, out), Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
