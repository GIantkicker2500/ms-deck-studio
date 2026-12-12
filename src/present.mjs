// The animated HTML player: one self-contained file (styles, fonts and pictures inside) that plays a built deck in a
// browser, with the motion in theme/motion.css. The pages are the very pages of the PDF; motion only says where each
// element comes from, so every click comes to rest on its PDF page (npm run test:present checks that).
// Usage: node src/build.mjs --deck <name>, then npm run present -- --deck <name>   ->  out/<name>.html
// Keys: right, space, click = next · left = back · a number then Enter = that slide · F = full screen ·
// S = speaker notes in a second window · B = black screen · Home / End.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getDeck } from './decks.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const i = process.argv.indexOf('--deck');
const name = i >= 0 ? process.argv[i + 1] : null;
if (!name) {
	console.error('Usage: npm run present -- --deck <name>   (build the deck first)');
	process.exit(1);
}
const deck = await getDeck(name);
const buildDir = path.join(ROOT, 'build');
const htmlPath = path.join(buildDir, `${deck.file}.html`);
const metaPath = path.join(buildDir, `${deck.file}.meta.json`);
if (!fs.existsSync(htmlPath) || !fs.existsSync(metaPath)) {
	console.error(`No build of "${name}" yet: run node src/build.mjs --deck ${name} first.`);
	process.exit(1);
}
const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
let html = fs.readFileSync(htmlPath, 'utf8');

