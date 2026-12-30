import * as THREE from 'three';
import { isCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { toGeometry } from '../../three/mascot';
import type { MeshData } from '../../three/mesher';
import { lamps, type View } from '../workshop';

const INK = '#131415';

function paint(label: [string, string], color: string, date: string) {
	const canvas = document.createElement('canvas');
	canvas.width = 768;
	canvas.height = 688;
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 768, 688);
	/* Coil printed on the label */
	ctx.strokeStyle = 'rgba(255,255,255,.55)';
	ctx.lineWidth = 26;
	ctx.lineCap = 'round';
	ctx.beginPath();
	for (let angle = 0; angle < Math.PI * 2 * 7.5; angle += 0.12) {
		const x = 110 + angle * 12 + Math.cos(angle) * 44;
		const y = 520 + Math.sin(angle) * 92 - angle * 1.6;
		if (angle) {
			ctx.lineTo(x, y);
		} else {
			ctx.moveTo(x, y);
		}
	}
	ctx.stroke();
	ctx.fillStyle = INK;
	ctx.textBaseline = 'alphabetic';
	const fit = (text: string, max: number) => {
		let size = 150;
		do {
			size -= 4;
			ctx.font = `400 ${size}px "Tilt Warp", system-ui, sans-serif`;
		} while (ctx.measureText(text).width > max && size > 40);
		return size;
	};
	const size = Math.min(fit(label[0], 660), fit(label[1], 660));
	ctx.font = `400 ${size}px "Tilt Warp", system-ui, sans-serif`;
	ctx.fillText(label[0], 52, 70 + size * 0.86);
	ctx.fillText(label[1], 52, 70 + size * 1.86);
	ctx.font = '700 38px "Recursive", ui-monospace, monospace';
	ctx.textAlign = 'right';
	ctx.fillText(date, 716, 640);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 8;
	return texture;
}

export class Cartridge implements View {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(22, 1, 0.1, 60);
	private readonly group = new THREE.Group();
	private readonly turnX = new Spring(0, { stiffness: 90, damping: 8 });
	private readonly turnY = new Spring(-0.3, { stiffness: 90, damping: 8 });
	private readonly lift = new Spring(-6, { stiffness: 80, damping: 9 });
	private readonly label: THREE.MeshPhysicalMaterial;
	private readonly dust: THREE.InstancedMesh;
	private readonly grains = Array.from({ length: 46 }, () => ({
		position: new THREE.Vector3(),
		velocity: new THREE.Vector3(),
		life: 0,
		size: 0,
	}));
	private readonly matrix = new THREE.Matrix4();
	/** In the console: straight and still. */
	plugged = false;
	private flip = 0;
	private target = { x: 0, y: -0.3 };
	private readonly phase = Math.random() * 8;
	private readonly cleanups: (() => void)[] = [];

