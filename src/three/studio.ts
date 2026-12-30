import * as THREE from 'three';

/** Lighting: soft white panels above and in front, coloured ones at the sides. */
export function studio(renderer: THREE.WebGLRenderer): THREE.Texture {
	const room = new THREE.Scene();
	const shellMat = new THREE.MeshBasicMaterial({ color: '#23262b', side: THREE.BackSide });
	const shell = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), shellMat);
	room.add(shell);
	const panel = (
		width: number,
		height: number,
		color: string,
		power: number,
		x: number,
		y: number,
		z: number,
	) => {
		const mesh = new THREE.Mesh(
			new THREE.PlaneGeometry(width, height),
			new THREE.MeshBasicMaterial({
				color: new THREE.Color(color).multiplyScalar(power),
				side: THREE.DoubleSide,
			}),
		);
		mesh.position.set(x, y, z);
		mesh.lookAt(0, 0, 0);
		room.add(mesh);
		return mesh;
	};
	const panels = [
		panel(9, 5, '#fff6ea', 9, 0, 6.5, 2),
		panel(5, 7, '#ffffff', 3.2, -5, 2.5, 8),
		panel(3, 5, '#ffffff', 2.4, 6, 1.5, 8),
		panel(2.5, 9, '#5ebaff', 5, 9, 0.5, -2),
		panel(2.5, 9, '#ff5ed6', 4.5, -9, 0, -2),
		panel(10, 2, '#fff05e', 1.1, 0, -6.5, 3),
	];
	const pmrem = new THREE.PMREMGenerator(renderer);
	const env = pmrem.fromScene(room, 0.035).texture;
	pmrem.dispose();
	shell.geometry.dispose();
	shellMat.dispose();
	for (const panel of panels) {
		panel.geometry.dispose();
		panel.material.dispose();
	}
	return env;
}
