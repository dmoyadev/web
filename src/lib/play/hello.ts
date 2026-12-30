import { cards } from '../../data/cards';
import { dictionaries, type Lang } from '../../i18n';
import { email } from '../email';
import { mark } from '../mark';
import { lynxOn } from './lynx';
import { bubble, say, stage } from './say';
import { SECRETS, secrets } from './secrets';

/** For those who open the browser console. */
export interface Toys {
	card: (index: number) => Promise<HTMLCanvasElement | null>;
}

type Piece = [text: string, style?: string];
const INK = '#131415';
const COLORS = ['#fff05e', '#ff5ed6', '#7bff5e', '#5ebaff', '#ffad4d', '#f6f2e7'];
/**
 * Chrome boxes every piece, Firefox needs this and Safari ignores it. It has to look right in all
 * three.
 */
const BOX = 'display: inline-block;';
const WORDS = `${BOX} font: 13px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif;`;
const chip = (i: number) =>
	`${BOX} font-weight: 700; line-height: 1.6; margin: 3px 0; padding: 3px 2px; border-radius: 7px; background: ${COLORS[i % COLORS.length]}; color: ${INK}`;
/** On their own, because inside a box they don't break the line. */
const LINE: Piece = ['\n'];
const AIR = '\u00a0';
const label = (text: string, i: number): Piece => [`${AIR}${text}${AIR}`, chip(i)];

function print(...pieces: Piece[]) {
	console.log(
		pieces.map(([text]) => `%c${text}`).join(''),
		...pieces.map(([, style]) => style ?? ''),
	);
}
function picture(url: string, width: number, height: number): Piece {
	const size = Math.round(height / 1.17);
	return [
		AIR,
		`${BOX} font-size: ${size}px; line-height: ${height}px; padding: 0 ${Math.round((width - size * 0.6) / 2)}px; background: url("${url}") center / contain no-repeat`,
	];
}

/** Already on the page, nothing to download. */
function portrait(): Piece {
	const [width, height] = [270, 140];
	try {
		const image = document.querySelector<HTMLImageElement>('.hero__poster')!;
		const paper = document.createElement('canvas');
		paper.width = width * 2;
		paper.height = height * 2;
		const scale = Math.min(paper.width / image.naturalWidth, paper.height / image.naturalHeight);
		paper
			.getContext('2d')!
			.drawImage(
				image,
				0,
				paper.height - image.naturalHeight * scale,
				image.naturalWidth * scale,
				image.naturalHeight * scale,
			);
		return picture(paper.toDataURL('image/webp', 0.9), width, height);
	} catch {
		/* Not loaded, use the logo instead */
		return picture(
			`data:image/svg+xml;base64,${btoa(mark(' width="112" height="140"'))}`,
			112,
			height,
		);
	}
}

const words = {
	es: {
		title: '¡Anda, si has abierto la consola!',
		text: 'Eres de los míos. Aquí dentro también hay botones, pero van por escrito:',
		again: 'Lo mismo que antes, pero en español:',
		end: 'No busques los modelos 3D en la pestaña de red. Los genera tu navegador con fórmulas.',
		framed:
			'Estás viendo la web dentro de otra página. Para que dani te haga caso, elige su marco en el desplegable de arriba, el que pone «top».',
		does: {
			pull: 'Me estiras el cuello sin tocar el ratón. Con un número, más.',
			say: 'Digo en la página lo que tú quieras.',
			card: 'Te enseño una de mis cartas, aquí mismo.',
			clue: 'Una pista de las tonterías que te faltan.',
			hire: 'Busco encargos y charlas. Aquí tienes cómo encontrarme.',
			help: 'Todo esto otra vez.',
		},
		hi: 'hola',
		noStage: 'Sin WebGL no tengo cuello. Aquí solo hay palabras.',
		what: (name: string) => `¿Y qué digo? Prueba con dani.${name}('hola')`,
		said: 'Dicho.',
		shuffling: 'Barajando…',
		found: (count: number, total: number, clue: string) => `Llevas ${count} de ${total}. ${clue}`,
		all: 'Ya las tienes todas. El premio es el ojo de la cabecera.',
		lynx: (left: number) =>
			left === 1
				? 'Eso se gana. Te falta una tontería.'
				: `Eso se gana. Te faltan ${left} tonterías.`,
		mail: 'Correo',
		hired: '¿Cuándo empezamos?',
	},
	en: {
		title: 'Oh, you opened the console!',
		text: 'You’re one of us. There are buttons in here too, only you have to type them:',
		again: 'Same as before, but in English:',
		end: 'Don’t bother looking for the 3D models in the Network tab. Your browser makes them out of formulas.',
		framed:
			'You’re seeing this site inside another page. For dani to listen, pick its frame in the dropdown at the top, the one that says “top”.',
		does: {
			pull: 'Stretches my neck without touching the mouse. Add a number for more.',
			say: 'I’ll say whatever you want, out on the page.',
			card: 'I’ll show you one of my cards, right here.',
			clue: 'A clue for the silly things you haven’t found.',
			hire: 'I’m up for projects and talks. Here’s where to find me.',
			help: 'All of this again.',
		},
		hi: 'hi',
		noStage: 'No WebGL, no neck. It’s only words in here.',
		what: (name: string) => `Say what? Try dani.${name}('hi')`,
		said: 'Said.',
		shuffling: 'Shuffling…',
		found: (count: number, total: number, clue: string) =>
			`You’ve found ${count} of ${total}. ${clue}`,
		all: 'You’ve got them all. The prize is the eye in the header.',
		lynx: (left: number) =>
			left === 1
				? 'You have to earn that one. One silly thing to go.'
				: `You have to earn that one. ${left} silly things to go.`,
		mail: 'Email',
		hired: 'When do we start?',
	},
} as const;

