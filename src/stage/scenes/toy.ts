import * as THREE from 'three';
import type { ToyName } from '../../data/projects';
import { isCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { Cat } from '../../three/cat';
import { bend, Coil } from '../../three/coil';
import { toGeometry } from '../../three/mascot';
import type { Parts } from '../../three/models/toys';
import { lamps, type View } from '../workshop';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** What a toy does on its own and when it's touched. */
interface Trick {
	/** `raw` is the mesh data, to build something else with it. */
	place: (parts: Record<string, THREE.Mesh>, group: THREE.Group, raw: Parts) => void;
	step: (dt: number, time: number) => void;
	poke: () => void;
	/** How dark the room is, from 0 to 1. */
	dark?: () => number;
	/** From -1 to 1. Zero when the pointer leaves. */
	look?: (x: number, y: number) => void;
}

type Meshes = Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>>;

const plastic = (extra: THREE.MeshPhysicalMaterialParameters = {}) =>
	new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		roughness: 0.36,
		clearcoat: 0.45,
		clearcoatRoughness: 0.25,
		...extra,
	});

const tricks: Record<ToyName, (notify: (on: boolean) => void) => Trick> = {
	/* It's also the light switch of the card. In the dark his eyes shine */
	lynx: (notify) => {
		let knob: THREE.Mesh;
		let floor: THREE.MeshPhysicalMaterial;
		let cat: Cat;
		let on = false;
		let next = 1.5;
		let watching = false;
		const slide = new Spring(-1, { stiffness: 260, damping: 17 });
		const night = new Spring(0, { stiffness: 60, damping: 14 });
		const peek = new Spring(0, { stiffness: 140, damping: 8 });
		const [off, lit] = [
			new THREE.Color('#d9d2c4'),
			new THREE.Color('#ffd83b'),
		];
		const GLANCES = [
			[0, 0],
			[-0.7, 0.1],
			[0.7, 0.1],
			[0.15, -0.9],
			[-0.3, 0.6],
		] as const;
		return {
			place(meshes, group, parts) {
				knob = meshes.knob!;
				floor = meshes.floor!.material as THREE.MeshPhysicalMaterial;
				floor.vertexColors = false;
				for (const name of ['fur', 'nose', 'tufts']) {
					meshes[name]!.removeFromParent();
				}
				cat = new Cat({
					fur: parts.fur!,
					nose: parts.nose!,
					tufts: parts.tufts!,
					kind: 'lynx',
				});
				cat.group.scale.setScalar(0.84);
				group.add(cat.group);
			},
			step(dt, time) {
				slide.target = on ? 1 : -1;
				night.target = on ? 1 : 0;
				const slid = slide.step(dt);
				const dark = clamp(night.step(dt), 0, 1);
				peek.step(dt);
				knob.position.set(clamp(slid, -1.06, 1.06) * 0.63, 0.5, 0.36);
				knob.rotation.z = -slid * 1.2;
				floor.color.lerpColors(off, lit, clamp(slid * 0.5 + 0.5, 0, 1));
				floor.emissive.copy(lit);
				floor.emissiveIntensity = dark * 0.5;
				/* Without a pointer he looks around, and now and then at the switch */
				next -= dt;
				if (!watching && next < 0) {
					next = 1.1 + Math.random() * 2.4;
					const [x, y] = GLANCES[Math.floor(Math.random() * GLANCES.length)]!;
					cat.gaze(x, y);
				}
				cat.group.position.set(0, 1.46 + peek.value * 0.16 + Math.sin(time * 1.7) * 0.018, -0.16);
				cat.group.rotation.set(
					-0.04 + peek.value * 0.05,
					Math.sin(time * 0.7) * 0.05,
					Math.sin(time * 1.1) * 0.035,
				);
				cat.glow(dark);
				cat.update(dt, isCalm());
			},
			dark: () => clamp(night.value, 0, 1),
			look(x, y) {
				watching = Boolean(x || y);
				next = 1;
				cat.gaze(x, y);
			},
			poke() {
				on = !on;
				peek.velocity += 5;
				cat.gaze(on ? 0.6 : -0.6, -0.7);
				next = 0.9;
				sound.click();
				notify(on);
			},
		};
	},
	/* The letter with the tick sticks out of the envelope. Touching it brings out the other two */
	mail: () => {
		/* Half a letter, and where its bottom is when it's in */
		const HALF = 0.86;
		const REST = 0.18;
		/* Height, angle and colour of each letter. The first one is the one in the icon */
		const fan = [
			{ y: 0.32, turn: 0, color: '#0058f2' },
			{ y: 0.27, turn: 0.23, color: '#ff4fcf' },
			{ y: 0.27, turn: -0.23, color: '#ffb31a' },
		];
		const letters = fan.map(({ color }, i) => ({
			group: new THREE.Group(),
			out: new Spring(0, { stiffness: 150 - i * 26, damping: 9 }),
			color,
		}));
		const tick = new Spring(1, { stiffness: 260, damping: 8 });
		let mark: THREE.Mesh;
		let open = 0;
		return {
			place(meshes, group) {
				const { paper, rim } = meshes as Meshes;
				mark = meshes.tick!;
				letters.forEach(({ group: letter, color }, i) => {
					const edge = new THREE.Mesh(rim!.geometry, plastic({ vertexColors: false, color }));
					letter.add(
						new THREE.Mesh(
							paper!.geometry,
							plastic({
								roughness: 0.6,
								clearcoat: 0.1,
								emissive: '#ffffff',
								emissiveIntensity: 0.1,
							}),
						),
						edge,
					);
					if (!i) {
						letter.add(mark);
					}
					letter.position.z = 0.04 - i * 0.07;
					group.add(letter);
				});
				paper!.visible = rim!.visible = false;
			},
			step(dt, time) {
				open = Math.max(0, open - dt);
				tick.step(dt);
				mark.scale.setScalar(Math.max(0.01, tick.value));
				letters.forEach(({ group: letter, out }, i) => {
					const { y, turn } = fan[i]!;
					out.target = open > i * 0.07 ? 1 : 0;
					const shown = out.step(dt);
					const low = REST + (i
						? -0.12
						: Math.sin(time * 1.9) * 0.022) * (1 - shown) + y * shown;
					const angle = turn * shown + (i
						? 0
						: Math.sin(time * 1.3) * 0.012);
					letter.rotation.z = angle;
					letter.position.x = -Math.sin(angle) * HALF;
					letter.position.y = low + Math.cos(angle) * HALF;
				});
			},
			poke() {
				open = open > 0.4 ? 0.05 : 2.6;
				tick.velocity += 9;
				sound.pop(open > 1 ? 4 : 1);
				if (open > 1) {
					setTimeout(() => sound.pop(6), 110);
					setTimeout(() => sound.pop(8), 220);
				}
			},
		};
	},
	flats: () => {
		const lights: {
			material: THREE.MeshPhysicalMaterial;
			on: boolean;
			level: number;
		}[] = [];
		let next = 1;
		const antenna = new Coil({
			turns: 7,
			radius: 0.075,
			wire: 0.028,
			color: '#ffe93b',
			segments: 16,
			sides: 7,
		});
		const sway = new Spring(0, { stiffness: 90, damping: 3 });
		return {
			place(meshes, group) {
				const window = meshes.window!;
				window.visible = false;
				for (const x of [0.36, -0.36]) {
					for (const y of [0.98, 1.58, 2.14]) {
						const material = plastic({
							vertexColors: false,
							color: '#20344c',
							emissive: '#ffd76a',
							emissiveIntensity: 0,
							roughness: 0.2,
						});
						const mesh = new THREE.Mesh(window.geometry, material);
						mesh.position.set(x, y, 0.51);
						group.add(mesh);
						const on = Math.random() < 0.5;
						lights.push({
							material,
							on,
							level: on ? 1 : 0,
						});
					}
				}
				group.add(antenna.mesh);
			},
			step(dt, time) {
				next -= dt;
				if (next < 0) {
					next = 0.7 + Math.random() * 1.8;
					const light = lights[Math.floor(Math.random() * lights.length)]!;
					light.on = !light.on;
				}
				for (const light of lights) {
					light.level += ((light.on ? 1 : 0) - light.level) * Math.min(1, dt * 9);
					light.material.emissiveIntensity = light.level * 1.5;
				}
				sway.step(dt);
				const lean = sway.value + Math.sin(time * 1.9) * 0.06;
				antenna.points.forEach((point, i) => {
					const along = i / 15;
					point.set(-0.42 + lean * along * along, 2.5 + along * 0.72, 0);
				});
			},
			poke() {
				const all = lights.some((light) => !light.on);
				lights.forEach((light, i) =>
					setTimeout(() => {
						light.on = all;
					}, i * 55),
				);
				sway.velocity += 5;
				sound.beep();
				setTimeout(() => sound.beep(), 160);
			},
		};
	},
	nobody: () => {
		let parts: Meshes;
		const hat = new Spring(0, { stiffness: 120, damping: 8 });
		const tilt = new Spring(0, { stiffness: 120, damping: 7 });
		const slip = new Spring(0, { stiffness: 160, damping: 7 });
		let bowing = 0;
		return {
			place(meshes) {
				parts = meshes as Meshes;
			},
			step(dt, time) {
				bowing = Math.max(0, bowing - dt);
				hat.target = bowing > 0 ? 0.4 : 0;
				tilt.target = bowing > 0 ? 0.5 : 0;
				slip.target = bowing > 0 ? -0.1 : 0;
				hat.step(dt);
				tilt.step(dt);
				slip.step(dt);
				const float = (phase: number, amount = 0.045) => Math.sin(time * 1.5 + phase) * amount;
				parts.hat!.position.set(tilt.value * -0.5, 1.82 + hat.value + float(0), 0);
				parts.hat!.rotation.set(0.05, 0, tilt.value + float(1, 0.03));
				parts.ribbon!.position.copy(parts.hat!.position);
				parts.ribbon!.rotation.copy(parts.hat!.rotation);
				parts.glasses!.position.set(0, 1.3 + slip.value + float(0.6), 0.5);
				parts.glasses!.rotation.set(slip.value * -2, 0, float(2, 0.03));
				parts.moustache!.position.set(0, 0.93 + float(1.2), 0.6);
				parts.moustache!.rotation.z = Math.sin(time * 7) * 0.12 * Math.min(1, bowing * 2);
				parts.collar!.position.set(0, 0.42 + float(1.8, 0.03), 0.36);
				parts.bow!.position.set(0, 0.32 + float(1.9, 0.03), 0.55);
				parts.bow!.rotation.z = bowing > 0
					? Math.sin(time * 9) * 0.25
					: float(3, 0.04);
			},
			poke() {
				bowing = 1.1;
				sound.pop(3);
				setTimeout(() => sound.pop(1), 1100);
			},
		};
	},
	tram: () => {
		let group: THREE.Group;
		const go = new Spring(0, { stiffness: 30, damping: 4 });
		let shake = 0;
		return {
			place(_, root) {
				group = root;
				const pole = new Coil({
					turns: 4,
					radius: 0.12,
					wire: 0.03,
					color: '#3ea6ff',
					segments: 16,
					sides: 7,
				});
				pole.points.forEach((point, i) => point.set(-0.3, 1.8 + (i / 15) * 0.42, 0));
				const bar = new THREE.Mesh(
					new THREE.CapsuleGeometry(0.035, 0.62, 4, 10),
					new THREE.MeshPhysicalMaterial({ color: '#17181a', roughness: 0.4 }),
				);
				bar.rotation.x = Math.PI / 2;
				bar.position.set(-0.3, 2.26, 0);
				root.add(pole.mesh, bar);
			},
			step(dt, time) {
				go.step(dt);
				shake = Math.max(0, shake - dt);
				group.position.x += go.value * 0.4;
				group.position.y += Math.abs(Math.sin(time * 9)) * 0.018 * (0.4 + shake * 2);
			},
			poke() {
				go.velocity += 4.5;
				shake = 1;
				sound.bell();
			},
		};
	},
	calendar: () => {
		const today = new Date().getDate();
		const sheets = [sheet(), sheet()] as const;
		let day = today;
		const turn = new Spring(0, { stiffness: 46, damping: 9 });
		let turning = false;
		const WIDTH = 1.72;
		const HEIGHT = 1.3;
		const top = 1.6;
		const write = () => {
			sheets[0].draw(day);
			sheets[1].draw((day % 31) + 1);
		};
		return {
			place(_, group) {
				const wire = new Coil({
					turns: 13,
					radius: 0.085,
					wire: 0.026,
					color: '#fff05e',
					segments: 16,
					sides: 7,
				});
				wire.points.forEach((point, i) => point.set(-0.78 + (i / 15) * 1.56, top + 0.02, 0.16));
				group.add(sheets[1].mesh, sheets[0].mesh, wire.mesh);
				write();
			},
			step(dt) {
				turn.target = turning ? 1 : 0;
				const progress = clamp(turn.step(dt), 0, 1);
				if (turning && progress > 0.985) {
					turning = false;
					turn.jump(0);
					day = (day % 31) + 1;
					write();
				}
				/* The hinge goes first and the paper follows, so it bends */
				sheets.forEach(({ mesh }, index) => {
					const at = mesh.geometry.attributes.position as THREE.BufferAttribute;
					const angle = index
						? 0
						: (turning ? progress : 0) * 3.05;
					const lag = index
						? 0
						: Math.sin(Math.PI * (turning ? progress : 0)) * 1.15;
					const rows = at.count / 2;
					let y = top;
					let z = 0.135 + (index ? 0 : 0.012);
					for (let i = 0; i < rows; i++) {
						const along = i / (rows - 1);
						if (i) {
							const tilt = angle - lag * along + 0.045;
							y -= Math.cos(tilt) * (HEIGHT / (rows - 1));
							z += Math.sin(tilt) * (HEIGHT / (rows - 1));
						}
						at.setXYZ(i * 2, -WIDTH / 2, y, z);
						at.setXYZ(i * 2 + 1, WIDTH / 2, y, z);
					}
					at.needsUpdate = true;
					mesh.geometry.computeVertexNormals();
				});
			},
			poke() {
				if (turning) {
					return;
				}
				turning = true;
				sound.page();
			},
		};
	},
	mic: () => {
		const WAVES = 3;
		const waves = Array.from({ length: WAVES }, (_, i) => ({
			mesh: new THREE.Mesh(
				new THREE.TorusGeometry(1, 0.035, 8, 48),
				new THREE.MeshBasicMaterial({
					color: ['#fff05e', '#5ebaff', '#7bff5e'][i],
					transparent: true,
					opacity: 0,
				}),
			),
			age: 9,
		}));
		const nod = new Spring(0, { stiffness: 200, damping: 6 });
		let parts: Meshes;
		return {
			place(meshes, group) {
				parts = meshes as Meshes;
				for (const { mesh } of waves) {
					mesh.position.set(0, 2.2, 0);
					group.add(mesh);
				}
			},
			step(dt, time) {
				const nodded = nod.step(dt);
				for (const name of ['head', 'belt']) {
					parts[name]!.position.set(0, -nodded * 0.1, 0);
					parts[name]!.rotation.y = Math.sin(time * 0.6) * 0.25;
				}
				parts.button!.position.z = -Math.max(0, nodded) * 0.05;
				waves.forEach((wave) => {
					wave.age += dt;
					const progress = clamp(wave.age / 0.9, 0, 1);
					wave.mesh.visible = wave.age > 0 && progress < 1;
					wave.mesh.scale.setScalar(0.72 + (1 - (1 - progress) ** 2) * 1.05);
					(wave.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.95;
				});
			},
			poke() {
				waves.forEach((wave, i) => {
					wave.age = -i * 0.16;
				});
				nod.velocity += 8;
				sound.mumble(4);
			},
		};
	},
	/* Changes currency while the back is out of sight */
	coins: () => {
		const kinds = ['euro', 'dollar', 'yen', 'pound'];
		const coin = new THREE.Group();
		const sides = [
			new THREE.Group(),
			new THREE.Group(),
		] as const;
		const spin = new Spring(0, { stiffness: 34, damping: 5.2 });
		const hop = new Spring(0, { stiffness: 150, damping: 7 });
		let shown = 0;
		let halves = 0;
		const put = (side: THREE.Group, kind: number) =>
			side.children.forEach((child, i) => {
				child.visible = i === kind;
			});
		return {
			place(meshes, group) {
				meshes.coin!.removeFromParent();
				coin.add(meshes.coin!);
				sides.forEach((side, i) => {
					kinds.forEach((name) => {
						side.add(i ? meshes[name]!.clone() : meshes[name]!);
					});
					side.position.z = i ? -0.12 : 0.12;
					side.rotation.y = i ? Math.PI : 0;
					coin.add(side);
				});
				put(sides[0], 0);
				put(sides[1], 1);
				group.add(coin);
			},
			step(dt, time) {
				coin.position.y = 1.86 + Math.max(-0.02, hop.step(dt));
				coin.rotation.y = spin.step(dt) + Math.sin(time * 0.8) * 0.14;
			},
			poke() {
				halves++;
				shown = (shown + 1) % kinds.length;
				put(sides[halves % 2]!, shown);
				spin.target = halves * Math.PI * 3;
				spin.velocity += 5;
				hop.velocity += 5.5;
				/* An odd number of half turns, to end up on the new side */
				sound.shine();
			},
		};
	},
	bricks: () => {
		const rows = [
			[
				['whole', -0.58, '#ff7a45'],
				['whole', 0.58, '#ffd23b'],
			],
			[
				['half', -0.88, '#ff4fcf'],
				['whole', 0, '#3ea6ff'],
				['half', 0.88, '#ff7a45'],
			],
			[
				['whole', -0.58, '#ffd23b'],
				['whole', 0.58, '#ff4fcf'],
			],
			[['whole', 0.1, '#ff7a45']],
		] as const;
		const wall: {
			mesh: THREE.Mesh;
			y: number;
			up: Spring;
			roll: Spring;
			wait: number;
			row: number;
		}[] = [];
		return {
			place(meshes, group) {
				rows.forEach((row, level) => {
					const y = 0.3 + level * 0.56;
					for (const [kind, x, color] of row) {
						const mesh = new THREE.Mesh(
							meshes[kind]!.geometry,
							plastic({ vertexColors: true, color }),
						);
						mesh.position.set(x, y, 0);
						group.add(mesh);
						wall.push({
							mesh,
							y,
							up: new Spring(0, { stiffness: 190, damping: 9 }),
							roll: new Spring(0, { stiffness: 130, damping: 7 }),
							wait: -1,
							row: level,
						});
					}
					if (level < rows.length - 1) {
						const mortar = new THREE.Mesh(meshes.mortar!.geometry, meshes.mortar!.material);
						mortar.position.set(0, y + 0.28, 0);
						mortar.scale.x = level === rows.length - 2 ? 0.6 : 1;
						mortar.position.x = level === rows.length - 2 ? 0.1 : 0;
						group.add(mortar);
					}
				});
				meshes.whole!.visible = meshes.half!.visible = meshes.mortar!.visible = false;
			},
			step(dt, time) {
				for (const brick of wall) {
					if (brick.wait >= 0) {
						brick.wait -= dt;
						if (brick.wait < 0) {
							brick.up.velocity += 4.4 + brick.row * 1.5;
							brick.roll.velocity += (Math.random() - 0.5) * (4 + brick.row * 5);
						}
					}
					brick.mesh.position.y = brick.y + Math.max(0, brick.up.step(dt));
					brick.mesh.rotation.z =
						brick.roll.step(dt) + (brick.row === 3
							? 0.06 + Math.sin(time * 1.4) * 0.025
							: 0);
				}
			},
			poke() {
				for (const brick of wall) {
					brick.wait = brick.row * 0.07;
				}
				sound.thud();
				[1, 2, 3].forEach((i) => setTimeout(() => sound.thud(), 240 + i * 70));
			},
		};
	},
	tent: () => {
		const glow = new Spring(0, { stiffness: 90, damping: 12 });
		const gust = new Spring(0, { stiffness: 20, damping: 2.4 });
		const light = new THREE.PointLight('#ffc45e', 0, 5, 1.4);
		const COLUMNS = 14;
		const cloth = new THREE.PlaneGeometry(1.05, 0.56, COLUMNS, 4);
		let lamp: THREE.MeshPhysicalMaterial;
		let inside: THREE.Mesh;
		let on = false;
		return {
			place(meshes, group) {
				inside = meshes.lamp!;
				lamp = inside.material as THREE.MeshPhysicalMaterial;
				lamp.vertexColors = false;
				lamp.color.set('#ffe9b0');
				lamp.emissive.set('#ffb52e');
				lamp.emissiveIntensity = 0;
				inside.position.set(0, 1.12, 0.42);
				light.position.set(0, 1, 0.5);
				const string = new THREE.Mesh(
					new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6),
					new THREE.MeshBasicMaterial({ color: '#17181a' }),
				);
				string.position.set(0, 1.46, 0.42);
				const paint = new Float32Array(cloth.attributes.position!.count * 3);
				const [green, red] = [
					new THREE.Color('#1f8f45'),
					new THREE.Color('#e5342f'),
				];
				for (let i = 0; i < cloth.attributes.position!.count; i++) {
					const tint = Math.abs(cloth.attributes.position!.getY(i)) < 0.1
						? red
						: green;
					paint.set([tint.r, tint.g, tint.b], i * 3);
				}
				cloth.setAttribute('color', new THREE.BufferAttribute(paint, 3));
				const flag = new THREE.Mesh(
					cloth,
					new THREE.MeshStandardMaterial({
						vertexColors: true,
						side: THREE.DoubleSide,
						roughness: 0.7,
					}),
				);
				flag.position.set(0.56, 2.56, 0.94);
				flag.frustumCulled = false;
				group.add(light, string, flag);
			},
			step(dt, time) {
				glow.target = on ? 1 : 0;
				const glowing = clamp(glow.step(dt), 0, 1.3);
				const flicker = 1 + Math.sin(time * 11) * 0.05 + Math.sin(time * 7.3) * 0.05;
				lamp.emissiveIntensity = glowing * 1.7 * flicker;
				light.intensity = glowing * 9 * flicker;
				inside.position.x = Math.sin(time * 1.6) * 0.03;
				const blow = 0.09 + Math.abs(gust.step(dt)) * 0.12;
				const at = cloth.attributes.position as THREE.BufferAttribute;
				for (let i = 0; i < at.count; i++) {
					const along = (i % (COLUMNS + 1)) / COLUMNS;
					at.setZ(i, Math.sin(along * 6 - time * 5.2) * blow * along * 1.6);
				}
				at.needsUpdate = true;
				cloth.computeVertexNormals();
			},
			poke() {
				on = !on;
				gust.velocity += 7;
				sound.click();
				if (on) {
					sound.crackle();
				}
			},
		};
	},
};

