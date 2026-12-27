import * as THREE from 'three';
import { HAIRLINE_GLSL, type HeadMeshes } from './models/head';
import type { MeshData } from './mesher';
import { Spring } from '../motion/spring';
import { makeEye, makeLook } from './eye';

/** What the face can do. Every value travels on its own spring, so expressions melt into each other. */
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
	/** Pupil size. */
	pupil: number;
	dizzy: number;
}

const base: Face = { lidL: 0.12, lidR: 0.12, browUp: 0, browTilt: 0.05, wide: 0.25, smile: 0.075, open: 0, grit: 0, wave: 0, pupil: 1, dizzy: 0 };

export const faces = {
	calm: base,
	happy: { ...base, lidL: 0.06, lidR: 0.06, browUp: 0.05, browTilt: 0.1, wide: 0.31, smile: 0.11, open: 0.17 },
	curious: { ...base, lidL: 0, lidR: 0.1, browUp: 0.07, wide: 0.17, smile: 0.03, open: 0.02 },
	surprised: { ...base, lidL: -0.05, lidR: -0.05, browUp: 0.13, browTilt: 0.12, wide: 0.115, smile: 0, open: 0.17, pupil: 0.72 },
	pulled: { ...base, lidL: 0.16, lidR: 0.16, browUp: 0.02, browTilt: 0.3, wide: 0.3, smile: -0.01, open: 0.105, grit: 1, pupil: 0.8 },
	flying: { ...base, lidL: -0.05, lidR: -0.05, browUp: 0.16, browTilt: 0.2, wide: 0.26, smile: 0.05, open: 0.3, pupil: 0.65 },
	dizzy: { ...base, lidL: 0.1, lidR: 0.1, browUp: 0.04, browTilt: 0.25, wide: 0.22, smile: 0, open: 0.02, wave: 1, dizzy: 1 },
	asleep: { ...base, lidL: 1, lidR: 1, browUp: -0.03, browTilt: 0.05, wide: 0.075, smile: 0, open: 0.05 },
	wink: { ...base, lidR: 1, browUp: 0.04, wide: 0.29, smile: 0.12, open: 0.05 },
	smug: { ...base, lidL: 0.38, lidR: 0.38, browUp: 0.03, wide: 0.27, smile: 0.1 },
} satisfies Record<string, Face>;

export type FaceName = keyof typeof faces;

export function toGeometry(m: MeshData) {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
	g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
	g.setAttribute('color', new THREE.BufferAttribute(m.color, 3));
	g.setIndex(new THREE.BufferAttribute(m.index, 1));
	return g;
}

const SKIN_COLOR = '#eeae8b';
const EYE = { x: 0.355, y: 0.12, z: 0.82, rx: 0.178, ry: 0.225, rz: 0.115, turn: 0.3 } as const;
const BROW = { x: 0.37, y: 0.485, z: 0.9 } as const;

export class Mascot {
	readonly group = new THREE.Group();
	readonly head = new THREE.Group();
	readonly phones = new THREE.Group();
	/** Loose groups, for taking him apart. */
	readonly parts = { hair: new THREE.Group(), brows: new THREE.Group(), eyes: new THREE.Group() };
	private readonly gear = new THREE.Group();
	private readonly brows: THREE.Mesh[] = [];
	private readonly springs: Record<keyof Face, Spring>;
	private readonly eye = makeLook();
	private readonly lids: [{ value: number }, { value: number }] = [{ value: 0 }, { value: 0 }];
	private readonly mouth = {
		uMouth: { value: new THREE.Vector4() },
		uMouthMore: { value: new THREE.Vector4() },
	};
	private readonly sway = { value: new THREE.Vector3() };
	readonly gazeX = new Spring(0, { stiffness: 220, damping: 22 });
	readonly gazeY = new Spring(0, { stiffness: 220, damping: 22 });
	private readonly phonesOn = new Spring(1, { stiffness: 260, damping: 13 });
	private readonly swayX = new Spring(0, { stiffness: 190, damping: 9 });
	private readonly swayY = new Spring(0, { stiffness: 230, damping: 9 });
	private face: FaceName = 'calm';
	private blinkAt = 1.5;
	private blink = 0;
	private talk = 0;
	private time = 0;
	readonly solid: THREE.Mesh[] = [];

	private readonly swaps: { mesh: THREE.Mesh; full: THREE.BufferGeometry; light: THREE.BufferGeometry }[] = [];
	private readonly lynxEars = new THREE.Group();
	private readonly lynxOn = new Spring(0, { stiffness: 210, damping: 9 });
	private isLight = false;

