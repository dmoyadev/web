/**
 * Raw pictures for the icons, the sharing images and the posters. pictures.py finishes them.
 * Needs npm run dev and npm run preview:models running, and Playwright with Chromium (not in
 * package.json).
 * node tools/assets/pictures.mjs [icon og-es projects ...]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const raw = (name) => fileURLToPath(new URL(`raw/${name}`, import.meta.url));
const save = (name, data) => writeFileSync(raw(name), Buffer.from(data.split(',')[1], 'base64'));
const ALL = [
	'icon',
	'favicon',
	'og-es',
	'og-en',
	'dani-wide',
	'dani-tall',
	'ea',
	'projects',
];

/**
 * Sharing image. Some places trim the edges and show it small, so it needs air around and big text.
 */
const POSTER = `.top, .talk, .binding, .hero__side { display: none !important; }
.hero { display: block !important; height: 630px; min-height: 0 !important; padding: 38px 60px 0 !important; }
.hero__word { height: 392px; min-height: 0 !important; }
.hero__text { display: block !important; max-width: none !important; margin: 15px 0 0 !important; text-align: center; }
.hero__title { font-size: 58px !important; }
.share { display: flex; justify-content: space-between; align-items: center; margin: 15px auto 0; font-size: 33px; line-height: 1; }
.share .spring-button { font-size: 28px; }
.share i { display: inline-block; width: 12px; height: 12px; margin: 0 15px 4px; border-radius: 50%; background: var(--pink); }`;

async function icon(browser) {
	const page = await browser.newPage({
		viewport: { width: 1024, height: 1024 },
	});
	await page.goto('http://127.0.0.1:5612/tools/preview/icon.html');
	await page.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
	save(
		'icon.png',
		await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png')),
	);
}

/** For the browsers that don't take the SVG. */
async function favicon(browser) {
	const page = await browser.newPage({
		viewport: { width: 480, height: 480 },
	});
	await page.goto('http://127.0.0.1:5611/favicon.svg');
	await page.screenshot({ path: raw('favicon.png'), omitBackground: true });
}

async function open(browser, options, css) {
	const page = await browser.newPage(options);
	await page.goto('http://127.0.0.1:5611/');
	if (css) {
		await page.addStyleTag({ content: css });
	}
	await page.waitForFunction(() => document.documentElement.classList.contains('is-ready'), null, {
		timeout: 20000,
	});
	return page;
}

const smile = (page) =>
	page.evaluate(() => {
		const { stage } = window;
		stage.stop();
		stage.calm = true;
		/* Looking at the camera */
		stage.glance = { x: 0, y: 0, next: Infinity };
		stage.advance(3.2);
		stage.feel('happy', 9);
		stage.advance(1.2);
	});

async function share(browser, lang) {
	const page = await open(
		browser,
		{
			viewport: { width: 1200, height: 630 },
			deviceScaleFactor: 1.5,
			locale: 'es-ES',
		},
		POSTER,
	);
	if (lang === 'en') {
		await page.evaluate(() => document.querySelector('.lang a[lang=en]').click());
	}
	await page.evaluate(async (lang) => {
		const { dictionaries } = await import('/src/i18n/index.ts');
		const line = document.createElement('div');
		const button = document.querySelector('.hero .spring-button').cloneNode(true);
		button.querySelector('.spring-button__cap').textContent = 'dmoya.dev';
		line.className = 'share';
		const dot = document.createElement('i');
		const who = document.createElement('span');
		who.append('Dani Moya', dot, dictionaries[lang].meta.job);
		line.append(who, button);
		/* As wide as the headline */
		const words = [...document.querySelectorAll('.hero__title .tilt__word')].map((word) =>
			word.getBoundingClientRect(),
		);
		line.style.width = `${Math.max(...words.map((rect) => rect.right)) - Math.min(...words.map((rect) => rect.left))}px`;
		document.querySelector('.hero__text').append(line);
	}, lang);
	await page.waitForTimeout(900);
	await smile(page);
	await page.waitForTimeout(600);
	await page.evaluate(() => {
		const { stage } = window;
		const { x, y } = stage.name.userData;
		for (const bit of stage.bits) {
			/* A loose spring right over the d looks like an accent */
			if (
				bit.screenX > x + stage.xh * 0.2 &&
				bit.screenX < x + stage.xh * 1.2 &&
				bit.screenY < y - stage.xh * 1.4
			) {
				bit.coil.mesh.visible = false;
			}
		}
		stage.draw();
	});
	await page.screenshot({ path: raw(`og-${lang}.png`) });
}

/**
 * First frame of the 3D, which takes over from this picture. Measured in letters, from the left of
 * the d and from the floor. Same numbers as in Stage.measure(): 5.2 × 2.69, or 4.75 × 3.98 if it's
 * tall.
 */
const FRAMES = {
	'dani-wide': {
		viewport: { width: 1440, height: 900 },
		sharp: 2,
		left: -0.57,
		right: 4.63,
		bottom: -0.19,
		top: 2.5,
	},
	'dani-tall': {
		viewport: { width: 390, height: 844 },
		sharp: 4,
		left: -0.18,
		right: 4.57,
		bottom: -0.19,
		top: 3.79,
	},
};

