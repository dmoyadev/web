import * as THREE from 'three';
import type { Card, CardId } from '../data/cards';

/**
 * What is printed on a card, and how the light plays on it. The page writes the texts on top; everything that shines is
 * here: the stock, the frame, the metal around the window, the wallpaper behind the drawing and the foil.
 *
 * Units: a card is 100 wide and 140 tall, from its top left corner.
 */
export interface Rect { x: number; y: number; w: number; h: number }

/** The wallpaper of each window. */
const WALLS: Record<CardId, number> = { typescript: 0, vitest: 1, server: 2, nuxt: 3, vue: 4, dani: 5, css: 6, apps: 7, degree: 8, tongues: 9, scouts: 10, cats: 11, guest: 12 };

/** How much foil there is on the stock, on the frame, behind the drawing and all over the card. */
const FOIL = { common: [0, 0.12, 0.34, 0], uncommon: [0, 0.8, 0.36, 0], rare: [0.4, 0.45, 1, 0.14], legend: [0.75, 0.9, 0.7, 0.24] } as const;

const vertex = /* glsl */`
	varying vec2 vP;
	void main() {
		vP = vec2(uv.x * 100.0, (1.0 - uv.y) * 140.0);
		gl_Position = vec4(position.xy, 1.0, 1.0);
	}
`;

