import * as THREE from 'three';
import { Spring } from '../motion/spring';
import { makeEye, makeLook } from './eye';
import type { MeshData } from './mesher';
import { HAIRLINE_GLSL, type HeadMeshes, MOUTH, SKIN_COLOR } from './models/head';

/** Each value has its own spring, so expressions blend into each other. */
export interface Face {
	/** Eyelids: 0 wide open, 1 shut. */
	lidL: number;
	lidR: number;
	/** Brows: up in head units, and tilt (positive = worried, negative = cross). */
	browUp: number;
	browTilt: number;
	/** Mouth: half width, smile, opening, gritted teeth and waviness. */
	wide: number;
	smile: number;
	open: number;
	grit: number;
	wave: number;
	pupil: number;
	dizzy: number;
	/** Shut eyes: 1 asleep, -1 laughing. */
	arc: number;
}

const base: Face = {
	lidL: 0,
	lidR: 0,
	browUp: 0,
	browTilt: 0.08,
	wide: 0.2,
	smile: 0.1,
	open: 0,
	grit: 0,
	wave: 0,
	pupil: 1,
	dizzy: 0,
	arc: 1,
};

export const faces = {
	calm: base,
	happy: {
		...base,
		browUp: 0.05,
		browTilt: 0.12,
		wide: 0.25,
		smile: 0.07,
		open: 0.2,
	},
	curious: {
		...base,
		lidR: 0.14,
		browUp: 0.05,
		wide: 0.12,
		smile: 0.05,
	},
	surprised: {
		...base,
		browUp: 0.12,
		browTilt: 0.14,
		wide: 0.085,
		smile: 0,
		open: 0.16,
		pupil: 0.8,
	},
	pulled: {
		...base,
		lidL: 0.12,
		lidR: 0.12,
		browUp: 0.03,
		browTilt: 0.34,
		wide: 0.24,
		smile: -0.01,
		open: 0.13,
		grit: 1,
		pupil: 0.82,
	},
	flying: {
		...base,
		browUp: 0.13,
		browTilt: 0.2,
		wide: 0.23,
		smile: 0.05,
		open: 0.3,
		pupil: 0.76,
	},
	dizzy: {
		...base,
		browUp: 0.04,
		browTilt: 0.26,
		wide: 0.19,
		smile: 0,
		open: 0,
		wave: 1,
		dizzy: 1,
	},
	asleep: {
		...base,
		lidL: 1,
		lidR: 1,
		browUp: -0.02,
		browTilt: 0.1,
		wide: 0.055,
		smile: 0,
		open: 0.06,
	},
	laughing: {
		...base,
		lidL: 1,
		lidR: 1,
		arc: -1,
		browUp: 0.08,
		browTilt: 0.12,
		wide: 0.26,
		smile: 0.06,
		open: 0.26,
	},
	wink: {
		...base,
		lidR: 1,
		arc: -1,
		browUp: 0.04,
		wide: 0.24,
		smile: 0.13,
	},
	smug: {
		...base,
		lidL: 0.42,
		lidR: 0.42,
		browUp: 0.02,
		browTilt: 0.02,
		wide: 0.21,
		smile: 0.12,
	},
} satisfies Record<string, Face>;

export type FaceName = keyof typeof faces;

export function toGeometry(data: MeshData) {
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
	geometry.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
	geometry.setAttribute('color', new THREE.BufferAttribute(data.color, 3));
	geometry.setIndex(new THREE.BufferAttribute(data.index, 1));
	return geometry;
}

const EYE = {
	x: 0.335,
	y: 0.105,
	z: 0.872,
	rx: 0.205,
	ry: 0.275,
	rz: 0.08,
	turn: 0.3,
	tilt: 0.05,
} as const;
const BROW = { x: 0.36, y: 0.52, z: 0.9 } as const;

