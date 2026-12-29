import type { Link, Text } from './projects';
import type { ShotName } from './shots';
import type { StickerName } from './stickers';

/**
 * What the page of each project tells. It only comes to the browser when somebody opens one.
 * In the texts, [[id|words]] goes to another project and [words](address) to anywhere else.
 */
export interface Key {
	/** What is written on it. */
	cap: string;
	does: Text;
	/** Wider than the rest. */
	wide?: boolean;
}

export interface Path {
	path: string;
	verbs: ('GET' | 'POST' | 'PUT' | 'DELETE')[];
	does: Text;
}

export interface Part {
	title: Text;
	text: Text;
	/** One picture goes next to the text, and several phones fan out. Some of them talk, so they come in each language. */
	shots?: ShotName[] | { es: ShotName[]; en: ShotName[] };
	/** The picture takes the whole width. */
	wide?: boolean;
	/** The same thing in different clothes, to choose from. */
	outfits?: { name: Text; shot: ShotName }[];
	/** Something for the terminal. */
	command?: string;
	keys?: Key[];
	paths?: Path[];
}

export interface Page {
	/** What kind of thing it is, in a couple of words. */
	kind: Text;
	/** How it is called in the tab of the browser and in a search. */
	title: Text;
	lead: Text;
	links: Link[];
	parts: Part[];
	stack: StickerName[];
	/** Things that do not fit anywhere else. */
	bits?: Text[];
	/** The picture at the top, for those without a toy. */
	cover?: ShotName;
	/** Or some big buttons, if there is nothing to look at. */
	pad?: Key[];
}

const link = (es: string, en: string, href: string): Link => ({ label: { es, en }, href });
const code = (repo: string) => link('Ver el código', 'See the code', `https://github.com/dmoyadev/${repo}`);
const EXTENSION: Text = { es: 'Extensión de Chrome', en: 'Chrome extension' };
const DEGREE: Text = { es: 'De la carrera', en: 'From my degree' };

