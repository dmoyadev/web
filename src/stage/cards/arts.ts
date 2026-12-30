import * as THREE from 'three';
import type { Card, CardId } from '../../data/cards';
import type { GearName } from '../../data/generated/gear-logos';
import { model } from '../../lib/loading/models';
import { isCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import { Cat } from '../../three/cat';
import { bend, Coil } from '../../three/coil';
import { Mascot, toGeometry } from '../../three/mascot';
import type { Parts } from '../../three/models/toys';
import { lamps, type View, workshop } from '../workshop';
import {
	apps,
	css,
	nuxt,
	server,
	typescript,
	vitest,
	vue,
} from './emblems';
import { Face, type Rect } from './face';

const clamp = (value: number, min = -1, max = 1) => Math.max(min, Math.min(max, value));
const Vector3 = THREE.Vector3;

export interface Art {
	/** Units from top to bottom of the window, and the height of its middle. */
	view: number;
	middle: number;
	/** How much it sticks out of the window while the card is held, 0 to 1. */
	pop?: number;
	step: (dt: number, time: number, look: { x: number; y: number }) => void;
	poke: () => void;
	/** Only for the guest card. */
	wear?: (names: GearName[]) => void;
}

const plastic = (extra: THREE.MeshPhysicalMaterialParameters = {}) =>
	new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		roughness: 0.38,
		clearcoat: 0.45,
		clearcoatRoughness: 0.25,
		...extra,
	});
