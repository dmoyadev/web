import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type OutlineName, outlines, paints } from '../../data/generated/logo-outlines';
import { isCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import type { Art } from './arts';

/** Card art for the tools, extruded from the official outlines. */
const plastic = (
	color: THREE.ColorRepresentation,
	extra: THREE.MeshPhysicalMaterialParameters = {},
) =>
	new THREE.MeshPhysicalMaterial({
		color,
		roughness: 0.3,
		clearcoat: 0.7,
		clearcoatRoughness: 0.2,
		...extra,
	});

interface Cut {
	color: THREE.ColorRepresentation;
	depth: number;
	/** Z of its back. */
	z?: number;
	/**
	 * Has to be smaller than the smallest round corner. Otherwise the corner turns inside out and
	 * breaks the face.
	 */
	bevel?: number;
	extra?: THREE.MeshPhysicalMaterialParameters;
	/** Gradient instead of a flat colour. */
	paint?: string;
}

/** Projects a grid of colours from the front. */
function print(part: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>, grid: string) {
	const side = Math.sqrt(grid.length / 6);
	const data = new Uint8Array(side * side * 4).fill(255);
	for (let i = 0; i < side * side; i++) {
		for (let channel = 0; channel < 3; channel++) {
			data[i * 4 + channel] = Number.parseInt(
				grid.slice(i * 6 + channel * 2, i * 6 + channel * 2 + 2),
				16,
			);
		}
	}
	const map = new THREE.DataTexture(data, side, side);
	map.colorSpace = THREE.SRGBColorSpace;
	map.minFilter = map.magFilter = THREE.LinearFilter;
	map.needsUpdate = true;
	const { position } = part.geometry.attributes as { position: THREE.BufferAttribute };
	const { min, max } = new THREE.Box3().setFromBufferAttribute(position);
	const at = (value: number, low: number, high: number) =>
		(0.5 + ((value - low) / (high - low)) * (side - 1)) / side;
	const uv = new Float32Array(position.count * 2);
	for (let i = 0; i < position.count; i++) {
		uv[i * 2] = at(position.getX(i), min.x, max.x);
		uv[i * 2 + 1] = at(position.getY(i), min.y, max.y);
	}
	part.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	Object.assign(part.material, { map, emissiveMap: map });
}

/** Layer by layer, centred and 2 units wide. */
export function emblem(name: OutlineName, cuts: Cut[]) {
	const group = new THREE.Group();
	const points = (text: string) => {
		const numbers = text.split(' ').map(Number);
		return Array.from(
			{ length: numbers.length / 2 },
			(_, i) => new THREE.Vector2(numbers[i * 2]! / 1200, numbers[i * 2 + 1]! / 1200),
		);
	};
	outlines[name].forEach((layer, i) => {
		const {
			color,
			depth,
			z = 0,
			bevel = 0.045,
			extra,
			paint,
		} = cuts[i]!;
		const shapes = layer.map((text) => {
			const [outline, ...holes] = text.split('|');
			const shape = new THREE.Shape(points(outline!));
			shape.holes.push(...holes.map((hole) => new THREE.Path(points(hole))));
			return shape;
		});
		const geometry = new THREE.ExtrudeGeometry(shapes, {
			depth: depth - bevel * 2,
			bevelThickness: bevel,
			bevelSize: bevel * 0.8,
			bevelOffset: bevel * -0.8,
			bevelSegments: 3,
			curveSegments: 1,
		});
		geometry.translate(0, 0, z + bevel);
		const part = new THREE.Mesh(toCreasedNormals(geometry, 0.55), plastic(color, extra));
		geometry.dispose();
		if (paint) {
			print(part, paint);
		}
		group.add(part);
	});
	return group;
}

/** Bar with round ends along some points. */
function tube(points: [number, number][], radius: number, color: string, tension = 0.5) {
	const curve = new THREE.CatmullRomCurve3(
		points.map(([x, y]) => new THREE.Vector3(x, y, 0)),
		false,
		'catmullrom',
		tension,
	);
	const group = new THREE.Group();
	const material = plastic(color);
	group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 9, radius, 10), material));
	for (const [x, y] of [points[0]!, points.at(-1)!]) {
		const cap = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), material);
		cap.position.set(x, y, 0);
		group.add(cap);
	}
	return group;
}

const float = (time: number, phase: number, size = 0.05) =>
	isCalm()
		? 0
		: Math.sin(time * 1.3 + phase) * size;

