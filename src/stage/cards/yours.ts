import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gearLogos, type GearName } from '../../data/generated/gear-logos';
import { isCalm } from '../../motion/calm';
import { Spring } from '../../motion/spring';
import { sound } from '../../sound';
import { bend, Coil } from '../../three/coil';
import type { Art } from './arts';

/** Three logos on springs: the main one in the middle and the other two at its sides. */
const SEATS = [
	{
		x: 0,
		y: 0.13,
		z: 0.42,
		size: 0.81,
		color: '#fff05e',
	},
	{
		x: -1.36,
		y: 0,
		z: -0.3,
		size: 0.5,
		color: '#ff5ed6',
	},
	{
		x: 1.36,
		y: 0,
		z: -0.3,
		size: 0.5,
		color: '#5ebaff',
	},
];
/** Under the edge of the window, out of sight. */
const FLOOR = -2.6;
const Vector3 = THREE.Vector3;

interface Carved {
	logo: THREE.BufferGeometry;
	/** What shows through its holes. */
	plate?: THREE.BufferGeometry;
}
const carved = new Map<GearName, Carved>();

/** Extrudes a flat logo, about 2 units and centred. */
function carve(name: GearName): Carved {
	const kept = carved.get(name);
	if (kept) {
		return kept;
	}
	const { path, ...look } = gearLogos[name];
	const drawing = new SVGLoader().parse(
		`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`,
	).paths[0]!;
	const flat = drawing.toShapes();
	const box = new THREE.Box2().setFromPoints(flat.flatMap((shape) => shape.getPoints(4)));
	const middle = box.getCenter(new THREE.Vector2());
	const { x: width, y: height } = box.getSize(new THREE.Vector2());
	/* Very wide ones can go a bit wider, or they'd look small */
	const scale =
		(2 / Math.max(width, height)) *
		(1 + 0.24 * (1 - Math.min(width, height) / Math.max(width, height)));
	const points = (from: THREE.Path) =>
		from
			.getPoints(6)
			.map(
				(point) => new THREE.Vector2((point.x - middle.x) * scale, (middle.y - point.y) * scale),
			);
	const body = (shapes: THREE.Shape[], depth: number, bevel: number) => {
		const geometry = new THREE.ExtrudeGeometry(shapes, {
			depth: depth - bevel * 2,
			bevelThickness: bevel,
			bevelSize: bevel * 0.5,
			bevelOffset: bevel * -0.5,
			bevelSegments: 2,
			curveSegments: 1,
		});
		geometry.translate(0, 0, bevel - depth / 2);
		const smooth = toCreasedNormals(geometry, 0.6);
		geometry.dispose();
		return smooth;
	};
	const whole = flat.map((shape) => {
		const copy = new THREE.Shape(points(shape));
		copy.holes.push(...shape.holes.map((hole) => new THREE.Path(points(hole))));
		return copy;
	});
	const piece: Carved = {
		logo: body(whole, 0.4, 0.03),
	};
	if ('plate' in look) {
		piece.plate = body(
			flat.map((shape) => new THREE.Shape(points(shape))),
			0.22,
			0.03,
		);
	}
	carved.set(name, piece);
	return piece;
}

const plastic = (color: string) =>
	new THREE.MeshPhysicalMaterial({
		color,
		roughness: 0.3,
		clearcoat: 0.7,
		clearcoatRoughness: 0.2,
	});

export interface Yours extends Art {
	wear: (names: GearName[]) => void;
}

export function yours(scene: THREE.Scene, names: GearName[]): Yours {
	const seats = SEATS.map((at, i) => {
		const coil = new Coil({
			turns: i ? 6 : 5,
			radius: at.size * 0.4,
			wire: at.size * 0.12,
			color: at.color,
			segments: 26,
			sides: 10,
		});
		const logo = new THREE.Group();
		logo.scale.setScalar(at.size);
		scene.add(logo, coil.mesh);
		return {
			...at,
			coil,
			logo,
			phase: i * 2.1,
			on: undefined as GearName | undefined,
			next: names[i]!,
			/** From 0 (under the window) to 1 (in place). */
			up: new Spring(0, { stiffness: 130, damping: 9 }),
			spin: new Spring(0, { stiffness: 60, damping: 7 }),
		};
	});
	type Seat = (typeof seats)[number];

	function change(seat: Seat) {
		for (const part of seat.logo.children) {
			((part as THREE.Mesh).material as THREE.Material).dispose();
		}
		seat.logo.clear();
		seat.on = seat.next;
		const { logo, plate } = carve(seat.on);
		const look = gearLogos[seat.on];
		seat.logo.add(new THREE.Mesh(logo, plastic(look.color)));
		if (plate && 'plate' in look) {
			seat.logo.add(new THREE.Mesh(plate, plastic(look.plate)));
		}
		seat.up.target = 1;
		seat.spin.jump(isCalm() ? 0 : 2.4);
		seat.spin.target = 0;
	}
	seats.forEach(change);

	const [start, startHandle, endHandle, end] = [
		new Vector3(),
		new Vector3(),
		new Vector3(),
		new Vector3(),
	];
	return {
		view: 2.6,
		middle: 0,
		pop: 0.55,
		wear(wanted) {
			seats.forEach((seat, i) => {
				seat.next = wanted[i]!;
				if (seat.next !== seat.on) {
					seat.up.target = 0;
				}
			});
		},
		step(dt, time, look) {
			const amount = isCalm() ? 0 : 1;
			for (const seat of seats) {
				const {
					logo,
					coil,
					up,
					spin,
					x,
					y,
					z,
					size,
					phase,
				} = seat;
				if (seat.next !== seat.on && (up.value < 0.05 || !amount)) {
					change(seat);
					sound.boing(0.16, 190 / size);
				}
				up.step(dt);
				spin.step(dt);
				const sway = Math.sin(time * 1.2 + phase) * 0.05 * amount;
				logo.position.set(
					x + sway,
					FLOOR + (y - FLOOR) * up.value + Math.sin(time * 1.5 + phase) * 0.03 * amount,
					z,
				);
				logo.rotation.set(
					-look.y * 0.3,
					look.x * 0.45 - x * 0.12 + spin.value + sway * 2,
					-sway * 1.4,
				);
				/* All of it behind the logo, or it would come out through the front */
				const behind = z - size * 0.74;
				start.set(x, FLOOR - 0.4, behind);
				startHandle.set(x, FLOOR + 0.4, behind);
				end.set(logo.position.x, logo.position.y - size * 0.3, behind);
				endHandle.set(end.x + sway, end.y - 0.5, end.z);
				bend(coil.points, start, startHandle, endHandle, end);
			}
		},
		poke() {
			seats.forEach(({ up, spin }, i) =>
				setTimeout(() => {
					up.velocity += i ? 3 : 2.4;
					if (!i) {
						spin.value -= Math.PI * 2;
					}
				}, i * 80),
			);
		},
	};
}