export class Mascot {
	readonly group = new THREE.Group();
	readonly head = new THREE.Group();
	readonly phones = new THREE.Group();
	private readonly gear = new THREE.Group();
	private readonly brows: THREE.Mesh[] = [];
	private readonly springs: Record<keyof Face, Spring>;
	private readonly eye = makeLook();
	private readonly lids: [{ value: number }, { value: number }] = [{ value: 0 }, { value: 0 }];
	private readonly mouth = {
		uMouth: {
			value: new THREE.Vector4(),
		},
		uMouthMore: {
			value: new THREE.Vector4(),
		},
	};
	private readonly sway = {
		value: new THREE.Vector3(),
	};
	/** Light of its own that the face has. It goes out with the rest. */
	private readonly awake = { value: 1 };
	readonly gazeX = new Spring(0, { stiffness: 220, damping: 22 });
	readonly gazeY = new Spring(0, { stiffness: 220, damping: 22 });
	private readonly phonesOn = new Spring(1, { stiffness: 260, damping: 13 });
	private readonly swell = new Spring(0, { stiffness: 340, damping: 8 });
	private readonly swayX = new Spring(0, { stiffness: 190, damping: 9 });
	private readonly swayY = new Spring(0, { stiffness: 230, damping: 9 });
	private face: FaceName = 'calm';
	private blinkAt = 1.5;
	private blink = 0;
	private talk = 0;
	private time = 0;

	private readonly swaps: {
		mesh: THREE.Mesh;
		full: THREE.BufferGeometry;
		light: THREE.BufferGeometry;
	}[] = [];
	private readonly lynxEars = new THREE.Group();
	private readonly lynxOn = new Spring(0, { stiffness: 210, damping: 9 });
	private isLight = false;
	private readonly neckerchief = new THREE.Group();
	private readonly dressed = new Spring(0, { stiffness: 190, damping: 11 });

