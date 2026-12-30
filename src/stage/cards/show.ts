import * as THREE from 'three';
import { Party } from '../home/party';

/** What surrounds a pack while it's opened: backdrop, light of the cut, sparks and explosion. */
const quad = /* glsl */ `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = vec4(position.xy, 1.0, 1.0);
	}
`;

const backdrop = /* glsl */ `
	precision highp float;
	varying vec2 vUv;
	uniform vec2 uSize, uMid;
	uniform float uTime, uRays, uWave, uPower, uVeil;
	uniform vec3 uA, uB;
	float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
	void main() {
		vec2 p = (vec2(vUv.x, 1.0 - vUv.y) * uSize - uMid) / min(uSize.x, uSize.y);
		float r = length(p);
		float a = atan(p.y, p.x);
		vec3 c = mix(vec3(0.1, 0.105, 0.19), vec3(0.028, 0.03, 0.058), smoothstep(0.0, 1.05, r));
		c += uA * (0.34 + 0.6 * uPower) * exp(-r * r * (6.0 - 3.0 * uPower));
		c += uB * 0.2 * exp(-r * 2.1);
		/* Spotlights */
		float k = 0.5 + 0.5 * sin(a * 9.0 + uTime * 0.24);
		float l = 0.5 + 0.5 * sin(a * 13.0 - uTime * 0.17 + 1.3);
		c += mix(uA, uB, k) * pow(k * l, 1.5) * (uRays * 0.62 + uPower * 0.7) * smoothstep(1.35, 0.08, r);
		/* Dust */
		for (int i = 0; i < 3; i++) {
			float n = float(i);
			float size = 5.0 + n * 4.0;
			vec2 g = p * size + vec2(sin(uTime * 0.13 + n) * 0.5, uTime * (0.16 + n * 0.07) + n * 3.7);
			vec2 id = floor(g);
			float h = hash(id + n * 17.0);
			vec2 f = fract(g) - 0.5 - 0.55 * (vec2(hash(id + 3.0), hash(id + 8.0)) - 0.5);
			float dot2 = smoothstep(0.13 - n * 0.02, 0.0, length(f)) * step(0.68, h);
			c += mix(uA, vec3(1.0), 0.45) * dot2 * (0.2 + 0.22 * sin(uTime * (0.6 + h) + h * 50.0)) * (0.65 + uPower);
		}
		float w = r - uWave * 1.75;
		c += (uA * 0.6 + 0.45) * exp(-w * w * 190.0) * (1.0 - uWave) * step(0.001, uWave);
		c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.014;
		gl_FragColor = vec4(c * uVeil, uVeil);
	}
`;

/** x goes from -1 to 1 along the cut, y is the distance to it in pack units. */
const seam = /* glsl */ `
	precision highp float;
	varying vec2 vP;
	uniform float uTime, uFront, uFrom, uPower, uGuide, uOpen;
	float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
	float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
	void main() {
		float x = vP.x, y = vP.y;
		float edge = 0.02 * sin(x * 29.0 + 1.0) + 0.013 * sin(x * 61.0);
		float cut = uFrom > 0.0 ? smoothstep(uFront + 0.02, uFront - 0.05, x) : smoothstep(uFront - 0.02, uFront + 0.05, x);
		cut *= smoothstep(1.03, 0.97, abs(x));
		float core = exp(-pow((y - edge) / 0.016, 2.0)) + 0.42 * exp(-abs(y - edge) / 0.07);
		/* Beams out of the hole, wider as they go up */
		float up = max(0.0, y - edge);
		float fan = x / (1.0 + up * 0.55);
		float beam = noise(fan * 9.0 + uTime * 0.9) * 0.6 + noise(fan * 23.0 - uTime * 1.7) * 0.5;
		beam = smoothstep(0.25, 1.1, beam) * exp(-up / (0.32 + 0.9 * uOpen)) * step(0.0, y - edge) * smoothstep(1.05, 0.6, abs(fan));
		vec3 hot = mix(vec3(1.0, 0.78, 0.2), vec3(1.0, 0.36, 0.84), smoothstep(-0.9, 0.9, sin(x * 2.4 + uTime * 1.3)));
		vec3 c = (hot * core * 1.1 + vec3(1.0) * core * 0.7 + mix(hot, vec3(1.0, 0.95, 0.75), 0.5) * beam * (0.85 + uOpen)) * cut * uPower;
		/* Tip of the cut */
		float tip = exp(-(pow((x - uFront) / 0.07, 2.0) + pow((y - edge) / 0.07, 2.0)));
		c += vec3(1.0, 0.97, 0.85) * tip * uPower * (1.0 - uOpen) * 1.4;
		/* Guide light along the line, before cutting */
		float g = x - uGuide;
		c += vec3(1.0, 1.0, 0.9) * exp(-pow(y / 0.03, 2.0)) * exp(-pow(g / 0.16, 2.0)) * 0.9;
		c += vec3(1.0, 0.95, 0.6) * exp(-(pow(g / 0.09, 2.0) + pow(y / 0.09, 2.0))) * 0.75;
		gl_FragColor = vec4(c, 0.0);
	}
`;