	constructor(
		public canvas: HTMLCanvasElement,
		button: HTMLElement,
		meshes: { shell: MeshData; contacts: MeshData },
		label: [string, string],
		color: string,
		date: string,
	) {
		const shell = new THREE.Mesh(
			toGeometry(meshes.shell),
			new THREE.MeshPhysicalMaterial({
				vertexColors: true,
				roughness: 0.42,
				clearcoat: 0.3,
				clearcoatRoughness: 0.4,
			}),
		);
		const contacts = new THREE.Mesh(
			toGeometry(meshes.contacts),
			new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.9 }),
		);
		this.label = new THREE.MeshPhysicalMaterial({
			map: paint(label, color, date),
			roughness: 0.35,
			clearcoat: 0.6,
			emissive: new THREE.Color(color),
			emissiveIntensity: 0,
		});
		const sticker = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.66), this.label);
		sticker.position.set(0, -0.12, 0.152);
		this.group.add(shell, contacts, sticker);
		this.dust = new THREE.InstancedMesh(
			new THREE.SphereGeometry(1, 6, 5),
			new THREE.MeshStandardMaterial({ color: '#f6f2e7', roughness: 1 }),
			this.grains.length,
		);
		this.dust.frustumCulled = false;
		this.scene.add(this.group, this.dust);
		lamps(this.scene, 1);
		if (isCalm()) {
			this.lift.jump(0);
		}
		this.lift.target = 0;
		const move = (event: PointerEvent) => {
			if (event.pointerType !== 'mouse') {
				return;
			}
			const rect = button.getBoundingClientRect();
			this.target.y = ((event.clientX - rect.left) / rect.width - 0.5) * 1.5;
			this.target.x = ((event.clientY - rect.top) / rect.height - 0.5) * 0.9;
		};
		const leave = () => {
			this.target = { x: 0, y: -0.3 };
		};
		button.addEventListener('pointermove', move);
		button.addEventListener('pointerleave', leave);
		this.cleanups.push(() => {
			button.removeEventListener('pointermove', move);
			button.removeEventListener('pointerleave', leave);
		});
	}

	resized(width: number, height: number) {
		const view = Math.max(3.7, 3.3 / (width / height));
		const distance = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
		this.camera.position.set(0, 0, distance);
	}

	blow() {
		if (this.flip > 0) {
			return;
		}
		this.flip = 1.9;
		sound.blow();
		setTimeout(() => {
			for (const grain of this.grains) {
				grain.life = 0.7 + Math.random() * 0.9;
				grain.size = 0.012 + Math.random() * 0.032;
				grain.position.set((Math.random() - 0.5) * 1.5, 0.9 + Math.random() * 0.2, 0.1);
				grain.velocity.set(
					(Math.random() - 0.3) * 2.6,
					0.6 + Math.random() * 2.2,
					(Math.random() - 0.2) * 1.4,
				);
			}
		}, 260);
		setTimeout(() => sound.tada(), 1500);
	}

	update(dt: number, time: number) {
		this.flip = Math.max(0, this.flip - dt);
		const flipped = this.flip > 0.55;
		const idle = isCalm() || this.plugged
			? 0
			: 1;
		const target = this.plugged
			? { x: 0, y: 0 }
			: this.target;
		this.turnY.target = flipped
			? 0.25
			: target.y + Math.sin(time * 0.8 + this.phase) * 0.12 * idle;
		this.turnX.target = flipped
			? Math.PI * 0.98
			: target.x + Math.sin(time * 0.63 + this.phase) * 0.06 * idle;
		if (flipped && this.flip < 1.7 && this.flip > 0.9) {
			this.turnY.velocity += (Math.random() - 0.5) * 9;
		}
		for (const spring of [this.turnX, this.turnY, this.lift]) {
			spring.step(dt);
		}
		this.group.rotation.set(
			this.turnX.value,
			this.turnY.value,
			Math.sin(time * 0.7 + this.phase) * 0.03 * idle,
		);
		this.group.position.y = this.lift.value + Math.sin(time * 1.1 + this.phase) * 0.05 * idle;
		const glow = this.flip > 0 && this.flip < 0.5
			? 0.6 * Math.sin((this.flip / 0.5) * Math.PI)
			: 0;
		this.label.emissiveIntensity = glow;
		this.grains.forEach((grain, i) => {
			if (grain.life > 0) {
				grain.life -= dt;
				grain.velocity.y -= dt * 1.4;
				grain.velocity.multiplyScalar(Math.exp(-dt * 1.6));
				grain.position.addScaledVector(grain.velocity, dt);
			}
			const size = grain.life > 0
				? grain.size * Math.min(1, grain.life * 2.4)
				: 0;
			this.dust.setMatrixAt(i, this.matrix.makeScale(size, size, size).setPosition(grain.position));
		});
		this.dust.instanceMatrix.needsUpdate = true;
	}

	dispose() {
		for (const run of this.cleanups) {
			run();
		}
		this.label.map?.dispose();
	}
}
