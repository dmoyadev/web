import type { Text } from './projects';

/**
 * The screenshots of the projects, made by dev/shots.py. Everything in them is made up: names, numbers, messages and pets.
 * `browser` is a window of 16 by 10, `phone` a whole phone and `panel` the side panel of Chrome.
 */
export type ShotKind = 'browser' | 'phone' | 'panel';

interface Shot {
	kind: ShotKind;
	/** What can be seen, for whoever cannot see it. */
	alt: Text;
	/** What the address bar says. */
	bar?: string;
	/** How tall it is with a width of one, if it is not like the rest of its kind. */
	ratio?: number;
}

const shot = (kind: ShotKind, es: string, en: string, bar?: string, ratio?: number): Shot => ({ kind, alt: { es, en }, bar, ratio });

export const shots = {
	'gobernansa-comunidad': shot('browser', 'La ficha de una comunidad en gobernança: siete incidencias sin resolver, el balance del año con sus gráficas, las inspecciones que vencen pronto y lo que se debe.', 'A building in gobernança: seven open incidents, this year’s balance with its charts, the inspections that are due soon and the money owed.', 'gobernança'),
	'gobernansa-junta': shot('browser', 'La convocatoria de una junta extraordinaria, con su fecha, su lugar, el enlace para unirse y un punto del orden del día que se vota.', 'Calling an extraordinary meeting, with its date, its place, the link to join and an item on the agenda that gets voted.', 'gobernança'),
	'gobernansa-averias': shot('browser', 'La lista de incidencias de una comunidad, de la más antigua a la más nueva, cada una con su prioridad y su estado.', 'The list of incidents of a building, from the oldest to the newest, each with its priority and its status.', 'gobernança'),
	'gobernansa-morosidad': shot('browser', 'La deuda de una comunidad repartida por antigüedad, con los intereses de demora al lado.', 'What a building is owed, split by age, with the late payment interest next to it.', 'gobernança'),
	'gobernansa-obligaciones': shot('browser', 'Las obligaciones de una comunidad: dos inspecciones vencidas y cinco que vencen en los próximos treinta días.', 'The obligations of a building: two overdue inspections and five more due in the next thirty days.', 'gobernança'),
	'gobernansa-inicio': shot('phone', 'La portada de la app del vecino, con sus pagos pendientes, la próxima junta y un botón para dar un aviso.', 'The front page of the neighbours’ app, with pending payments, the next meeting and a button to report a problem.'),
	'gobernansa-reservas': shot('phone', 'La reserva de la pista de pádel, con los días de la semana y las horas libres.', 'Booking the padel court, with the days of the week and the free slots.'),
	'gobernansa-convocatoria': shot('phone', 'La convocatoria de una junta en el móvil, con los botones de asistiré, no asistiré y delego mi voto.', 'A meeting notice on the phone, with buttons for coming, not coming and handing over the vote.'),
	'gobernansa-aviso': shot('phone', 'El primer paso para dar un aviso: elegir qué ha pasado, de una luz fundida a un ruido.', 'The first step of a report: choosing what happened, from a dead light bulb to a noise.'),
	'gobernansa-incidencias': shot('phone', 'Los avisos de la comunidad en el móvil, con los votos de los vecinos y por dónde va cada uno.', 'The building’s reports on the phone, with the neighbours’ votes and how each one is going.'),
	'lnx-inicio': shot('browser', 'La portada de la documentación de lnx, con un lince asomado a un formulario.', 'The front page of the lnx docs, with a lynx peeking over a form.', 'lnx.dmoya.dev'),
	'lnx-piezas': shot('browser', 'Un puñado de componentes de lnx: un calendario, un menú, unas pestañas, interruptores y botones.', 'A handful of lnx components: a calendar, a menu, some tabs, switches and buttons.', 'lnx.dmoya.dev'),
	'lnx-temas': shot('browser', 'El taller de temas de lnx, con cuatro colores, el contraste de cada uno y los componentes ya pintados con ellos.', 'The lnx theme builder, with four colours, the contrast of each and the components already painted with them.', 'lnx.dmoya.dev'),
	'lnx-docs': shot('browser', 'La página del selector de fechas en la documentación de lnx, con el ejemplo y su código.', 'The date picker page in the lnx docs, with the example and its code.', 'lnx.dmoya.dev'),
	'inbox-calendar': shot('panel', 'La lista de correos de Multi-Inbox sobre papel claro.', 'The Multi-Inbox list on light paper.'),
	'inbox-dark': shot('panel', 'La misma lista de correos en negro, con letra de máquina.', 'The same list of emails in black, in a typewriter font.'),
	'inbox-oled': shot('panel', 'La misma lista de correos en negro puro.', 'The same list of emails in pure black.'),
	'inbox-nord': shot('panel', 'La misma lista de correos en gris azulado.', 'The same list of emails in a bluish grey.'),
	'inbox-slate': shot('panel', 'La misma lista de correos en azul noche.', 'The same list of emails in midnight blue.'),
	'inbox-minimal': shot('panel', 'La misma lista de correos en blanco.', 'The same list of emails in white.'),
	'inbox-resumen': shot('panel', 'Un correo abierto en Multi-Inbox, con sus tres puntos clave arriba.', 'An email open in Multi-Inbox, with its three key points at the top.'),
	'inbox-summary': shot('panel', 'Un correo abierto en Multi-Inbox, con sus tres puntos clave arriba.', 'An email open in Multi-Inbox, with its three key points at the top.'),
	'tranvia-inicio': shot('browser', 'La portada de la web del tranvía: Jaén de noche, con el castillo y la catedral, y un buscador que dice que el viaje entero son 16 minutos.', 'The front page of the tram site: Jaén at night, with its castle and its cathedral, and a planner saying the whole trip takes 16 minutes.', 'tranviajaen.webya.es'),
	'tranvia-paradas': shot('browser', 'Las paradas del tranvía, de sur a norte, con lo que hay cerca de cada una y un mapa de la línea.', 'The tram stops, from south to north, with what’s near each of them and a map of the line.', 'tranviajaen.webya.es'),
	'tranvia-movil': shot('phone', 'La web del tranvía en el móvil: en servicio ahora, y los últimos salen a las 23:00.', 'The tram site on a phone: running now, last trams leave at 23:00.'),
	'tranvia-horario': shot('phone', 'El horario del tranvía, con el primero y el último de cada día.', 'The tram timetable, with the first and the last one of each day.'),
	'tranvia-mapa': shot('phone', 'El mapa de la línea, con sus diez paradas sobre las calles de Jaén.', 'The map of the line, with its ten stops over the streets of Jaén.'),
	'evenross-inicio': shot('browser', 'La portada de Even Ross: un traje hecho de líneas, sin nadie dentro, y la frase «Nadie es imprescindible».', 'The front page of Even Ross: a suit made of lines with nobody in it, and the words “Nadie es imprescindible”, nobody is indispensable.', 'evenross.com'),
	'evenross-tienda': shot('browser', 'La tienda de Even Ross, con una consultoría privada por 1.000 € y unos fondos de videollamada gratis.', 'The Even Ross shop, with private consulting for €1,000 and free video call backgrounds.', 'evenross.com'),
	'evenross-proceso': shot('browser', 'El proceso de selección de Even Ross. Dice: «Nadie ha superado este proceso».', 'The Even Ross hiring process. It says “Nadie ha superado este proceso”: Nobody has passed it.', 'evenross.com'),
	'evenross-movil': shot('phone', 'La portada de Even Ross en el móvil, con el traje vacío.', 'The front page of Even Ross on a phone, with the empty suit.'),
	'gitlab-chat': shot('browser', 'Una conversación en la que tres enlaces de GitLab se ven como tarjetas, con su título, su estado y sus aprobaciones.', 'A chat where three GitLab links show up as cards, with their title, their status and their approvals.', 'chat'),
	'bitbucket-cobertura': shot('browser', 'Un informe de cobertura abierto en el navegador, con el árbol de archivos a la izquierda.', 'A coverage report open in the browser, with the file tree on the left.', 'coverage/index.html'),
	'bitbucket-tests': shot('browser', 'Un informe de tests: 126 pasan, uno se salta y otro falla, con su error debajo.', 'A test report: 126 pass, one is skipped and another one fails, with its error underneath.', 'junit.xml'),
	'gudbooks-buscar': shot('phone', 'La búsqueda de güdbooks, con las portadas de nueve clásicos.', 'The güdbooks search, with the covers of nine classics.'),
	'gudbooks-libro': shot('phone', 'La ficha del Quijote en güdbooks: 1056 páginas, publicado en 1605.', 'Don Quixote in güdbooks: 1056 pages, published in 1605.'),
	'genoma-inicio': shot('phone', 'La familia de Afrodita en genoma, ordenada por grados: su pareja, sus hijos, sus suegros y sus cuñados.', 'Aphrodite’s family in genoma, sorted by degree: her partner, her children, her parents-in-law and the rest.'),
	'genoma-zeus': shot('phone', 'La ficha de Zeus en genoma, con sus padres, sus hermanos y su pareja.', 'Zeus in genoma, with his parents, his siblings and his partner.'),
	'gas-inicio': shot('phone', 'Un Seat 600 en gas!, con sus kilómetros y lo que ha costado el litro en cada repostaje.', 'A Seat 600 in gas!, with its mileage and what a litre cost every time.'),
	'gas-repostaje': shot('phone', 'Un repostaje nuevo en gas!, con el último encima, en forma de tique.', 'A new fill-up in gas!, with the last one above it, drawn as a receipt.'),
	'ikamu-actividades': shot('browser', 'Seis actividades de ikamu, con sus participantes, su duración y su categoría.', 'Six activities in ikamu, with how many people they take, how long they last and their category.', 'ikamu'),
	'jaenrss-lector': shot('browser', 'JaenRSS, con el periódico a elegir, los botones para el tamaño de letra y dos noticias.', 'JaenRSS, with the newspapers to choose from, the buttons for the font size and two pieces of news.', 'JaenRSS'),
	'jaenrss-movil': shot('phone', 'Las noticias de JaenRSS en el móvil.', 'The news in JaenRSS on a phone.'),
	'mascotas-lista': shot('browser', 'Seis animales en adopción, tres perros y tres gatos, con su nombre, su raza y su edad.', 'Six animals up for adoption, three dogs and three cats, with their name, breed and age.', 'Animal Adoption'),
	'iartists-cuentas': shot('browser', 'El panel de cuentas de iArtistsOnTheWay: una tabla con diez artistas, salas y promotores inventados.', 'The iArtistsOnTheWay accounts panel: a table with ten made-up artists, venues and promoters.', 'iArtistsOnTheWay', 871 / 1269),
	'paytks-perfil': shot('phone', 'El perfil de PayTKS en el móvil, en rojo y morado, con los documentos, los datos y las direcciones.', 'The PayTKS profile on a phone, in red and purple, with the documents, the details and the addresses.', undefined, 664 / 371),
	'solar-planetas': shot('browser', 'El sol y cuatro planetas en el espacio, con satélites y naves alrededor.', 'The sun and four planets in space, with satellites and ships around them.', 'Sistema solar'),
} satisfies Record<string, Shot>;

export type ShotName = keyof typeof shots;

const files = import.meta.glob<string>('../assets/shots/*.webp', { eager: true, query: '?url', import: 'default' });
/** How tall each kind is, with a width of one. */
const ratios: Record<ShotKind, number> = { browser: 900 / 1440, phone: 1477 / 720, panel: 1303 / 720 };
/** Each picture comes in two sizes, which are written in the names of the files. */
const widths: Record<string, number[]> = {};
for (const path of Object.keys(files)) {
	const [, name, width] = path.match(/([\w-]+)-(\d+)\.webp$/)!;
	(widths[name!] ??= []).push(Number(width));
}

/** What an <img> needs to know. */
export function picture(name: ShotName) {
	const wide = widths[name]!.sort((a, b) => a - b);
	const most = wide.at(-1)!;
	const url = (w: number) => files[`../assets/shots/${name}-${w}.webp`]!;
	return { src: url(most), srcset: wide.map(w => `${url(w)} ${w}w`).join(', '), width: most, height: Math.round(most * (shots[name].ratio ?? ratios[shots[name].kind])) };
}