const SPARKS = 260;
const HOT = ['#fff6c8', '#fff05e', '#ff5ed6', '#5ebaff', '#7bff5e', '#ffffff'].map(
	(color) => new THREE.Color(color),
);

interface Spark {
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	life: number;
	full: number;
	size: number;
}

export class Show {
	readonly group = new THREE.Group();
	/** On the pack, moves with it. */
	readonly seam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
	readonly party = new Party();
	private readonly back: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
	private readonly flash: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
	private readonly sparks: Spark[] = [];
	private readonly dots: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
	private next = 0;
	private wave = 1;
	private readonly mood = {
		inner: new THREE.Color('#ff5ed6'),
		outer: new THREE.Color('#5ebaff'),
		rays: 0.35,
	};
	/** Fades on its own. */
	power = 0;
	/** From 0 to 1, how much of the page it hides. */
	veil = 0;
	private veiled = 0;

	constructor(width: number) {
		const plane = new THREE.PlaneGeometry(2, 2);
		this.back = new THREE.Mesh(
			plane,
			new THREE.ShaderMaterial({
				vertexShader: quad,
				fragmentShader: backdrop,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					uSize: {
						value: new THREE.Vector2(1, 1),
					},
					uMid: {
						value: new THREE.Vector2(),
					},
					uTime: { value: 0 },
					uRays: { value: 0.3 },
					uWave: { value: 0 },
					uPower: { value: 0 },
					uVeil: { value: 0 },
					uA: {
						value: new THREE.Color('#ff5ed6'),
					},
					uB: {
						value: new THREE.Color('#5ebaff'),
					},
				},
			}),
		);
		this.back.renderOrder = -10;
		this.flash = new THREE.Mesh(
			plane,
			new THREE.MeshBasicMaterial({
				color: '#ffffff',
				transparent: true,
				opacity: 0,
				depthTest: false,
				depthWrite: false,
				toneMapped: false,
			}),
		);
		this.flash.onBeforeRender = () => undefined;
		this.flash.material.onBeforeCompile = (shader) => {
			shader.vertexShader = shader.vertexShader.replace(
				'#include <project_vertex>',
				'vec4 mvPosition = vec4(0.0); gl_Position = vec4(position.xy, 0.0, 1.0);',
			);
		};
		this.flash.renderOrder = 50;
		for (const mesh of [this.back, this.flash]) {
			mesh.frustumCulled = false;
			mesh.userData.solid = true;
		}

