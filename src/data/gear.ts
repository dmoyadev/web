import type { Card, Suit } from './cards';
import { gearLogos, type GearName } from './generated/gear-logos';
import type { Text } from './projects';

/**
 * What each technology gives to a visitor's card. The first one they pick sets the type, the second
 * one adds its attack and the third one is the origin.
 */
interface Gear {
	suit: Exclude<Suit, 'spring'>;
	born: number;
	attack: {
		cost: number;
		name: Text;
		text: Text;
		hit: Text;
	};
	weak: Text;
	/** Credit for the logo, when its licence asks for it. */
	credit?: string;
}

const same = (text: string): Text => ({ es: text, en: text });
const text = (es: string, en: string): Text => ({ es, en });
const hit = (cost: number, name: Text, says: Text, damage: Text | string) => ({
	cost,
	name,
	text: says,
	hit: typeof damage === 'string' ? same(damage) : damage,
});

export const gear: Record<GearName, Gear> = {
	vue: {
		suit: 'screen',
		born: 2014,
		attack: hit(
			2,
			text('v-for sin key', 'v-for without a key'),
			text('Funciona. De momento.', 'It works. For now.'),
			':key',
		),
		weak: same('React ×2'),
		credit: 'Evan You, CC BY-NC-SA 4.0',
	},
	react: {
		suit: 'screen',
		born: 2013,
		attack: hit(
			2,
			same('useEffect'),
			text(
				'Se ejecuta dos veces, por si a la primera no te enteras.',
				'Runs twice, in case you missed it the first time.',
			),
			'×2',
		),
		weak: same('Vue ×2'),
	},
	angular: {
		suit: 'screen',
		born: 2016,
		attack: hit(
			3,
			text('Inyección', 'Injection'),
			text('Pide un servicio y le traen siete.', 'Asks for one service and gets seven.'),
			'×7',
		),
		weak: same('RxJS ×2'),
		credit: 'Google, CC BY 4.0',
	},
	svelte: {
		suit: 'screen',
		born: 2016,
		attack: hit(
			1,
			text('Truco de magia', 'Magic trick'),
			text('Compila y aquí no ha pasado nada.', 'Compiles, and nothing ever happened.'),
			'0 kB',
		),
		weak: text('InfoJobs ×2', 'job ads ×2'),
	},
	nuxt: {
		suit: 'screen',
		born: 2016,
		attack: hit(
			2,
			text('Autoimportar', 'Auto import'),
			text(
				'Nadie sabe de dónde sale, pero sale.',
				'Nobody knows where it comes from, but it comes.',
			),
			'auto',
		),
		weak: text('hidratación ×2', 'hydration ×2'),
	},
	next: {
		suit: 'screen',
		born: 2016,
		attack: hit(
			2,
			same('use client'),
			text(
				'Se pone arriba del todo y se acabaron las preguntas.',
				'Goes right at the top, and no more questions.',
			),
			'SSR',
		),
		weak: text('caché ×2', 'cache ×2'),
	},
	astro: {
		suit: 'screen',
		born: 2021,
		attack: hit(
			1,
			text('Islas', 'Islands'),
			text(
				'Cero JavaScript, menos el que hace falta.',
				'Zero JavaScript, except for the bit you need.',
			),
			'0 JS',
		),
		weak: same('SPA ×2'),
	},
	typescript: {
		suit: 'code',
		born: 2012,
		attack: hit(
			3,
			text('Genéricos', 'Generics'),
			text(
				'Empieza con una T y cuando levanta la cabeza es de noche.',
				'Starts with a T, looks up and it’s dark outside.',
			),
			'<T>',
		),
		weak: same('any ×2'),
	},
	javascript: {
		suit: 'code',
		born: 1995,
		attack: hit(
			1,
			text('Sumar', 'Adding up'),
			text(
				'0.1 + 0.2 = 0.30000000000000004. Casi.',
				'0.1 + 0.2 = 0.30000000000000004. Close enough.',
			),
			'NaN',
		),
		weak: same('== ×2'),
	},
	html: {
		suit: 'screen',
		born: 1993,
		attack: hit(
			1,
			text('Caja en caja', 'Box in a box'),
			text(
				'Un div con un div dentro, que lleva otro div.',
				'A div with a div inside, holding another div.',
			),
			'<div>',
		),
		weak: same('IE6 ×2'),
	},
	css: {
		suit: 'pocket',
		born: 1996,
		attack: hit(
			1,
			same('z-index'),
			text('Sube a 9999 y sigue saliendo por debajo.', 'Goes up to 9999 and it’s still behind.'),
			'9999',
		),
		weak: same('!important ×2'),
	},
	tailwind: {
		suit: 'pocket',
		born: 2017,
		attack: hit(
			2,
			text('Ristra de clases', 'String of classes'),
			text(
				'flex items-center justify-center. Y ya está en medio.',
				'flex items-center justify-center. There, centred.',
			),
			'p-4',
		),
		weak: text('leerlo ×2', 'reading it ×2'),
	},
	node: {
		suit: 'server',
		born: 2009,
		attack: hit(
			2,
			same('npm install'),
			text('Pide una cosa y le llegan novecientas.', 'Orders one thing and gets nine hundred.'),
			'+900',
		),
		weak: text('disco lleno ×2', 'full disk ×2'),
	},
	python: {
		suit: 'code',
		born: 1991,
		attack: hit(
			1,
			text('Importar', 'Import'),
			text(
				'Había una librería para eso. Siempre la hay.',
				'There was a library for that. There always is.',
			),
			'pip',
		),
		weak: text('tabuladores ×2', 'tabs ×2'),
	},
	java: {
		suit: 'server',
		born: 1995,
		attack: hit(
			4,
			text('Fábrica de fábricas', 'Factory factory'),
			text(
				'AbstractSingletonFactoryBean, para los amigos.',
				'AbstractSingletonFactoryBean, to its friends.',
			),
			'new',
		),
		weak: same('null ×2'),
	},
	php: {
		suit: 'server',
		born: 1995,
		attack: hit(
			2,
			text('Resucitar', 'Comeback'),
			text(
				'Lo dan por muerto todos los años y aquí sigue.',
				'Declared dead every single year. Still here.',
			),
			'$_$',
		),
		weak: text('modas ×2', 'trends ×2'),
		credit: 'Colin Viebrock, CC BY-SA 4.0',
	},
	go: {
		suit: 'server',
		born: 2009,
		attack: hit(
			2,
			same('if err != nil'),
			text('Otra vez. Y otra. Y otra.', 'Again. And again. And again.'),
			'nil',
		),
		weak: text('genéricos ×2', 'generics ×2'),
	},
	rust: {
		suit: 'server',
		born: 2015,
		attack: hit(
			3,
			text('Préstamo', 'Borrowing'),
			text(
				'El compilador le riñe, y encima tiene razón.',
				'The compiler tells it off, and it’s right too.',
			),
			'&mut',
		),
		weak: text('prisas ×2', 'deadlines ×2'),
		credit: 'Rust, CC BY 4.0',
	},
	ruby: {
		suit: 'code',
		born: 1995,
		attack: hit(
			1,
			text('Leído en voz alta', 'Read out loud'),
			text(
				'5.times { puts "ea" }. Lo entiende hasta tu tía.',
				'5.times { puts "hey" }. Even your aunt gets it.',
			),
			'×5',
		),
		weak: text('magia ×2', 'magic ×2'),
		credit: 'Yukihiro Matsumoto, CC BY-SA 2.5',
	},
	dotnet: {
		suit: 'server',
		born: 2002,
		attack: hit(
			3,
			text('Autocompletar', 'Autocomplete'),
			text(
				'Escribe un punto y sale el mundo entero.',
				'Types a dot and the whole world comes out.',
			),
			'C#',
		),
		weak: text('licencias ×2', 'licences ×2'),
	},
	laravel: {
		suit: 'server',
		born: 2011,
		attack: hit(
			2,
			same('php artisan'),
			text('Una orden y ya tienes media web hecha.', 'One command and half the website is done.'),
			'make',
		),
		weak: same('N+1 ×2'),
	},
	django: {
		suit: 'server',
		born: 2005,
		attack: hit(
			2,
			text('Panel de regalo', 'Free admin panel'),
			text(
				'Vas a hacer el panel y resulta que ya estaba.',
				'You go to build the panel and it was already there.',
			),
			'/admin',
		),
		weak: text('migraciones ×2', 'migrations ×2'),
	},
	cplusplus: {
		suit: 'code',
		born: 1985,
		attack: hit(
			4,
			text('Puntero suelto', 'Loose pointer'),
			text(
				'Apunta a donde no debe. Segmentation fault.',
				'Points where it shouldn’t. Segmentation fault.',
			),
			'0x0',
		),
		weak: text('memoria ×2', 'memory ×2'),
	},
	postgres: {
		suit: 'server',
		born: 1996,
		attack: hit(
			3,
			text('JOIN de siete tablas', 'Seven-table join'),
			text(
				'En doce milisegundos. Con índice, claro.',
				'In twelve milliseconds. With an index, of course.',
			),
			'12 ms',
		),
		weak: text('sin WHERE ×2', 'no WHERE ×2'),
	},
	mysql: {
		suit: 'server',
		born: 1995,
		attack: hit(
			4,
			same('DROP TABLE'),
			text('Calma, era la de pruebas. Creo.', 'Relax, it was the test one. I think.'),
			text('–1 tabla', '–1 table'),
		),
		weak: text('emojis ×2', 'emoji ×2'),
	},
	mongo: {
		suit: 'server',
		born: 2009,
		attack: hit(
			1,
			text('Sin esquema', 'No schema'),
			text(
				'Guarda lo que le eches. Luego ya veremos.',
				'Keeps whatever you throw at it. We’ll see later.',
			),
			'{ }',
		),
		weak: same('JOIN ×2'),
	},
	firebase: {
		suit: 'server',
		born: 2012,
		attack: hit(
			1,
			text('Sin servidor', 'Serverless'),
			text(
				'Servidor hay, pero no es asunto tuyo.',
				'There is a server. It’s just none of your business.',
			),
			'live',
		),
		weak: text('facturas ×2', 'invoices ×2'),
	},
	swift: {
		suit: 'pocket',
		born: 2014,
		attack: hit(
			2,
			text('Opcional', 'Optional'),
			text(
				'Una exclamación al final, y a rezar.',
				'An exclamation mark at the end, and fingers crossed.',
			),
			'?!',
		),
		weak: text('App Store ×2', 'App Store ×2'),
	},
	kotlin: {
		suit: 'pocket',
		born: 2011,
		attack: hit(
			2,
			text('Adiós, null', 'Goodbye, null'),
			text('Lo mismo que en Java, en la mitad de líneas.', 'Same as in Java, in half the lines.'),
			'–50%',
		),
		weak: same('Gradle ×2'),
	},
	flutter: {
		suit: 'pocket',
		born: 2017,
		attack: hit(
			2,
			text('Widget en widget', 'Widgets all the way'),
			text(
				'Cierra un paréntesis. Y otro. Y otro. Y otro.',
				'Closes a bracket. And another. And another.',
			),
			'))))',
		),
		weak: text('paréntesis ×2', 'brackets ×2'),
	},
	docker: {
		suit: 'server',
		born: 2013,
		attack: hit(
			3,
			text('En mi máquina va', 'Works on my machine'),
			text(
				'Pues se manda la máquina entera y arreglado.',
				'So ship the whole machine, and that’s that.',
			),
			':latest',
		),
		weak: text('disco lleno ×2', 'full disk ×2'),
	},
	kubernetes: {
		suit: 'server',
		born: 2014,
		attack: hit(
			5,
			text('Orquesta', 'Orchestra'),
			text(
				'Doce servidores para una web de tres páginas.',
				'Twelve servers for a three-page website.',
			),
			'×12',
		),
		weak: same('YAML ×2'),
	},
	linux: {
		suit: 'code',
		born: 1991,
		attack: hit(
			1,
			same('sudo'),
			text('Lo mismo de antes, pero ahora sí.', 'Same as before, only now it works.'),
			'root',
		),
		weak: text('impresoras ×2', 'printers ×2'),
	},
	git: {
		suit: 'code',
		born: 2005,
		attack: hit(
			4,
			same('push --force'),
			text('Aquí nadie ha visto nada.', 'Nobody saw a thing.'),
			'main',
		),
		weak: text('conflictos ×2', 'conflicts ×2'),
		credit: 'Jason Long, CC BY 3.0',
	},
	figma: {
		suit: 'pocket',
		born: 2016,
		attack: hit(
			2,
			same('final_v3_ok'),
			text('El diseño definitivo. Hasta mañana.', 'The definitive design. Until tomorrow.'),
			'v3',
		),
		weak: text('1 píxel ×2', '1 pixel ×2'),
	},
	wordpress: {
		suit: 'street',
		born: 2003,
		attack: hit(
			1,
			text('Otro plugin', 'Another plugin'),
			text('Para eso hay uno. Con ese ya van cuarenta.', 'There’s one for that. That makes forty.'),
			'+40',
		),
		weak: text('actualizar ×2', 'updates ×2'),
	},
};

