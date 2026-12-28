/**
 * Takes the raw pictures for the icons, the sharing images and the posters. After that, pictures.py finishes them.
 *
 *   npm run dev                       in one terminal
 *   npx vite -c dev/vite.config.ts    in another one
 *   node dev/pictures.mjs             all of them, or only some: node dev/pictures.mjs icon og-es
 *
 * It needs Playwright with its Chromium. It is not in package.json because the page does not use it.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const raw = name => fileURLToPath(new URL(`raw/${name}`, import.meta.url));
const save = (name, data) => writeFileSync(raw(name), Buffer.from(data.split(',')[1], 'base64'));
const ALL = ['icon', 'og-es', 'og-en', 'dani', 'ea'];

/** Only the word, his head and the headline. */
const POSTER = `.top, .talk, .binding, .hero__side { display: none !important; }
.hero { min-height: 630px !important; padding: 24px 60px 40px !important; }
.hero__text { grid-template-columns: 1fr !important; margin-top: 14px !important; text-align: center; }
.hero__title { font-size: 58px !important; }`;

async function icon(browser) {
	const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
	await page.goto('http://127.0.0.1:5612/dev/icon.html');
	await page.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
	save('icon.png', await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png')));
}

async function open(browser, options, css) {
	const page = await browser.newPage(options);
	await page.goto('http://127.0.0.1:5611/');
	if (css) {
		await page.addStyleTag({ content: css });
	}
	await page.waitForFunction(() => document.documentElement.classList.contains('is-ready'), null, { timeout: 20000 });
	return page;
}

const smile = page => page.evaluate(() => {
	const { stage } = window;
	stage.stop();
	stage.calm = true;
	stage.advance(3.2);
	stage.feel('happy', 9);
	stage.advance(1.2);
});

async function share(browser, lang) {
	const page = await open(browser, { viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1.5, locale: 'es-ES' }, POSTER);
	if (lang === 'en') {
		await page.evaluate(() => document.querySelector('.lang a[lang=en]').click());
	}
	await page.waitForTimeout(900);
	await smile(page);
	await page.waitForTimeout(600);
	await page.evaluate(() => window.stage.draw());
	await page.screenshot({ path: raw(`og-${lang}.png`) });
}

/** What people see without WebGL or without JavaScript. */
async function still(browser, name) {
	const page = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.6, locale: 'es-ES' });
	await page.waitForTimeout(900);
	await smile(page);
	if (name === 'ea') {
		await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
		await page.waitForTimeout(300);
		await page.evaluate(() => {
			const { stage } = window;
			stage.pile.rained = true;
			stage.advance(3);
			stage.feel('happy', 9);
			stage.advance(1);
		});
	}
	save(`${name}.png`, await page.evaluate(() => {
		const { stage } = window;
		stage.pile.group.visible = false;
		stage.draw();
		return stage.renderer.domElement.toDataURL('image/png');
	}));
}

mkdirSync(raw(''), { recursive: true });
const wanted = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const name of wanted.length ? wanted : ALL) {
	await (name === 'icon' ? icon(browser) : name.startsWith('og-') ? share(browser, name.slice(3)) : still(browser, name));
	console.log(`dev/raw/${name}.png`);
}
await browser.close();
