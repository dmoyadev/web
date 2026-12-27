import * as THREE from 'three';

export interface EyeLook {
	/** Shared by both eyes. */
	uGaze: { value: THREE.Vector2 };
	uPupil: { value: number };
	uDizzy: { value: number };
	uTime: { value: number };
	/** How much they shine on their own, for when the lights go out. */
	uGlow: { value: number };
}

export const makeLook = (): EyeLook => ({ uGaze: { value: new THREE.Vector2() }, uPupil: { value: 1 }, uDizzy: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 0 } });

export interface EyeOptions {
	side: -1 | 1;
	look: EyeLook;
	lid: { value: number };
	/** Colour of the eyelid. */
	skin: string;
	/** Cats: coloured iris and a slit for a pupil. */
	iris?: string;
}

const ball = new THREE.SphereGeometry(1, 44, 36);

/** One eye: white, iris, pupil, shine, eyelid and lashes, all painted by the shader on a single ball. */
export function makeEye({ side, look, lid, skin, iris }: EyeOptions) {
	const material = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, look, {
			uLid: lid,
			uSkin: { value: new THREE.Color(skin) },
			uSide: { value: side },
			uIris: { value: new THREE.Color(iris ?? '#000000') },
			uCat: { value: iris ? 1 : 0 },
		});
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vBall;\nuniform float uLid;')
			.replace('#include <begin_vertex>', /* glsl */`
				#include <begin_vertex>
				vBall = position;
				float lidEdge = mix(1.02, -0.62, uLid) - 0.12 * position.x * position.x;
				transformed *= 1.0 + 0.075 * smoothstep(lidEdge - 0.02, lidEdge + 0.06, position.y);
			`);
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', /* glsl */`
				#include <common>
				varying vec3 vBall;
				uniform vec2 uGaze;
				uniform float uPupil, uDizzy, uTime, uLid, uSide, uCat, uGlow;
				uniform vec3 uSkin, uIris;
				float lidMask;
				vec3 eyeColor;
			`)
			.replace('#include <color_fragment>', /* glsl */`
				#include <color_fragment>
				{
					vec2 e = vBall.xy;
					float aa = fwidth(e.y) * 1.2 + 0.004;
					vec3 white = vec3(0.93, 0.905, 0.875) * mix(1.0, 0.72, smoothstep(0.35, 1.0, length(e)));
					vec2 g = uGaze * vec2(0.36, 0.34) * mix(1.0, 0.62, uCat);
					vec2 p = (e - g) / (vec2(0.56, 0.585) * uPupil);
					float r = length(p);
					vec3 iris = mix(vec3(0.006, 0.004, 0.004), vec3(0.075, 0.032, 0.016), smoothstep(0.62, 1.0, r));
					vec3 c = mix(iris, white, smoothstep(1.0 - aa * 1.8, 1.0 + aa * 1.8, r));
					if (uCat > 0.5) {
						float slit = length((e - g) / vec2(0.2 * uPupil, 0.68));
						c = uIris * mix(1.0, 0.45, smoothstep(0.55, 1.0, length(e - g * 0.4)));
						c = mix(vec3(0.004), c, smoothstep(1.0 - aa * 4.0, 1.0 + aa * 4.0, slit));
					}
					float shineSize = mix(uPupil, 1.1, uCat);
					float shine = 1.0 - smoothstep(0.9, 1.1, length((e - g - vec2(-0.17, 0.24) * shineSize) / (vec2(0.135, 0.15) * shineSize)));
					shine = max(shine, 0.6 * (1.0 - smoothstep(0.8, 1.2, length((e - g - vec2(0.17, -0.22) * shineSize) / (0.065 * shineSize)))));
					c = mix(c, vec3(1.0), shine);
					if (uDizzy > 0.01) {
						float a = atan(e.y, e.x) * uSide;
						float turns = fract(length(e) * 2.6 - a / 6.2831853 - uTime * 0.9);
						float line = smoothstep(0.24, 0.3, abs(turns - 0.5));
						c = mix(c, mix(white, vec3(0.01), line), uDizzy);
					}
					float lidEdge = mix(1.02, -0.62, uLid) - 0.12 * e.x * e.x;
					lidMask = smoothstep(lidEdge - aa, lidEdge + aa, e.y);
					float lash = smoothstep(lidEdge - 0.12 - aa, lidEdge - 0.12 + aa, e.y) * (1.0 - lidMask);
					eyeColor = c;
					c *= mix(1.0, 0.45, smoothstep(lidEdge - 0.5, lidEdge, e.y));
					c = mix(c, vec3(0.018, 0.009, 0.008), lash);
					c = mix(c, uSkin * mix(0.78, 1.0, smoothstep(lidEdge, lidEdge + 0.5, e.y)), lidMask);
					diffuseColor.rgb = c;
				}
			`)
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += eyeColor * uGlow * (1.0 - lidMask);')
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.55, lidMask);')
			.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - lidMask;');
	};
	return new THREE.Mesh(ball, material);
}
