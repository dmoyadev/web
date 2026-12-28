import * as THREE from 'three';
import { isCalm } from '../motion/calm';
import { Spring } from '../motion/spring';
import { sound } from '../sound';
import { Coil } from '../three/coil';
import { toGeometry } from '../three/mascot';
import type { Parts } from '../three/models/toys';
import type { View } from './workshop';

/** The hill: an egg so big that only its top can be seen. */
const HILL = { x: 60, y: 40, z: 22 } as const;
const ground = (x: number, z: number) => HILL.y * (Math.sqrt(1 - (x / HILL.x) ** 2 - (z / HILL.z) ** 2) - 1);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

interface Flame {
	coil: Coil;
	x: number;
	z: number;
	height: number;
	phase: number;
	lean: number;
}

/** The stars of his fleur-de-lis, drawn on the sky and joined with a line. x and y from -1 to 1. */
const LIS: [number, number][][] = [
	[[0, 1.02], [0.17, 0.52], [0.11, 0.02], [-0.11, 0.02], [-0.17, 0.52], [0, 1.02]],
	[[0.11, 0.02], [0.3, 0.44], [0.62, 0.62], [0.86, 0.38], [0.74, 0.1]],
	[[-0.11, 0.02], [-0.3, 0.44], [-0.62, 0.62], [-0.86, 0.38], [-0.74, 0.1]],
	[[-0.36, -0.08], [0.36, -0.08]],
	[[0.09, -0.16], [0, -0.74], [-0.09, -0.16]],
	[[0.17, -0.16], [0.4, -0.48]],
	[[-0.17, -0.16], [-0.4, -0.48]],
];

/** How wide the camp is, and where its middle is. */
const CAMP = { width: 5.33, middle: -0.255 };

