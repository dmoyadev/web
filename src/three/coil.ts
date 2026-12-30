import * as THREE from 'three';

/**
 * A spring bent along any curve. It's a tube around a centreline, done in the vertex shader: JS
 * only moves a few points and says how far each part has slid along the wire.
 * The wire keeps its length, so it gets thinner when it's pulled and fatter when it's squashed.
 */
export const POINTS = 16;
export const SLIDES = 24;

export interface CoilOptions {
	turns: number;
	/** Of the coil and of the wire, in world units. */
	radius: number;
	wire: number;
	color: THREE.ColorRepresentation;
	segments?: number;
	sides?: number;
}

export interface CoilUniforms {
	[name: string]: THREE.IUniform;
	uPoints: { value: THREE.Vector3[] };
	uSlide: { value: Float32Array };
	uRadius: { value: number };
	uWire: { value: number };
	uTurns: { value: number };
	uPhase: { value: number };
	uShade: { value: number };
	uTaper: { value: number };
}

const PARS = /* glsl */ `
	attribute vec3 coil; /* along the wire 0..1, angle around it, cap scale */
	uniform vec3 uPoints[${POINTS}];
	uniform float uSlide[${SLIDES}];
	uniform float uRadius, uWire, uTurns, uPhase, uTaper;
	varying float vBack;
	varying float vAlong;

	vec3 coilPosition;
	vec3 coilNormal;

	float slideAt(float t) {
		float f = clamp(t, 0.0, 1.0) * float(${SLIDES - 1});
		int i = int(min(floor(f), float(${SLIDES - 2})));
		float k = f - float(i);
		k = k * k * (3.0 - 2.0 * k);
		return mix(uSlide[i], uSlide[i + 1], k);
	}

	/* Catmull-Rom through the points: centre and direction */
	void centreAt(float s, out vec3 c, out vec3 d) {
		float f = s * float(${POINTS - 1});
		int i = int(clamp(floor(f), 0.0, float(${POINTS - 2})));
		float t = f - float(i);
		vec3 p1 = uPoints[i];
		vec3 p2 = uPoints[i + 1];
		vec3 p0 = i > 0 ? uPoints[i - 1] : 2.0 * p1 - p2;
		vec3 p3 = i < ${POINTS - 2} ? uPoints[i + 2] : 2.0 * p2 - p1;
		vec3 a = 2.0 * p1;
		vec3 b = p2 - p0;
		vec3 e = 2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3;
		vec3 g = -p0 + 3.0 * p1 - 3.0 * p2 + p3;
		c = 0.5 * (a + b * t + e * t * t + g * t * t * t);
		d = 0.5 * (b + 2.0 * e * t + 3.0 * g * t * t) * float(${POINTS - 1});
	}

	void coilVertex() {
		float t = coil.x;
		float s = t + slideAt(t);
		/* Flames end in a point */
		float thin = uTaper > 0.0 ? pow(max(1.0 - s, 0.0), uTaper) : 1.0;
		float R = uRadius * (uTaper > 0.0 ? thin * (0.55 + 2.3 * s * thin) + 0.03 : 1.0);
		float wire = uWire * (uTaper > 0.0 ? 0.42 + 0.58 * thin : 1.0);
		vec3 c, d;
		centreAt(s, c, d);
		float speed = max(length(d), 1e-4);
		vec3 T = d / speed;
		vec3 N = normalize(cross(vec3(0.0, 0.0, 1.0), T) + vec3(1e-5, 0.0, 0.0));
		vec3 B = cross(T, N);
		float turn = 6.2831853 * uTurns;
		float a = turn * t + uPhase;
		vec3 radial = cos(a) * N + sin(a) * B;
		vec3 around = -sin(a) * N + cos(a) * B;
		vec3 centre = c + radial * R;
		vec3 W = normalize(d + around * R * turn);
		vec3 side = cross(W, radial);
		vec3 n = cos(coil.y) * radial + sin(coil.y) * side;
		float cap = coil.z;
		vec3 endDir = W * (t < 0.5 ? -1.0 : 1.0);
		float round = sqrt(max(0.0, 1.0 - cap * cap));
		coilPosition = centre + n * wire * cap + endDir * wire * round;
		coilNormal = normalize(n * cap + endDir * round);
		vBack = dot(radial, vec3(0.0, 0.0, 1.0));
		vAlong = t;
	}
`;

const drawer = new Map<string, THREE.BufferGeometry>();