export const gearNames = Object.keys(gear) as GearName[];

const stories: Text[] = [
	text('En su máquina funciona.', 'Works on their machine.'),
	text('Ahora mismo tiene 47 pestañas abiertas.', 'Has 47 tabs open right now.'),
	text('Nunca despliega en viernes. Casi nunca.', 'Never deploys on a Friday. Hardly ever.'),
	text(
		'Lee el error entero antes de buscarlo. O eso dice.',
		'Reads the whole error before searching for it. Allegedly.',
	),
	text('Arregla un fallo y salen dos.', 'Fixes one bug and two come out.'),
	text('Apagar y encender también es arreglar.', 'Turning it off and on again is fixing it.'),
	text('Ese TODO lo hace mañana.', 'That TODO gets done tomorrow.'),
	text(
		'Le puso «temporal» en 2019 y ahí sigue.',
		'Called it “temporary” in 2019. It’s still there.',
	),
];
const toughs: Text[] = [
	text('reuniones –30', 'meetings –30'),
	same('deadlines –20'),
	same('Excel –30'),
	same('Slack –20'),
	same('spam –40'),
	text('lunes –10', 'Mondays –10'),
];

/** Same name and same picks, same card. */
function seed(from: string) {
	let hash = 2166136261;
	for (const char of from) {
		hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
	}
	return hash >>> 0;
}

