/** The turns of a spring drawn in a box of 40 by 100, which can be stretched as much as needed. */
export const coilPath = (turns: number) => Array.from({ length: turns }, (_, i) => {
	const y = (i / turns) * 100;
	const h = 100 / turns;
	return `M8 ${y}C10 ${y - h * 0.3} 32 ${y - h * 0.05} 32 ${y + h * 0.45}S10 ${y + h * 0.7} 8 ${y + h}`;
}).join('');
