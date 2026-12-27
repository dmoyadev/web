/**
 * EAN-13. 84 is the prefix for Spain, 68 65 78 73 is DANI in ASCII and the last digit is worked out as the standard says.
 */
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const invert = (s: string) => [...s].map(b => (b === '0' ? '1' : '0')).join('');
const reverse = (s: string) => [...s].reverse().join('');

const first12 = '846865787300';
const sum = [...first12].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0);
export const digits = first12 + ((10 - (sum % 10)) % 10);

const pattern = PARITY[Number(digits[0])]!;
const left = [...digits.slice(1, 7)].map((d, i) => (pattern[i] === 'L' ? L[Number(d)]! : reverse(invert(L[Number(d)]!)))).join('');
const right = [...digits.slice(7)].map(d => invert(L[Number(d)]!)).join('');
const bits = `101${left}01010${right}101`;

/** One path, one unit per module. The guards are a bit longer than the rest. */
export const bars = [...bits].map((b, i) => (b === '1' ? `M${i} 0h1v${i < 3 || i > 91 || (i > 44 && i < 50) ? 46 : 41}h-1z` : '')).join('');