const fragment = /* glsl */`
	precision highp float;
	varying vec2 vP;
	uniform float uTime, uWall, uSeed, uPx, uHold, uGold, uSweep;
	uniform vec2 uTilt, uLight;
	uniform vec3 uTouch;
	uniform vec4 uWindow, uPanel, uFoil;
	uniform vec3 uTint, uDeep, uPale, uStock;

	float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
	mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
	float box(vec2 p, vec4 r, float k) {
		vec2 q = abs(p - r.xy - r.zw * 0.5) - r.zw * 0.5 + k;
		return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - k;
	}
	vec2 slope(vec2 p, vec4 r, float k) {
		vec2 e = vec2(0.15, 0.0);
		return normalize(vec2(box(p + e.xy, r, k) - box(p - e.xy, r, k), box(p + e.yx, r, k) - box(p - e.yx, r, k)) + 1e-5);
	}
	float inside(float d) { return smoothstep(uPx, -uPx, d); }
	float line(float d, float w) { return smoothstep(w + uPx, w - uPx, abs(d)); }
	vec3 rainbow(float t) { return 0.54 + 0.46 * cos(6.2831853 * (t + vec3(0.0, 0.34, 0.67))); }
	vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }

	/* The foil is stamped with little springs. x is the stamp, y a number for each one */
	vec2 springs(vec2 p, float size) {
		vec2 q = p / size;
		q.x += 0.5 * mod(floor(q.y), 2.0);
		vec2 id = floor(q);
		float h = hash(id + uSeed);
		vec2 f = turn(h * 6.2831853) * (fract(q) - 0.5);
		float wave = 0.15 * sin(f.y * 27.0);
		float d = abs(f.x - wave) / sqrt(1.0 + pow(4.05 * cos(f.y * 27.0), 2.0));
		return vec2(smoothstep(0.05, 0.02, d) * smoothstep(0.4, 0.36, abs(f.y)), h);
	}

	/* Light on foil: bands of colour that slide when the card moves, fine lines, and stamps that catch it one by one */
	vec3 foil(vec2 p, float size) {
		vec2 s = springs(p, size);
		float where = dot(p, vec2(0.0118, 0.0074)) + uTilt.x * 0.8 - uTilt.y * 0.55;
		float bend = where + 0.05 * sin(p.y * 0.07 + p.x * 0.03 + uTilt.y * 2.0);
		float sheen = 0.5 + 0.5 * sin(6.2831853 * (bend * 1.25 + 0.1));
		vec3 c = rainbow(bend * 1.5) * (0.16 + 0.95 * sheen * sheen);
		c *= 0.86 + 0.14 * sin(p.y * 3.6 + p.x * 0.8);
		float glint = pow(0.5 + 0.5 * sin(6.2831853 * (s.y + uTilt.x * 2.1 + uTilt.y * 1.7 + uTime * 0.045)), 5.0);
		return c + s.x * rainbow(bend * 1.5 + s.y * 0.5 + 0.2) * (0.12 + 1.0 * glint);
	}

	float star(vec2 p, float r) { p = abs(p); return smoothstep(r, 0.0, p.x * p.y * 9.0 / r + length(p) * 0.75); }
	/* Dust that twinkles here and there */
	float dust(vec2 p, float size) {
		vec2 id = floor(p / size);
		float h = hash(id + 7.7 + uSeed);
		vec2 f = (fract(p / size) - 0.5 - 0.5 * (vec2(hash(id + 3.1), hash(id + 5.3)) - 0.5)) * size;
		return step(0.62, h) * star(f, size * 0.42 * (h - 0.35)) * pow(0.5 + 0.5 * sin(6.2831853 * (h * 9.0 + uTilt.x * 3.0 + uTilt.y * 2.3 + uTime * 0.12)), 8.0);
	}

	/* The wallpapers. q goes from -0.5 to 0.5 from top to bottom, and it slides a bit with the card, as if it were far away */
	vec3 wall(vec2 q, float wide) {
		vec3 a = mix(uTint, vec3(1.0), 0.42);
		vec3 b = uTint;
		vec3 c = mix(a, b, smoothstep(-0.1, 0.75, length(q * vec2(0.8, 1.0))));
		if (uWall < 0.5) {
			/* TypeScript: squared paper that folds away */
			float fold = 0.13;
			float z = q.y > fold ? 0.32 / (q.y - fold + 0.05) : 0.0;
			vec2 g = q.y > fold ? vec2(q.x * z * 1.5, z * 1.6 + uTime * 0.12) : q * 9.0;
			vec2 l = abs(fract(g) - 0.5) / fwidth(g);
			float on = 1.0 - min(min(l.x, l.y), 1.0);
			c = mix(uDeep, b, q.y > fold ? smoothstep(fold, 0.62, q.y) * 0.75 : smoothstep(-0.5, fold, q.y));
			c = mix(c, vec3(1.0), on * (q.y > fold ? 0.5 : 0.17));
		} else if (uWall < 1.5) {
			/* Vitest: dots of a test run */
			c = mix(vec3(0.055, 0.09, 0.075), vec3(0.09, 0.17, 0.13), smoothstep(0.6, -0.5, q.y));
			vec2 g = q * 11.0;
			vec2 id = floor(g);
			float h = hash(id + 2.0);
			float wave = fract(uTime * 0.11 - (id.x + id.y * 0.6) * 0.035);
			float d = length(fract(g) - 0.5);
			vec3 light = mix(vec3(0.36, 0.42, 0.4), vec3(0.28, 0.95, 0.42), smoothstep(0.02, 0.06, wave) * smoothstep(1.0, 0.94, wave));
			light = mix(light, vec3(1.0, 0.3, 0.32), step(0.965, h) * step(wave, 0.22));
			c = mix(c, light, smoothstep(0.24, 0.24 - fwidth(d) * 1.5, d) * 0.85);
		} else if (uWall < 2.5) {
			/* Node and PHP: a honeycomb with things going round */
			vec2 g = q * 6.4;
			vec2 r = vec2(1.0, 1.7320508);
			vec2 m = mod(g, r) - r * 0.5;
			vec2 n = mod(g - r * 0.5, r) - r * 0.5;
			vec2 k = dot(m, m) < dot(n, n) ? m : n;
			vec2 id = floor((g - k) * 2.0 + 0.5);
			float d = 0.5 - max(abs(k.x), dot(abs(k), vec2(0.5, 0.8660254)));
			float on = pow(0.5 + 0.5 * sin(hash(id) * 6.28 + uTime * 0.9), 6.0);
			c = mix(uDeep * 0.62, uDeep, smoothstep(0.6, -0.4, q.y));
			c = mix(c, mix(uTint, vec3(1.0), 0.2), on * 0.5 + 0.06);
			c = mix(c, uDeep * 0.42, smoothstep(0.045, 0.02, d));
		} else if (uWall < 3.5) {
			/* Nuxt: mountains behind mountains */
			c = mix(vec3(0.02, 0.12, 0.14), vec3(0.05, 0.42, 0.33), smoothstep(-0.5, 0.35, q.y));
			c += 0.5 * vec3(0.75, 1.0, 0.82) * smoothstep(0.34, 0.0, length(q - vec2(0.26, -0.16)));
			c = mix(c, vec3(0.95, 1.0, 0.9), smoothstep(0.105, 0.1, length(q - vec2(0.26, -0.16))));
			for (int i = 0; i < 3; i++) {
				float k = float(i);
				vec2 u = q + vec2(uTilt.x * 0.05 * (k + 1.0) + k * 0.37, 0.0);
				float top = 0.1 + k * 0.12 - 0.17 * abs(fract(u.x * (1.25 + k * 0.2) + 0.2) - 0.5) - 0.05 * abs(fract(u.x * 3.7 + k) - 0.5);
				c = mix(c, mix(vec3(0.04, 0.62, 0.42), vec3(0.01, 0.17, 0.16), k * 0.42), smoothstep(0.0, 0.006, q.y - top));
			}
		} else if (uWall < 4.5) {
			/* Vue: the rays of the good ones */
			float t = atan(q.y + 0.02, q.x) + uTime * 0.05;
			float ray = smoothstep(-0.12, 0.12, sin(t * 11.0));
			c = mix(vec3(0.05, 0.2, 0.2), vec3(0.09, 0.42, 0.34), ray);
			c = mix(vec3(0.6, 1.0, 0.75), c, smoothstep(0.0, 0.62, length(q)));
		} else if (uWall < 5.5) {
			/* Dani: a sunrise in gold */
			float t = atan(q.y - 0.22, q.x) + uTime * 0.03;
			float ray = smoothstep(-0.1, 0.1, sin(t * 14.0));
			c = mix(vec3(1.0, 0.72, 0.12), vec3(1.0, 0.86, 0.3), ray);
			c = mix(vec3(1.0, 0.98, 0.8), c, smoothstep(0.0, 0.66, length(q - vec2(0.0, 0.08))));
		} else if (uWall < 6.5) {
			/* CSS: the box model, as the browser paints it */
			vec2 h = vec2(wide * 0.5, 0.5);
			vec2 e = h - abs(q);
			float d = min(e.x, e.y);
			c = vec3(0.976, 0.8, 0.616);
			c = mix(c, vec3(0.99, 0.87, 0.6), step(0.09, d));
			c = mix(c, vec3(0.765, 0.87, 0.718), step(0.125, d));
			c = mix(c, vec3(0.62, 0.77, 0.91), step(0.235, d));
			float edge = min(min(abs(d - 0.09), abs(d - 0.125)), abs(d - 0.235));
			c = mix(uDeep, c, max(smoothstep(0.0, fwidth(d) * 1.4, edge), step(0.5, fract((q.x + q.y) * 26.0))));
		} else if (uWall < 7.5) {
			/* Apps: waves of coverage */
			float d = length(q - vec2(0.0, 0.42));
			float w = sin(d * 42.0 - uTime * 1.6);
			c = mix(mix(uTint, vec3(1.0), 0.15), mix(uTint, uDeep, 0.38), smoothstep(-0.15, 0.15, w) * smoothstep(1.05, 0.2, d) * 0.8);
		} else if (uWall < 8.5) {
			/* Degree: a notebook */
			c = vec3(0.98, 0.975, 0.94);
			vec2 g = q * 11.0;
			vec2 l = abs(fract(g) - 0.5) / fwidth(g);
			c = mix(c, uTint, (1.0 - min(min(l.x, l.y), 1.0)) * 0.55);
			c = mix(c, vec3(1.0, 0.36, 0.5), smoothstep(0.006, 0.002, abs(q.x + wide * 0.5 - 0.17)) * 0.75);
		} else if (uWall < 9.5) {
			/* Languages: the print of an old comic */
			vec2 g = turn(0.42) * q * 17.0;
			float big = 0.62 * smoothstep(-0.6, 0.62, q.y + q.x * 0.25);
			float d = length(fract(g) - 0.5);
			c = mix(vec3(1.0, 0.93, 0.62), vec3(1.0, 0.6, 0.26), smoothstep(big + 0.03, big - 0.03, d));
		} else if (uWall < 10.5) {
			/* Scouts: a clear night */
			c = mix(vec3(0.045, 0.06, 0.18), vec3(0.2, 0.2, 0.46), smoothstep(-0.5, 0.42, q.y));
			vec2 id = floor(q * 15.0);
			float h = hash(id + 4.0);
			vec2 f = fract(q * 15.0) - 0.5 - 0.6 * (vec2(hash(id + 1.0), hash(id + 9.0)) - 0.5);
			c += step(0.55, h) * smoothstep(0.1 * h, 0.0, length(f)) * (0.55 + 0.45 * sin(uTime * (0.8 + h) + h * 40.0));
			c = mix(c, vec3(1.0, 0.95, 0.72), smoothstep(0.085, 0.078, length(q - vec2(-0.5, -0.27))) * smoothstep(0.066, 0.074, length(q - vec2(-0.465, -0.29))));
			for (int i = 0; i < 2; i++) {
				float k = float(i);
				float x = (q.x + uTilt.x * 0.05 * (k + 1.0)) * (4.6 - k * 1.4) + k * 0.4;
				float tall = 0.55 + 0.45 * hash(vec2(floor(x), k));
				float up = q.y - 0.4 + k * -0.02;
				float tooth = fract(-up * 11.0 / tall) * 0.12;
				float d = abs(fract(x) - 0.5) - max(0.0, (up + 0.34 * tall) * 1.25 + tooth);
				c = mix(c, mix(vec3(0.09, 0.13, 0.27), vec3(0.035, 0.05, 0.12), k), smoothstep(0.012, 0.0, d) * step(-0.34 * tall, up));
			}
		} else if (uWall < 11.5) {
			/* Cats: a paper full of paws */
			vec2 g = turn(-0.3) * q * 4.6;
			g.x += 0.5 * mod(floor(g.y), 2.0);
			vec2 f = (fract(g) - 0.5) * 2.3;
			float d = length(f * vec2(0.86, 1.05) + vec2(0.0, -0.24)) - 0.34;
			for (int i = 0; i < 4; i++) {
				float t = -2.36 + float(i) * 0.53;
				d = min(d, length((f - vec2(cos(t), sin(t)) * vec2(0.62, 0.62) - vec2(0.0, 0.2)) * vec2(1.15, 0.85)) - 0.135);
			}
			c = mix(mix(uTint, vec3(1.0), 0.3), mix(uTint, uDeep, 0.22), smoothstep(0.03, -0.03, d));
		} else {
			/* A guest: the curtain goes up in the colours of whatever they have chosen */
			vec2 from = q - vec2(0.0, 0.62);
			float t = atan(from.y, from.x) + uTime * 0.035;
			float ray = smoothstep(-0.12, 0.12, sin(t * 18.0));
			c = mix(mix(uDeep, uTint, 0.22), mix(uDeep, uTint, 0.52), ray);
			c = mix(mix(uTint, vec3(1.0), 0.5), c, smoothstep(0.05, 0.95, length(q * vec2(0.8, 1.0) - vec2(0.0, 0.16))));
			vec2 g = turn(0.42) * q * 15.0;
			float size = 0.34 * smoothstep(-0.05, 0.62, abs(q.x) + q.y * 0.4);
			c = mix(c, mix(uTint, vec3(1.0), 0.35), smoothstep(size + 0.03, size - 0.03, length(fract(g) - 0.5)) * 0.32);
		}
		return c;
	}

	void main() {
		vec2 p = vP;
		vec4 card = vec4(0.0, 0.0, 100.0, 140.0);
		vec4 frame = vec4(4.3, 4.3, 91.4, 131.4);
		vec2 to = uLight - p;
		float close = exp(-dot(to, to) * 0.00055);
		float streak = dot(p - vec2(50.0, 70.0), vec2(0.86, -0.5)) * 0.012 + uTilt.x * 1.1 - uTilt.y * 0.8;

		/* Stock. The good ones are gilded, and gold is only gold when it moves */
		vec3 c = uStock * (0.965 + 0.045 * hash(floor(p * 5.0)));
		float brushed = 0.5 + 0.5 * sin(streak * 9.0 + 0.6 * sin(p.y * 0.12) + 0.4);
		vec3 gold = mix(vec3(0.66, 0.42, 0.06), vec3(1.0, 0.93, 0.6), smoothstep(0.15, 0.95, brushed));
		c = mix(c, gold, uGold);

		/* Frame */
		float d = box(p, frame, 3.4);
		vec3 inner = mix(uTint, mix(uTint, uDeep, 0.35), smoothstep(20.0, 150.0, p.y + p.x * 0.25));
		inner = mix(inner, vec3(1.0), 0.09 * step(0.5, fract((p.x + p.y) * 0.105)));
		c = mix(c, inner, inside(d));
		vec2 n = slope(p, frame, 3.4);
		float lit = dot(n, normalize(uLight - vec2(50.0, 70.0) + vec2(-0.01, -0.02)));
		c = mix(c, lit > 0.0 ? vec3(0.0) : vec3(1.0), line(d, 0.42) * (0.22 + 0.3 * abs(lit)));

		/* The box for the texts: calmer, so they can be read */
		float t = box(p, uPanel, 2.6);
		float paper = inside(t) * step(1.0, uPanel.z);
		c = mix(c, uPale * (0.985 + 0.02 * hash(floor(p * 4.0) + 3.0)), paper * 0.93);
		c = mix(c, uDeep, line(t, 0.2) * step(1.0, uPanel.z) * 0.55);

		/* Window, with its metal rim */
		float w = box(p, uWindow, 2.4);
		float glass = inside(w);
		vec2 q = (p - uWindow.xy - uWindow.zw * 0.5) / uWindow.w;
		if (glass > 0.0) {
			vec3 scene = wall(q - uTilt * vec2(0.09, 0.075), uWindow.z / uWindow.w);
			/* What stands out of the window leaves its shade on it */
			scene *= 1.0 - 0.3 * smoothstep(-3.2, 0.0, w);
			c = mix(c, scene, glass);
		}
		vec2 m = slope(p, uWindow, 2.4);
		float rim = line(w - 0.75, 0.95);
		float ridge = clamp((w - 0.75) / 0.95, -1.0, 1.0);
		float shine = 0.5 + 0.5 * dot(m * -ridge, normalize(uLight - uWindow.xy - uWindow.zw * 0.5 + 0.01));
		vec3 metal = mix(vec3(0.42, 0.45, 0.5), vec3(1.0), smoothstep(0.1, 0.95, shine));
		metal = mix(metal, metal * vec3(1.08, 0.86, 0.42), uGold);
		c = mix(c, metal, rim);
		c = mix(c, vec3(0.07, 0.075, 0.08), line(w - 1.85, 0.16) * 0.5);

		/* Foil */
		float zones = uFoil.x * (1.0 - inside(d)) + uFoil.y * inside(d) * (1.0 - paper) * (1.0 - inside(w - 1.7)) + uFoil.z * glass;
		zones = min(1.0, zones) + uFoil.w * paper * 0.4;
		vec3 light = foil(p, glass > 0.5 ? 12.5 : 7.0);
		float calm = 0.5 + 0.5 * uHold;
		float power = zones * calm * mix(0.6, 1.0, close);
		/* It adds light where there is a band and takes it away in between, or it would only look washed out */
		c = screen(c * (1.0 - 0.34 * power), light * power * 0.86);
		c += dust(p + uTilt * 5.0, 13.0) * min(1.0, zones * 1.4) * (0.35 + 0.65 * uHold);

		/* A wave that runs through the foil from wherever the card is touched, and the sweep when it shows up */
		float ring = length(p - uTouch.xy) - uTouch.z * 150.0;
		float wave = exp(-ring * ring * 0.012) * smoothstep(1.0, 0.1, uTouch.z) * step(0.001, uTouch.z);
		float pass = dot(p, vec2(0.8, 0.6)) - uSweep * 230.0 + 30.0;
		wave += exp(-pass * pass * 0.006) * step(0.001, uSweep) * step(uSweep, 0.999) * 0.9;
		c = screen(c, wave * (0.24 + 0.55 * rainbow(dot(p, vec2(0.012, 0.008)) + uTouch.z)));

		/* Varnish */
		c += close * (0.05 + 0.13 * uHold) * (1.0 - paper * 0.6);
		float band = streak * 1.6 - 0.2;
		c += 0.1 * uHold * exp(-band * band * 14.0) * (1.0 - paper * 0.7);

		float a = inside(box(p, card, 5.0));
		gl_FragColor = vec4(c * a, a);
	}
`;