	constructor(meshes: HeadMeshes, light?: HeadMeshes) {
		this.springs = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, new Spring(v, { stiffness: 320, damping: 20 })])) as Record<keyof Face, Spring>;

		const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9b7a') });
		skin.onBeforeCompile = (shader) => {
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\n${HAIRLINE_GLSL}`)
				.replace('#include <color_fragment>', /* glsl */`
					float ao = max(vColor.r, max(vColor.g, vColor.b)) / 0.86;
					#include <color_fragment>
					{
						float edge = vLocal.y - hairline(vLocal);
						float soft = mix(0.012, 0.2, smoothstep(0.1, -0.5, vLocal.z)) + 0.1 * smoothstep(0.2, -0.2, vLocal.y);
						float hair = smoothstep(-soft * 0.2, soft, edge) * step(abs(vLocal.x), 1.02);
						diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.023, 0.0125, 0.0105) * min(ao, 1.0), hair * 0.97);
					}
				`);
		};
		const face = this.add(meshes.skin, skin);

		const hair = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.44, clearcoat: 0.35, clearcoatRoughness: 0.42 });
		hair.onBeforeCompile = (shader) => {
			shader.uniforms.uSway = this.sway;
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nuniform vec3 uSway;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat loose = smoothstep(0.75, 1.7, position.y);\ntransformed += uSway * loose * loose;');
		};
		const quiff = this.add(meshes.hair, hair);
		this.parts.hair.add(quiff);
		this.head.add(this.parts.hair, this.parts.brows, this.parts.eyes);

		const plastic = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 });
		const phones = new THREE.Mesh(toGeometry(meshes.headphones), plastic);
		this.gear.add(phones);
		this.phones.add(this.gear);
		this.head.add(this.phones);
		this.solid.push(phones);
		const ears = new THREE.Mesh(toGeometry(meshes.ears), plastic);
		this.lynxEars.add(ears);
		this.lynxEars.visible = false;
		this.gear.add(this.lynxEars);
		this.solid.push(ears);
		if (light) {
			for (const [mesh, data] of [[face, light.skin], [quiff, light.hair], [phones, light.headphones], [ears, light.ears]] as const) {
				this.swaps.push({ mesh, full: mesh.geometry, light: toGeometry(data) });
			}
		}

		const browGeometry = toGeometry(meshes.brow);
		for (const side of [-1, 1] as const) {
			const brow = new THREE.Mesh(browGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
			brow.scale.x = side;
			this.brows.push(brow);
			this.parts.brows.add(brow);
			this.solid.push(brow);
			this.parts.eyes.add(this.makeEye(side));
		}
		this.head.add(this.makeMouth(meshes.mouth));
		this.group.add(this.head);
	}

	private add(data: MeshData, material: THREE.Material) {
		const m = new THREE.Mesh(toGeometry(data), material);
		this.head.add(m);
		this.solid.push(m);
		return m;
	}

	private makeEye(side: -1 | 1) {
		const eye = makeEye({ side, look: this.eye, lid: this.lids[side === -1 ? 0 : 1], skin: SKIN_COLOR });
		eye.scale.set(EYE.rx, EYE.ry, EYE.rz);
		eye.position.set(side * EYE.x, EYE.y, EYE.z);
		eye.rotation.y = side * EYE.turn;
		return eye;
	}

	private makeMouth(patch: HeadMeshes['mouth']) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(patch.position, 3));
		g.setAttribute('normal', new THREE.BufferAttribute(patch.normal, 3));
		g.setIndex(new THREE.BufferAttribute(patch.index, 1));
		const material = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.mouth, { uTime: this.eye.uTime });
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec2 vMouth;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMouth = position.xy;');
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', /* glsl */`
					#include <common>
					varying vec2 vMouth;
					uniform vec4 uMouth; /* half width, smile, open, grit */
					uniform vec4 uMouthMore; /* wave */
					uniform float uTime;
				`)
				.replace('#include <color_fragment>', /* glsl */`
					#include <color_fragment>
					{
						vec2 m = vMouth - vec2(0.0, -0.485);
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
						float line = 0.0165;
						d = abs(n) < 1.0 ? d : length(end);
						float aa = fwidth(m.y) * 0.9 + 0.001;
						float ink = 1.0 - smoothstep(line - aa, line + aa, d);
						float hole = 1.0 - smoothstep(-aa, aa, d + line * 0.35);
						vec3 lips = vec3(0.105, 0.022, 0.02);
						vec3 dark = vec3(0.055, 0.008, 0.014);
						vec3 tongue = vec3(0.72, 0.13, 0.15);
						float t = 1.0 - smoothstep(0.92, 1.08, length((m - vec2(0.0, down - 0.01)) / vec2(w * 0.62, max(uMouth.z * 0.5, 0.001))));
						vec3 c = mix(dark, tongue, t * step(0.06, uMouth.z) * (1.0 - uMouth.w));
						float teethDepth = mix(0.05, 1.0, uMouth.w);
						float teeth = smoothstep(up - teethDepth - aa, up - teethDepth + aa, m.y) * smoothstep(0.05, 0.09, uMouth.z);
						vec3 tooth = vec3(0.9, 0.87, 0.82);
						float gaps = smoothstep(0.42, 0.5, abs(fract(m.x / 0.085 + 0.5) - 0.5)) + smoothstep(0.012, 0.004, abs(m.y - (up + down) * 0.5));
						tooth *= 1.0 - 0.55 * clamp(gaps, 0.0, 1.0) * uMouth.w;
						c = mix(c, tooth, teeth);
						c = mix(lips, c, hole * step(0.02, uMouth.z));
						diffuseColor = vec4(c, ink);
						if (ink < 0.003) discard;
					}
				`);
		};
		const m = new THREE.Mesh(g, material);
		m.renderOrder = 2;
		return m;
	}

	set(face: FaceName) {
		this.face = face;
	}

	get current() {
		return this.face;
	}

	/** Eyes that shine in the dark. */
	glow(amount: number) {
		this.eye.uGlow.value = amount * 0.8;
	}

	/** Where he looks, from -1 to 1 on each axis. */
	look(x: number, y: number) {
		this.gazeX.target = Math.max(-1, Math.min(1, x));
		this.gazeY.target = Math.max(-1, Math.min(1, y));
	}

	/** Moves the mouth for a while, as if he were talking. */
	speak(seconds: number) {
		this.talk = Math.max(this.talk, seconds);
	}

	wear(headphones: boolean) {
		this.phonesOn.target = headphones ? 1 : 0;
	}

	/** Fewer triangles when nobody can tell. */
	detail(light: boolean) {
		if (light !== this.isLight) {
			this.isLight = light;
			for (const s of this.swaps) {
				s.mesh.geometry = light ? s.light : s.full;
			}
		}
	}

	/** Ears with tufts on the headphones. Only for whoever looks properly. */
	lynx(on: boolean) {
		this.lynxOn.target = on ? 1 : 0;
	}

	/** Shakes the quiff: x and y are how hard the head has just moved. */
	jolt(x: number, y: number) {
		this.swayX.velocity -= x;
		this.swayY.velocity -= y;
	}

	update(dt: number, calm = false) {
		this.time += dt;
		const f = faces[this.face];
		this.blinkAt -= dt;
		if (this.blinkAt < 0) {
			this.blink = 1;
			this.blinkAt = Math.random() < 0.2 ? 0.22 : 2.2 + Math.random() * 3.4;
		}
		this.blink = Math.max(0, this.blink - dt * 7.5);
		const shut = calm ? 0 : Math.sin(Math.min(1, this.blink) * Math.PI);
		this.talk = Math.max(0, this.talk - dt);
		const chatter = this.talk > 0 ? (0.5 + 0.5 * Math.sin(this.time * 21)) * (0.6 + 0.4 * Math.sin(this.time * 7.3)) : 0;
		for (const key of Object.keys(this.springs) as (keyof Face)[]) {
			let to = f[key];
			if (key === 'open' && chatter) {
				to = Math.max(to, 0.02 + chatter * 0.12);
			}
			const s = this.springs[key];
			s.target = to;
			s.step(dt);
		}
		const v = (k: keyof Face) => this.springs[k].value;
		this.gazeX.step(dt);
		this.gazeY.step(dt);
		this.eye.uGaze.value.set(this.gazeX.value, this.gazeY.value);
		this.eye.uPupil.value = v('pupil');
		this.eye.uDizzy.value = Math.max(0, Math.min(1, v('dizzy')));
		this.eye.uTime.value = this.time;
		const droop = Math.max(0, -this.gazeY.value) * 0.16;
		this.lids[0].value = Math.min(1, Math.max(v('lidL') + droop, shut));
		this.lids[1].value = Math.min(1, Math.max(v('lidR') + droop, shut));
		this.mouth.uMouth.value.set(Math.max(0.03, v('wide') - chatter * 0.03), v('smile'), Math.max(0, v('open')), Math.max(0, Math.min(1, v('grit'))));
		this.mouth.uMouthMore.value.set(Math.max(0, v('wave')), 0, 0, 0);
		const lift = v('browUp') + Math.max(0, this.gazeY.value) * 0.035 - shut * 0.02;
		this.brows.forEach((brow, i) => {
			const side = i === 0 ? -1 : 1;
			const uneven = this.face === 'curious' && side === -1 ? 0.06 : 0;
			brow.position.set(side * BROW.x, BROW.y + lift + uneven, BROW.z - lift * 0.35);
			brow.rotation.z = -side * v('browTilt');
			brow.rotation.x = -0.12;
		});
		this.phonesOn.step(dt);
		const on = Math.max(0, this.phonesOn.value);
		this.phones.visible = on > 0.02;
		this.gear.position.y = (1 - on) * 1.1;
		this.gear.scale.setScalar(Math.max(0.001, 0.4 + 0.6 * on) * (on > 0.05 ? 1 : on * 20));
		const l = this.lynxOn.step(dt);
		this.lynxEars.visible = l > 0.02;
		this.lynxEars.scale.set(1, Math.max(0.01, l), 1);
		this.lynxEars.position.y = (1 - l) * 1.3;
		this.swayX.step(dt);
		this.swayY.step(dt);
		this.sway.value.set(this.swayX.value, this.swayY.value * 0.7, 0);
	}
}