function sheet() {
	const rows = 12;
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 6), 3));
	geometry.setAttribute(
		'uv',
		new THREE.BufferAttribute(
			new Float32Array(
				Array.from({ length: rows }, (_, i) => [
					0,
					1 - i / (rows - 1),
					1,
					1 - i / (rows - 1),
				]).flat(),
			),
			2,
		),
	);
	geometry.setIndex(
		Array.from({ length: rows - 1 }, (_, i) => [
			i * 2,
			i * 2 + 2,
			i * 2 + 1,
			i * 2 + 1,
			i * 2 + 2,
			i * 2 + 3,
		]).flat(),
	);
	const paper = document.createElement('canvas');
	paper.width = 430;
	paper.height = 325;
	const map = new THREE.CanvasTexture(paper);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 4;
	const mesh = new THREE.Mesh(
		geometry,
		new THREE.MeshStandardMaterial({ map, roughness: 0.75, side: THREE.DoubleSide }),
	);
	mesh.frustumCulled = false;
	const colors = ['#ff5ed6', '#3ea6ff', '#4fd634', '#ffb31a'];
	return {
		mesh,
		draw(day: number) {
			const ctx = paper.getContext('2d')!;
			ctx.fillStyle = '#fbf6ea';
			ctx.fillRect(0, 0, 430, 325);
			ctx.fillStyle = '#17181a';
			ctx.font = '400 188px "Tilt Warp", sans-serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'alphabetic';
			ctx.fillText(String(day), 215, 206);
			/* Events, each account in its colour */
			for (let i = 0; i < 4; i++) {
				const slots = (day * 7 + i * 13) % 4;
				ctx.fillStyle = colors[(i + day) % 4]!;
				ctx.beginPath();
				ctx.roundRect(34 + i * 93, 250, 82, 16 + (slots ? 0 : 20), 8);
				ctx.fill();
				if (slots > 1) {
					ctx.beginPath();
					ctx.roundRect(34 + i * 93, 274, 30 + slots * 14, 16, 8);
					ctx.fill();
				}
			}
			map.needsUpdate = true;
		},
	};
}

