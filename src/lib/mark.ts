/** His head on a spring, as a drawing. The logo, the favicon and the back of the cards are all this one. */
export const NECK = '<g fill="none" stroke-width="2.300" stroke-linecap="round"><path d="M20.900 28.300c-1.100 1.700-8.700 1.500-9.700 3.400M20.900 33.300c-1.100 1.700-8.700 1.500-9.700 3.400" stroke="#2f86c8"/><path d="M11.200 27c1-1.600 8.700-.5 9.700 1.300M11.200 31.700c1-1.600 8.700-.2 9.700 1.600M11.200 36.700c1-1.600 8.700-.2 9.700 1.600" stroke="#5ebaff"/></g>';

export const HEAD = [
	/* The headphones: grey outside, sand inside and a gold hinge on each arm */
	'<path d="M6.800 16.500C5.900 8.300 10.500 4.500 16 4.500s10.100 3.800 9.200 12" fill="none" stroke="#e8cfb4" stroke-width="1.200"/>',
	'<path d="M5.900 16.500C4.900 7.300 10 3.300 16 3.300s11.100 4 10.100 13.200" fill="none" stroke="#7d8089" stroke-width="1.700"/>',
	'<path d="M5.900 12.300l.5-2.300M26.100 12.300l-.5-2.300" stroke="#f4bd45" stroke-width="2.300"/>',
	'<path d="M6.900 14.500c0-5.500 4-8.300 9.100-8.300s9.100 2.800 9.100 8.300v3c0 5.700-3.900 9.600-9.100 9.600s-9.100-3.900-9.100-9.600z" fill="#f3b791"/>',
	'<path d="M6.900 18.200v-4.500c0-2.400.8-4.300 2.100-5.600l.3 10.100zM25.100 18.200v-4.500c0-2.400-.8-4.300-2.100-5.600l-.3 10.100z" fill="#5d4034"/>',
	'<path d="M8.700 13.300C7 13 5.900 11.700 5.700 9.700c.9.500 1.600.6 2.300.5C6.900 8.900 6.500 7 7.100 5.100c.8.900 1.700 1.500 2.600 1.800C9.300 4.500 10 2.100 11.700.5c1 2 2.900 3.300 5.700 3.300 5.300 0 8.700 3.700 7.900 8.600-.4 1.900-1.500 2.200-2.700 1-2.300-2.300-5.200-2.900-8.200-2.600-2.400.3-4.100.8-5.700 2.500z" fill="#3a2119"/>',
	'<ellipse cx="12" cy="17.300" rx="2.250" ry="2.800" fill="#fff"/><ellipse cx="20" cy="17.300" rx="2.250" ry="2.800" fill="#fff"/>',
	'<ellipse cx="12.200" cy="17.500" rx="1.650" ry="2.150" fill="#4a2414"/><ellipse cx="19.800" cy="17.500" rx="1.650" ry="2.150" fill="#4a2414"/>',
	'<circle cx="11.600" cy="16.500" r=".75" fill="#fff"/><circle cx="19.200" cy="16.500" r=".75" fill="#fff"/>',
	'<path d="M13.500 22.500c1.400 1.500 3.600 1.500 5 0" fill="none" stroke="#7c2f26" stroke-width="1.150" stroke-linecap="round"/>',
	'<rect x="6.200" y="14.200" width="2.600" height="7.200" rx="1.250" fill="#3d4046"/><rect x="23.200" y="14.200" width="2.600" height="7.200" rx="1.250" fill="#3d4046"/>',
	'<rect x="3.500" y="13.700" width="3.900" height="8.200" rx="1.900" fill="#7d8089"/><rect x="24.600" y="13.700" width="3.900" height="8.200" rx="1.900" fill="#7d8089"/>',
	'<path d="M6.150 15.200v5.200M25.850 15.200v5.200" stroke="#e8cfb4" stroke-width=".7" stroke-linecap="round"/>',
].join('');

export const mark = (size = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 40"${size}>${NECK}${HEAD}</svg>`;