async function first(browser, name) {
	const { viewport, ...frame } = FRAMES[name];
	const page = await open(browser, { viewport, locale: 'es-ES', reducedMotion: 'reduce' });
	save(
		`${name}.png`,
		await page.evaluate((font) => {
			const { stage } = window;
			stage.stop();
			stage.renderer.setPixelRatio(font.sharp);
			stage.renderer.setSize(stage.W, stage.H, false);
			Object.assign(stage, { entered: false, time: 0 });
			stage.enter();
			stage.stop();
			for (const bit of stage.bits) {
				bit.coil.mesh.visible = false;
			}
			stage.draw();
			const { x, y } = stage.name.userData;
			const scale = stage.xh * font.sharp;
			const picture = document.createElement('canvas');
			picture.width = Math.round((font.right - font.left) * scale);
			picture.height = Math.round((font.top - font.bottom) * scale);
			picture
				.getContext('2d')
				.drawImage(
					stage.renderer.domElement,
					-(x * font.sharp + font.left * scale),
					-(y * font.sharp - font.top * scale),
				);
			return picture.toDataURL('image/png');
		}, frame),
	);
}

/** The goodbye without WebGL or JavaScript. */
async function goodbye(browser, name) {
	const page = await open(browser, {
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1.6,
		locale: 'es-ES',
	});
	await page.waitForTimeout(900);
	await smile(page);
	await page.evaluate(() =>
		scrollTo({
			top: document.documentElement.scrollHeight,
			behavior: 'instant',
		}),
	);
	await page.waitForTimeout(300);
	await page.evaluate(() => {
		const { stage } = window;
		stage.pile.rained = true;
		stage.advance(3);
		stage.feel('happy', 9);
		stage.advance(1);
	});
	save(
		`${name}.png`,
		await page.evaluate(() => {
			const { stage } = window;
			stage.pile.group.visible = false;
			stage.draw();
			return stage.renderer.domElement.toDataURL('image/png');
		}),
	);
}

/**
 * Top of each project page. A few have another name in English, so another picture.
 * Only some: OG=lnx,gobernansa node tools/assets/pictures.mjs projects
 */
const TOP = `.page__top, .neck, .page__lead, .page__hero .buttons, .binding, .page__body, .page__next { display: none !important; }
.page__hero { box-sizing: border-box; height: 630px; min-height: 0 !important; padding: 44px 60px 104px 64px !important; gap: 40px !important; }
.page__hero .card__label { margin-bottom: 22px; font-size: 21px; }
.page__name { font-size: min(calc(540px / var(--longest) * 1.62), 150px) !important; }
.page__toy { height: 482px !important; }
.page__hero.has-phone .stand { width: 226px !important; }
.sign { position: absolute; left: 64px; bottom: 42px; display: flex; align-items: center; gap: 14px; color: #131415; font: 400 30px/1 var(--display); }
.sign svg { width: 40px; height: 50px; }
.sign b { padding: 7px 16px 9px; border-radius: 14px; background: #131415; color: #f6f2e7; font: 700 23px/1.2 var(--text); }`;

async function projects(browser) {
	mkdirSync(raw('og'), { recursive: true });
	const source = await (await fetch('http://127.0.0.1:5611/src/data/projects.ts')).text();
	const { all } = await import(
		`data:text/javascript;base64,${Buffer.from(source.replace(/^import .*$/gm, '').replace(/\n\/\/# sourceMapping.*$/s, '')).toString('base64')}`,
	);
	const jobs = all
		.flatMap(({ id, name }) => [
			[`/proyectos/${id}/`, id],
			...(name.en === name.es
				? []
				: [[`/en/projects/${id}/`, `${id}-en`]]),
		])
		.filter(([, name]) => !process.env.OG || process.env.OG.split(',').includes(name));
	await Promise.all(
		Array.from({ length: 4 }, async () => {
			for (let job = jobs.shift(); job; job = jobs.shift()) {
				const [path, name] = job;
				const page = await browser.newPage({
					viewport: { width: 1200, height: 630 },
					deviceScaleFactor: 2,
					reducedMotion: 'reduce',
				});
				await page.goto(`http://127.0.0.1:5611${path}`);
				await page.addStyleTag({ content: TOP });
				await page.evaluate(() => {
					const sign = document.createElement('div');
					sign.className = 'sign';
					sign.append(
						document.querySelector('.logo-mark').cloneNode(true),
						'Dani Moya',
						Object.assign(document.createElement('b'), { textContent: 'dmoya.dev' }),
					);
					document.querySelector('.page__hero').append(sign);
				});
				await page.mouse.move(5, 5);
				await page.mouse.move(9, 9);
				/* The toys take a while to build */
				await page.waitForTimeout(3600);
				await page.waitForFunction(
					() =>
						[...document.querySelectorAll('.page__hero img')].every(
							(image) => image.complete && image.naturalWidth,
						),
					null,
					{ timeout: 9000 },
				);
				await page.screenshot({ path: raw(`og/${name}.png`) });
				await page.close();
			}
		}),
	);
}

mkdirSync(raw(''), { recursive: true });
const wanted = process.argv.slice(2);
const browser = await chromium.launch({
	args: [
		'--use-gl=angle',
		'--use-angle=swiftshader',
		'--enable-unsafe-swiftshader',
		'--ignore-gpu-blocklist',
	],
});
for (const name of wanted.length ? wanted : ALL) {
	await (name === 'icon'
		? icon(browser)
		: name === 'favicon'
			? favicon(browser)
			: name.startsWith('og-')
				? share(browser, name.slice(3))
				: name === 'ea'
					? goodbye(browser, name)
					: name === 'projects'
						? projects(browser)
						: first(browser, name));
	console.log(`tools/assets/raw/${name === 'projects' ? 'og/' : `${name}.png`}`);
}
await browser.close();