export const pages: Record<string, Page> = {
	'gobernansa': {
		kind: { es: 'Programa y app para comunidades', en: 'Software and app for blocks of flats' },
		title: { es: 'gobernança, para llevar comunidades de vecinos', en: 'gobernança, for running blocks of flats' },
		lead: {
			es: 'Una comunidad de vecinos es como una empresa, pero sin jefe y con gente que a veces no se habla en el ascensor. gobernança pone a todos a mirar lo mismo: el administrador desde el despacho y los vecinos desde el móvil.',
			en: 'A block of flats is a bit like a company, only with no boss and with people who sometimes don’t speak in the lift. gobernança gets everyone looking at the same thing: the manager from the office and the neighbours from their phones.',
		},
		links: [link('Ir a gobernança', 'Visit gobernança', 'https://dmoyadev.github.io/gobernansa/'), code('gobernansa')],
		parts: [
			{
				title: { es: 'Todo el edificio en una pantalla', en: 'The whole building on one screen' },
				text: {
					es: 'Cuánto hay en la cuenta, quién debe, qué está roto y qué inspección toca. El administrador entra en una comunidad y lo ve todo sin abrir nada más.',
					en: 'How much is in the account, who owes money, what’s broken and which inspection is due. The manager opens a building and there it all is, without opening anything else.',
				},
				shots: ['gobernansa-comunidad'],
				wide: true,
			},
			{
				title: { es: 'El vecino, desde el sofá', en: 'The neighbour, from the sofa' },
				text: {
					es: 'Ve su recibo y lo paga, reserva la pista de pádel y dice si va a la junta o delega el voto. Y si se funde la luz del portal, dar el aviso son tres pasos y una foto.',
					en: 'They check their bill and pay it, book the padel court, and say whether they’re coming to the meeting or handing over their vote. And when the hallway light goes, reporting it takes three steps and a photo.',
				},
				shots: ['gobernansa-reservas', 'gobernansa-inicio', 'gobernansa-convocatoria'],
			},
			{
				title: { es: 'Las juntas, sin pelearse por el acta', en: 'Meetings without a fight over the minutes' },
				text: {
					es: 'Se convocan desde aquí y se votan punto por punto, y quien no puede ir delega. Al terminar se firma el acta, que lleva un QR para comprobar que es la buena.',
					en: 'They’re called from here and voted item by item, and anyone who can’t make it hands over their vote. When it’s over the minutes get signed, with a QR code to check they’re the real ones.',
				},
				shots: ['gobernansa-junta'],
			},
			{
				title: { es: 'Una avería, hasta que se arregla', en: 'A repair, until it’s actually fixed' },
				text: {
					es: 'Cada aviso tiene su prioridad, su estado y alguien que lo lleva. Al técnico le llega un enlace con el parte, sin crearse ninguna cuenta. Y el vecino ve por dónde va, que es lo que todo el mundo pregunta en la escalera.',
					en: 'Every report has a priority, a status and somebody in charge. The tradesperson gets a link with the job, no account needed. And the neighbour can see how it’s going, which is what everyone asks on the stairs.',
				},
				shots: ['gobernansa-averias'],
			},
			{
				title: { es: 'Y el papeleo que nadie quiere hacer', en: 'And the paperwork nobody wants to do' },
				text: {
					es: 'Remesas de recibos, deudas por antigüedad, modelos de Hacienda y las inspecciones del edificio, cada cosa con su fecha. Avisa antes de que venza. Y si ya se ha pasado, también, en rojo.',
					en: 'Direct debits, debts by age, tax forms and the building’s inspections, each with its date. It warns you before the deadline. And after it too, in red.',
				},
				shots: ['gobernansa-obligaciones', 'gobernansa-morosidad'],
				wide: true,
			},
		],
		stack: ['vue', 'typescript', 'vite', 'firebase', 'sass'],
		bits: [
			{ es: 'Los botones, los formularios y las fechas son de [[lnx|lnx]], mi librería de componentes. Es la mejor manera de saber si sirve para algo.', en: 'The buttons, the forms and the dates come from [[lnx|lnx]], my component library. There’s no better way to find out whether it’s any use.' },
			{ es: 'El Residencial Los Olivos de las capturas no existe. Sus chispas en el cuarto de contadores, por suerte, tampoco.', en: 'The Residencial Los Olivos in the pictures doesn’t exist. Neither, luckily, do the sparks in its meter room.' },
		],
	},

	'lnx': {
		kind: { es: 'Librería de componentes para Vue', en: 'Component library for Vue' },
		title: { es: 'lnx, componentes accesibles para Vue', en: 'lnx, accessible components for Vue' },
		lead: {
			es: 'Hacer un botón es fácil. Hacer un calendario que se maneje con el teclado, que escriba las fechas como en cada país y que se entienda con un lector de pantalla ya es otra cosa. lnx son unas treinta piezas de esas, para no tener que hacerlas dos veces.',
			en: 'Making a button is easy. Making a calendar that works with the keyboard, writes dates the way each country does and makes sense to a screen reader is another story. lnx is about thirty pieces like that, so nobody has to make them twice.',
		},
		links: [link('Ver la documentación', 'Read the docs', 'https://lnx.dmoya.dev/'), code('lnx'), link('npm', 'npm', 'https://www.npmjs.com/package/lnxjs-components')],
		parts: [
			{
				title: { es: 'Las piezas, para tocarlas', en: 'Pieces you can play with' },
				text: {
					es: 'En la portada de la documentación hay un buen puñado, y están vivas. Puedes abrir un menú, elegir un día o encender la visión nocturna, que para algo va de linces. Y cada una tiene su página, con el código al lado.',
					en: 'There’s a good handful on the front page of the docs, and they’re alive. Open a menu, pick a day or turn on the night vision, since this is about lynxes after all. And each of them has its own page, with the code next to it.',
				},
				shots: ['lnx-piezas'],
				wide: true,
			},
			{
				title: { es: 'Una línea y a correr', en: 'One line and off you go' },
				text: {
					es: 'Se instala desde npm. Y si usas Nuxt, hay un módulo que trae cada pieza él solo en cuanto la escribes.',
					en: 'It installs from npm. And if you’re on Nuxt, there’s a module that brings each piece in by itself as soon as you write it.',
				},
				command: 'pnpm add lnxjs-components',
			},
			{
				title: { es: 'Dos linces, o el tuyo', en: 'Two lynxes, or your own' },
				text: {
					es: 'Vienen dos temas: Bobcat, azul y frío, e Iberian, naranja y calentito. Si ninguno te cuadra, en el taller eliges tus colores, te dice si se leen bien y te llevas el CSS hecho.',
					en: 'It comes with two themes: Bobcat, blue and chilly, and Iberian, orange and toasty. If neither is your thing, pick your own colours in the builder. It tells you whether they’re easy to read and gives you the CSS.',
				},
				shots: ['lnx-temas'],
			},
			{
				title: { es: 'Que pueda usarlo cualquiera', en: 'So that anyone can use it' },
				text: {
					es: 'Con el teclado, con un lector de pantalla o a oscuras. Sigue las WCAG 2.2 en su nivel AA, y las fechas salen en el idioma de quien las mira.',
					en: 'With a keyboard, with a screen reader or in the dark. It follows WCAG 2.2 at level AA, and dates come out in the language of whoever is looking at them.',
				},
				shots: ['lnx-docs'],
			},
		],
		stack: ['vue', 'typescript', 'vite', 'nuxt', 'sass', 'vitepress'],
		bits: [
			{ es: 'Se llama así por el lince ibérico. En 2002 quedaban menos de cien. Hoy pasan de dos mil.', en: 'It’s named after the Iberian lynx. In 2002 there were fewer than a hundred left. Today there are over two thousand.' },
			{ es: '[[gobernansa|gobernança]] está hecha con ella. Si algo se rompe, el primero en enterarse soy yo.', en: '[[gobernansa|gobernança]] is built with it. If something breaks, I’m the first to know.' },
		],
	},

	'multi-inbox': {
		kind: EXTENSION,
		title: { es: 'Multi-Inbox, todos tus correos en el panel lateral de Chrome', en: 'Multi-Inbox, all your email in Chrome’s side panel' },
		lead: {
			es: 'El correo del trabajo, el personal y ese otro que abriste para una cosa y ahí sigue. Multi-Inbox los junta en una sola lista, al lado de lo que estés haciendo.',
			en: 'The work email, the personal one, and that other one you opened for a single thing and never closed. Multi-Inbox puts them all in one list, right next to whatever you’re doing.',
		},
		links: [link('Ver la web', 'Visit the site', 'https://multi-inbox.dmoya.dev/'), link('Instalar', 'Install it', 'https://chromewebstore.google.com/detail/multi-inbox-checker/lamggikmhipanjolgabkdgkkdlnhhlcd'), code('extension-multi-inbox')],
		parts: [
			{
				title: { es: 'Con la ropa que quieras', en: 'Dressed however you like' },
				text: {
					es: 'Gmail y Outlook comparten lista, y cada cuenta lleva su color para que sepas de un vistazo dónde ha caído cada correo. La lista también se cambia de ropa. Elígele algo.',
					en: 'Gmail and Outlook share a list, and each account has its own colour, so you can tell at a glance where every email landed. The list changes clothes too. Pick something for it.',
				},
				outfits: [
					{ name: { es: 'Horario', en: 'Timetable' }, shot: 'inbox-calendar' },
					{ name: { es: 'Horario, de noche', en: 'Timetable, at night' }, shot: 'inbox-dark' },
					{ name: { es: 'OLED Medianoche', en: 'Midnight OLED' }, shot: 'inbox-oled' },
					{ name: { es: 'Escarcha Nórdica', en: 'Nordic Frost' }, shot: 'inbox-nord' },
					{ name: { es: 'Pizarra Moderna', en: 'Modern Slate' }, shot: 'inbox-slate' },
					{ name: { es: 'Minimalista', en: 'Minimalist' }, shot: 'inbox-minimal' },
				],
			},
			{
				title: { es: 'Resúmenes que no salen de tu ordenador', en: 'Summaries that never leave your computer' },
				text: {
					es: 'Un correo larguísimo se queda en tres puntos. Los escribe Gemini Nano, la inteligencia artificial que Chrome lleva dentro, así que tu correo no viaja a ninguna parte.',
					en: 'An endless email boils down to three points. They’re written by Gemini Nano, the AI that lives inside Chrome, so your email doesn’t travel anywhere.',
				},
				shots: { es: ['inbox-resumen'], en: ['inbox-summary'] },
			},
			{
				title: { es: 'No podría leer tu correo ni queriendo', en: 'I couldn’t read your email if I tried' },
				text: {
					es: 'La extensión habla con Google y con Microsoft directamente, sin ningún servidor mío en medio. Los adjuntos se abren en una pestaña aislada. Y si borras algo sin querer, tienes diez segundos para arrepentirte.',
					en: 'The extension talks to Google and Microsoft directly, with no server of mine in between. Attachments open in an isolated tab. And if you delete something by accident, you’ve got ten seconds to change your mind.',
				},
			},
			{
				title: { es: 'Sin soltar el teclado', en: 'Hands on the keyboard' },
				text: {
					es: 'Para quien usa Vim, o para quien le ha perdido el ratón al gato. Estas teclas se pueden pulsar, aunque aquí solo suenan.',
					en: 'For people who use Vim, or whose cat has stolen the mouse. You can press these, though here they only make a noise.',
				},
				keys: [
					{ cap: 'J', does: { es: 'El siguiente', en: 'Next one' } },
					{ cap: 'K', does: { es: 'El anterior', en: 'Previous one' } },
					{ cap: 'Enter', does: { es: 'Abrirlo', en: 'Open it' }, wide: true },
					{ cap: 'R', does: { es: 'Mirar si hay más', en: 'Check for more' } },
					{ cap: '/', does: { es: 'Buscar', en: 'Search' } },
					{ cap: 'Esc', does: { es: 'Volver', en: 'Go back' }, wide: true },
				],
			},
		],
		stack: ['javascript', 'html5', 'css', 'chrome', 'gemini'],
		bits: [
			{ es: 'Los soniditos los fabrica el navegador sobre la marcha, sin ningún archivo de audio. Como los de esta web.', en: 'The little sounds are made by the browser on the spot, without any audio files. Just like the ones on this website.' },
			{ es: 'Habla seis idiomas, funciona también en Edge y en Brave, y es gratis.', en: 'It speaks six languages, also works on Edge and Brave, and it’s free.' },
		],
	},

	'multi-calendar': {
		kind: EXTENSION,
		title: { es: 'Multi-Calendar, todos tus calendarios de Google juntos', en: 'Multi-Calendar, all your Google calendars together' },
		lead: {
			es: 'Todas tus cuentas de Google en la misma semana, cada una de su color. El botón de la barra te dice qué es lo siguiente y cuánto falta, sin abrir nada.',
			en: 'Every Google account you have on the same week, each in its own colour. The toolbar button tells you what’s next and how long until it starts, without opening anything.',
		},
		links: [link('Ver la web', 'Visit the site', 'https://multi-calendar.dmoya.dev/')],
		parts: [
			{
				title: { es: '«¿Te viene bien el martes?»', en: '“Does Tuesday work for you?”' },
				text: {
					es: 'Mira los próximos siete días laborables, busca los huecos que quedan libres entre todas tus cuentas y te los da ya escritos, para pegarlos en un correo y acabar antes.',
					en: 'It looks at the next seven working days, finds the gaps across all your accounts and writes them down for you, ready to paste into an email and be done with it.',
				},
			},
			{
				title: { es: 'No tienen por qué saber que es pádel', en: 'They don’t need to know it’s padel' },
				text: {
					es: 'Copia tus eventos personales en el calendario del trabajo como «Ocupado», sin más explicaciones. Y si dos cuentas te citan a la misma hora, lo marca en rojo.',
					en: 'It copies your personal events into your work calendar as “Busy”, no explanations given. And if two accounts want you at the same time, it marks them in red.',
				},
			},
			{
				title: { es: 'Cinco minutos antes', en: 'Five minutes before' },
				text: {
					es: 'Te da un toque cinco minutos antes, con el botón para entrar si es por Meet o por Teams. Si cambias algo sin conexión, lo guarda y lo manda cuando vuelve.',
					en: 'You get a nudge five minutes before, with a button to join if it’s on Meet or Teams. If you change something while offline, it keeps it and sends it once you’re back.',
				},
			},
			{
				title: { es: 'También se toca con las teclas', en: 'It plays with the keys too' },
				text: {
					es: 'Una tecla para cada vista y otra para volver a hoy, que es la que más falta hace. Aquí solo suenan.',
					en: 'One key for each view and another to get back to today, which is the one you’ll need the most. Here they only make a noise.',
				},
				keys: [
					{ cap: '1', does: { es: 'Agenda', en: 'Agenda' } },
					{ cap: '2', does: { es: 'Días', en: 'Days' } },
					{ cap: '3', does: { es: 'Semana', en: 'Week' } },
					{ cap: '4', does: { es: 'Mes', en: 'Month' } },
					{ cap: '5', does: { es: 'Año', en: 'Year' } },
					{ cap: 'T', does: { es: 'Hoy', en: 'Today' } },
					{ cap: 'N', does: { es: 'Uno nuevo', en: 'A new one' } },
					{ cap: 'G', does: { es: 'Ir a un día', en: 'Go to a day' } },
				],
			},
		],
		stack: ['chrome'],
		bits: [
			{ es: 'Es gratis, no tiene anuncios y tus eventos van del navegador a Google sin pasar por ningún servidor mío.', en: 'It’s free, it has no ads, and your events go from your browser to Google without passing through any server of mine.' },
			{ es: 'Si seleccionas un texto en cualquier página, con el botón derecho lo conviertes en un evento.', en: 'Select some text on any page, right-click, and it becomes an event.' },
			{ es: 'Es la otra mitad de [[multi-inbox|Multi-Inbox]]. Si tienes tres correos, seguro que tienes tres calendarios.', en: 'It’s the other half of [[multi-inbox|Multi-Inbox]]. If you’ve got three inboxes, you’ve surely got three calendars.' },
		],
	},

	'tranvia-de-jaen': {
		kind: { es: 'Web de horarios', en: 'Timetable site' },
		title: { es: 'Tranvía de Jaén: horarios, paradas y precios', en: 'Jaén tram: times, stops and fares' },
		lead: {
			es: 'Quien busca los horarios del tranvía suele ir tarde. Por eso lo primero que dice esta web es si está funcionando ahora mismo y lo segundo, cuánto vas a tardar.',
			en: 'People who look up tram times are usually running late. So the first thing this site tells you is whether it’s running right now, and the second is how long you’ll take.',
		},
		links: [link('Ver la web', 'Visit the site', 'https://tranviajaen.webya.es/')],
		parts: [
			{
				title: { es: 'De dónde a dónde', en: 'From here to there' },
				text: {
					es: 'Eliges dónde subes y dónde bajas y te dice los minutos y lo que cuesta. Detrás están el castillo, la cruz y la catedral, dibujados para la ocasión.',
					en: 'You choose where you get on and off, and it tells you how many minutes and how much. In the background you’ll find the castle, the cross and the cathedral, drawn for the occasion.',
				},
				shots: ['tranvia-inicio'],
				wide: true,
			},
			{
				title: { es: 'Con una mano y sin cobertura', en: 'One hand and hardly any signal' },
				text: {
					es: 'Está pensada para el móvil: se abre rápido con mala conexión, y lo importante queda abajo, donde llega el pulgar.',
					en: 'It’s made for phones: it opens fast on a bad connection, and whatever matters is at the bottom, where your thumb can reach it.',
				},
				shots: ['tranvia-horario', 'tranvia-movil', 'tranvia-mapa'],
			},
			{
				title: { es: 'Diez paradas y lo que hay al lado', en: 'Ten stops and what’s next to them' },
				text: {
					es: 'La línea tiene 4,8 kilómetros y se hace en 16 minutos. De cada parada cuenta qué tienes cerca y cuánto se tarda andando. A la catedral, por ejemplo, ocho minutos desde la Plaza de la Constitución.',
					en: 'The line is 4.8 kilometres long and takes 16 minutes. For each stop it tells you what’s nearby and how long it takes on foot. The cathedral, for one, is eight minutes from Plaza de la Constitución.',
				},
				shots: ['tranvia-paradas'],
			},
		],
		stack: ['html5', 'css', 'javascript'],
		bits: [
			{ es: 'No lleva ningún framework. HTML, CSS y JavaScript, como se ha hecho toda la vida.', en: 'There’s no framework in it. HTML, CSS and JavaScript, the old-fashioned way.' },
			{ es: 'Está hecha con [webya.es](https://webya.es).', en: 'It was made with [webya.es](https://webya.es).' },
		],
	},

	'even-ross': {
		kind: { es: 'Una empresa de mentira', en: 'A pretend company' },
		title: { es: 'Even Ross, la empresa que dirige Nadie', en: 'Even Ross, the company run by Nobody' },
		lead: {
			es: 'Even Ross es una empresa muy seria. Si preguntas quién manda, la respuesta siempre es la misma: Nadie. Y hay que reconocerlo, Nadie lo haría mejor.',
			en: 'Even Ross is a very serious company. Ask who’s in charge and the answer is always the same: Nobody. And to be fair, Nobody does it better.',
		},
		links: [link('Ver la web', 'Visit the site', 'https://evenross.com/'), code('evenross')],
		parts: [
			{
				title: { es: 'El retrato del jefe', en: 'The boss’s portrait' },
				text: {
					es: 'Son líneas que siguen la forma de un traje caro. Dentro del traje, como es natural, no hay nadie. La web te anima a intentar verle la cara.',
					en: 'It’s made of lines that follow the shape of an expensive suit. Inside the suit there is, naturally, nobody. The site invites you to try and see his face.',
				},
				shots: ['evenross-inicio'],
				wide: true,
			},
			{
				title: { es: 'Nadie vende más barato', en: 'Nobody sells for less' },
				text: {
					es: 'En la tienda, una hora a solas con Even Ross sale por mil euros. Los fondos de videollamada, para que Nadie te acompañe en las reuniones, son gratis.',
					en: 'In the shop, an hour alone with Even Ross will set you back a thousand euros. The video call backgrounds, so that Nobody joins you in your meetings, are free.',
				},
				shots: ['evenross-tienda'],
			},
			{
				title: { es: 'Nadie ha superado el proceso', en: 'Nobody has made it through' },
				text: {
					es: 'Si quieres trabajar allí, tienes cinco pruebas repartidas por internet. Son unos tres cuartos de hora, sin registro y sin prisa. No digo más.',
					en: 'If you’d like to work there, there are five tests scattered around the internet. It takes about three quarters of an hour, no sign-up and no rush. I’m not saying another word.',
				},
				shots: ['evenross-proceso'],
			},
		],
		stack: ['html5', 'css', 'javascript'],
		bits: [
			{ es: '¿Se ha roto la impresora? «Ha sido Nadie» redacta un comunicado oficial y se acabó buscar culpables.', en: 'Has the printer broken? “It was Nobody” writes an official statement, and that’s the end of the blame game.' },
			{ es: 'También hay un «Nadie del año». Va muy reñido.', en: 'There’s a “Nobody of the year” too. It’s a close race.' },
		],
	},

	'gitlab-mr-previewer': {
		kind: EXTENSION,
		title: { es: 'GitLab MR Previewer, merge requests dentro de Google Chat', en: 'GitLab MR Previewer, merge requests inside Google Chat' },
		lead: {
			es: '«¿Le echáis un ojo cuando podáis?», y un enlace. Con esta extensión el enlace ya te cuenta qué cambia, de quién es y cuántas aprobaciones le faltan, sin salir del chat.',
			en: '“Can someone take a look?”, and a link. With this extension the link already tells you what changes, whose it is and how many approvals it still needs, without leaving the chat.',
		},
		links: [code('extension-gitlab-mr-preview')],
		cover: 'gitlab-chat',
		parts: [
			{
				title: { es: 'De enlace a tarjeta', en: 'From link to card' },
				text: {
					es: 'Cada enlace a una merge request de GitLab se convierte en una tarjeta dentro de la conversación, con su título, su autor, su estado y sus aprobaciones. Si apunta a un comentario, enseña el comentario.',
					en: 'Every link to a GitLab merge request turns into a card inside the conversation, with its title, its author, its status and its approvals. If it points to a comment, it shows you the comment.',
				},
			},
			{
				title: { es: 'También con el GitLab de tu empresa', en: 'With your company’s GitLab too' },
				text: {
					es: 'Funciona con gitlab.com y con un GitLab instalado en servidores propios. Y se pone clara u oscura a la vez que el chat.',
					en: 'It works with gitlab.com and with a GitLab running on your own servers. And it goes light or dark along with the chat.',
				},
			},
		],
		stack: ['javascript', 'chrome', 'gitlab'],
		bits: [{ es: 'El chat de la captura es de mentira. Las tarjetas son de verdad. El canal de gatos debería serlo.', en: 'The chat in the picture is fake. The cards are real. The cat channel should be.' }],
	},

	'bitbucket-artifact-previewer': {
		kind: EXTENSION,
		title: { es: 'Bitbucket Artifact Previewer, los informes sin descargar nada', en: 'Bitbucket Artifact Previewer, reports without the downloads' },
		lead: {
			es: 'Para leer el informe de una pipeline de Bitbucket hay que descargar un zip, abrirlo, buscar el archivo, mirarlo y borrarlo todo. Esta extensión pone un botón que se salta el baile entero.',
			en: 'To read a report from a Bitbucket pipeline you have to download a zip, open it, find the file, look at it and delete the lot. This extension adds a button that skips the whole dance.',
		},
		links: [code('extension-bitbucket-artifact-previewer')],
		cover: 'bitbucket-cobertura',
		parts: [
			{
				title: { es: 'El informe, ya abierto', en: 'The report, already open' },
				text: {
					es: 'Descomprime el archivo en la memoria del navegador y te enseña lo que hay dentro, con su árbol de carpetas. Los enlaces entre páginas funcionan, como si el informe fuera una web.',
					en: 'It unpacks the file in the browser’s memory and shows you what’s inside, folder tree included. Links between pages work, as if the report were a website.',
				},
			},
			{
				title: { es: 'Y los tests, para humanos', en: 'And the tests, for humans' },
				text: {
					es: 'Si dentro viene un informe de JUnit, que es un XML que no hay quien lea, lo pinta de colores: qué ha pasado, qué no y por qué.',
					en: 'If there’s a JUnit report inside, which is an XML file nobody can read, it paints it in colours: what passed, what didn’t and why.',
				},
				shots: ['bitbucket-tests'],
			},
		],
		stack: ['javascript', 'chrome', 'bitbucket'],
		bits: [{ es: 'En la captura falla un test porque un muelle lleva cuarenta segundos rebotando. Es el único fallo que no pienso arreglar.', en: 'One of the tests in the picture fails because a spring has been bouncing for forty seconds. It’s the only bug I’m not going to fix.' }],
	},

	'iartistsontheway': {
		kind: { es: 'Red social', en: 'Social network' },
		title: { es: 'iArtistsOnTheWay, una red social para artistas y promotores', en: 'iArtistsOnTheWay, a social network for artists and promoters' },
		lead: {
			es: 'Un artista busca dónde actuar y un promotor busca a quién llevar. iArtistsOnTheWay es una red social para que se encuentren por el camino.',
			en: 'An artist is looking for somewhere to play and a promoter is looking for someone to book. iArtistsOnTheWay is a social network where they can meet along the way.',
		},
		links: [],
		parts: [
			{
				title: { es: 'Lo que hice yo', en: 'What I did' },
				text: {
					es: 'Llevé el frontend entre febrero y noviembre de 2024. Es una web que se instala en el móvil y se usa como una app, con mucha animación y algo de inteligencia artificial por debajo.',
					en: 'I led the frontend between February and November 2024. It’s a website that installs on your phone and works like an app, with plenty of animation and a bit of AI underneath.',
				},
			},
			{
				title: { es: 'Con piezas propias', en: 'With parts of its own' },
				text: {
					es: 'Lleva su propia librería de componentes, hecha para el proyecto, así que un botón se comporta igual en cualquier pantalla. Sí, me gusta mucho hacer botones. La captura es del panel de cuentas, con gente inventada, aunque yo iría a ver al Coro del Ascensor.',
					en: 'It has its own component library, made for the project, so a button behaves the same on every screen. Yes, I really like making buttons. The picture is the accounts panel, with made-up people, although I’d go and see the Lift Choir.',
				},
				shots: ['iartists-cuentas'],
			},
		],
		stack: ['vue', 'capacitor'],
	},

	'paytks': {
		kind: { es: 'App para mandar dinero', en: 'App for sending money' },
		title: { es: 'PayTKS, una app para mandar dinero a cualquier parte', en: 'PayTKS, an app for sending money anywhere' },
		lead: {
			es: 'Mandar dinero a la otra punta del mundo, y que cada uno lo vea en su idioma y en su moneda.',
			en: 'Sending money to the other side of the world, with everyone seeing it in their own language and their own currency.',
		},
		links: [],
		parts: [
			{
				title: { es: 'Una app con muchas caras', en: 'One app, many faces' },
				text: {
					es: 'Era de marca blanca: por debajo siempre había el mismo código, y por encima se ponía el nombre y los colores de quien hiciera falta. Todo tenía que caber en cualquier idioma y con cualquier moneda.',
					en: 'It was a white label app: the code underneath was always the same, and on top it wore whatever name and colours were needed. Everything had to fit in any language and any currency.',
				},
				shots: ['paytks-perfil'],
			},
			{
				title: { es: 'Dos salidas y un solo camino', en: 'Two ways out, one way in' },
				text: {
					es: 'Trabajé en ella entre mayo y julio de 2023. Salía como web instalable y como app de móvil, las dos hechas con Ionic y con una librería de componentes propia.',
					en: 'I worked on it between May and July 2023. It came out as an installable website and as a mobile app, both made with Ionic and a component library of our own.',
				},
			},
		],
		stack: ['vue', 'ionic'],
	},

	'buidify': {
		kind: { es: 'Precios de obra', en: 'Building prices' },
		title: { es: 'Buidify, para pedir y comparar precios de obra', en: 'Buidify, for getting and comparing building prices' },
		lead: {
			es: 'Quien proyecta un edificio tiene que saber cuánto cuesta cada cosa que lleva dentro. En Buidify, arquitectos y constructoras pedían precios y los comparaban sin salir de la misma página.',
			en: 'Whoever designs a building has to know what everything in it costs. On Buidify, architects and builders asked for prices and compared them without leaving the page.',
		},
		links: [],
		parts: [
			{
				title: { es: 'Lo difícil no se veía', en: 'The hard part didn’t show' },
				text: {
					es: 'Pedir un precio es fácil. Comparar los que llegan, cada uno contado a su manera, ya no tanto. Había mucha lógica por detrás para que delante pareciera sencillo.',
					en: 'Asking for a price is easy. Comparing the ones you get, each written in its own way, not so much. There was a lot of logic at the back so that the front could look simple.',
				},
			},
			{
				title: { es: 'Por delante y por detrás', en: 'Front and back' },
				text: {
					es: 'Estuve en ella entre agosto de 2020 y enero de 2022, en los dos lados: Angular en la web y PHP en el servidor.',
					en: 'I was on it between August 2020 and January 2022, on both sides: Angular on the website and PHP on the server.',
				},
			},
		],
		stack: ['angular', 'php'],
	},

	'gudbooks': {
		kind: { es: 'App para tus libros', en: 'App for your books' },
		title: { es: 'güdbooks, para no olvidar ningún libro', en: 'güdbooks, for not forgetting a single book' },
		lead: {
			es: 'Para apuntar los libros que lees y no olvidar ninguna historia. Buscas uno por su título o por quien lo escribió y te cuenta de qué va, cuántas páginas tiene y qué nota le ponen.',
			en: 'For writing down the books you read, so you don’t forget a story. Look one up by title or by author and it tells you what it’s about, how many pages it has and how people rate it.',
		},
		links: [link('Probarla', 'Try it', 'https://gudbooks.danimoya.es/'), code('gudbooks')],
		cover: 'gudbooks-buscar',
		parts: [
			{
				title: { es: 'Buscar, que funciona', en: 'Searching, which works' },
				text: {
					es: 'Los libros salen de Google Books. Cada uno tiene su ficha, con la portada a lo grande y sus hojas asomando por el canto, para que dé la sensación de tenerlo en la mano.',
					en: 'The books come from Google Books. Each one gets its own page, with a big cover and the edges of its paper showing, so it feels like you’re holding it.',
				},
				shots: ['gudbooks-libro'],
			},
			{
				title: { es: 'La estantería, que no', en: 'The bookshelf, which doesn’t' },
				text: {
					es: 'La idea era tener una estantería con todo lo leído. Se quedó a medias, como ese libro que llevas un año diciendo que vas a terminar.',
					en: 'The idea was a shelf with everything you’ve read. It was left half done, like that book you’ve been meaning to finish for a year.',
				},
			},
		],
		stack: ['vue', 'typescript', 'vite', 'vitest', 'firebase', 'sass'],
	},

	'genoma': {
		kind: { es: 'Árbol genealógico', en: 'Family tree' },
		title: { es: 'genoma, tu árbol genealógico', en: 'genoma, your family tree' },
		lead: {
			es: 'Tu familia, contada desde quien tú quieras. Eliges a una persona y ordena a las demás por grados: la pareja, los hijos, los suegros, los cuñados, y así hasta llegar al chozno.',
			en: 'Your family, told from whoever you like. Pick a person and it sorts everybody else by degree: partner, children, parents-in-law, brothers-in-law, and so on down to the great-great-great-grandchildren.',
		},
		links: [link('Probarla', 'Try it', 'https://genoma.danimoya.es/'), code('genoma')],
		cover: 'genoma-inicio',
		parts: [
			{
				title: { es: '«¿Y ese a mí qué me toca?»', en: '“So how are we related?”' },
				text: {
					es: 'De cada persona apuntas quiénes son sus padres, sus hermanos, sus parejas y sus hijos. El resto lo saca genoma, que no se lía nunca en las cenas de Navidad.',
					en: 'For each person you write down their parents, siblings, partners and children. genoma works out the rest, and it never gets muddled over Christmas dinner.',
				},
				shots: ['genoma-zeus'],
			},
		],
		stack: ['vue', 'typescript', 'vite', 'firebase', 'sass'],
		bits: [{ es: 'La familia de las capturas es la de Afrodita. Si aguanta la del Olimpo, aguanta la tuya.', en: 'The family in the pictures is Aphrodite’s. If it can handle Mount Olympus, it can handle yours.' }],
	},

	'gas': {
		kind: { es: 'App para tus repostajes', en: 'App for your fill-ups' },
		title: { es: 'gas!, para saber lo que gasta tu coche', en: 'gas!, for knowing what your car really drinks' },
		lead: {
			es: 'Cada vez que llenas el depósito, lo apuntas. A cambio te dice a cuánto te salió el litro y cuánto gasta tu coche de verdad, que nunca es lo que ponía en el anuncio.',
			en: 'Every time you fill up, you write it down. In return it tells you what you paid per litre and how much your car really drinks, which is never what the advert said.',
		},
		links: [link('Probarla', 'Try it', 'https://gas.danimoya.es/'), code('gas')],
		cover: 'gas-inicio',
		parts: [
			{
				title: { es: 'Como el tique, pero sin perderlo', en: 'Like the receipt, but it can’t get lost' },
				text: {
					es: 'Vale para coches y para motos, con gasolina o con enchufe. Apuntas la gasolinera, el precio y los kilómetros, y el último repostaje se queda arriba, impreso en su papelito.',
					en: 'It works for cars and motorbikes, on petrol or on a plug. You put in the station, the price and the kilometres, and your last fill-up stays at the top, printed on its little slip of paper.',
				},
				shots: ['gas-repostaje'],
			},
			{
				title: { es: 'Lo que se quedó en el taller', en: 'What stayed in the garage' },
				text: {
					es: 'Los coches y los repostajes están hechos. Las averías y el historial tienen su botón, pero no llevan a ninguna parte. Todavía.',
					en: 'Cars and fill-ups are done. Repairs and history have their buttons, but those don’t go anywhere. Yet.',
				},
			},
		],
		stack: ['vue', 'typescript', 'vite', 'firebase', 'sass'],
		bits: [{ es: 'El Seat 600 de la captura se llama El Pelotilla y no existe. Una pena.', en: 'The Seat 600 in the picture is called El Pelotilla and it doesn’t exist. Such a shame.' }],
	},

	'gescout': {
		kind: { es: 'Proyecto de fin de carrera', en: 'Final degree project' },
		title: { es: 'GeScout, para llevar un grupo scout desde el navegador', en: 'GeScout, for running a scout group from the browser' },
		lead: {
			es: 'Cuando me tocó hacer el proyecto de fin de carrera llevaba cinco años al frente de mi grupo scout. El tema se eligió solo.',
			en: 'When it was time for my final degree project I’d been running my scout group for five years. The topic picked itself.',
		},
		links: [link('Ver la aplicación', 'See the app', 'https://dmoyadev.github.io/GeScout/')],
		parts: [
			{
				title: { es: 'Un título muy largo', en: 'A very long title' },
				text: {
					es: 'El oficial es «Prototipo de aplicación web para la gestión en internet de asociaciones Scout». Lo hice entre enero y julio de 2019, en la Universidad de Jaén.',
					en: 'The official one translates as “Prototype of a web application for the online management of Scout associations”. I made it between January and July 2019, at the University of Jaén.',
				},
			},
			{
				title: { es: 'Y una nota muy corta', en: 'And a very short mark' },
				text: {
					es: 'Un 10. Vale, con matrícula de honor, así que tampoco era tan corta.',
					en: 'A 10 out of 10. With honours, so not that short after all.',
				},
			},
		],
		stack: [],
	},

	'ikamu': {
		kind: { es: 'Buscador de actividades', en: 'Activity finder' },
		title: { es: 'ikamu, actividades para montar una gymkana', en: 'ikamu, activities for putting together a scavenger hunt' },
		lead: {
			es: 'Para quien tiene que entretener a un grupo esta tarde y se ha quedado sin ideas. ikamu es un montón de actividades cortas con las que se monta una gymkana entera.',
			en: 'For whoever has to keep a group busy this afternoon and has run out of ideas. ikamu is a pile of short activities, enough to put together a whole scavenger hunt.',
		},
		links: [link('Ver la web', 'Visit the site', 'https://dmoyadev.github.io/ikamu/'), code('ikamu')],
		cover: 'ikamu-actividades',
		parts: [
			{
				title: { es: 'Dime cuántos sois', en: 'Tell me how many you are' },
				text: {
					es: 'Buscas por participantes, por el rato que tienes y por lo que apetece: de confianza, de pensar, por equipos, para conocerse. A cada actividad se le puede dar un corazón, y las que más tienen es por algo.',
					en: 'You search by how many you are, how long you’ve got and what you feel like: trust, brains, teams or getting to know each other. You can give an activity a heart, and the ones with the most have earned them.',
				},
			},
		],
		stack: ['vue', 'firebase', 'sass'],
		bits: [{ es: 'Si te suena a scout, es que ya has leído [esa parte](#scouts).', en: 'If it sounds like scouts to you, you’ve already read [that part](#scouts).' }],
	},

	'jaenrss': {
		kind: { es: 'Lector de noticias', en: 'News reader' },
		title: { es: 'JaenRSS, los periódicos de Jaén en un lector limpio', en: 'JaenRSS, Jaén’s newspapers in a clean reader' },
		lead: {
			es: 'Los periódicos de Jaén sin ventanas que saltan ni vídeos que arrancan solos, y con la letra del tamaño que a ti te venga bien.',
			en: 'Jaén’s newspapers without the pop-ups or the videos that start by themselves, and with the letters as big as you need them.',
		},
		links: [code('JaenRSS')],
		cover: 'jaenrss-lector',
		parts: [
			{
				title: { es: 'Elige periódico', en: 'Pick a newspaper' },
				text: {
					es: 'Trae puestos el Diario Jaén, el Ideal, el 20 Minutos y el Diario Digital de la universidad. Y si lo que quieres leer es otra cosa, pegas la dirección de su RSS y ya está.',
					en: 'It comes with Diario Jaén, Ideal, 20 Minutos and the university’s Diario Digital. And if you’d rather read something else, paste the address of its RSS feed and that’s it.',
				},
				shots: ['jaenrss-movil'],
			},
		],
		stack: ['vue', 'sass'],
		bits: [{ es: 'Las noticias de la captura son inventadas. De momento ningún muelle ha bajado solo las escaleras de la catedral.', en: 'The news in the pictures is made up. So far no spring has gone down the cathedral steps on its own.' }],
	},

	'api-eventos': {
		kind: DEGREE,
		title: { es: 'API de eventos, el motor de una web para apuntarse a cosas', en: 'Events API, the engine of a site for signing up to things' },
		lead: {
			es: 'La parte de una web de eventos que no se ve: quién se apunta, quién organiza y quién se ha quedado en la lista de espera.',
			en: 'The part of an events site nobody sees: who’s signed up, who’s organising and who’s been left on the waiting list.',
		},
		links: [code('API-REST-DAE')],
		pad: [
			{ cap: 'GET', does: { es: 'Dame', en: 'Give me' }, wide: true },
			{ cap: 'POST', does: { es: 'Toma', en: 'Here you go' }, wide: true },
			{ cap: 'PUT', does: { es: 'Mejor así', en: 'Better like this' }, wide: true },
			{ cap: 'DELETE', does: { es: 'Olvídalo', en: 'Forget it' }, wide: true },
		],
		parts: [
			{
				title: { es: 'Lo que se le puede pedir', en: 'What you can ask it for' },
				text: {
					es: 'Lo hicimos entre un compañero y yo, y lo que tiene es esto. Nada que pinchar, todo que pedir.',
					en: 'A classmate and I made it, and this is what’s in it. Nothing to click on, plenty to ask for.',
				},
				paths: [
					{ path: '/eventos', verbs: ['GET'], does: { es: 'Todos los eventos', en: 'Every event' } },
					{ path: '/eventos/{id}', verbs: ['GET', 'POST', 'PUT'], does: { es: 'Ver, crear o cambiar uno', en: 'See, create or change one' } },
					{ path: '/eventos/{id}/asistentes', verbs: ['GET'], does: { es: 'Quién va', en: 'Who’s going' } },
					{ path: '/eventos/{id}/asistentes/{username}', verbs: ['PUT', 'DELETE'], does: { es: 'Apuntarse o borrarse', en: 'Sign up or drop out' } },
					{ path: '/eventos/{id}/inscritos', verbs: ['GET'], does: { es: 'La lista de espera', en: 'The waiting list' } },
					{ path: '/eventos/{id}/inscritos/{username}', verbs: ['DELETE'], does: { es: 'Cansarse de esperar', en: 'Get tired of waiting' } },
					{ path: '/eventos/{id}/organizador', verbs: ['GET'], does: { es: 'A quién echarle la culpa', en: 'Who to blame' } },
					{ path: '/usuarios/{username}', verbs: ['GET', 'POST'], does: { es: 'Ver o crear a alguien', en: 'See or create someone' } },
					{ path: '/usuarios/{username}/eventos', verbs: ['GET'], does: { es: 'Sus planes', en: 'Their plans' } },
					{ path: '/usuarios/{username}/listaEspera', verbs: ['GET'], does: { es: 'Sus esperanzas', en: 'Their hopes' } },
				],
			},
		],
		stack: ['java', 'spring'],
	},

	'animal-adoption': {
		kind: DEGREE,
		title: { es: 'Animal Adoption, una web para adoptar perros y gatos', en: 'Animal Adoption, a site for adopting dogs and cats' },
		lead: {
			es: 'Perros y gatos que buscan casa, con su nombre, su raza y su edad. Fue un trabajo de clase de 2017, hecho con un compañero, y sigue arrancando.',
			en: 'Dogs and cats looking for a home, with their name, breed and age. It was coursework from 2017, made with a classmate, and it still starts up.',
		},
		links: [code('Animal-Adoption-WebApp')],
		cover: 'mascotas-lista',
		parts: [
			{
				title: { es: 'De la perrera al sofá', en: 'From the shelter to the sofa' },
				text: {
					es: 'Se busca por raza, se mira la ficha de cada uno y se pueden añadir animales nuevos. Está hecha en Java, con las páginas montadas en el servidor, que era como se hacían entonces y como se vuelven a hacer ahora.',
					en: 'You browse by breed, look at each one’s profile and add new animals. It’s made in Java, with pages put together on the server, which is how it was done back then and how it’s done again now.',
				},
			},
		],
		stack: ['java', 'spring', 'bootstrap'],
		bits: [{ es: 'Muelle, Aceituna y compañía no buscan casa: son dibujos, hechos para la captura. Los que sí la buscan están en la protectora de tu ciudad.', en: 'Muelle, Aceituna and friends aren’t looking for a home: they’re drawings, made for the picture. The ones who are looking for one are at your local shelter.' }],
	},

	'sistema-solar': {
		kind: DEGREE,
		title: { es: 'Sistema solar en C++ y OpenGL', en: 'Solar system in C++ and OpenGL' },
		lead: {
			es: 'Un sistema solar entero para recorrerlo en nave. Lo hice en 2016 para la clase de informática gráfica, y si haces clic en un planeta, revienta.',
			en: 'A whole solar system to fly through. I made it in 2016 for my computer graphics class, and if you click on a planet, it blows up.',
		},
		links: [code('igvProject')],
		cover: 'solar-planetas',
		parts: [
			{
				title: { es: 'Los mandos', en: 'The controls' },
				text: {
					es: 'Diez años después sigue volando, y esta captura es la prueba. La nave se lleva así, más el ratón para mirar y para reventar cosas.',
					en: 'Ten years later it still flies, and the picture proves it. This is how you steer the ship, plus the mouse for looking around and blowing things up.',
				},
				keys: [
					{ cap: 'W', does: { es: 'Adelante', en: 'Forwards' } },
					{ cap: 'A', does: { es: 'Izquierda', en: 'Left' } },
					{ cap: 'S', does: { es: 'Atrás', en: 'Backwards' } },
					{ cap: 'D', does: { es: 'Derecha', en: 'Right' } },
					{ cap: 'F', does: { es: 'Pantalla completa', en: 'Full screen' } },
					{ cap: 'Esc', does: { es: 'Volver a la Tierra', en: 'Back to Earth' }, wide: true },
				],
			},
		],
		stack: ['cplusplus', 'opengl'],
	},
};
