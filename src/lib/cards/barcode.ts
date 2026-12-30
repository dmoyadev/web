/**
 * EAN-13. 84 is the prefix for Spain, 68 65 78 73 is DANI in ASCII and the last digit is the
 * checksum.
 */
const LEFT_CODES = [
	'0001101',
	'0011001',
	'0010011',
	'0111101',
	'0100011',
	'0110001',
	'0101111',
	'0111011',
	'0110111',
	'0001011',
];
const PARITY = [
	'LLLLLL',
	'LLGLGG',
	'LLGGLG',
	'LLGGGL',
	'LGLLGG',
	'LGGLLG',
	'LGGGLL',
	'LGLGLG',
	'LGLGGL',
	'LGGLGL',
];
const invert = (bits: string) => [...bits].map((bit) => (bit === '0' ? '1' : '0')).join('');
const reverse = (bits: string) => [...bits].reverse().join('');

const first12 = '846865787300';
const sum = [...first12].reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
export const digits = first12 + ((10 - (sum % 10)) % 10);

const pattern = PARITY[Number(digits[0])]!;
const left = [...digits.slice(1, 7)]
	.map((digit, i) =>
		pattern[i] === 'L'
			? LEFT_CODES[Number(digit)]!
			: reverse(invert(LEFT_CODES[Number(digit)]!)),
	)
	.join('');
const right = [...digits.slice(7)].map((digit) => invert(LEFT_CODES[Number(digit)]!)).join('');
const bits = `101${left}01010${right}101`;

/** One unit per module. The guard bars are a bit longer. */
export const bars = [...bits]
	.map((bit, i) => {
		const isGuard = i < 3 || i > 91 || (i > 44 && i < 50);
		const height = isGuard ? 46 : 41;
		return bit === '1' ? `M${i} 0h1v${height}h-1z` : '';
	})
	.join('');