export function typescript(scene: THREE.Scene): Art {
	const logo = emblem('typescript', [
		{ color: '#3178c6', depth: 0.34, bevel: 0.06 },
		{
			color: '#ffffff',
			depth: 0.12,
			z: 0.31,
			bevel: 0.025,
		},
	]);
	logo.scale.setScalar(0.8);
	const signs = [
		{
			mesh: tube(
				[
					[0.2, 0.34],
					[-0.16, 0],
					[0.2, -0.34],
				],
				0.075,
				'#ffe14d',
				0,
			),
			at: [-1.5, 0.62, 0.35],
			scale: 0.82,
		},
		{
			mesh: tube(
				[
					[-0.2, 0.34],
					[0.16, 0],
					[-0.2, -0.34],
				],
				0.075,
				'#ffe14d',
				0,
			),
			at: [1.5, 0.62, 0.1],
			scale: 0.82,
		},
		{
			mesh: tube(
				[
					[0.16, 0.4],
					[0.02, 0.34],
					[0.02, 0.1],
					[-0.12, 0],
					[0.02, -0.1],
					[0.02, -0.34],
					[0.16, -0.4],
				],
				0.06,
				'#ff8ae2',
			),
			at: [-1.42, -0.52, -0.2],
			scale: 1,
		},
		{
			mesh: tube(
				[
					[-0.16, 0.4],
					[-0.02, 0.34],
					[-0.02, 0.1],
					[0.12, 0],
					[-0.02, -0.1],
					[-0.02, -0.34],
					[-0.16, -0.4],
				],
				0.06,
				'#ff8ae2',
			),
			at: [1.46, -0.5, 0.42],
			scale: 1,
		},
	].map((sign, i) => {
		sign.mesh.scale.setScalar(sign.scale);
		scene.add(sign.mesh);
		return {
			...sign,
			phase: i * 1.7,
			away: new Spring(0, { stiffness: 130, damping: 6 }),
		};
	});
	scene.add(logo);
	const hop = new Spring(0, { stiffness: 170, damping: 7 });
	const spin = new Spring(0, { stiffness: 60, damping: 7 });
	return {
		view: 2.5,
		middle: 0,
		step(dt, time, look) {
			hop.step(dt);
			spin.step(dt);
			logo.position.set(0, float(time, 0, 0.03) + hop.value * 0.4, 0.1);
			logo.rotation.set(
				-look.y * 0.3 + hop.value * 0.2,
				look.x * 0.5 - 0.2 + float(time, 1, 0.08) + spin.value,
				0.05 + float(time, 2, 0.02),
			);
			for (const { mesh, at, phase, away } of signs) {
				away.step(dt);
				const [x, y, z] = at as [number, number, number];
				mesh.position.set(
					x * (1 + away.value * 0.18),
					y * (1 + away.value * 0.3) + float(time, phase, 0.06),
					z,
				);
				mesh.rotation.set(
					-look.y * 0.3,
					look.x * 0.4 + float(time, phase + 1, 0.2),
					float(time, phase + 2, 0.1) + away.value * Math.sign(x) * -0.3,
				);
			}
		},
		poke() {
			hop.velocity += 4;
			spin.value -= Math.PI * 2;
			signs.forEach(({ away }, i) =>
				setTimeout(() => {
					away.velocity += 8;
				}, i * 45),
			);
		},
	};
}

export function vitest(scene: THREE.Scene): Art {
	const logo = emblem('vitest', [
		{
			color: '#ffffff',
			depth: 0.24,
			z: -0.02,
			bevel: 0.026,
			paint: paints.vitest,
			extra: { emissive: '#ffffff', emissiveIntensity: 0.4 },
		},
		{ color: '#ffffff', depth: 0.2, bevel: 0.026 },
	]);
	logo.scale.setScalar(1.36);
	const ticks = [
		[-1.82, 0.64],
		[1.8, 0.82],
		[-1.9, -0.44],
		[1.94, -0.02],
		[1.74, -0.84],
	].map(([x, y], i) => {
		const mesh = tube(
			[
				[-0.2, 0.02],
				[-0.05, -0.15],
				[0.24, 0.2],
			],
			0.065,
			i % 2 ? '#fff05e' : '#7bff5e',
			0,
		);
		scene.add(mesh);
		return {
			mesh,
			x: x!,
			y: y!,
			z: -0.5 + (i % 3) * 0.2,
			pop: new Spring(1, { stiffness: 260, damping: 9 }),
			phase: i * 1.3,
		};
	});
	scene.add(logo);
	const hop = new Spring(0, { stiffness: 190, damping: 7 });
	return {
		view: 2.5,
		middle: 0,
		step(dt, time, look) {
			hop.step(dt);
			logo.position.set(0.02, 0.02 + float(time, 0, 0.03) + hop.value * 0.35, 0);
			logo.rotation.set(
				-look.y * 0.2,
				look.x * 0.32 - 0.12 + float(time, 1, 0.06),
				hop.value * 0.3 + float(time, 3, 0.02),
			);
			for (const {
				mesh,
				x,
				y,
				z,
				pop,
				phase,
			} of ticks) {
				pop.step(dt);
				mesh.position.set(x, y + float(time, phase), z);
				mesh.rotation.set(-look.y * 0.3, look.x * 0.4, float(time, phase + 1, 0.12));
				mesh.scale.setScalar(Math.max(0.01, pop.value * 0.95));
			}
		},
		poke() {
			hop.velocity += 5;
			ticks.forEach(({ pop }, i) => {
				pop.jump(0);
				setTimeout(
					() => {
						pop.target = 1;
					},
					160 + i * 110,
				);
				pop.target = 0;
			});
		},
	};
}