interface Colors { tint: string; deep: string; pale: string; stock: string }

/** As they are: this shader paints in the colours of the page, without any lights. */
function plain(color: string) {
	const { r, g, b } = new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace);
	return new THREE.Vector3(r, g, b);
}

export class Face {
	readonly scene = new THREE.Scene();
	private readonly material: THREE.ShaderMaterial;
	private readonly uniforms;
	private touched = 1;
	private swept = 1;

	/** The colours are the ones the page gives to that suit, so they only live in one place. */
	constructor(card: Card, index: number, colors: Colors) {
		const color = (c: string) => ({ value: plain(c) });
		this.uniforms = {
			uTime: { value: 0 },
			uWall: { value: WALLS[card.id] },
			uSeed: { value: index * 3.7 },
			uPx: { value: 0.2 },
			uHold: { value: 0 },
			uGold: { value: card.rarity === 'legend' ? 1 : 0 },
			uSweep: { value: 0 },
			uTilt: { value: new THREE.Vector2() },
			uLight: { value: new THREE.Vector2(28, 20) },
			uTouch: { value: new THREE.Vector3(50, 70, 0) },
			uWindow: { value: new THREE.Vector4(8, 18, 84, 50) },
			uPanel: { value: new THREE.Vector4(8, 74, 84, 58) },
			uFoil: { value: new THREE.Vector4(...FOIL[card.rarity]) },
			uTint: color(colors.tint),
			uDeep: color(colors.deep),
			uPale: color(colors.pale),
			uStock: color(colors.stock),
		};
		this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vertex, fragmentShader: fragment, depthTest: false, depthWrite: false, toneMapped: false });
		const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
		quad.frustumCulled = false;
		this.scene.add(quad);
	}

	/** Every bit of it in foil, for the lucky ones. */
	set shiny(on: boolean) {
		if (on) {
			this.uniforms.uFoil.value.set(1, 1, 1, 0.75);
		}
	}

	/** Other colours, with a sweep of light to go with them. */
	dye({ tint, deep, pale }: Colors) {
		this.uniforms.uTint.value.copy(plain(tint));
		this.uniforms.uDeep.value.copy(plain(deep));
		this.uniforms.uPale.value.copy(plain(pale));
		this.sweep();
	}

	/** How much of the card fits in a pixel. */
	sharp(px: number) {
		this.uniforms.uPx.value = px;
	}

	layout(px: number, window: Rect, panel: Rect) {
		this.sharp(px);
		this.uniforms.uWindow.value.set(window.x, window.y, window.w, window.h);
		this.uniforms.uPanel.value.set(panel.x, panel.y, panel.w, panel.h);
	}

	/** Light runs through it from one point. */
	touch(x: number, y: number) {
		this.uniforms.uTouch.value.set(x, y, 0);
		this.touched = 0;
	}

	sweep() {
		this.swept = 0;
	}

	step(dt: number, time: number, tilt: { x: number; y: number }, light: { x: number; y: number }, hold: number) {
		const u = this.uniforms;
		this.touched = Math.min(1, this.touched + dt / 0.95);
		this.swept = Math.min(1, this.swept + dt / 1.15);
		u.uTime.value = time;
		u.uTilt.value.set(tilt.x, tilt.y);
		u.uLight.value.set(light.x, light.y);
		u.uHold.value = hold;
		u.uTouch.value.z = this.touched >= 1 ? 0 : Math.max(0.002, this.touched);
		u.uSweep.value = this.swept >= 1 ? 0 : Math.max(0.002, this.swept);
	}

	get busy() {
		return this.touched < 1 || this.swept < 1;
	}

	dispose() {
		this.material.dispose();
	}
}
