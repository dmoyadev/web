import * as THREE from 'three';

export interface EyeLook {
	/** Shared by both eyes. */
	uGaze: { value: THREE.Vector2 };
	uPupil: { value: number };
	uDizzy: { value: number };
	uTime: { value: number };
	/** How much they shine on their own, for when the lights go out. */
	uGlow: { value: number };
	/** How the closed eye curves: 1 asleep, like a U, and -1 laughing, the other way round. */
	uArc: { value: number };
}

export const makeLook = (): EyeLook => ({ uGaze: { value: new THREE.Vector2() }, uPupil: { value: 1 }, uDizzy: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 0 }, uArc: { value: 1 } });

export interface EyeOptions {
	side: -1 | 1;
	look: EyeLook;
	lid: { value: number };
	/** Colour of the eyelid. */
	skin: string;
	/** Colour of the line that closes it. A dark one cannot be seen on a dark lid. */
	line?: string;
	/** Dark and light side of the iris. */
	iris: readonly [string, string];
	/** Cats: no white and a slit for a pupil. */
	cat?: boolean;
	/** A dark line all around, as if they had their eyes done. */
	liner?: boolean;
}

const ball = new THREE.SphereGeometry(1, 40, 32);

/** One eye: white, iris, pupil, shine, eyelid and lashes, all painted by the shader on a single ball. */
export function makeEye({ side, look, lid, skin, line = '#271a18', iris, cat = false, liner = false }: EyeOptions) {
	const material = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.08 });
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, look, {
			uLid: lid,
			uSkin: { value: new THREE.Color(skin) },
			uLine: { value: new THREE.Color(line) },
			uSide: { value: side },
			uIrisA: { value: new THREE.Color(iris[0]) },
			uIrisB: { value: new THREE.Color(iris[1]) },
			uCat: { value: cat ? 1 : 0 },
			uLiner: { value: liner ? 1 : 0 },
		});
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vBall;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall = position;');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', /* glsl */`
				#include <common>
				varying vec3 vBall;
				uniform vec2 uGaze;
				uniform float uPupil, uDizzy, uTime, uLid, uSide, uCat, uGlow, uArc, uLiner;
				uniform vec3 uSkin, uLine, uIrisA, uIrisB;
				float lidMask;
				vec3 eyeColor;
			`)
			.replace('#include <color_fragment>', /* glsl */`
				#include <color_fragment>
				{
					vec2 e = vBall.xy;
					float aa = fwidth(e.y) * 1.1 + 0.004;
					float rim = length(e);
					vec3 white = vec3(0.96, 0.945, 0.925) * mix(0.8, 1.0, smoothstep(1.0, 0.2, e.y));
					vec2 g = uGaze * vec2(0.24, 0.2);
					vec2 p = (e - g) / (0.735 * mix(uPupil, 1.0, uCat));
					float r = length(p);
					/* Darker at the top and lit from below, as if there were a window in front */
					vec3 colour = mix(uIrisB, uIrisA, smoothstep(-0.75, 0.55, p.y));
					colour *= mix(1.0, 0.35, smoothstep(0.8, 0.98, r));
					float hole = 1.0 - smoothstep(0.5 - aa * 1.6, 0.5 + aa * 1.6, r);
					if (uCat > 0.5) {
						colour = mix(uIrisB, uIrisA, smoothstep(-0.7, 0.8, e.y));
						hole = 1.0 - smoothstep(1.0 - aa * 4.0, 1.0 + aa * 4.0, length((e - g) / vec2(0.2 * uPupil, 0.66)));
						r = 0.0;
					}
					vec3 c = mix(colour, vec3(0.006, 0.004, 0.005), hole);
					c = mix(c, white, smoothstep(1.0 - aa * 1.6, 1.0 + aa * 1.6, r));
					vec2 q = e - g;
					float shine = 1.0 - smoothstep(0.88, 1.12, length((q - vec2(-0.21, 0.3)) / vec2(0.2, 0.19)));
					shine = max(shine, 0.85 * (1.0 - smoothstep(0.82, 1.18, length((q - vec2(0.24, -0.27)) / 0.095))));
					c = mix(c, vec3(1.0), shine);
					if (uDizzy > 0.01) {
						float a = atan(e.y, e.x) * uSide;
						float turns = fract(rim * 2.4 - a / 6.2831853 - uTime * 0.9);
						float line = smoothstep(0.24, 0.3, abs(turns - 0.5));
						c = mix(c, mix(white, vec3(0.01), line), uDizzy);
					}
					/* A thick line on top, like the ones drawn with a marker */
					vec3 ink = vec3(0.02, 0.009, 0.008);
					float outline = smoothstep(0.865 - aa, 0.865 + aa, rim) * smoothstep(-0.05, 0.4, e.y);
					outline = max(outline * (1.0 - uCat * 0.4), uLiner * smoothstep(0.83 - aa, 0.83 + aa, rim + 0.05 * e.y));
					c = mix(c, ink, outline);
					float bend = mix(-0.1, mix(-0.42, 0.42, uArc * 0.5 + 0.5), smoothstep(0.45, 1.0, uLid));
					float edge = mix(1.14, -0.36, uLid) + bend * e.x * e.x;
					float shut = smoothstep(0.8, 0.98, uLid);
					lidMask = max(smoothstep(edge - aa, edge + aa, e.y), shut);
					lidMask *= smoothstep(0.0, 0.03, uLid);
					float lash = smoothstep(edge - 0.17 - aa, edge - 0.17 + aa, e.y) * (1.0 - smoothstep(edge - aa, edge + aa, e.y)) * smoothstep(0.02, 0.08, uLid);
					lash *= mix(1.0, 1.0 - smoothstep(0.8, 0.88, rim), shut);
					eyeColor = c;
					c *= mix(1.0, 0.62, smoothstep(edge - 0.45, edge, e.y) * smoothstep(0.0, 0.1, uLid));
					c = mix(c, uSkin, lidMask);
					c = mix(c, uLine, lash);
					diffuseColor.rgb = c;
				}
			`)
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += eyeColor * uGlow * (1.0 - lidMask) + diffuseColor.rgb * 0.14 * (1.0 - uGlow);')
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, lidMask);')
			.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - lidMask;');
	};
	return new THREE.Mesh(ball, material);
}
