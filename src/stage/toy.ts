import * as THREE from 'three';
import type { ToyName } from '../data/projects';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Coil, bend } from '../three/coil';
import { Cat } from '../three/cat';
import { toGeometry } from '../three/mascot';
import type { Parts } from '../three/models/toys';
import { type View, lamps } from './workshop';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** What each toy does on its own and when it is touched. */
interface Trick {
	/** `raw` is what the parts were made of, for whoever prefers to build something else with it. */
	place: (parts: Record<string, THREE.Mesh>, group: THREE.Group, raw: Parts) => void;
	step: (dt: number, time: number) => void;
	poke: () => void;
	/** How dark it has left the room, from 0 to 1. */
	dark?: () => number;
	/** Where the pointer is, from -1 to 1. Zero when it leaves. */
	look?: (x: number, y: number) => void;
}

type Meshes = Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>>;

const plastic = (extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25, ...extra });

const tricks: Record<ToyName, (notify: (on: boolean) => void) => Trick> = {
	/* The switch is the light switch of the card. When it goes dark, his eyes shine, like the ones of any cat */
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
		const [off, lit] = [new THREE.Color('#d9d2c4'), new THREE.Color('#ffd83b')];
		const GLANCES = [[0, 0], [-0.7, 0.1], [0.7, 0.1], [0.15, -0.9], [-0.3, 0.6]] as const;
		return {
			place(p, group, parts) {
				knob = p.knob!;
				floor = p.floor!.material as THREE.MeshPhysicalMaterial;
				floor.vertexColors = false;
				for (const name of ['fur', 'nose', 'tufts']) {
					p[name]!.removeFromParent();
				}
				cat = new Cat({ fur: parts.fur!, nose: parts.nose!, tufts: parts.tufts!, kind: 'lynx' });
				cat.group.scale.setScalar(0.84);
				group.add(cat.group);
			},
			step(dt, time) {
				slide.target = on ? 1 : -1;
				night.target = on ? 1 : 0;
				const s = slide.step(dt);
				const dark = clamp(night.step(dt), 0, 1);
				peek.step(dt);
				knob.position.set(clamp(s, -1.06, 1.06) * 0.63, 0.5, 0.36);
				knob.rotation.z = -s * 1.2;
				floor.color.lerpColors(off, lit, clamp(s * 0.5 + 0.5, 0, 1));
				floor.emissive.copy(lit);
				floor.emissiveIntensity = dark * 0.5;
				/* With nobody to follow, he looks around, and every so often at the switch */
				next -= dt;
				if (!watching && next < 0) {
					next = 1.1 + Math.random() * 2.4;
					const [x, y] = GLANCES[Math.floor(Math.random() * GLANCES.length)]!;
					cat.gaze(x, y);
				}
				cat.group.position.set(0, 1.46 + peek.value * 0.16 + Math.sin(time * 1.7) * 0.018, -0.16);
				cat.group.rotation.set(-0.04 + peek.value * 0.05, Math.sin(time * 0.7) * 0.05, Math.sin(time * 1.1) * 0.035);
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
	/* The letter with the tick lives half out of the envelope. Touch it and the ones behind come out as well */
	mail: () => {
		/* Half a letter, and where its bottom is when it is in */
		const HALF = 0.86;
		const REST = 0.18;
		/* How far each one goes up and round, like cards in a hand, and its colour. The first one is the one in the icon */
		const fan = [
			{ y: 0.32, turn: 0, color: '#0058f2' },
			{ y: 0.27, turn: 0.23, color: '#ff4fcf' },
			{ y: 0.27, turn: -0.23, color: '#ffb31a' },
		];
		const letters = fan.map(({ color }, i) => ({ group: new THREE.Group(), out: new Spring(0, { stiffness: 150 - i * 26, damping: 9 }), color }));
		const tick = new Spring(1, { stiffness: 260, damping: 8 });
		let mark: THREE.Mesh;
		let open = 0;
		return {
			place(p, group) {
				const { paper, rim } = p as Meshes;
				mark = p.tick!;
				letters.forEach(({ group: letter, color }, i) => {
					const edge = new THREE.Mesh(rim!.geometry, plastic({ vertexColors: false, color }));
					letter.add(new THREE.Mesh(paper!.geometry, plastic({ roughness: 0.6, clearcoat: 0.1, emissive: '#ffffff', emissiveIntensity: 0.1 })), edge);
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
					const v = out.step(dt);
					/* At rest it breathes, and the other two stay well inside */
					const low = REST + (i ? -0.12 : Math.sin(time * 1.9) * 0.022) * (1 - v) + y * v;
					const angle = turn * v + (i ? 0 : Math.sin(time * 1.3) * 0.012);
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
		const lights: { material: THREE.MeshPhysicalMaterial; on: boolean; level: number }[] = [];
		let next = 1;
		const antenna = new Coil({ turns: 7, radius: 0.075, wire: 0.028, color: '#ffe93b', segments: 16, sides: 7 });
		const sway = new Spring(0, { stiffness: 90, damping: 3 });
		return {
			place(p, group) {
				const window = p.window!;
				window.visible = false;
				for (const x of [0.36, -0.36]) {
					for (const y of [0.98, 1.58, 2.14]) {
						const material = plastic({ vertexColors: false, color: '#20344c', emissive: '#ffd76a', emissiveIntensity: 0, roughness: 0.2 });
						const m = new THREE.Mesh(window.geometry, material);
						m.position.set(x, y, 0.51);
						group.add(m);
						const on = Math.random() < 0.5;
						lights.push({ material, on, level: on ? 1 : 0 });
					}
				}
				group.add(antenna.mesh);
			},
			step(dt, time) {
				next -= dt;
				if (next < 0) {
					next = 0.7 + Math.random() * 1.8;
					const l = lights[Math.floor(Math.random() * lights.length)]!;
					l.on = !l.on;
				}
				for (const l of lights) {
					l.level += ((l.on ? 1 : 0) - l.level) * Math.min(1, dt * 9);
					l.material.emissiveIntensity = l.level * 1.5;
				}
				sway.step(dt);
				const s = sway.value + Math.sin(time * 1.9) * 0.06;
				antenna.points.forEach((v, i) => {
					const t = i / 15;
					v.set(-0.42 + s * t * t, 2.5 + t * 0.72, 0);
				});
			},
			poke() {
				const all = lights.some(l => !l.on);
				lights.forEach((l, i) => setTimeout(() => {
					l.on = all;
				}, i * 55));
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
			place(p) {
				parts = p as Meshes;
			},
			step(dt, time) {
				bowing = Math.max(0, bowing - dt);
				hat.target = bowing > 0 ? 0.4 : 0;
				tilt.target = bowing > 0 ? 0.5 : 0;
				slip.target = bowing > 0 ? -0.1 : 0;
				hat.step(dt);
				tilt.step(dt);
				slip.step(dt);
				const f = (k: number, amount = 0.045) => Math.sin(time * 1.5 + k) * amount;
				parts.hat!.position.set(tilt.value * -0.5, 1.82 + hat.value + f(0), 0);
				parts.hat!.rotation.set(0.05, 0, tilt.value + f(1, 0.03));
				parts.ribbon!.position.copy(parts.hat!.position);
				parts.ribbon!.rotation.copy(parts.hat!.rotation);
				parts.glasses!.position.set(0, 1.3 + slip.value + f(0.6), 0.5);
				parts.glasses!.rotation.set(slip.value * -2, 0, f(2, 0.03));
				parts.moustache!.position.set(0, 0.93 + f(1.2), 0.6);
				parts.moustache!.rotation.z = Math.sin(time * 7) * 0.12 * Math.min(1, bowing * 2);
				parts.collar!.position.set(0, 0.42 + f(1.8, 0.03), 0.36);
				parts.bow!.position.set(0, 0.32 + f(1.9, 0.03), 0.55);
				parts.bow!.rotation.z = bowing > 0 ? Math.sin(time * 9) * 0.25 : f(3, 0.04);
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
			place(_, g) {
				group = g;
				const pole = new Coil({ turns: 4, radius: 0.12, wire: 0.03, color: '#3ea6ff', segments: 16, sides: 7 });
				pole.points.forEach((v, i) => v.set(-0.3, 1.8 + (i / 15) * 0.42, 0));
				const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.62, 4, 10), new THREE.MeshPhysicalMaterial({ color: '#17181a', roughness: 0.4 }));
				bar.rotation.x = Math.PI / 2;
				bar.position.set(-0.3, 2.26, 0);
				g.add(pole.mesh, bar);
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
		const W = 1.72;
		const H = 1.3;
		const top = 1.6;
		const write = () => {
			sheets[0].draw(day);
			sheets[1].draw((day % 31) + 1);
		};
		return {
			place(_, group) {
				const wire = new Coil({ turns: 13, radius: 0.085, wire: 0.026, color: '#fff05e', segments: 16, sides: 7 });
				wire.points.forEach((v, i) => v.set(-0.78 + (i / 15) * 1.56, top + 0.02, 0.16));
				group.add(sheets[1].mesh, sheets[0].mesh, wire.mesh);
				write();
			},
			step(dt) {
				turn.target = turning ? 1 : 0;
				const t = clamp(turn.step(dt), 0, 1);
				if (turning && t > 0.985) {
					turning = false;
					turn.jump(0);
					day = (day % 31) + 1;
					write();
				}
				/* The hinge goes first and the paper follows: it bends while it moves */
				sheets.forEach(({ mesh }, index) => {
					const at = mesh.geometry.attributes.position as THREE.BufferAttribute;
					const angle = index ? 0 : (turning ? t : 0) * 3.05;
					const lag = index ? 0 : Math.sin(Math.PI * (turning ? t : 0)) * 1.15;
					const rows = at.count / 2;
					let y = top;
					let z = 0.135 + (index ? 0 : 0.012);
					for (let i = 0; i < rows; i++) {
						const s = i / (rows - 1);
						if (i) {
							const a = angle - lag * s + 0.045;
							y -= Math.cos(a) * (H / (rows - 1));
							z += Math.sin(a) * (H / (rows - 1));
						}
						at.setXYZ(i * 2, -W / 2, y, z);
						at.setXYZ(i * 2 + 1, W / 2, y, z);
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
	/* One, two, testing: every time it talks, it lets out a few waves */
	mic: () => {
		const WAVES = 3;
		const waves = Array.from({ length: WAVES }, (_, i) => ({ mesh: new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: ['#fff05e', '#5ebaff', '#7bff5e'][i], transparent: true, opacity: 0 })), age: 9 }));
		const nod = new Spring(0, { stiffness: 200, damping: 6 });
		let parts: Meshes;
		return {
			place(p, group) {
				parts = p as Meshes;
				for (const { mesh } of waves) {
					mesh.position.set(0, 2.2, 0);
					group.add(mesh);
				}
			},
			step(dt, time) {
				const n = nod.step(dt);
				for (const name of ['head', 'belt']) {
					parts[name]!.position.set(0, -n * 0.1, 0);
					parts[name]!.rotation.y = Math.sin(time * 0.6) * 0.25;
				}
				parts.button!.position.z = -Math.max(0, n) * 0.05;
				waves.forEach((w) => {
					w.age += dt;
					const t = clamp(w.age / 0.9, 0, 1);
					w.mesh.visible = w.age > 0 && t < 1;
					w.mesh.scale.setScalar(0.72 + (1 - (1 - t) ** 2) * 1.05);
					(w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.95;
				});
			},
			poke() {
				waves.forEach((w, i) => {
					w.age = -i * 0.16;
				});
				nod.velocity += 8;
				sound.mumble(4);
			},
		};
	},
	/* The coin turns round, and while nobody can see its back it changes currency */
	coins: () => {
		const kinds = ['euro', 'dollar', 'yen', 'pound'];
		const coin = new THREE.Group();
		const sides = [new THREE.Group(), new THREE.Group()] as const;
		const spin = new Spring(0, { stiffness: 34, damping: 5.2 });
		const hop = new Spring(0, { stiffness: 150, damping: 7 });
		let shown = 0;
		let halves = 0;
		const put = (side: THREE.Group, kind: number) => side.children.forEach((c, i) => {
			c.visible = i === kind;
		});
		return {
			place(p, group) {
				p.coin!.removeFromParent();
				coin.add(p.coin!);
				sides.forEach((side, i) => {
					kinds.forEach((name) => {
						side.add(i ? p[name]!.clone() : p[name]!);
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
				/* An odd number of half turns, so that the side with the new one ends up in front */
				sound.shine();
			},
		};
	},
	/* A wall that jumps, from the bottom up, and falls back into place */
	bricks: () => {
		const rows = [
			[['whole', -0.58, '#ff7a45'], ['whole', 0.58, '#ffd23b']],
			[['half', -0.88, '#ff4fcf'], ['whole', 0, '#3ea6ff'], ['half', 0.88, '#ff7a45']],
			[['whole', -0.58, '#ffd23b'], ['whole', 0.58, '#ff4fcf']],
			[['whole', 0.1, '#ff7a45']],
		] as const;
		const wall: { mesh: THREE.Mesh; y: number; up: Spring; roll: Spring; wait: number; row: number }[] = [];
		return {
			place(p, group) {
				rows.forEach((row, r) => {
					const y = 0.3 + r * 0.56;
					for (const [kind, x, color] of row) {
						const mesh = new THREE.Mesh(p[kind]!.geometry, plastic({ vertexColors: true, color }));
						mesh.position.set(x, y, 0);
						group.add(mesh);
						wall.push({ mesh, y, up: new Spring(0, { stiffness: 190, damping: 9 }), roll: new Spring(0, { stiffness: 130, damping: 7 }), wait: -1, row: r });
					}
					if (r < rows.length - 1) {
						const m = new THREE.Mesh(p.mortar!.geometry, p.mortar!.material);
						m.position.set(0, y + 0.28, 0);
						m.scale.x = r === rows.length - 2 ? 0.6 : 1;
						m.position.x = r === rows.length - 2 ? 0.1 : 0;
						group.add(m);
					}
				});
				p.whole!.visible = p.half!.visible = p.mortar!.visible = false;
			},
			step(dt, time) {
				for (const b of wall) {
					if (b.wait >= 0) {
						b.wait -= dt;
						if (b.wait < 0) {
							b.up.velocity += 4.4 + b.row * 1.5;
							b.roll.velocity += (Math.random() - 0.5) * (4 + b.row * 5);
						}
					}
					b.mesh.position.y = b.y + Math.max(0, b.up.step(dt));
					b.mesh.rotation.z = b.roll.step(dt) + (b.row === 3 ? 0.06 + Math.sin(time * 1.4) * 0.025 : 0);
				}
			},
			poke() {
				for (const b of wall) {
					b.wait = b.row * 0.07;
				}
				sound.thud();
				[1, 2, 3].forEach(i => setTimeout(() => sound.thud(), 240 + i * 70));
			},
		};
	},
	/* The lantern, and a flag with the colours of his neckerchief */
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
			place(p, group) {
				inside = p.lamp!;
				lamp = inside.material as THREE.MeshPhysicalMaterial;
				lamp.vertexColors = false;
				lamp.color.set('#ffe9b0');
				lamp.emissive.set('#ffb52e');
				lamp.emissiveIntensity = 0;
				inside.position.set(0, 1.12, 0.42);
				light.position.set(0, 1, 0.5);
				const string = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), new THREE.MeshBasicMaterial({ color: '#17181a' }));
				string.position.set(0, 1.46, 0.42);
				const paint = new Float32Array(cloth.attributes.position!.count * 3);
				const [green, red] = [new THREE.Color('#1f8f45'), new THREE.Color('#e5342f')];
				for (let i = 0; i < cloth.attributes.position!.count; i++) {
					const c = Math.abs(cloth.attributes.position!.getY(i)) < 0.1 ? red : green;
					paint.set([c.r, c.g, c.b], i * 3);
				}
				cloth.setAttribute('color', new THREE.BufferAttribute(paint, 3));
				const flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }));
				flag.position.set(0.56, 2.56, 0.94);
				flag.frustumCulled = false;
				group.add(light, string, flag);
			},
			step(dt, time) {
				glow.target = on ? 1 : 0;
				const g = clamp(glow.step(dt), 0, 1.3);
				const flicker = 1 + Math.sin(time * 11) * 0.05 + Math.sin(time * 7.3) * 0.05;
				lamp.emissiveIntensity = g * 1.7 * flicker;
				light.intensity = g * 9 * flicker;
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

/** One sheet of the calendar: a ribbon of paper with the day painted on it. */
function sheet() {
	const rows = 12;
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 6), 3));
	g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: rows }, (_, i) => [0, 1 - i / (rows - 1), 1, 1 - i / (rows - 1)]).flat()), 2));
	g.setIndex(Array.from({ length: rows - 1 }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat());
	const paper = document.createElement('canvas');
	paper.width = 430;
	paper.height = 325;
	const map = new THREE.CanvasTexture(paper);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 4;
	const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.75, side: THREE.DoubleSide }));
	mesh.frustumCulled = false;
	const colors = ['#ff5ed6', '#3ea6ff', '#4fd634', '#ffb31a'];
	return {
		mesh,
		draw(day: number) {
			const c = paper.getContext('2d')!;
			c.fillStyle = '#fbf6ea';
			c.fillRect(0, 0, 430, 325);
			c.fillStyle = '#17181a';
			c.font = '400 188px "Tilt Warp", sans-serif';
			c.textAlign = 'center';
			c.textBaseline = 'alphabetic';
			c.fillText(String(day), 215, 206);
			/* What there is that day, each account in its colour */
			for (let i = 0; i < 4; i++) {
				const n = (day * 7 + i * 13) % 4;
				c.fillStyle = colors[(i + day) % 4]!;
				c.beginPath();
				c.roundRect(34 + i * 93, 250, 82, 16 + (n ? 0 : 20), 8);
				c.fill();
				if (n > 1) {
					c.beginPath();
					c.roundRect(34 + i * 93, 274, 30 + n * 14, 16, 8);
					c.fill();
				}
			}
			map.needsUpdate = true;
		},
	};
}

export interface ToyOptions {
	canvas: HTMLCanvasElement;
	/** The button that listens. */
	button: HTMLElement;
	name: ToyName;
	parts: Parts;
	stand: Parts;
	coil: string;
	notify: (on: boolean) => void;
}

/** A toy on a spring. Tap it, or pull it and let go. */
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
	private held: { x: number; y: number; far: number; id: number } | null = null;
	private readonly a = new THREE.Vector3();
	private readonly b = new THREE.Vector3();
	private readonly c = new THREE.Vector3();
	private readonly d = new THREE.Vector3();
	private readonly cleanups: (() => void)[] = [];
	private readonly rest = 0.95;
	/** How many units have to fit from top to bottom. */
	private readonly view: number;

	constructor({ canvas, button, name, parts, stand, coil, notify }: ToyOptions) {
		this.canvas = canvas;
		this.lamp = lamps(this.scene, name === 'nobody' ? 1.6 : 0.8).key;
		const make = (from: Parts) => Object.fromEntries(Object.entries(from).map(([key, data]) => [key, new THREE.Mesh(toGeometry(data), plastic(key === 'glass' || key === 'glasses' || key === 'hat' ? { roughness: 0.2, clearcoat: 1 } : {}))])) as Meshes;
		const meshes = make(parts);
		const base = make({ plate: stand.plate!, collar: stand.collar! });
		this.inner.add(...Object.values(meshes));
		this.group.add(this.inner);
		this.collar = base.collar!;
		this.coil = new Coil({ turns: 3.6, radius: 0.36, wire: 0.088, color: coil, segments: 34, sides: 12 });
		this.scene.add(this.group, base.plate!, base.collar!, this.coil.mesh);
		const fit = { lynx: 0.92, mail: 0.95, calendar: 1.04, flats: 0.84, nobody: 1.02, tram: 0.92, mic: 0.92, coins: 0.92, bricks: 0.98, tent: 0.8 }[name];
		this.view = { lynx: 4.7, mail: 3.9, calendar: 3.9, flats: 4.75, nobody: 4.55, tram: 3.9, mic: 4.75, coins: 4.9, bricks: 4.5, tent: 4.7 }[name];
		this.inner.scale.setScalar(fit);
		this.trick = tricks[name](notify);
		this.trick.place(meshes, this.inner, parts);
		if (isCalm()) {
			this.appear.jump(1);
		}
		this.appear.target = 1;
		this.listen(button);
	}

	resized(w: number, h: number) {
		const view = Math.max(this.view, 3.3 / (w / h));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		const middle = this.view / 2 - 0.36;
		this.camera.position.set(0, middle + distance * 0.17, distance);
		this.camera.lookAt(0, middle, 0);
	}

	private listen(button: HTMLElement) {
		const down = (e: PointerEvent) => {
			if (e.button) {
				return;
			}
			this.held = { x: e.clientX, y: e.clientY, far: 0, id: e.pointerId };
			this.press.velocity -= 2.4;
			if (e.pointerType === 'mouse') {
				button.setPointerCapture(e.pointerId);
			}
		};
		const move = (e: PointerEvent) => {
			const r = button.getBoundingClientRect();
			if (this.held && e.pointerId === this.held.id) {
				const dx = e.clientX - this.held.x;
				const dy = e.clientY - this.held.y;
				this.held.far = Math.max(this.held.far, Math.hypot(dx, dy));
				this.leanX.target = clamp(dx / r.width, -0.5, 0.5) * 3.4;
				this.leanZ.target = clamp(dy / r.height, -0.5, 0.5) * 1.8;
				this.press.target = clamp(dy / r.height, -0.4, 0.4) * -1.6;
			} else if (e.pointerType === 'mouse') {
				const [x, y] = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
				this.turn.target = -0.35 + x * 1.1;
				this.trick.look?.(x * 2.4, y * -2.4);
			}
		};
		const up = (e: PointerEvent) => {
			if (!this.held || e.pointerId !== this.held.id) {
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
		const { leanX, leanZ, press, turn, appear, phase, rest } = this;
		const calm = isCalm();
		if (!this.held && !calm) {
			leanX.target = Math.sin(time * 1.05 + phase) * 0.09;
		}
		for (const s of [leanX, leanZ, press, turn, appear]) {
			s.step(dt);
		}
		const x = leanX.value;
		const z = leanZ.value;
		const y = rest + clamp(press.value, -0.55, 1.2) + (calm ? 0 : Math.sin(time * 1.5 + phase) * 0.03) - (x * x + z * z) * 0.12;
		const s = Math.max(0.001, appear.value);
		this.group.position.set(x * 0.85, y * s + 0.08, z * 0.7);
		this.group.rotation.set(z * 0.42, turn.value, -x * 0.46, 'ZXY');
		this.group.scale.setScalar(s);
		this.inner.position.set(0, 0, 0);
		this.collar.position.copy(this.group.position);
		this.collar.rotation.copy(this.group.rotation);
		this.collar.scale.setScalar(s);
		this.a.set(0, 0.12, 0);
		this.d.copy(this.group.position);
		this.d.y -= 0.02;
		const lift = (this.d.y - 0.12) * 0.42;
		this.b.set(0, 0.12 + lift, 0);
		this.c.set(this.d.x - Math.sin(-this.group.rotation.z) * lift, this.d.y - Math.cos(this.group.rotation.z) * lift, this.d.z - Math.sin(this.group.rotation.x) * lift);
		bend(this.coil.points, this.a, this.b, this.c, this.d);
		this.trick.step(dt, time);
		const dark = this.trick.dark?.() ?? 0;
		this.lamp.intensity = 2 - dark * 1.55;
		this.scene.environmentIntensity = 1 - dark * 0.62;
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				(o.material as THREE.Material).dispose();
			}
		});
		this.coil.dispose();
	}
}