export function server(scene: THREE.Scene): Art {
	const node = emblem('node', [
		{
			color: '#6cc04a',
			depth: 0.36,
			bevel: 0.05,
			extra: { emissive: '#1c5a1c', emissiveIntensity: 0.3 },
		},
	]);
	const php = emblem('php', [
		{ color: '#7a86c8', depth: 0.3, bevel: 0.06 },
		{
			color: '#ffffff',
			depth: 0.1,
			z: 0.27,
			bevel: 0.02,
		},
	]);
	node.scale.setScalar(0.72);
	php.scale.setScalar(0.92);
	const packet = new THREE.InstancedMesh(
		new THREE.BoxGeometry(0.13, 0.13, 0.13),
		plastic('#fff05e', { emissive: '#ffb84d', emissiveIntensity: 0.5 }),
		12,
	);
	packet.frustumCulled = false;
	scene.add(node, php, packet);
	const spin = new Spring(0, { stiffness: 26, damping: 5 });
	const rush = new Spring(0, { stiffness: 20, damping: 8 });
	const matrix = new THREE.Matrix4();
	const euler = new THREE.Euler();
	const quaternion = new THREE.Quaternion();
	const [position, from, to, scale] = [
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3(),
	];
	let clock = 0;
	return {
		view: 2.5,
		middle: 0,
		step(dt, time, look) {
			spin.step(dt);
			rush.step(dt);
			clock += dt * (isCalm()
				? 0
				: 0.22 + Math.max(0, rush.value));
			const turn = spin.value + float(time, 0, 0.16);
			from.set(-0.92 * Math.cos(turn), 0.24 + 0.2 * Math.sin(turn), 0.75 * Math.sin(turn) + 0.1);
			to.set(0.86 * Math.cos(turn), -0.3 - 0.2 * Math.sin(turn), -0.75 * Math.sin(turn) + 0.15);
			node.position.copy(from);
			php.position.copy(to);
			node.rotation.set(-look.y * 0.3, look.x * 0.5 + 0.2 + float(time, 1, 0.1), -0.06);
			php.rotation.set(-look.y * 0.3, look.x * 0.5 - 0.25 + float(time, 2, 0.1), 0.07);
			for (let i = 0; i < 12; i++) {
				const progress = (clock + i / 12) % 1;
				const go = i % 2 ? progress : 1 - progress;
				position.lerpVectors(from, to, go);
				const side = i % 2 ? 1 : -1;
				position.y += Math.sin(go * Math.PI) * 0.75 * side;
				position.x += Math.sin(go * Math.PI) * 0.3 * side;
				position.z += 0.12;
				const size = Math.sin(Math.min(1, Math.min(progress, 1 - progress) * 5) * Math.PI * 0.5);
				packet.setMatrixAt(
					i,
					matrix.compose(
						position,
						quaternion.setFromEuler(euler.set(clock * 9 + i, clock * 7 + i, 0)),
						scale.setScalar(Math.max(0.001, size)),
					),
				);
			}
			packet.instanceMatrix.needsUpdate = true;
		},
		poke() {
			spin.target += Math.PI * 2;
			rush.velocity += 9;
		},
	};
}

