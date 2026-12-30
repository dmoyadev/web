import * as THREE from 'three';
import { toGeometry } from '../../src/three/mascot';
import type { Parts } from '../../src/three/models/toys';
import { recipes } from '../../src/three/recipes';
import { studio } from '../../src/three/studio';

/* ?names=scarf,lis&d=6&ry=0,0.6 */
const params = new URLSearchParams(location.search);
const names = (params.get('names') ?? 'scarf,lis,cap,balloon,camp,calendar').split(
	',',
) as (keyof typeof recipes)[];
const turns = (params.get('ry') ?? '-0.3,0.6').split(',').map(Number);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor('#2a2d33');
document.body.append(renderer.domElement);
renderer.setScissorTest(true);
const env = studio(renderer);
const width = innerWidth / names.length;
const height = innerHeight / turns.length;
names.forEach((name, i) => {
	const started = performance.now();
	const parts = recipes[name](1) as Parts;
	let triangles = 0;
	const scene = new THREE.Scene();
	scene.environment = env;
	const group = new THREE.Group();
	for (const part of Object.values(parts)) {
		triangles += part.index.length / 3;
		group.add(
			new THREE.Mesh(
				toGeometry(part),
				new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.3 }),
			),
		);
	}
	console.log(name, Math.round(performance.now() - started), 'ms', triangles, 'triangles');
	const box = new THREE.Box3().setFromObject(group);
	const centre = box.getCenter(new THREE.Vector3());
	const size = box.getSize(new THREE.Vector3()).length();
	scene.add(group);
	const key = new THREE.DirectionalLight('#fff4e8', 2);
	key.position.set(-3, 6, 7);
	scene.add(key);
	turns.forEach((ry, row) => {
		const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 100);
		const distance = size * 2.35;
		camera.position.set(
			centre.x + Math.sin(ry) * distance,
			centre.y + distance * 0.2,
			centre.z + Math.cos(ry) * distance,
		);
		camera.lookAt(centre);
		renderer.setViewport(i * width, (turns.length - 1 - row) * height, width, height);
		renderer.setScissor(i * width, (turns.length - 1 - row) * height, width, height);
		renderer.render(scene, camera);
	});
});
document.title = 'ready';
