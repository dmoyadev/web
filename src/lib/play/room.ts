export const hasRoom = (space: number) => space > 292;

/** Anything somebody could be reading or about to press. */
const BUSY =
	'p, h3, h4, a, button, li, dt, dd, label, input, pre, img, svg, canvas:not(.stage, .table__pack, .camp__view), .tilt__word, .panel, .top__logo';

interface Box {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** Things drawn on a canvas bigger than them say here which part of the window they take. */
export const solids = new Set<() => Box | null>();

export function isFree(left: number, top: number, right: number, bottom: number) {
	if (left < 4 || top < 4 || bottom > innerHeight - 4) {
		return false;
	}
	for (const solid of solids) {
		const box = solid();
		if (box && left < box.right && right > box.left && top < box.bottom && bottom > box.top) {
			return false;
		}
	}
	for (let i = 0; i <= 5; i++) {
		for (let j = 0; j <= 4; j++) {
			const x = left + ((right - left) * i) / 5;
			const y = top + ((bottom - top) * j) / 4;
			if (
				document
					.elementsFromPoint(x, y)
					.some((el) => el.matches(BUSY) && !el.closest('.grip, .talk'))
			) {
				return false;
			}
		}
	}
	return true;
}