export function nuxt(scene: THREE.Scene): Art {
	const logo = emblem('nuxt', [
		{
			color: '#00dc82',
			depth: 0.4,
			bevel: 0.055,
			extra: { emissive: '#00a35f', emissiveIntensity: 0.45 },
		},
	]);
	logo.scale.setScalar(1.12);
	const COUNT = 26;
	const page = new THREE.InstancedMesh(
		new THREE.BoxGeometry(0.2, 0.27, 0.012),
		plastic('#ffffff', { roughness: 0.6, clearcoat: 0 }),
		COUNT,
	);
	page.frustumCulled = false;
	scene.add(logo, page);
	const pages = Array.from({ length: COUNT }, (_, i) => ({
		x: ((i * 0.618) % 1) * 4.4 - 2.2,
		y: ((i * 0.377) % 1) * 3 - 1.5,
		z: -1 + ((i * 0.731) % 1) * 1.9,
		phase: i * 1.9,
		speed: 0.16 + ((i * 0.53) % 1) * 0.16,
	}));
	const pour = new Spring(0, { stiffness: 6, damping: 4 });
	const hop = new Spring(0, { stiffness: 170, damping: 7 });
	const matrix = new THREE.Matrix4();
	const euler = new THREE.Euler();
	const quaternion = new THREE.Quaternion();
	const position = new THREE.Vector3();
	const scale = new THREE.Vector3(1, 1, 1);
	return {
		view: 2.5,
		middle: 0,
		step(dt, time, look) {
			pour.step(dt);
			hop.step(dt);
			logo.position.set(0, -0.1 + float(time, 0, 0.03) + hop.value * 0.3, 0.15);
			logo.rotation.set(-look.y * 0.3, look.x * 0.5 - 0.16 + float(time, 1, 0.09), 0);
			const still = isCalm();
			pages.forEach((one, i) => {
				one.y -= still
					? 0
					: dt * one.speed * (1 + Math.max(0, pour.value) * 9);
				if (one.y < -1.6) {
					one.y += 3.2;
				}
				const angle = still
					? i
					: time * (0.7 + one.speed) + one.phase;
				position.set(one.x + Math.sin(angle) * 0.16, one.y, one.z);
				page.setMatrixAt(
					i,
					matrix.compose(
						position,
						quaternion.setFromEuler(
							euler.set(Math.sin(angle * 1.3) * 0.8, Math.cos(angle) * 0.9, Math.sin(angle) * 0.6),
						),
						scale,
					),
				);
			});
			page.instanceMatrix.needsUpdate = true;
		},
		poke() {
			pour.velocity += 7;
			hop.velocity += 4;
		},
	};
}

export function vue(scene: THREE.Scene): Art {
	const logo = emblem('vue', [
		{
			color: '#42b883',
			depth: 0.36,
			bevel: 0.06,
			extra: { emissive: '#1f7a52', emissiveIntensity: 0.3 },
		},
		{
			color: '#35495e',
			depth: 0.3,
			z: 0.12,
			bevel: 0.05,
		},
	]);
	const [outer, inner] = logo.children as THREE.Mesh[];
	const echoes = Array.from({ length: 3 }, () => {
		const mesh = new THREE.Mesh(
			outer!.geometry,
			new THREE.MeshBasicMaterial({
				color: '#8dffc8',
				transparent: true,
				opacity: 0,
				depthWrite: false,
			}),
		);
		scene.add(mesh);
		return { mesh, age: 2 };
	});
	scene.add(logo);
	const split = new Spring(0, { stiffness: 150, damping: 7 });
	const spin = new Spring(0, { stiffness: 46, damping: 7 });
	return {
		view: 2.55,
		middle: -0.02,
		pop: 0.8,
		step(dt, time, look) {
			split.step(dt);
			spin.step(dt);
			const breath = isCalm()
				? 0
				: Math.max(0, Math.sin(time * 1.5)) ** 4 * 0.05;
			logo.scale.setScalar(1.06 + breath * 0.6 + split.value * 0.06);
			logo.position.set(0, float(time, 0, 0.03), 0.15);
			logo.rotation.set(
				-look.y * 0.32,
				look.x * 0.55 - 0.12 + float(time, 1, 0.12) + spin.value,
				0,
			);
			inner!.position.z = Math.max(-0.05, breath + split.value * 0.34);
			for (const echo of echoes) {
				echo.age += dt;
				const progress = Math.min(1, Math.max(0, echo.age / 0.9));
				const { material, position, rotation, scale } = echo.mesh;
				material.opacity = 0.5 * (1 - progress);
				position.set(0, 0, -0.35 - progress * 0.5);
				rotation.copy(logo.rotation);
				scale.set(1.06 + progress * 1.5, 1.06 + progress * 1.5, 0.1);
				echo.mesh.visible = progress > 0 && progress < 1;
			}
		},
		poke() {
			split.velocity += 9;
			spin.value -= Math.PI * 2;
			echoes.forEach((echo, i) => {
				echo.age = -0.16 * i;
			});
		},
	};
}