export interface ToyOptions {
	canvas: HTMLCanvasElement;
	/** Element that gets the events. */
	button: HTMLElement;
	name: ToyName;
	parts: Parts;
	stand: Parts;
	coil: string;
	notify: (on: boolean) => void;
}

export class Toy implements View {
	readonly canvas: HTMLCanvasElement;
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
	private readonly group = new THREE.Group();
	private readonly inner = new THREE.Group();
	private readonly coil: Coil;
	private readonly collar: THREE.Mesh;
	private readonly trick: Trick;
	private readonly lamp: THREE.DirectionalLight;
	private readonly leanX = new Spring(0, { stiffness: 95, damping: 3.6 });
	private readonly leanZ = new Spring(0, { stiffness: 95, damping: 3.6 });
	private readonly press = new Spring(0, { stiffness: 190, damping: 5.5 });
	private readonly turn = new Spring(-0.35, { stiffness: 60, damping: 9 });
	private readonly appear = new Spring(0, { stiffness: 130, damping: 10 });
	private readonly phase = Math.random() * 9;
	private held: {
		x: number;
		y: number;
		far: number;
		id: number;
	} | null = null;
	private readonly start = new THREE.Vector3();
	private readonly startHandle = new THREE.Vector3();
	private readonly endHandle = new THREE.Vector3();
	private readonly end = new THREE.Vector3();
	private readonly cleanups: (() => void)[] = [];
	private readonly rest = 0.95;
	/** Units from top to bottom. */
	private readonly view: number;

