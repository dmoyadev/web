import { linear, mesh, type MeshData } from '../mesher';
import { box, type Sdf, smoothSubtract, subtract, union } from '../sdf';

export function buildCartridge(quality = 1): { shell: MeshData; contacts: MeshData } {
	const shell = box(0, 0, 0, 1.16, 1.32, 0.2, 0.13);
	const well = box(0, -0.12, 0.23, 0.96, 0.86, 0.09, 0.09);
	const grip = union(
		...Array.from({ length: 5 }, (_, i): Sdf =>
			box(0, 0.88 + i * 0.085, 0.23, 0.86, 0.02, 0.06, 0.018),
		),
	);
	const mouth = box(0, -1.36, 0, 0.84, 0.22, 0.1, 0.03);
	const notch = union(
		box(-1.16, 0.95, 0, 0.07, 0.16, 0.3, 0.03),
		box(1.16, 0.95, 0, 0.07, 0.16, 0.3, 0.03),
	);
	const body = subtract(smoothSubtract(0.03, shell, well, grip), mouth, notch);
	const pins = union(
		...Array.from({ length: 9 }, (_, i): Sdf =>
			box(-0.66 + i * 0.165, -1.2, 0, 0.05, 0.13, 0.05, 0.015),
		),
	);
	return {
		shell: mesh({
			shape: body,
			min: [-1.22, -1.38, -0.26],
			max: [1.22, 1.38, 0.26],
			cell: 0.04 / quality,
			color: linear('#e9e4d6'),
		}),
		contacts: mesh({
			shape: pins,
			min: [-0.74, -1.36, -0.08],
			max: [0.74, -1.04, 0.08],
			cell: 0.022 / quality,
			color: linear('#ffc93b'),
		}),
	};
}