const solid = (parts: Parts, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
	Object.fromEntries(
		Object.entries(parts).map(([key, data]) => [
			key,
			new THREE.Mesh(toGeometry(data), plastic(extra)),
		]),
	) as Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>>;

const arts: Record<CardId, (scene: THREE.Scene, card: Card) => Art | Promise<Art>> = {
	typescript,
	vitest,
	server,
	nuxt,
	vue,
	css,
	apps,
	async dani(scene) {
		const mascot = new Mascot(await model(innerWidth < 700 ? 'headLight' : 'head'));
		const neck = new Coil({
			turns: 5,
			radius: 0.36,
			wire: 0.1,
			color: '#5ebaff',
			segments: 26,
			sides: 10,
		});
		const hop = new Spring(0, { stiffness: 170, damping: 6 });
		const [start, startHandle, endHandle, end] = [
			new Vector3(0, -2.7, 0),
			new Vector3(0, -2, 0),
			new Vector3(),
			new Vector3(),
		];
		scene.add(mascot.group, neck.mesh);
		mascot.set('happy');
		return {
			view: 3.55,
			middle: 0.12,
			pop: 1,
			step(dt, time, look) {
				hop.step(dt);
				const sway = isCalm()
					? 0
					: Math.sin(time * 1.2) * 0.05;
				mascot.group.position.set(sway * 0.6, hop.value, 0);
				mascot.group.rotation.set(-look.y * 0.22, look.x * 0.42, -sway * 1.2, 'ZYX');
				mascot.look(look.x, look.y);
				mascot.update(dt, isCalm());
				end.set(mascot.group.position.x, hop.value - 0.62, -0.1);
				endHandle.set(end.x, end.y - 0.7, 0);
				bend(neck.points, start, startHandle, endHandle, end);
			},
			poke() {
				hop.velocity += 3.4;
				mascot.set(
					(['wink', 'laughing', 'surprised', 'smug'] as const)[Math.floor(Math.random() * 4)]!,
				);
				setTimeout(() => mascot.set('happy'), 1300);
			},
		};
	},
	async degree(scene) {
		const parts = solid(await model('cap'));
		const hat = new THREE.Group();
		hat.add(parts.board!, parts.button!);
		const coil = new Coil({
			turns: 4,
			radius: 0.5,
			wire: 0.105,
			color: '#fff05e',
			segments: 30,
			sides: 11,
		});
		const string = new Coil({
			turns: 11,
			radius: 0.05,
			wire: 0.017,
			color: '#ffe93b',
			segments: 10,
			sides: 6,
		});
		scene.add(hat, coil.mesh, string.mesh, parts.tassel!);
		const up = new Spring(0, { stiffness: 90, damping: 4 });
		const swing = new Spring(0, { stiffness: 40, damping: 2.2 });
		const [start, startHandle, endHandle, end] = [
			new Vector3(0, -1.9, 0),
			new Vector3(0, -1.4, 0),
			new Vector3(),
			new Vector3(),
		];
		const from = new Vector3();
		const corner = new Vector3();
		return {
			view: 3.3,
			middle: 0.2,
			step(dt, time, look) {
				up.step(dt);
				const lean = isCalm()
					? 0
					: Math.sin(time * 1.2) * 0.07;
				swing.target = lean * 2;
				swing.step(dt);
				hat.position.set(0, 0.22 + up.value * 0.55, 0);
				hat.rotation.set(0.3 - look.y * 0.14, look.x * 0.4 + 0.12, lean + up.value * 0.12);
				hat.updateMatrixWorld();
				end.set(0, hat.position.y - 0.2, 0);
				endHandle.set(0, end.y - 0.4, 0);
				bend(coil.points, start, startHandle, endHandle, end);
				from.set(0, 0.46, 0).applyMatrix4(hat.matrixWorld);
				corner.set(1.36, 0.42, 0).applyMatrix4(hat.matrixWorld);
				string.points.forEach((point, i) => {
					const progress = i / 15;
					const along = Math.min(1, progress / 0.62);
					const down = Math.max(0, (progress - 0.62) / 0.38);
					point.lerpVectors(from, corner, along);
					point.x += Math.sin(swing.value) * down * 0.62;
					point.y -= down * 0.62 * Math.cos(swing.value);
				});
				parts.tassel!.position.copy(string.points[15]!);
				parts.tassel!.rotation.z = swing.value * 0.8;
			},
			poke() {
				up.velocity += 7;
				swing.velocity += 6;
			},
		};
	},
	async tongues(scene) {
		const shape = toGeometry((await model('balloon')).body!);
		shape.deleteAttribute('color');
		await document.fonts?.load('400 60px "Tilt Warp"').catch(() => null);
		const says = [
			{
				text: 'ñ',
				color: '#fff05e',
				x: -0.98,
				y: 0.38,
				z: 0.1,
				scale: 1.05,
				flip: 1,
			},
			{
				text: 'th',
				color: '#7bff5e',
				x: 0.42,
				y: 0.5,
				z: -0.25,
				scale: 0.98,
				flip: -1,
			},
			{
				text: 'ç',
				color: '#5ebaff',
				x: -0.16,
				y: -0.62,
				z: 0.35,
				scale: 0.78,
				flip: 1,
			},
			{
				text: 'ß',
				color: '#fbf6ea',
				x: 1.24,
				y: -0.5,
				z: 0.2,
				scale: 0.7,
				flip: -1,
			},
		].map(({ text, color, flip, ...at }) => {
			const group = new THREE.Group();
			const bubble = new THREE.Mesh(
				shape,
				new THREE.MeshPhysicalMaterial({
					color,
					roughness: 0.36,
					clearcoat: 0.5,
					side: THREE.DoubleSide,
				}),
			);
			bubble.scale.x = flip;
			const paper = document.createElement('canvas');
			paper.width = 256;
			paper.height = 200;
			const ctx = paper.getContext('2d')!;
			ctx.font = '400 150px "Tilt Warp", sans-serif';
			ctx.textAlign = 'center';
			ctx.fillStyle = '#131415';
			ctx.fillText(text, 128, text === 'ç' ? 130 : 148);
			const map = new THREE.CanvasTexture(paper);
			map.colorSpace = THREE.SRGBColorSpace;
			map.anisotropy = 4;
			const letter = new THREE.Mesh(
				new THREE.PlaneGeometry(1.15, 0.9),
				new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }),
			);
			letter.position.z = 0.212;
			group.add(bubble, letter);
			scene.add(group);
			return {
				group,
				at,
				pop: new Spring(1, { stiffness: 240, damping: 7 }),
				phase: Math.random() * 6,
			};
		});
		return {
			view: 2.75,
			middle: 0,
			step(dt, time, look) {
				for (const { group, at, pop, phase } of says) {
					pop.step(dt);
					const amount = isCalm() ? 0 : 1;
					group.position.set(at.x, at.y + Math.sin(time * 1.3 + phase) * 0.05 * amount, at.z);
					group.rotation.set(
						-look.y * 0.3,
						look.x * 0.45 + Math.sin(time * 0.9 + phase) * 0.1 * amount,
						Math.sin(time * 1.1 + phase) * 0.05 * amount,
					);
					group.scale.setScalar(at.scale * pop.value);
				}
			},
			poke() {
				says.forEach(({ pop }, i) =>
					setTimeout(() => {
						pop.velocity += 4.5;
					}, i * 80),
				);
			},
		};
	},
	async scouts(scene) {
		const [cloth, flower] = await Promise.all([model('scarf'), model('lis')]);
		const scarf = solid(cloth, { roughness: 0.75, clearcoat: 0 });
		const lis = solid(flower, { roughness: 0.25, metalness: 0.25 }).lis!;
		const all = new THREE.Group();
		all.add(...Object.values(scarf), lis);
		lis.scale.setScalar(0.5);
		scene.add(all);
		const swing = new Spring(0, { stiffness: 60, damping: 3 });
		const spin = new Spring(0, { stiffness: 50, damping: 7 });
		return {
			view: 2.5,
			middle: -1.6,
			pop: 0.5,
			step(dt, time, look) {
				swing.target = isCalm()
					? 0
					: Math.sin(time * 1.1) * 0.05;
				swing.step(dt);
				spin.step(dt);
				all.rotation.set(0.2 - look.y * 0.16, look.x * 0.4, swing.value);
				lis.position.set(0, -1.04, 0.2);
				lis.rotation.set(-0.2, spin.value + Math.sin(time * 0.8) * 0.2 * (isCalm() ? 0 : 1), 0);
			},
			poke() {
				swing.velocity += 2.4;
				spin.velocity += 14;
			},
		};
	},
	async cats(scene) {
		const cats = await Promise.all(
			(['orange', 'calico'] as const).map(async (name, i) => {
				const cat = new Cat(await model(name));
				scene.add(cat.group);
				return {
					cat,
					x: i ? 0.89 : -0.89,
					hop: new Spring(0, { stiffness: 150, damping: 7 }),
					phase: i * 2,
				};
			}),
		);
		return {
			view: 2.5,
			middle: 0.1,
			pop: 1,
			step(dt, time, look) {
				for (const { cat, x, hop, phase } of cats) {
					hop.step(dt);
					cat.gaze(look.x - x * 0.14, look.y);
					cat.update(dt, isCalm());
					const amount = isCalm() ? 0 : 1;
					cat.group.position.set(x, hop.value + Math.sin(time * 1.4 + phase) * 0.02 * amount, 0);
					cat.group.rotation.set(
						-look.y * 0.2,
						look.x * 0.35 - x * 0.12,
						Math.sin(time * 0.9 + phase) * 0.05 * amount,
						'ZYX',
					);
					cat.group.scale.setScalar(0.72);
				}
			},
			poke() {
				cats.forEach(({ cat, hop }, i) =>
					setTimeout(() => {
						hop.velocity += 2.6;
						cat.purr();
					}, i * 140),
				);
			},
		};
	},
	async guest(scene, card) {
		const { yours } = await import('./yours');
		return yours(scene, card.gear!);
	},
};

