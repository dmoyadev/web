/**
 * The public address. It is put together here, and only when somebody asks for it, so that whoever goes round
 * collecting addresses from pages does not find one. With an empty string the button goes away.
 */
const PARTS = ['hola', 'dmoya', 'dev'];
export const email = () => (PARTS.length ? `${PARTS[0]}\u0040${PARTS.slice(1).join('.')}` : '');
export const hasEmail = PARTS.length > 0;