export const NAME_LENGTH = 18;

/** Width in average letters: an M takes more than twice the room of an i. */
function letters(name: string) {
	const ctx = document.createElement('canvas').getContext('2d')!;
	ctx.font = '400 100px "Tilt Warp", sans-serif';
	return ctx.measureText(name).width / 55;
}

export function guest(name: string, picked: GearName[]): Card {
	const [first, second, third] = picked.map((pick) => gear[pick]);
	const who = name.trim();
	const luck = seed(who.toLowerCase() + picked.join());
	const credits = [
		...new Set(
			picked
				.map((pick) => gear[pick].credit && `${gearLogos[pick].label}: ${gear[pick].credit}`)
				.filter(Boolean),
		),
	].join(' · ');
	return {
		id: 'guest',
		gear: picked,
		wide: letters(who),
		suit: first!.suit,
		rarity: 'rare',
		stage: text('Invitada', 'Guest'),
		from: text(
			`Evoluciona de ${gearLogos[picked[2]!].label}`,
			`Evolves from ${gearLogos[picked[2]!].label}`,
		),
		name: who
			? same(who)
			: text('¿Tu nombre?', 'Your name?'),
		born: [first!.born],
		line: text('Edición especial · Hecha en dmoya.dev', 'Special edition · Made at dmoya.dev'),
		attacks: [first!.attack, second!.attack],
		weak: third!.weak,
		tough: toughs[luck % toughs.length]!,
		flee: 1 + ((luck >>> 4) % 3),
		story: stories[(luck >>> 8) % stories.length]!,
		credit: credits ? same(credits) : undefined,
	};
}
