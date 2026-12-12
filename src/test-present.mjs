// Plays the animated HTML (out/<deck>.html) in Chromium, one click after the other like a speaker, and checks that every
// click comes to rest exactly on its PDF page (out/<deck>-slides/NNN.png). Also fails on script errors.
// Usage: npm run test:present -- --deck <name> [--frames]   (--frames also saves a frame from the middle of each
// animation to out/<deck>-motion/, to look at the motion itself)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import { chromePath } from './chrome.mjs';
import { getDeck } from './decks.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const i = process.argv.indexOf('--deck');
const name = i >= 0 ? process.argv[i + 1] : null;
const frames = process.argv.includes('--frames');
if (!name) {
	console.error('Usage: npm run test:present -- --deck <name> [--frames]');
	process.exit(1);
}
const deck = await getDeck(name);
const html = path.join(ROOT, 'out', `${deck.file}.html`);
const pngDir = path.join(ROOT, 'out', `${deck.file}-slides`);
if (!fs.existsSync(html) || !fs.existsSync(pngDir)) {
	console.error(`Build the deck and its player first: node src/build.mjs --deck ${name} && npm run present -- --deck ${name}`);
	process.exit(1);
}
const frameDir = path.join(ROOT, 'out', `${deck.file}-motion`);
if (frames) {
	fs.rmSync(frameDir, { recursive: true, force: true });
	fs.mkdirSync(frameDir, { recursive: true });
}

/** Share of pixels that differ by more than a hair (anti-aliasing of a moved glyph is not a hair). */
function differs(a, b) {
	const x = PNG.sync.read(a), y = PNG.sync.read(b);
	if (x.width !== y.width || x.height !== y.height) {
		return 1;
	}
	let n = 0;
	for (let k = 0; k < x.data.length; k += 4) {
		if (Math.abs(x.data[k] - y.data[k]) > 24 || Math.abs(x.data[k + 1] - y.data[k + 1]) > 24 || Math.abs(x.data[k + 2] - y.data[k + 2]) > 24) {
			n++;
		}
	}
	return n / (x.width * x.height);
}

const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--headless=new', '--hide-scrollbars', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.route('**/*', route => ['file:', 'data:', 'about:'].includes(new URL(route.request().url()).protocol) ? route.continue() : route.abort());
await page.goto(pathToFileURL(html).href);
await page.waitForFunction(() => window.deck && document.querySelector('.slide.is-current'), null, { timeout: 60000 });
await page.evaluate(() => document.getElementById('hint')?.remove());
const total = await page.evaluate(() => window.deck.pages);
const pngs = fs.readdirSync(pngDir).filter(f => f.endsWith('.png')).sort();
if (pngs.length !== total) {
	console.error(`The player has ${total} pages, out/${deck.file}-slides/ has ${pngs.length}: rebuild both.`);
	process.exit(1);
}
const bad = [];
let animated = 0;
for (let n = 0; n < total; n++) {
	if (n > 0) {
		await page.evaluate(k => window.deck.go(k), n);
	}
	const running = await page.evaluate(() => document.getAnimations().length);
	if (running) {
		animated++;
		if (frames) {
			await page.waitForTimeout(220);
			await page.screenshot({ path: path.join(frameDir, `${String(n + 1).padStart(3, '0')}-mid.png`) });
		}
	}
	await page.evaluate(() => window.deck.idle());
	await page.waitForTimeout(40);
	const shot = await page.screenshot();
	const share = differs(shot, fs.readFileSync(path.join(pngDir, pngs[n])));
	if (share > 0.0005) {
		bad.push({ n: n + 1, share });
		fs.writeFileSync(path.join(ROOT, 'out', `${deck.file}-present-${String(n + 1).padStart(3, '0')}.png`), shot);
	}
}
await browser.close();
console.log(`${deck.title}: ${total} pages played, ${animated} with motion`);
for (const b of bad) {
	console.log(`  page ${String(b.n).padStart(3)}  does not come to rest on its PDF page (${(b.share * 100).toFixed(2)} % of pixels differ; saved out/${deck.file}-present-${String(b.n).padStart(3, '0')}.png)`);
}
for (const e of errors) {
	console.log(`  script error: ${e}`);
}
if (frames) {
	console.log(`Frames from the middle of each animation: out/${deck.file}-motion/`);
}
console.log(`Player: ${bad.length || errors.length ? `${bad.length + errors.length} problem(s)` : 'clean'}`);
process.exit(bad.length || errors.length ? 1 : 0);
