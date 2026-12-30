/**
 * Put together on demand, so scrapers don't find it in the HTML. An empty string hides the button.
 */
const PARTS = ['hola', 'dmoya', 'dev'];
export const email = () =>
	PARTS.length
		? `${PARTS[0]}\u0040${PARTS.slice(1).join('.')}`
		: '';
export const hasEmail = PARTS.length > 0;