	constructor({
		canvas,
		button,
		name,
		parts,
		stand,
		coil,
		notify,
	}: ToyOptions) {
		this.canvas = canvas;
		this.lamp = lamps(this.scene, name === 'nobody' ? 1.6 : 0.8).key;
		const make = (from: Parts) =>
			Object.fromEntries(
				Object.entries(from).map(([key, data]) => [
					key,
					new THREE.Mesh(
						toGeometry(data),
						plastic(
							key === 'glass' || key === 'glasses' || key === 'hat'
								? { roughness: 0.2, clearcoat: 1 }
								: {},
						),
					),
				]),
			) as Meshes;
		const meshes = make(parts);
		const base = make({ plate: stand.plate!, collar: stand.collar! });
		this.inner.add(...Object.values(meshes));
		this.group.add(this.inner);
		this.collar = base.collar!;
		this.coil = new Coil({
			turns: 3.6,
			radius: 0.36,
			wire: 0.088,
			color: coil,
			segments: 34,
			sides: 12,
		});
		this.scene.add(this.group, base.plate!, base.collar!, this.coil.mesh);
		const fit = {
			lynx: 0.92,
			mail: 0.95,
			calendar: 1.04,
			flats: 0.84,
			nobody: 1.02,
			tram: 0.92,
			mic: 0.92,
			coins: 0.92,
			bricks: 0.98,
			tent: 0.8,
		}[name];
		this.view = {
			lynx: 4.7,
			mail: 3.9,
			calendar: 3.9,
			flats: 4.75,
			nobody: 4.55,
			tram: 3.9,
			mic: 4.75,
			coins: 4.9,
			bricks: 4.5,
			tent: 4.7,
		}[name];
		this.inner.scale.setScalar(fit);
		this.trick = tricks[name](notify);
		this.trick.place(meshes, this.inner, parts);
		if (isCalm()) {
			this.appear.jump(1);
		}
		this.appear.target = 1;
		this.listen(button);
	}