		const strip = new THREE.PlaneGeometry(width * 1.2, 3.4, 1, 1);
		strip.translate(0, 1.4, 0);
		this.seam = new THREE.Mesh(
			strip,
			new THREE.ShaderMaterial({
				vertexShader: `varying vec2 vP; void main() { vP = vec2(position.x / ${(width / 2).toFixed(3)}, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
				fragmentShader: seam,
				transparent: true,
				blending: THREE.CustomBlending,
				blendSrc: THREE.OneFactor,
				blendDst: THREE.OneFactor,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					uTime: { value: 0 },
					uFront: { value: -1 },
					uFrom: { value: 1 },
					uPower: { value: 0 },
					uGuide: { value: -9 },
					uOpen: { value: 0 },
				},
			}),
		);
		this.seam.renderOrder = 20;
		this.seam.userData.solid = true;

		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
		geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
		geometry.setAttribute('size', new THREE.BufferAttribute(new Float32Array(SPARKS), 1));
		this.dots = new THREE.Points(
			geometry,
			new THREE.ShaderMaterial({
				vertexShader:
					'attribute float size; attribute vec3 color; varying vec3 vColor; uniform float uScale; void main() { vColor = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(size * uScale, 90.0); }',
				fragmentShader:
					'precision highp float; varying vec3 vColor; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); vec2 q = abs(p); float s = exp(-d * d * 9.0) + 0.55 * exp(-q.x * q.y * 60.0) * smoothstep(1.0, 0.0, d); gl_FragColor = vec4(mix(vColor, vec3(1.0), exp(-d * d * 22.0)) * s, 0.0); }',
				transparent: true,
				blending: THREE.CustomBlending,
				blendSrc: THREE.OneFactor,
				blendDst: THREE.OneFactor,
				depthTest: false,
				depthWrite: false,
				uniforms: { uScale: { value: 100 } },
			}),
		);
		this.dots.frustumCulled = false;
		this.dots.renderOrder = 30;
		for (let i = 0; i < SPARKS; i++) {
			this.sparks.push({
				x: 0,
				y: 0,
				z: 0,
				vx: 0,
				vy: 0,
				vz: 0,
				life: 0,
				full: 1,
				size: 0,
			});
		}
		this.group.add(this.back, this.dots, this.flash, this.party.group);
		this.party.group.renderOrder = 25;
	}

	/** `mid` is the middle of the pack in pixels, `ppu` is pixels per unit. */
	resized(
		width: number,
		height: number,
		mid: { x: number; y: number },
		ppu: number,
		ratio: number,
	) {
		const uniforms = this.back.material.uniforms;
		uniforms.uSize!.value.set(width, height);
		uniforms.uMid!.value.set(mid.x, mid.y);
		this.dots.material.uniforms.uScale!.value = ppu * ratio;
		this.party.group.parent?.updateMatrixWorld();
		this.party.group.scale.setScalar(1 / ppu);
		this.party.group.position.set((width / 2 - mid.x) / ppu, (mid.y - height / 2) / ppu, 0);
	}

	clear() {
		this.veil = this.veiled = this.power = 0;
		this.wave = 1;
		this.flash.material.opacity = 0;
		this.party.stop();
		for (const spark of this.sparks) {
			spark.life = 0;
		}
	}

	light(inner: string, outer: string, rays: number) {
		this.mood.inner.set(inner);
		this.mood.outer.set(outer);
		this.mood.rays = rays;
	}

	spark(x: number, y: number, z: number, count: number, speed: number, up = 0.4) {
		const at = this.dots.geometry.attributes.color as THREE.BufferAttribute;
		for (let i = 0; i < count; i++) {
			const slot = this.next;
			this.next = (this.next + 1) % SPARKS;
			const angle = Math.random() * Math.PI * 2;
			const velocity = speed * (0.25 + Math.random() * 0.75);
			const life = 0.45 + Math.random() * 0.75;
			Object.assign(this.sparks[slot]!, {
				x,
				y,
				z,
				vx: Math.cos(angle) * velocity,
				vy: Math.sin(angle) * velocity + speed * up,
				vz: (Math.random() - 0.3) * velocity * 0.6,
				life,
				full: life,
				size: 0.07 + Math.random() ** 2 * 0.2,
			});
			const tint = HOT[Math.floor(Math.random() * HOT.length)]!;
			at.setXYZ(slot, tint.r, tint.g, tint.b);
		}
		at.needsUpdate = true;
	}

	/** A single flash with a soft fade. */
	boom(strength = 1) {
		this.wave = 0.001;
		this.power = strength;
		this.flash.material.opacity = 0.85 * strength;
	}

	step(dt: number, time: number, size: { width: number; height: number }) {
		const uniforms = this.back.material.uniforms;
		const ease = Math.min(1, dt * 4);
		uniforms.uTime!.value = time;
		uniforms.uA!.value.lerp(this.mood.inner, ease);
		uniforms.uB!.value.lerp(this.mood.outer, ease);
		uniforms.uRays!.value += (this.mood.rays - uniforms.uRays!.value) * ease;
		this.veiled +=
			Math.sign(this.veil - this.veiled) * Math.min(Math.abs(this.veil - this.veiled), dt * 4.2);
		uniforms.uVeil!.value = this.veiled * this.veiled * (3 - 2 * this.veiled);
		this.wave = Math.min(1, this.wave + dt / 0.85);
		uniforms.uWave!.value = this.wave >= 1 ? 0 : this.wave;
		uniforms.uPower!.value = this.power;
		this.seam.material.uniforms.uTime!.value = time;
		this.flash.material.opacity *= Math.exp(-dt * 6.5);
		this.flash.visible = this.flash.material.opacity > 0.004;
		if (this.party.active) {
			this.party.step(dt, size.width, size.height, size.height);
		}

		const at = this.dots.geometry.attributes.position as THREE.BufferAttribute;
		const big = this.dots.geometry.attributes.size as THREE.BufferAttribute;
		let alive = false;
		this.sparks.forEach((spark, i) => {
			spark.life -= dt;
			if (spark.life > 0) {
				alive = true;
				spark.vy -= 4.6 * dt;
				const drag = Math.exp(-dt * 1.7);
				spark.vx *= drag;
				spark.vy *= drag;
				spark.x += spark.vx * dt;
				spark.y += spark.vy * dt;
				spark.z += spark.vz * dt;
				at.setXYZ(i, spark.x, spark.y, spark.z);
			}
			big.setX(
				i,
				spark.life > 0
					? spark.size *
					Math.min(1, (spark.life / spark.full) * 1.8) *
					(0.72 + 0.28 * Math.sin(time * 38 + i))
					: 0,
			);
		});
		this.dots.visible = alive;
		at.needsUpdate = alive;
		big.needsUpdate = true;
	}

	dispose() {
		for (const mesh of [this.back, this.flash, this.seam, this.dots]) {
			mesh.geometry.dispose();
			(mesh.material as THREE.Material).dispose();
		}
	}
}
