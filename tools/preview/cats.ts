import * as THREE from 'three';
import { Cat } from '../../src/three/cat';
import { toGeometry } from '../../src/three/mascot';
import { buildCat, buildCurl } from '../../src/three/models/cat';
import { studio } from '../../src/three/studio';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#131415');
scene.environment = studio(renderer);
for (const [color, power, x, y, z] of [
	['#fff4e8', 2.2, -3, 7, 9],
	['#5ebaff', 2.4, 9, 4, -6],
	['#ff5ed6', 2.2, -9, 2, -6],
] as const) {
	const light = new THREE.DirectionalLight(color, power);
	light.position.set(x, y, z);
	scene.add(light);
}
const kinds = (new URLSearchParams(location.search).get('kinds') ?? 'orange,calico,calico').split(
	',',
) as ('orange' | 'calico' | 'lynx')[];
const cats = kinds.map((kind) => new Cat(buildCat(1, kind)));
cats.forEach((cat, i) => {
	cat.group.position.x = (i - 1) * 2.9;
	cat.group.rotation.y = [0.25, -0.25, 0.7][i]!;
	if (i === 2) {
		cat.purr(9);
	}
	cat.gaze(i ? -0.4 : 0.4, 0);
	for (let frame = 0; frame < 60; frame++) {
		cat.update(1 / 60, true);
	}
	scene.add(cat.group);
});
const curl = new THREE.Mesh(
	toGeometry(buildCurl(1)),
	new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.7 }),
);
curl.position.set(2.7, -0.75, -0.6);
cats[2]!.group.scale.setScalar(0.6);
cats[2]!.group.position.set(1.85, -0.18, 0.05);
cats[2]!.group.rotation.set(0.16, -0.12, 0.2);
scene.add(curl);
const camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.4, 9.4);
camera.lookAt(0, 0.15, 0);
renderer.render(scene, camera);
document.title = 'ready';