	resized(width: number, height: number) {
		const view = Math.max(this.view, 3.3 / (width / height));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		const middle = this.view / 2 - 0.36;
		this.camera.position.set(0, middle + distance * 0.17, distance);
		this.camera.lookAt(0, middle, 0);
	}

	private listen(button: HTMLElement) {
		const down = (event: PointerEvent) => {
			if (event.button) {
				return;
			}
			this.held = {
				x: event.clientX,
				y: event.clientY,
				far: 0,
				id: event.pointerId,
			};
			this.press.velocity -= 2.4;
			if (event.pointerType === 'mouse') {
				button.setPointerCapture(event.pointerId);
			}
		};
		const move = (event: PointerEvent) => {
			const rect = button.getBoundingClientRect();
			if (this.held && event.pointerId === this.held.id) {
				const dx = event.clientX - this.held.x;
				const dy = event.clientY - this.held.y;
				this.held.far = Math.max(this.held.far, Math.hypot(dx, dy));
				this.leanX.target = clamp(dx / rect.width, -0.5, 0.5) * 3.4;
				this.leanZ.target = clamp(dy / rect.height, -0.5, 0.5) * 1.8;
				this.press.target = clamp(dy / rect.height, -0.4, 0.4) * -1.6;
			} else if (event.pointerType === 'mouse') {
				const [x, y] = [
					(event.clientX - rect.left) / rect.width - 0.5,
					(event.clientY - rect.top) / rect.height - 0.5,
				];
				this.turn.target = -0.35 + x * 1.1;
				this.trick.look?.(x * 2.4, y * -2.4);
			}
		};
		const up = (event: PointerEvent) => {
			if (!this.held || event.pointerId !== this.held.id) {
				return;
			}
			const { far } = this.held;
			this.held = null;
			this.leanX.target = this.leanZ.target = this.press.target = 0;
			if (far > 24) {
				sound.boing(Math.min(1, far / 170), 170);
			}
		};
		const leave = () => {
			this.turn.target = -0.35;
			this.trick.look?.(0, 0);
		};
		const click = () => this.poke();
		button.addEventListener('pointerdown', down);
		button.addEventListener('pointermove', move);
		button.addEventListener('pointerup', up);
		button.addEventListener('pointercancel', up);
		button.addEventListener('pointerleave', leave);
		button.addEventListener('click', click);
		this.cleanups.push(() => {
			button.removeEventListener('pointerdown', down);
			button.removeEventListener('pointermove', move);
			button.removeEventListener('pointerup', up);
			button.removeEventListener('pointercancel', up);
			button.removeEventListener('pointerleave', leave);
			button.removeEventListener('click', click);
		});
	}

