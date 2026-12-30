import * as THREE from 'three';
import { studio } from '../../src/three/studio';
import { recipes } from '../../src/three/recipes';
import { toGeometry } from '../../src/three/mascot';
import type { Parts } from '../../src/three/models/toys';

/* ?names=scarf,lis&d=6&ry=0,0.6 */
const q = new URLSearchParams(location.search);
const names = (q.get('names') ?? 'scarf,lis,cap,balloon,camp,calendar').split(',') as (keyof typeof recipes)[];
const turns = (q.get('ry') ?? '-0.3,0.6').split(',').map(Number);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor('#2a2d33');
document.body.append(renderer.domElement);
renderer.setScissorTest(true);
const env = studio(renderer);
const w = innerWidth / names.length;
const h = innerHeight / turns.length;
names.forEach((name, i) => {
	const t = performance.now();
	const parts = recipes[name](1) as Parts;
	let n = 0;
	const scene = new THREE.Scene();
	scene.environment = env;
	const group = new THREE.Group();
	for (const part of Object.values(parts)) {
		n += part.index.length / 3;
		group.add(new THREE.Mesh(toGeometry(part), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.3 })));
	}
	console.log(name, Math.round(performance.now() - t), 'ms', n, 'triangles');
	const box = new THREE.Box3().setFromObject(group);
	const centre = box.getCenter(new THREE.Vector3());
	const size = box.getSize(new THREE.Vector3()).length();
	scene.add(group);
	const key = new THREE.DirectionalLight('#fff4e8', 2);
	key.position.set(-3, 6, 7);
	scene.add(key);
	turns.forEach((ry, j) => {
		const camera = new THREE.PerspectiveCamera(24, w / h, 0.1, 100);
		const d = size * 2.35;
		camera.position.set(centre.x + Math.sin(ry) * d, centre.y + d * 0.2, centre.z + Math.cos(ry) * d);
		camera.lookAt(centre);
		renderer.setViewport(i * w, (turns.length - 1 - j) * h, w, h);
		renderer.setScissor(i * w, (turns.length - 1 - j) * h, w, h);
		renderer.render(scene, camera);
	});
});
document.title = 'ready';
