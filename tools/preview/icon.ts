import * as THREE from 'three';
import { Coil } from '../../src/three/coil';
import { type FaceName, Mascot } from '../../src/three/mascot';
import { buildHead } from '../../src/three/models/head';
import { studio } from '../../src/three/studio';

/** Without a background, for the icons: /tools/preview/icon.html?face=happy. */
const params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({
	antialias: true,
	alpha: true,
	preserveDrawingBuffer: true,
});
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = studio(renderer);
const mascot = new Mascot(buildHead(1.1));
mascot.set((params.get('face') ?? 'happy') as FaceName);
mascot.look(Number(params.get('x') ?? 0.15), Number(params.get('y') ?? 0.1));
for (let i = 0; i < 120; i++) {
	mascot.update(1 / 60, true);
}
mascot.group.rotation.set(0.02, Number(params.get('ry') ?? 0.2), -0.07);
const neck = new Coil({
	turns: 6,
	radius: 0.36,
	wire: 0.095,
	color: '#5ebaff',
	segments: 34,
	sides: 14,
});
neck.points.forEach((point, i) => point.set(0.06, -0.7 - (i / 15) * 1.5, -0.05));
scene.add(mascot.group, neck.mesh);
for (const [color, power, x, y, z] of [
	['#fff4e8', 2.2, -3, 5, 6],
	['#5ebaff', 2, 6, 3, -4],
	['#ff5ed6', 1.6, -6, 2, -4],
] as const) {
	const light = new THREE.DirectionalLight(color, power);
	light.position.set(x, y, z);
	scene.add(light);
}
const camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.1, 100);
const distance = Number(params.get('d') ?? 12.6);
const cy = Number(params.get('cy') ?? 0.16);
camera.position.set(0, cy + 0.25, distance);
camera.lookAt(0, cy, 0);
renderer.render(scene, camera);
document.title = 'ready';