/** Card units, as in face.ts: 100 wide and 140 tall. */
const TALL = 140;

export class CardView implements View {
	readonly camera = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
	readonly face: Face;
	/** From -1 to 1, or more while it's being spun. */
	readonly look = { x: 0, y: 0 };
	/** In card units. */
	readonly light = { x: 28, y: 20 };
	held = false;
	asleep = false;
	/** Wireframe. */
	bare = false;
	private readonly eyes = { x: 0, y: 0 };
	private readonly spot = { x: 28, y: 20 };
	private hold = 0;
	private skipped = 0;
	private window: Rect = {
		x: 8,
		y: 18,
		width: 84,
		height: 50,
	};

	private constructor(
		public canvas: HTMLCanvasElement,
		private readonly art: Art,
		readonly scene: THREE.Scene,
		card: Card,
		index: number,
	) {
		lamps(scene, 0.9);
		this.face = new Face(card, index, this.colors());
	}

	private colors() {
		const css = getComputedStyle(this.canvas);
		const color = (name: string) => css.getPropertyValue(name).trim();
		return {
			tint: color('--tint'),
			deep: color('--deep'),
			pale: color('--pale'),
			stock: color('--stock'),
		};
	}

	dress(card: Card) {
		this.art.wear?.(card.gear!);
		this.face.dye(this.colors());
		this.measure();
	}

	static async make(canvas: HTMLCanvasElement, card: Card, index: number) {
		const scene = new THREE.Scene();
		return new CardView(canvas, await arts[card.id](scene, card), scene, card, index);
	}

	resized() {
		this.measure();
	}

	/** Reads from the DOM where the window and the texts are. */
	measure() {
		const front = this.canvas.parentElement!;
		const unit = 100 / (front.offsetWidth || 100);
		const rect = (name: string): Rect => {
			const el = front.querySelector<HTMLElement>(name);
			return el
				? {
					x: el.offsetLeft * unit,
					y: el.offsetTop * unit,
					width: el.offsetWidth * unit,
					height: el.offsetHeight * unit,
				}
				: {
					x: 0,
					y: 0,
					width: 0,
					height: 0,
				};
		};
		this.window = rect('.tcg__art');
		this.face.layout(100 / Math.max(1, this.canvas.width), this.window, rect('.tcg__panel'));
		this.skipped = 9;
	}

	poke(x = 50, y = 45) {
		this.art.poke();
		this.face.touch(x, y);
	}