	constructor(meshes: HeadMeshes, light?: HeadMeshes) {
		this.springs = Object.fromEntries(
			Object.entries(base).map(([key, value]) => [
				key,
				new Spring(value, { stiffness: 320, damping: 20 }),
			]),
		) as Record<keyof Face, Spring>;

		const skin = new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.62,
			sheen: 0.3,
			sheenRoughness: 0.6,
			sheenColor: new THREE.Color('#ffb48f'),
			envMapIntensity: 0.85,
		});
		skin.onBeforeCompile = (shader) => {
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>\nvarying vec3 vLocal;\nuniform float uAwake;\nfloat hairMask;\n${HAIRLINE_GLSL}`,
				)
				.replace(
					'#include <color_fragment>',
					/* glsl */ `
					float ao = max(vColor.r, max(vColor.g, vColor.b)) / 0.9;
					#include <color_fragment>
					{
						float edge = vLocal.y - hairline(vLocal);
						float soft = fwidth(edge) * 0.8 + 0.002;
						hairMask = smoothstep(-soft, soft, edge) * step(abs(vLocal.x), 1.04);
						diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.034, 0.0165, 0.0125) * min(ao, 1.0), hairMask);
					}
				`,
				)
				.replace(
					'#include <lights_physical_fragment>',
					'#include <lights_physical_fragment>\nmaterial.sheenColor *= 1.0 - hairMask;',
				)
				/* Some light of its own, because cartoons have no dark sides */
				.replace(
					'#include <emissivemap_fragment>',
					'#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.15, 0.15) * uAwake;',
				);
			shader.uniforms.uAwake = this.awake;
		};
		const face = this.add(meshes.skin, skin);

		const hair = new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.5,
			clearcoat: 0.18,
			clearcoatRoughness: 0.5,
		});
		hair.onBeforeCompile = (shader) => {
			shader.uniforms.uSway = this.sway;
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nuniform vec3 uSway;')
				.replace(
					'#include <begin_vertex>',
					'#include <begin_vertex>\nfloat loose = smoothstep(0.75, 1.85, position.y);\ntransformed += uSway * loose * loose;',
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <emissivemap_fragment>',
					'#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.22 * uAwake;',
				)
				.replace('#include <common>', '#include <common>\nuniform float uAwake;');
			shader.uniforms.uAwake = this.awake;
		};
		const quiff = this.add(meshes.hair, hair);

		const matt = new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.5,
			clearcoat: 0.22,
			clearcoatRoughness: 0.45,
		});
		const phones = new THREE.Mesh(toGeometry(meshes.headphones), matt);
		const gold = new THREE.Mesh(
			toGeometry(meshes.gold),
			new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.32 }),
		);
		this.gear.add(phones, gold);
		this.phones.add(this.gear);
		this.head.add(this.phones);
		const ears = new THREE.Mesh(toGeometry(meshes.ears), matt);
		this.lynxEars.add(ears);
		this.lynxEars.visible = false;
		this.gear.add(this.lynxEars);
		if (light) {
			for (const [mesh, data] of [
				[face, light.skin],
				[quiff, light.hair],
				[phones, light.headphones],
				[gold, light.gold],
				[ears, light.ears],
			] as const) {
				this.swaps.push({ mesh, full: mesh.geometry, light: toGeometry(data) });
			}
		}

		const browGeometry = toGeometry(meshes.brow);
		for (const side of [-1, 1] as const) {
			const brow = new THREE.Mesh(
				browGeometry,
				new THREE.MeshStandardMaterial({
					vertexColors: true,
					roughness: 0.6,
					side: THREE.DoubleSide,
				}),
			);
			brow.scale.x = side;
			this.brows.push(brow);
			this.head.add(brow);
			this.head.add(this.makeEye(side));
		}
		this.head.add(this.makeMouth(meshes.mouth));
		this.neckerchief.visible = false;
		this.group.add(this.head, this.neckerchief);
	}

	dress(parts: Record<string, MeshData>) {
		const cloth = new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.72,
			sheen: 0.4,
			sheenRoughness: 0.5,
			envMapIntensity: 0.9,
		});
		this.neckerchief.add(
			...Object.values(parts).map((data) => new THREE.Mesh(toGeometry(data), cloth)),
		);
	}

	scarf(on: boolean) {
		this.dressed.target = on ? 1 : 0;
	}

	private add(data: MeshData, material: THREE.Material) {
		const mesh = new THREE.Mesh(toGeometry(data), material);
		this.head.add(mesh);
		return mesh;
	}

	private makeEye(side: -1 | 1) {
		const eye = makeEye({
			side,
			look: this.eye,
			lid: this.lids[side === -1 ? 0 : 1],
			skin: SKIN_COLOR,
			iris: ['#2b1510', '#a8633a'],
		});
		eye.scale.set(EYE.rx, EYE.ry, EYE.rz);
		eye.position.set(side * EYE.x, EYE.y, EYE.z);
		eye.rotation.set(EYE.tilt, side * EYE.turn, 0);
		return eye;
	}

	private makeMouth(patch: HeadMeshes['mouth']) {
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', new THREE.BufferAttribute(patch.position, 3));
		geometry.setAttribute('normal', new THREE.BufferAttribute(patch.normal, 3));
		geometry.setIndex(new THREE.BufferAttribute(patch.index, 1));
		const material = new THREE.MeshPhysicalMaterial({
			color: '#ffffff',
			roughness: 0.4,
			transparent: true,
			polygonOffset: true,
			polygonOffsetFactor: -2,
			polygonOffsetUnits: -2,
		});
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.mouth, { uTime: this.eye.uTime });
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec2 vMouth;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMouth = position.xy;');
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					/* glsl */ `
					#include <common>
					varying vec2 vMouth;
					uniform vec4 uMouth; /* half width, smile, open, grit */
					uniform vec4 uMouthMore; /* wave */
					uniform float uTime;
				`,
				)
				.replace(
					'#include <color_fragment>',
					/* glsl */ `
					#include <color_fragment>
					{
						vec2 m = vMouth - vec2(0.0, ${MOUTH.y.toFixed(3)});
						float w = uMouth.x;
						float n = m.x / w;
						float inside = clamp(n, -1.0, 1.0);
						float bow = 1.0 - inside * inside;
						float centre = uMouth.y * (inside * inside - 0.4) + uMouthMore.x * 0.035 * sin(inside * 9.0 + uTime * 5.0);
						float gap = uMouth.z * pow(bow, 0.55);
						float up = centre + gap * 0.28;
						float down = centre - gap * 0.92;
						float slope = 2.0 * abs(uMouth.y * inside / w) + 0.0001;
						float k = inversesqrt(1.0 + slope * slope);
						float d = max(m.y - up, down - m.y) * k;
						vec2 end = vec2(m.x - clamp(m.x, -w, w), m.y - (abs(n) < 1.0 ? clamp(m.y, down, up) : centre));
						float line = 0.021;
						d = abs(n) < 1.0 ? d : length(end);
						float aa = fwidth(m.y) * 0.9 + 0.001;
						float ink = 1.0 - smoothstep(line - aa, line + aa, d);
						float hole = 1.0 - smoothstep(-aa, aa, d + line * 0.2);
						vec3 lips = vec3(0.13, 0.025, 0.022);
						vec3 dark = vec3(0.16, 0.012, 0.02);
						vec3 tongue = vec3(0.95, 0.2, 0.22);
						float t = 1.0 - smoothstep(0.94, 1.06, length((m - vec2(0.0, down - 0.015)) / vec2(w * 0.7, max(uMouth.z * 0.56, 0.001))));
						vec3 c = mix(dark, tongue, t * step(0.05, uMouth.z) * (1.0 - uMouth.w));
						/* One white band for the teeth */
						float depth = mix(0.055, 1.0, uMouth.w);
						float teeth = smoothstep(up - depth - aa, up - depth + aa, m.y) * smoothstep(0.08, 0.13, uMouth.z);
						vec3 tooth = vec3(0.95, 0.93, 0.9);
						tooth *= 1.0 - 0.5 * smoothstep(0.014, 0.006, abs(m.y - (up + down) * 0.5)) * uMouth.w;
						c = mix(c, tooth, teeth);
						c = mix(lips, c, hole * step(0.02, uMouth.z));
						diffuseColor = vec4(c, ink);
						if (ink < 0.003) discard;
					}
				`,
				);
		};
		const mesh = new THREE.Mesh(geometry, material);
		mesh.renderOrder = 2;
		return mesh;
	}

	set(face: FaceName) {
		this.face = face;
	}

	get current() {
		return this.face;
	}

	glow(amount: number) {
		this.eye.uGlow.value = amount * 0.8;
		this.awake.value = 1 - amount * 0.94;
	}

	/** From -1 to 1 on each axis. */
	look(x: number, y: number) {
		this.gazeX.target = Math.max(-1, Math.min(1, x));
		this.gazeY.target = Math.max(-1, Math.min(1, y));
	}

	speak(seconds: number) {
		this.talk = Math.max(this.talk, seconds);
	}

	wear(headphones: boolean) {
		this.phonesOn.target = headphones ? 1 : 0;
	}

	/** They swell on hover, so you can tell they're a button. */
	tempt(on: boolean) {
		this.swell.target = on ? 1 : 0;
	}

	/** Fewer triangles, for when it's small. */
	detail(light: boolean) {
		if (light !== this.isLight) {
			this.isLight = light;
			for (const swap of this.swaps) {
				swap.mesh.geometry = light ? swap.light : swap.full;
			}
		}
	}

	lynx(on: boolean) {
		this.lynxOn.target = on ? 1 : 0;
	}

	/** x and y are how hard the head has just moved. */
	jolt(x: number, y: number) {
		this.swayX.velocity -= x;
		this.swayY.velocity -= y;
	}

	update(dt: number, calm = false) {
		this.time += dt;
		const face = faces[this.face];
		this.blinkAt -= dt;
		if (this.blinkAt < 0) {
			this.blink = 1;
			this.blinkAt = Math.random() < 0.2
				? 0.22
				: 2.2 + Math.random() * 3.4;
		}
		this.blink = Math.max(0, this.blink - dt * 7.5);
		const shut = calm
			? 0
			: Math.sin(Math.min(1, this.blink) * Math.PI);
		this.talk = Math.max(0, this.talk - dt);
		const chatter =
			this.talk > 0
				? (0.5 + 0.5 * Math.sin(this.time * 21)) * (0.6 + 0.4 * Math.sin(this.time * 7.3))
				: 0;
		for (const key of Object.keys(this.springs) as (keyof Face)[]) {
			let to = face[key];
			if (key === 'open' && chatter) {
				to = Math.max(to, 0.02 + chatter * 0.12);
			}
			const spring = this.springs[key];
			spring.target = to;
			spring.step(dt);
		}
		const value = (key: keyof Face) => this.springs[key].value;
		this.gazeX.step(dt);
		this.gazeY.step(dt);
		this.eye.uGaze.value.set(this.gazeX.value, this.gazeY.value);
		this.eye.uPupil.value = value('pupil');
		this.eye.uDizzy.value = Math.max(0, Math.min(1, value('dizzy')));
		this.eye.uArc.value = Math.max(-1, Math.min(1, value('arc')));
		this.eye.uTime.value = this.time;
		const droop = Math.max(0, -this.gazeY.value - 0.35) * 0.2;
		this.lids[0].value = Math.min(1, Math.max(value('lidL') + droop, shut));
		this.lids[1].value = Math.min(1, Math.max(value('lidR') + droop, shut));
		this.mouth.uMouth.value.set(
			Math.max(0.03, value('wide') - chatter * 0.03),
			value('smile'),
			Math.max(0, value('open')),
			Math.max(0, Math.min(1, value('grit'))),
		);
		this.mouth.uMouthMore.value.set(Math.max(0, value('wave')), 0, 0, 0);
		const lift = value('browUp') + Math.max(0, this.gazeY.value) * 0.035 - shut * 0.02;
		this.brows.forEach((brow, i) => {
			const side = i === 0 ? -1 : 1;
			const uneven = this.face === 'curious' && side === -1 ? 0.06 : 0;
			brow.position.set(side * BROW.x, BROW.y + lift + uneven, BROW.z - lift * 0.35);
			brow.rotation.z = -side * value('browTilt');
			brow.rotation.x = -0.12;
		});
		this.phonesOn.step(dt);
		const on = Math.max(0, this.phonesOn.value);
		this.phones.visible = on > 0.02;
		this.gear.position.y = (1 - on) * 1.1;
		this.gear.scale.setScalar(
			Math.max(0.001, 0.4 + 0.6 * on) *
			(on > 0.05 ? 1 : on * 20) *
			(1 + this.swell.step(dt) * 0.08),
		);
		const ears = this.lynxOn.step(dt);
		this.lynxEars.visible = ears > 0.02;
		this.lynxEars.scale.set(1, Math.max(0.01, ears), 1);
		this.lynxEars.position.y = (1 - ears) * 1.3;
		const scarf = calm ? this.dressed.target : this.dressed.step(dt);
		this.neckerchief.visible = scarf > 0.02;
		this.neckerchief.scale.setScalar(Math.max(0.01, scarf));
		this.neckerchief.rotation.z = this.swayX.value * -0.5 + (1 - Math.min(1, scarf)) * 1.2;
		this.swayX.step(dt);
		this.swayY.step(dt);
		this.sway.value.set(this.swayX.value, this.swayY.value * 0.7, 0);
	}
}