	poke() {
		this.press.velocity -= 5;
		this.leanX.velocity += (Math.random() - 0.5) * 5;
		this.trick.poke();
	}

	update(dt: number, time: number) {
		const {
			leanX,
			leanZ,
			press,
			turn,
			appear,
			phase,
			rest,
		} = this;
		const calm = isCalm();
		if (!this.held && !calm) {
			leanX.target = Math.sin(time * 1.05 + phase) * 0.09;
		}
		for (const spring of [leanX, leanZ, press, turn, appear]) {
			spring.step(dt);
		}
		const x = leanX.value;
		const z = leanZ.value;
		const y =
			rest +
			clamp(press.value, -0.55, 1.2) +
			(calm
				? 0
				: Math.sin(time * 1.5 + phase) * 0.03) -
				(x * x + z * z) * 0.12;
		const size = Math.max(0.001, appear.value);
		this.group.position.set(x * 0.85, y * size + 0.08, z * 0.7);
		this.group.rotation.set(z * 0.42, turn.value, -x * 0.46, 'ZXY');
		this.group.scale.setScalar(size);
		this.inner.position.set(0, 0, 0);
		this.collar.position.copy(this.group.position);
		this.collar.rotation.copy(this.group.rotation);
		this.collar.scale.setScalar(size);
		this.start.set(0, 0.12, 0);
		this.end.copy(this.group.position);
		this.end.y -= 0.02;
		const lift = (this.end.y - 0.12) * 0.42;
		this.startHandle.set(0, 0.12 + lift, 0);
		this.endHandle.set(
			this.end.x - Math.sin(-this.group.rotation.z) * lift,
			this.end.y - Math.cos(this.group.rotation.z) * lift,
			this.end.z - Math.sin(this.group.rotation.x) * lift,
		);
		bend(this.coil.points, this.start, this.startHandle, this.endHandle, this.end);
		this.trick.step(dt, time);
		const dark = this.trick.dark?.() ?? 0;
		this.lamp.intensity = 2 - dark * 1.55;
		this.scene.environmentIntensity = 1 - dark * 0.62;
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
		this.scene.traverse((object) => {
			if (object instanceof THREE.Mesh) {
				(object.material as THREE.Material).dispose();
			}
		});
		this.coil.dispose();
	}
}