	update(dt: number, time: number) {
		/* There are six on the table, so they take turns while nobody touches them */
		this.skipped++;
		if (this.asleep) {
			return false;
		}
		if (!this.held && this.hold < 0.02 && !this.face.busy && this.skipped < 2) {
			return false;
		}
		const step = Math.min(0.05, dt * this.skipped);
		this.skipped = 0;
		const calm = isCalm();
		const ease = Math.min(1, step * 9);
		this.hold += ((this.held ? 1 : 0) - this.hold) * Math.min(1, step * 7);
		this.eyes.x += (clamp(this.look.x, -2.4, 2.4) - this.eyes.x) * ease;
		this.eyes.y += (clamp(this.look.y, -2.4, 2.4) - this.eyes.y) * ease;
		const rest = calm
			? { x: 28, y: 20 }
			: {
				x: 50 + 36 * Math.cos(time * 0.5),
				y: 34 + 22 * Math.sin(time * 0.39),
			};
		this.spot.x += ((this.held ? this.light.x : rest.x) - this.spot.x) * ease;
		this.spot.y += ((this.held ? this.light.y : rest.y) - this.spot.y) * ease;
		const sway = calm ? 0 : 1 - this.hold;
		this.face.step(
			step,
			time,
			{
				x: this.eyes.x + Math.sin(time * 0.55) * 0.14 * sway,
				y: this.eyes.y + Math.cos(time * 0.43) * 0.12 * sway,
			},
			this.spot,
			this.hold,
		);
		this.art.step(step, time, this.eyes);
		return true;
	}

	/** Full quality at any width, for pictures. */
	print(width: number) {
		const { look, light } = {
			look: { x: -0.5, y: 0.24 },
			light: { x: 24, y: 16 },
		};
		const before = [
			this.hold,
			this.eyes.x,
			this.eyes.y,
			this.spot.x,
			this.spot.y,
		] as const;
		const set = ([hold, ex, ey, sx, sy]: readonly [number, number, number, number, number]) => {
			this.hold = hold;
			Object.assign(this.eyes, { x: ex, y: ey });
			Object.assign(this.spot, { x: sx, y: sy });
		};
		set([1, look.x, look.y, light.x, light.y]);
		this.face.sharp(100 / width);
		/* Enough for everything to settle */
		for (let i = 0; i < 40; i++) {
			this.art.step(1 / 40, 1.1 + i / 400, look);
		}
		this.face.step(2, 1.2, look, light, 1);
		const picture = workshop()!.print(this, width, Math.round(width * 1.4));
		set(before);
		this.face.sharp(100 / Math.max(1, this.canvas.width));
		return picture;
	}

	/** The window has real depth: when the card turns, you see what's behind from another side. */
	paint(renderer: THREE.WebGLRenderer, width: number, height: number) {
		const {
			window: win,
			art,
			camera,
			eyes,
		} = this;
		if (this.bare) {
			renderer.clear();
		} else {
			renderer.render(this.face.scene, camera);
		}
		const out = (art.pop ?? 0) * this.hold;
		const unit = (art.view * (1 - out * 0.13)) / win.height;
		const far = art.view / 2 / Math.tan((camera.fov * Math.PI) / 360);
		const ex = -Math.sin(clamp(eyes.x, -2, 2) * 0.32) * far;
		const ey = -Math.sin(clamp(eyes.y, -2, 2) * 0.3) * far;
		const cx = win.x + win.width / 2;
		const cy = win.y + win.height / 2;
		const near = far * 0.3;
		const ratio = near / far;
		camera.position.set(ex, art.middle + ey, far);
		camera.rotation.set(0, 0, 0);
		camera.projectionMatrix.makePerspective(
			(-cx * unit - ex) * ratio,
			((100 - cx) * unit - ex) * ratio,
			(cy * unit - ey) * ratio,
			((cy - TALL) * unit - ey) * ratio,
			near,
			far * 3,
		);
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
		const [left, right, top, bottom] = [
			win.x - out * (win.x - 1),
			win.x + win.width + out * (99 - win.x - win.width),
			win.y - out * (win.y - 1),
			win.y + win.height + out * 3,
		];
		const px = width / 100;
		renderer.setScissor(
			Math.round(left * px),
			Math.round(height - bottom * px),
			Math.round((right - left) * px),
			Math.round((bottom - top) * px),
		);
		renderer.autoClear = false;
		renderer.clearDepth();
		renderer.render(this.scene, camera);
		renderer.autoClear = true;
	}

	dispose() {
		this.face.dispose();
		this.scene.traverse((object) => {
			if (object instanceof THREE.Mesh) {
				(object.material as THREE.Material).dispose();
			}
		});
	}
}