export function css(scene: THREE.Scene): Art {
	const logo = emblem('css', [
		{
			color: '#663399',
			depth: 0.34,
			bevel: 0.06,
			extra: { emissive: '#3a1a66', emissiveIntensity: 0.4 },
		},
		{
			color: '#ffffff',
			depth: 0.12,
			z: 0.31,
			bevel: 0.022,
		},
	]);
	scene.add(logo);
	const wide = new Spring(1, { stiffness: 170, damping: 5 });
	const tall = new Spring(1, { stiffness: 170, damping: 5 });
	return {
		view: 3.15,
		middle: 0,
		step(dt, time, look) {
			wide.step(dt);
			tall.step(dt);
			logo.scale.set(0.8 * wide.value, 0.8 * tall.value, 0.8);
			logo.position.set(0, float(time, 0, 0.03), 0.1);
			logo.rotation.set(
				-look.y * 0.3,
				look.x * 0.5 - 0.2 + float(time, 1, 0.1),
				0.04 + float(time, 2, 0.03),
			);
		},
		poke() {
			wide.velocity += 6;
			tall.velocity -= 6;
		},
	};
}

export function apps(scene: THREE.Scene): Art {
	const phone = (screen: string, logo: THREE.Object3D) => {
		const group = new THREE.Group();
		const slab = (
			width: number,
			height: number,
			radius: number,
			depth: number,
			color: string,
			extra?: THREE.MeshPhysicalMaterialParameters,
		) => {
			const shape = new THREE.Shape();
			shape
				.absarc(width / 2 - radius, height / 2 - radius, radius, 0, Math.PI / 2)
				.absarc(-width / 2 + radius, height / 2 - radius, radius, Math.PI / 2, Math.PI)
				.absarc(-width / 2 + radius, -height / 2 + radius, radius, Math.PI, Math.PI * 1.5)
				.absarc(width / 2 - radius, -height / 2 + radius, radius, Math.PI * 1.5, Math.PI * 2);
			const geometry = new THREE.ExtrudeGeometry(shape, {
				depth,
				bevelThickness: 0.03,
				bevelSize: 0.03,
				bevelOffset: -0.03,
				bevelSegments: 3,
				curveSegments: 8,
			});
			return new THREE.Mesh(toCreasedNormals(geometry, 0.55), plastic(color, extra));
		};
		const body = slab(1.04, 2.02, 0.2, 0.12, '#23262c', { roughness: 0.22, metalness: 0.3 });
		const glass = slab(0.92, 1.9, 0.15, 0.02, screen, {
			roughness: 0.2,
			emissive: screen,
			emissiveIntensity: 0.35,
		});
		glass.position.z = 0.125;
		const island = slab(0.28, 0.08, 0.04, 0.01, '#101114');
		island.position.set(0, 0.8, 0.18);
		logo.position.z = 0.2;
		group.add(body, glass, island, logo);
		scene.add(group);
		return {
			group,
			hop: new Spring(0, { stiffness: 190, damping: 6 }),
			buzz: 0,
		};
	};
	const ionic = emblem('ionic', [
		{ color: '#3880ff', depth: 0.16, bevel: 0.035 },
	]);
	const capacitor = emblem('capacitor', [
		{ color: '#119eff', depth: 0.16, bevel: 0.035 },
	]);
	ionic.scale.setScalar(0.33);
	capacitor.scale.setScalar(0.31);
	const phones = [
		phone('#ffffff', ionic),
		phone('#0b1c33', capacitor),
	];
	return {
		view: 2.75,
		middle: 0,
		step(dt, time, look) {
			phones.forEach((one, i) => {
				one.hop.step(dt);
				one.buzz = Math.max(0, one.buzz - dt);
				const side = i ? 1 : -1;
				const shake = one.buzz > 0
					? Math.sin(time * 90) * 0.05
					: 0;
				one.group.position.set(
					side * 0.72,
					side * -0.1 + float(time, i * 2) + one.hop.value * 0.4,
					i ? 0 : 0.25,
				);
				one.group.rotation.set(
					-look.y * 0.3 - 0.05,
					look.x * 0.5 - side * 0.32 + float(time, i + 1, 0.06),
					side * -0.13 + shake,
				);
			});
		},
		poke() {
			phones.forEach((one, i) =>
				setTimeout(() => {
					one.buzz = 0.45;
					one.hop.velocity += 4;
				}, i * 170),
			);
		},
	};
}