const names = {
	es: {
		pull: 'estira',
		say: 'di',
		card: 'carta',
		clue: 'pista',
		hire: 'contrata',
		help: 'ayuda',
		lynx: 'lince',
	},
	en: {
		pull: 'pull',
		say: 'say',
		card: 'card',
		clue: 'clue',
		hire: 'hire',
		help: 'help',
		lynx: 'lynx',
	},
} as const;

let deck: number[] = [];
function draw() {
	if (!deck.length) {
		deck = cards.map((_, i) => i);
	}
	return deck.splice(Math.floor(Math.random() * deck.length), 1)[0]!;
}

function table(rows: [name: string, text: string, style?: string][]) {
	const wide = Math.max(...rows.map(([name]) => name.length));
	return rows.flatMap(([name, text, style], i) => [
		label(name, i),
		[
			' '.repeat(wide - name.length + 2),
		] as Piece,
		[text, style] as Piece,
		LINE,
	]);
}

function toys(lang: Lang, { card }: Toys) {
	const texts = words[lang];
	const name = names[lang];
	return {
		[name.pull]: (power: unknown = 1) => {
			const force = Math.max(0.5, Math.min(5, Number(power) || 1));
			return stage.value?.tug(force)
				? `¡B${'o'.repeat(Math.round(force * 3))}ing!`.slice(lang === 'en' ? 1 : 0)
				: texts.noStage;
		},
		[name.say]: (text: unknown = '') => {
			const line = String(text).trim();
			if (!line) {
				return texts.what(name.say);
			}
			const short = line.length > 90
				? `${line.slice(0, 89)}…`
				: line;
			say(short, { seconds: 6 });
			return stage.value && bubble.value
				? texts.said
				: texts.noStage;
		},
		[name.card]: () => {
			const i = draw();
			void card(i)
				.catch(() => null)
				.then((paper) => {
					if (paper) {
						print(picture(paper.toDataURL('image/webp', 0.9), 304, 380));
					} else {
						const { name: who, story } = cards[i]!;
						print(...table([[who[lang], story[lang], WORDS]]));
					}
				});
			return texts.shuffling;
		},
		[name.clue]: () => {
			const next = SECRETS.find((secret) => !secrets.found.value.includes(secret));
			return next
				? texts.found(secrets.count.value, secrets.total, dictionaries[lang].secrets[next]![1])
				: texts.all;
		},
		[name.hire]: () => {
			/* Whole URLs, so the console makes them clickable */
			print(
				...table([
					[texts.mail, email()],
					[
						'LinkedIn',
						'https://www.linkedin.com/in/dmoyadev/',
					],
					[
						'GitHub',
						'https://github.com/dmoyadev',
					],
				]),
			);
			return texts.hired;
		},
		[name.help]: () => help(lang),
		[name.lynx]: () => {
			if (!secrets.all.value) {
				return texts.lynx(secrets.total - secrets.count.value);
			}
			lynxOn.value = !lynxOn.value;
			return dictionaries[lang].lynx.label;
		},
	};
}

function help(lang: Lang, before: Piece[] = [], text: string = words[lang].text) {
	const texts = words[lang];
	const calls = (Object.keys(texts.does) as (keyof typeof texts.does)[]).map(
		(what): [string, string, string] => [
			`dani.${names[lang][what]}(${what === 'say' ? `'${texts.hi}'` : ''})`,
			texts.does[what],
			WORDS,
		],
	);
	print(
		...before,
		[text, `${WORDS} padding: 8px 0 6px`],
		LINE,
		...table(calls),
		[texts.end, `${WORDS} padding: 8px 0 4px`],
		...(window.top === window
			? []
			: [
				LINE,
				[texts.framed, `${WORDS} font-weight: 700; padding: 4px 0`] as Piece,
			]),
	);
}

let greeted = false;
export function greet(lang: Lang, stageToys: Toys) {
	Object.assign(window, { dani: toys(lang, stageToys) });
	const texts = words[lang];
	if (greeted) {
		help(lang, [], texts.again);
		return;
	}
	greeted = true;
	help(lang, [
		portrait(),
		LINE,
		[
			texts.title,
			`${WORDS} font-size: 19px; font-weight: 700; line-height: 1.4; margin: 8px 0 0; padding: 7px 14px 8px; border-radius: 12px; background: ${COLORS[0]}; color: ${INK}`,
		],
		LINE,
	]);
}
