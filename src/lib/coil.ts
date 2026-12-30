/** Drawn in a 40 by 100 box, to be stretched as needed. */
export const coilPath = (turns: number) =>
	Array.from({ length: turns }, (_, i) => {
		const y = (i / turns) * 100;
		const pitch = 100 / turns;
		return `M8 ${y}C10 ${y - pitch * 0.3} 32 ${y - pitch * 0.05} 32 ${y + pitch * 0.45}S10 ${y + pitch * 0.7} 8 ${y + pitch}`;
	}).join('');