/** The camp at night: a fire whose flames are springs, a tent and a post with the neckerchief of the group. */
export class Camp implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
	private readonly flames: Flame[] = [];
	private readonly fire = new THREE.PointLight('#ff9a3c', 26, 14, 1.7);
	private readonly heat = new Spring(1, { stiffness: 24, damping: 5 });
	private readonly scarf = new THREE.Group();
	private readonly sway = new Spring(0, { stiffness: 40, damping: 3 });
	private readonly flower: THREE.Mesh;
	private readonly sparks: { x: number; y: number; vx: number; vy: number; life: number; r: number }[] = [];
	private readonly stars: { x: number; y: number; r: number; phase: number }[];
	private readonly camping = new THREE.Group();
	private wide = true;
	private time = 0;
	private w = 1;
	private spark = 0.4;
	private readonly v = new THREE.Vector3();

	constructor(readonly canvas: HTMLCanvasElement, camp: Parts, scarf: Parts, lis: Parts) {
		const matt = (extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.34, ...extra });
		const { logs, stones, tent, poles, post } = Object.fromEntries(Object.entries(camp).map(([key, data]) => [key, new THREE.Mesh(toGeometry(data), matt())])) as Record<string, THREE.Mesh>;
		const home = new THREE.Group();
		home.add(tent!, poles!);
		home.position.set(-1.66, ground(-1.66, -1.9), -1.9);
		home.rotation.y = 0.5;
		home.scale.setScalar(0.98);
		/* Somebody has left a light on in there */
		const lamp = new THREE.PointLight('#ffd27a', 5, 3.4, 1.6);
		lamp.position.set(0, 0.62, 0.2);
		home.add(lamp);

		const pole = new THREE.Group();
		pole.position.set(2.1, ground(2.1, -0.7) - 0.05, -0.7);
		post!.scale.set(1.15, 1.16, 1.15);
		this.scarf.add(...Object.values(scarf).map(data => new THREE.Mesh(toGeometry(data), matt({ roughness: 0.8, envMapIntensity: 0.6 }))));
		this.scarf.position.set(0, 2.62, 0.02);
		this.scarf.scale.setScalar(0.66);
		this.flower = new THREE.Mesh(toGeometry(lis.lis!), matt({ roughness: 0.3, metalness: 0.3, envMapIntensity: 0.9 }));
		this.flower.scale.setScalar(0.52);
		this.flower.position.y = 2.72;
		pole.add(post!, this.scarf, this.flower);

		const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 40, 0, Math.PI * 2, 0, 0.6), new THREE.MeshStandardMaterial({ color: '#2c4632', roughness: 1, envMapIntensity: 0.16 }));
		hill.scale.set(HILL.x, HILL.y, HILL.z);
		hill.position.y = -HILL.y;
		this.camping.add(logs!, stones!, home, pole, hill);

		/* Colour, turns, radius, height and place of each flame */
		const shapes = [
			['#ff8a1f', 8, 0.34, 2.15, 0, -0.12],
			['#ff4a26', 6, 0.25, 1.35, -0.42, 0],
			['#ff5a2a', 6, 0.24, 1.5, 0.4, -0.06],
			['#ffd23e', 6, 0.2, 1.2, -0.14, 0.26],
			['#fff05e', 5, 0.15, 0.82, 0.18, 0.34],
		] as const;
		shapes.forEach(([color, turns, radius, height, x, z], i) => {
			const coil = new Coil({ turns, radius, wire: 0.058, color, segments: 28, sides: 8 });
			coil.taper(0.9);
			/* They are the light, so nothing else lights them */
			const { material } = coil.mesh;
			material.color.multiplyScalar(0.16);
			material.envMapIntensity = 0.3;
			material.emissiveIntensity = 0.92;
			this.flames.push({ coil, x, z, height, phase: i * 1.9, lean: x * 0.5 });
			this.camping.add(coil.mesh);
		});
		this.fire.position.set(0, 0.9, 0.3);
		const moon = new THREE.DirectionalLight('#8fb7ff', 0.95);
		moon.position.set(3, 6, 4);
		const rim = new THREE.DirectionalLight('#5ebaff', 1.3);
		rim.position.set(-5, 3, -6);
		this.scene.add(this.camping, this.fire, moon, rim);

		const random = (i: number) => {
			const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
			return s - Math.floor(s);
		};
		this.stars = Array.from({ length: 90 }, (_, i) => ({ x: random(i), y: random(i + 500) ** 1.25, r: 0.5 + random(i + 900) ** 3 * 1.5, phase: random(i + 1300) * 7 }));
	}

	resized(w: number, h: number) {
		this.w = w;
		this.wide = matchMedia('(min-width: 860px)').matches;
		/* On a wide block the text is on the left, so the camp keeps to the right half, from the tent to the post */
		const view = this.wide ? Math.max(6.1, CAMP.width / (0.48 * (w / h))) : Math.max(5.2, 6.6 / (w / h));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		const across = this.wide ? CAMP.middle - view * (w / h) * 0.24 : 0.1;
		const up = view / 2 - (this.wide ? 1.3 : 1.05);
		this.camera.position.set(across, up + distance * 0.16, distance);
		this.camera.lookAt(across, up, 0);
	}

	/** Another log. */
	stoke() {
		this.heat.velocity += 5.5;
		this.sway.velocity += 1.6;
		sound.crackle();
		for (let i = 0; i < 26; i++) {
			this.throwSpark(1.7);
		}
	}

	private throwSpark(power = 1) {
		if (this.sparks.length > 70) {
			return;
		}
		this.sparks.push({ x: (Math.random() - 0.5) * 0.5, y: 0.7 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.9 * power, vy: (0.9 + Math.random() * 1.3) * power, life: 1, r: 0.7 + Math.random() * 1.5 });
	}

	private toScreen(x: number, y: number, z: number, w: number, h: number) {
		this.v.set(x, y, z).project(this.camera);
		return { x: (this.v.x * 0.5 + 0.5) * w, y: (0.5 - this.v.y * 0.5) * h };
	}

	under(c: CanvasRenderingContext2D, w: number, h: number) {
		const s = w / this.w;
		const t = this.time;
		for (const star of this.stars) {
			const twinkle = isCalm() ? 0.8 : 0.62 + 0.38 * Math.sin(t * 1.1 + star.phase);
			c.globalAlpha = twinkle * 0.85;
			c.fillStyle = '#f6f2e7';
			c.beginPath();
			c.arc(star.x * w, star.y * h * 0.72, star.r * s, 0, Math.PI * 2);
			c.fill();
		}
		/* A constellation that is not on any map */
		const size = (this.wide ? Math.min(h * 0.2, w * 0.085) : w * 0.13);
		const cx = w * (this.wide ? 0.73 : 0.5);
		const cy = this.wide ? h * 0.25 : size * 1.25;
		c.lineCap = c.lineJoin = 'round';
		c.strokeStyle = '#ffe98a';
		c.lineWidth = 1.2 * s;
		c.globalAlpha = 0.42;
		c.beginPath();
		for (const line of LIS) {
			line.forEach(([x, y], i) => (i ? c.lineTo(cx + x * size, cy - y * size) : c.moveTo(cx + x * size, cy - y * size)));
		}
		c.stroke();
		LIS.flat().forEach(([x, y], i) => {
			c.globalAlpha = isCalm() ? 1 : 0.75 + 0.25 * Math.sin(t * 1.7 + i * 1.3);
			c.fillStyle = '#fff6c9';
			c.beginPath();
			c.arc(cx + x * size, cy - y * size, (i % 3 ? 1.7 : 2.5) * s, 0, Math.PI * 2);
			c.fill();
		});
		/* The glow of the fire on the night */
		const f = this.toScreen(0, 1, 0, w, h);
		const r = h * 0.62 * (0.86 + 0.14 * this.heat.value);
		const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
		g.addColorStop(0, 'rgb(255 150 60 / .42)');
		g.addColorStop(0.5, 'rgb(255 110 60 / .13)');
		g.addColorStop(1, 'rgb(255 110 60 / 0)');
		c.globalAlpha = 1;
		c.fillStyle = g;
		c.fillRect(f.x - r, f.y - r, r * 2, r * 2);
		for (const p of this.sparks) {
			const at = this.toScreen(p.x, p.y, 0.3, w, h);
			c.globalAlpha = Math.min(1, p.life * 1.6);
			c.fillStyle = p.life > 0.6 ? '#fff05e' : '#ff8a2e';
			c.beginPath();
			c.arc(at.x, at.y, p.r * s * (0.5 + p.life * 0.5), 0, Math.PI * 2);
			c.fill();
		}
		c.globalAlpha = 1;
	}

	update(dt: number, time: number) {
		this.time = time;
		const calm = isCalm();
		this.heat.target = 1;
		const heat = clamp(this.heat.step(dt), 0.6, 2.1);
		const f = calm ? 0 : 1;
		const flicker = 1 + f * (0.1 * Math.sin(time * 11) + 0.07 * Math.sin(time * 17.3) + 0.05 * Math.sin(time * 5.1));
		this.fire.intensity = 26 * heat * flicker;
		this.fire.position.x = Math.sin(time * 7) * 0.05 * f;
		for (const { coil, x, z, height, phase, lean } of this.flames) {
			const h = height * (0.62 + 0.38 * heat) * (1 + f * (0.09 * Math.sin(time * 6.3 + phase) + 0.06 * Math.sin(time * 10.7 + phase * 2)));
			coil.points.forEach((p, i) => {
				const t = i / 15;
				const wave = f * t * (Math.sin(time * 5.2 + phase - t * 4.4) * 0.13 + Math.sin(time * 8.9 + phase * 3 - t * 7) * 0.05);
				p.set(x * (1 - t * 0.35) + lean * t * t * 0.4 + wave, 0.24 + t * h, z * (1 - t * 0.5));
			});
			coil.uniforms.uPhase.value = -time * 2.2 * f;
		}
		this.spark -= dt;
		if (this.spark < 0 && !calm) {
			this.spark = 0.16 + Math.random() * 0.5;
			this.throwSpark(heat);
		}
		for (const p of this.sparks) {
			p.life -= dt * 0.62;
			p.x += (p.vx + Math.sin(time * 4 + p.r * 9) * 0.3) * dt;
			p.y += p.vy * dt;
			p.vy *= 1 - dt * 0.35;
		}
		for (let i = this.sparks.length - 1; i >= 0; i--) {
			if (this.sparks[i]!.life <= 0) {
				this.sparks.splice(i, 1);
			}
		}
		this.sway.target = f * Math.sin(time * 0.9) * 0.06;
		this.sway.step(dt);
		this.scarf.rotation.set(0.1, -0.42, this.sway.value);
		this.flower.rotation.y = Math.sin(time * 0.7) * 0.45 * f - 0.2;
	}

	dispose() {
		this.scene.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				(o.material as THREE.Material).dispose();
			}
		});
	}
}
