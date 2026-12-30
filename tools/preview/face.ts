import * as THREE from 'three';
import { Coil } from '../../src/three/coil';
import { type FaceName, Mascot } from '../../src/three/mascot';
import { buildHead } from '../../src/three/models/head';
import { studio } from '../../src/three/studio';

/** Contact sheet: /tools/preview/face.html?faces=calm,happy&ry=0.2,-0.4&cols=2. */
const params = new URLSearchParams(location.search);
const list = (key: string, or: string) => (params.get(key) ?? or).split(',');
const faces = list('faces', 'calm') as FaceName[];
const turns = list('ry', '0.2').map(Number);
const looks = list('x', '0').map(Number);
const cols = Number(params.get('cols') ?? faces.length);
const rows = Math.ceil(faces.length / cols);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setClearColor(
	params.get('bg')
		? `#${params.get('bg')}`
		: '#131415',
);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = studio(renderer);
scene.environmentIntensity = 1.05;
for (const [color, power, x, y, z] of [
	['#fff4e8', 2.2, -3, 7, 9],
	['#5ebaff', 2.4, 9, 4, -6],
	['#ff5ed6', 2.2, -9, 2, -6],
] as const) {
	const light = new THREE.DirectionalLight(color, power);
	light.position.set(x, y, z);
	scene.add(light);
}
const started = performance.now();
const meshes = buildHead(Number(params.get('q') ?? 1));
const elapsed = Math.round(performance.now() - started);
const triangles = Object.fromEntries(
	Object.entries(meshes).map(([name, mesh]) => [
		name,
		(mesh as { index: Uint32Array }).index.length / 3,
	]),
);
console.log(`head ${elapsed} ms, triangles ${JSON.stringify(triangles)}`);
const mascot = new Mascot(meshes);
const neck = new Coil({
	turns: 6,
	radius: 0.36,
	wire: 0.095,
	color: '#5ebaff',
	segments: 34,
	sides: 14,
});
neck.points.forEach((point, i) => point.set(0, -0.62 - (i / 15) * 1.5, -0.08));
scene.add(mascot.group, neck.mesh);
const width = innerWidth / cols;
const height = innerHeight / rows;
const camera = new THREE.PerspectiveCamera(22, width / height, 0.1, 100);
const distance = Number(params.get('d') ?? 8.6);
const cy = Number(params.get('cy') ?? 0.1);
const up = Number(params.get('up') ?? 0.1);
camera.position.set(0, cy + up, distance);
camera.lookAt(0, cy, 0);
renderer.autoClear = false;
renderer.clear();
faces.forEach((face, i) => {
	mascot.set(face);
	mascot.look(looks[i % looks.length]!, Number(params.get('y') ?? 0));
	for (let frame = 0; frame < 90; frame++) {
		mascot.update(1 / 60, true);
	}
	mascot.group.rotation.set(Number(params.get('rx') ?? 0), turns[i % turns.length]!, 0);
	const y = innerHeight - height * (Math.floor(i / cols) + 1);
	renderer.setViewport((i % cols) * width, y, width, height);
	renderer.setScissor((i % cols) * width, y, width, height);
	renderer.setScissorTest(true);
	renderer.render(scene, camera);
});
document.title = 'ready';