/** (along, around, cap) grid, shared by all the coils with the same resolution. */
function wireGeometry(segments: number, sides: number) {
	const key = `${segments}/${sides}`;
	const kept = drawer.get(key);
	if (kept) {
		return kept;
	}
	const caps = [0, 0.38, 0.71, 0.92];
	const rings: [number, number][] = [
		...caps.map((cap) => [0, cap] as [number, number]),
		...Array.from({ length: segments + 1 }, (_, i) => [i / segments, 1] as [number, number]),
		...caps.toReversed().map((cap) => [1, cap] as [number, number]),
	];
	const coil = new Float32Array(rings.length * (sides + 1) * 3);
	let slot = 0;
	for (const [along, cap] of rings) {
		for (let j = 0; j <= sides; j++) {
			coil[slot++] = along;
			coil[slot++] = (j / sides) * Math.PI * 2;
			coil[slot++] = cap;
		}
	}
	const index = new Uint32Array((rings.length - 1) * sides * 6);
	let at = 0;
	for (let i = 0; i < rings.length - 1; i++) {
		for (let j = 0; j < sides; j++) {
			const here = i * (sides + 1) + j;
			const next = here + sides + 1;
			index.set([here, here + 1, next, next, here + 1, next + 1], at);
			at += 6;
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('coil', new THREE.BufferAttribute(coil, 3));
	/*
	 * The shader ignores these two, but three.js counts vertices with one and drops smooth shading
	 * without the other
	 */
	const same = new THREE.BufferAttribute(coil, 3);
	geometry.setAttribute('position', same);
	geometry.setAttribute('normal', same);
	geometry.setIndex(new THREE.BufferAttribute(index, 1));
	drawer.set(key, geometry);
	return geometry;
}

export class Coil {
	readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
	readonly uniforms: CoilUniforms;
	readonly points: THREE.Vector3[];
	readonly slide: Float32Array;

	constructor(readonly options: CoilOptions) {
		const {
			turns,
			radius,
			wire,
			color,
			segments = 24,
			sides = 10,
		} = options;
		this.points = Array.from({ length: POINTS }, () => new THREE.Vector3());
		this.slide = new Float32Array(SLIDES);
		this.uniforms = {
			uPoints: { value: this.points },
			uSlide: { value: this.slide },
			uRadius: { value: radius },
			uWire: { value: wire },
			uTurns: { value: turns },
			uPhase: { value: 0 },
			uShade: { value: 0.62 },
			uTaper: { value: 0 },
		};
		const material = new THREE.MeshPhysicalMaterial({
			color,
			roughness: 0.3,
			clearcoat: 0.6,
			clearcoatRoughness: 0.22,
		});
		material.emissive = new THREE.Color(color);
		material.emissiveIntensity = 0.3;
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', `#include <common>\n${PARS}`)
				.replace('#include <beginnormal_vertex>', 'coilVertex();\nvec3 objectNormal = coilNormal;')
				.replace('#include <begin_vertex>', 'vec3 transformed = coilPosition;');
			/* Shades the back of each turn. Cheap, and the letters are easier to read */
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					'#include <common>\nuniform float uShade;\nvarying float vBack;\nvarying float vAlong;',
				)
				.replace(
					'#include <color_fragment>',
					'#include <color_fragment>\nfloat shade = mix(1.0 - uShade, 1.0, smoothstep(-0.9, 0.35, vBack));\ndiffuseColor.rgb *= shade;',
				)
				.replace(
					'#include <emissivemap_fragment>',
					'#include <emissivemap_fragment>\ntotalEmissiveRadiance *= shade;',
				)
				.replace(
					'#include <opaque_fragment>',
					'outgoingLight *= mix(shade, 1.0, 0.35);\n#include <opaque_fragment>',
				);
		};
		this.mesh = new THREE.Mesh(wireGeometry(Math.round(turns * segments), sides), material);
		this.mesh.frustumCulled = false;
	}

	/** Makes it end in a point. */
	taper(power: number) {
		this.uniforms.uTaper.value = power;
	}

	dispose() {
		this.mesh.material.dispose();
	}
}

/** Resamples a path into evenly spaced points. */
export function resample(path: THREE.Vector3[], count = POINTS): THREE.Vector3[] {
	const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
	curve.arcLengthDivisions = 400;
	return curve.getSpacedPoints(count - 1);
}

const dense = Array.from({ length: 49 }, () => new THREE.Vector3());
const lengths = new Float32Array(dense.length);

/** Along a cubic Bézier, evenly spaced. Runs on every frame, so it doesn't allocate. */
export function bend(
	points: THREE.Vector3[],
	start: THREE.Vector3,
	startHandle: THREE.Vector3,
	endHandle: THREE.Vector3,
	end: THREE.Vector3,
) {
	const last = dense.length - 1;
	for (let i = 0; i <= last; i++) {
		const along = i / last;
		const left = 1 - along;
		const w0 = left * left * left;
		const w1 = 3 * left * left * along;
		const w2 = 3 * left * along * along;
		const w3 = along * along * along;
		dense[i]!.set(
			start.x * w0 + startHandle.x * w1 + endHandle.x * w2 + end.x * w3,
			start.y * w0 + startHandle.y * w1 + endHandle.y * w2 + end.y * w3,
			start.z * w0 + startHandle.z * w1 + endHandle.z * w2 + end.z * w3,
		);
		lengths[i] = i
			? lengths[i - 1]! + dense[i]!.distanceTo(dense[i - 1]!)
			: 0;
	}
	const total = lengths[last]! || 1e-6;
	let piece = 0;
	for (let i = 0; i < points.length; i++) {
		const at = (total * i) / (points.length - 1);
		while (piece < last - 1 && lengths[piece + 1]! < at) {
			piece++;
		}
		const span = lengths[piece + 1]! - lengths[piece]! || 1e-6;
		points[i]!.lerpVectors(
			dense[piece]!,
			dense[piece + 1]!,
			Math.min(1, (at - lengths[piece]!) / span),
		);
	}
	return total;
}