const MIME = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const missing = new Set();
/** A file next to `from` (a folder) as a data: URL, or null if it isn't there. */
function inline(ref, from) {
	if (/^(data:|https?:|#)/.test(ref)) {
		return null;
	}
	const file = ref.startsWith('file:') ? fileURLToPath(ref) : path.resolve(from, decodeURIComponent(ref.split(/[?#]/)[0]));
	if (!fs.existsSync(file)) {
		missing.add(path.relative(ROOT, file));
		return null;
	}
	const mime = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
	return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}
/** url(...) in CSS, resolved from the folder the CSS lives in. Aptos is never embedded: its licence covers documents
 * (the PDF), not web pages, so the player uses the copy installed on the machine, or the fallback below. */
function inlineCss(css, from) {
	css = css.replace(/@font-face\s*{[^}]*Aptos[^}]*}/g, '');
	return css.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, ref) => {
		const data = inline(ref, from);
		return data ? `url("${data}")` : m;
	});
}

// Stylesheets: linked theme files and the palette become inline styles.
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => {
	const file = path.resolve(buildDir, href);
	return `<style>\n${inlineCss(fs.readFileSync(file, 'utf8'), path.dirname(file))}\n</style>`;
});
html = html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (m, attrs, css) => `<style${attrs}>${inlineCss(css, buildDir)}</style>`);
// Pictures and inline styles with url(...).
html = html.replace(/(<(?:img|source|video)\b[^>]*\bsrc=")([^"]+)(")/g, (m, a, ref, b) => `${a}${inline(ref, buildDir) ?? ref}${b}`);
html = html.replace(/style="([^"]*url\([^"]*)"/g, (m, style) => `style="${inlineCss(style.replace(/&quot;/g, '"'), buildDir).replace(/"/g, '&quot;')}"`);

// The player keeps the build's fonts. Built with Inter (font: 'inter' or DECK_FONT=inter), it looks the same on every
// machine; built with the Aptos / Segoe UI stack, another machine may pick another font and wrap text differently.
const portable = meta.font === 'inter';
const motionCss = fs.readFileSync(path.join(ROOT, 'theme/motion.css'), 'utf8');

const PLAYER_CSS = `

html, body.present { margin: 0; width: 100%; height: 100%; overflow: hidden; background: #000; }
body.present #stage { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }
body.present .slide { position: absolute !important; left: 0; top: 0; margin: 0 !important; display: none; }
body.present .slide.is-current { display: block; }
body.present.black #stage { visibility: hidden; }
body.present #jump { position: fixed; right: 24px; bottom: 24px; padding: 10px 18px; border-radius: 12px; background: rgba(0, 0, 0, .72); color: #fff; font: 600 22px/1.2 var(--sans); display: none; z-index: 9; }
body.present #jump.on { display: block; }
body.present #hint { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); padding: 8px 16px; border-radius: 10px; background: rgba(0, 0, 0, .6); color: #fff; font: 15px/1.3 var(--sans); z-index: 9; transition: opacity .6s; }
@media print { body.present .slide { display: block; position: relative !important; } body.present #stage { position: static; transform: none !important; } }
`;

const PLAYER_JS = `
(() => {
	const META = ${JSON.stringify(meta)};
	const body = document.body;
	body.classList.add('present');
	const pages = [...document.querySelectorAll('.slide')];
	const stage = document.createElement('div');
	stage.id = 'stage';
	pages[0].before(stage);
	pages.forEach(p => stage.appendChild(p));
	const jump = Object.assign(document.createElement('div'), { id: 'jump' });
	const hint = Object.assign(document.createElement('div'), { id: 'hint', textContent: 'Right arrow or click: next  \\u00b7  number + Enter: go to slide  \\u00b7  F: full screen  \\u00b7  S: speaker notes' });
	body.append(jump, hint);
	setTimeout(() => { hint.style.opacity = '0'; }, 3500);

	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	// Scale the 1920 x 1080 page to the window, centred. Positions are whole pixels so text is drawn as on the PDF.
	const fit = () => {
		const k = Math.min(innerWidth / 1920, innerHeight / 1080);
		const x = Math.round((innerWidth - 1920 * k) / 2), y = Math.round((innerHeight - 1080 * k) / 2);
		stage.style.transform = k === 1 ? 'none' : 'scale(' + k + ')';
		stage.style.left = x + 'px';
		stage.style.top = y + 'px';
	};
	addEventListener('resize', fit);
	fit();

	// Once per page: which lines draw themselves, the order of things that come in one after the other.
	const prepared = new WeakSet();
	function prepare(page) {
		if (prepared.has(page)) return;
		prepared.add(page);
		const order = sel => page.querySelectorAll(sel).forEach((el, i) => el.style.setProperty('--m-i', i));
		order('.bar-h'); order('.bar-v'); order('.bar-hvalue'); order('.bar-value'); order('.flow-node'); order('.flow-label'); order('.tf-row .bar i');
		page.querySelectorAll('.body').forEach(b => [...b.children].forEach(c => [...c.children].forEach((el, i) => el.style.setProperty('--m-i', i))));
		let k = 0;
		for (const el of page.querySelectorAll('.flow svg path, .seq svg path.seq-line, .pipe-svg path')) {
			if (el.getAttribute('stroke-dasharray') || el.closest('[stroke-dasharray]')) continue;
			const len = el.getTotalLength ? el.getTotalLength() : 0;
			if (!len) continue;
			el.setAttribute('data-m-draw', '');
			el.style.setProperty('--m-len', len.toFixed(1));
			el.style.setProperty('--m-i', k++);
		}
	}

	// Numbers count up to their value on arrival, then the exact text is put back.
	let counting = 0;
	function countUp(page, sel) {
		if (reduced || body.dataset.motion === 'still' || ['none', 'fade'].includes(page.dataset.motion)) return;
		for (const el of page.querySelectorAll(sel)) {
			if (el.closest('.rv-later')) continue;
			const text = el.textContent;
			const m = /^([^0-9]*)(\\d{1,3}(?:[\\u2019',.]\\d{3})+|\\d+)([.,]\\d+)?(.*)$/.exec(text.trim());
			if (!m || el.children.length > 1) continue;
			const sep = (/[\\u2019',.](?=\\d{3})/.exec(m[2]) || [''])[0];
			const target = Number(m[2].replace(/[^0-9]/g, ''));
			if (!target) continue;
			const dec = m[3] || '';
			const t0 = performance.now(), dur = 700;
			counting++;
			const fmtN = n => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, sep);
			const tick = now => {
				const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
				if (p < 1 && el.isConnected && page.classList.contains('is-current')) {
					el.textContent = m[1] + fmtN(Math.round(target * e)) + (p > .85 ? dec : '') + m[4];
					requestAnimationFrame(tick);
				} else {
					el.textContent = text;
					counting--;
				}
			};
			requestAnimationFrame(tick);
		}
	}

	let cur = -1;
	function show(n, { animate = true } = {}) {
		n = Math.max(0, Math.min(pages.length - 1, n));
		if (n === cur) return;
		const prev = pages[cur], next = pages[n];
		const sameSlide = prev && prev.dataset.slide === next.dataset.slide && n === cur + 1;
		pages.forEach(p => p.classList.remove('is-current', 'm-enter', 'm-step'));
		next.querySelectorAll('.m-was-now').forEach(el => el.classList.remove('m-was-now'));
		prepare(next);
		void next.offsetWidth;
		next.classList.add('is-current');
		if (animate) {
			if (sameSlide) {
				const was = new Set([...prev.querySelectorAll('.rv-now')].map(el => el.dataset.key));
				next.querySelectorAll('.rv-past').forEach(el => { if (was.has(el.dataset.key)) el.classList.add('m-was-now'); });
				next.classList.add('m-step');
				countUp(next, '.rv-now .counter-num, .rv-now.counter .counter-num');
			} else {
				next.classList.add('m-enter');
				countUp(next, '.counter-num, .hero-value, .bn-value, .tf-card-big .num');
			}
		}
		cur = n;
		if (location.hash !== '#' + (n + 1)) history.replaceState(null, '', '#' + (n + 1));
		sync();
	}
	const firstPageOf = slide => pages.findIndex(p => Number(p.dataset.slide) === slide);

	// Speaker notes in a second window, kept in step with this one.
	let notesWin = null;
	function sync() {
		if (!notesWin || notesWin.closed) return;
		const pm = META.pages[cur] || {};
		const nextPm = META.pages[cur + 1];
		const d = notesWin.document;
		const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
		d.getElementById('where').textContent = 'Slide ' + pm.slide + ' / ' + META.slides + (pm.step ? '  \\u00b7  click ' + pm.step + ' / ' + pm.steps : '') + '  \\u00b7  page ' + (cur + 1) + ' / ' + pages.length;
		d.getElementById('title').textContent = pm.title || '';
		d.getElementById('say').innerHTML = (pm.caption ? '<p><b>' + esc(pm.caption) + '</b> ' + esc(pm.clickSay) + '</p>' : '') + (pm.say ? '<p class="say">Say: ' + esc(pm.say) + '</p>' : '') + '<p>' + esc(pm.notes) + '</p>';
		d.getElementById('next').textContent = nextPm ? 'Next: ' + (nextPm.slide === pm.slide ? 'click ' + nextPm.step + ' \\u00b7 ' + nextPm.caption : nextPm.title) : 'End of the deck';
	}
	function openNotes() {
		notesWin = open('', 'deck-notes', 'width=760,height=620');
		if (!notesWin) return;
		notesWin.document.write('<!doctype html><meta charset="utf-8"><title>Notes: ' + document.title + '</title><style>body{font:18px/1.5 system-ui,sans-serif;margin:28px;background:#111;color:#eee}#where{color:#9aa;font-size:15px}#title{font-size:26px;font-weight:700;margin:6px 0 14px}.say{color:#f4c06a}#next{margin-top:22px;color:#9aa;border-top:1px solid #333;padding-top:12px}#clock{float:right;font:600 22px monospace;color:#9aa}</style><div id="clock">0:00</div><div id="where"></div><div id="title"></div><div id="say"></div><div id="next"></div>');
		notesWin.document.close();
		const t0 = Date.now();
		const clock = () => { if (!notesWin || notesWin.closed) return; const s = Math.floor((Date.now() - t0) / 1000); notesWin.document.getElementById('clock').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); setTimeout(clock, 1000); };
		clock();
		notesWin.addEventListener('keydown', onKey);
		sync();
	}

	let typed = '';
	function onKey(e) {
		const k = e.key;
		if (/^[0-9]$/.test(k)) { typed += k; jump.textContent = 'Slide ' + typed; jump.classList.add('on'); return; }
		if (k === 'Enter' && typed) { const p = firstPageOf(Number(typed)); typed = ''; jump.classList.remove('on'); if (p >= 0) show(p); return; }
		if (k === 'Escape' || k === 'Backspace') { typed = ''; jump.classList.remove('on'); }
		if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); show(cur + 1); }
		else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); show(cur - 1, { animate: false }); }
		else if (k === 'Home') show(0);
		else if (k === 'End') show(pages.length - 1);
		else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
		else if (k === 's' || k === 'S') openNotes();
		else if (k === 'b' || k === 'B' || k === '.') body.classList.toggle('black');
	}
	addEventListener('keydown', onKey);
	addEventListener('click', e => { if (!e.target.closest('a')) show(cur + 1); });
	addEventListener('contextmenu', e => { e.preventDefault(); show(cur - 1, { animate: false }); });

	// For tests and remote clickers: deck.go(n) (0-based page), deck.idle() resolves when everything has come to rest.
	window.deck = {
		pages: pages.length,
		go: n => show(n),
		idle: async () => {
			await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})));
			while (counting) await new Promise(r => setTimeout(r, 30));
		},
	};
	const start = Number(location.hash.slice(1)) - 1;
	const begin = () => show(Number.isInteger(start) && start >= 0 ? start : 0);
	window.__READY__ ? begin() : (function wait() { window.__READY__ ? begin() : setTimeout(wait, 20); })();
})();
`;

html = html.replace('</head>', `<style data-motion>\n${motionCss}\n</style><style data-player>${PLAYER_CSS}</style></head>`);
html = html.replace('</body></html>', `<script>${PLAYER_JS}</script></body></html>`);
// The build's checks are not needed in the player.
html = html.replace(/window\.__lint = \(\) => \{[\s\S]*?\n\};\nwindow\.__fit\(\);/, 'window.__fit();');

const out = path.join(ROOT, 'out', `${deck.file}.html`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
const kb = Math.round(fs.statSync(out).size / 1024);
console.log(`Output: out/${deck.file}.html (${kb} KB, ${meta.pages.length} pages, motion: ${meta.motion}, font: ${portable ? 'Inter, embedded' : 'the machine\'s Aptos or Segoe UI'})`);
if (!portable) {
	console.log('Note: the text font comes from the machine that plays it. To make it look the same everywhere, set font: \'inter\' on the deck (or DECK_FONT=inter) and build again.');
}
if (missing.size) {
	console.log(`Not found, left as links: ${[...missing].join(', ')}`);
}
if (meta.motion === 'still') {
	console.log('This deck has motion: \'still\', so the player shows the pages without animation. Set motion: \'subtle\' or \'lively\' on the deck to animate it.');
}
const fileUrl = pathToFileURL(out).href;
console.log(`Open: ${fileUrl}`);
