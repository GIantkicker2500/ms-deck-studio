// Palettes: a deck's own colours and fonts on top of the tokens in theme/studio.css.
// deck.palette is a name (theme/palettes/<name>.mjs), a path to such a file, or the palette object itself:
//   { name, extends?: 'jade-amber', vars: { '--ink': '#0d2622', ... }, fonts: [{ family, weight, file }], css: '...' }
// vars override tokens, fonts are @font-face rules (file relative to the repo), css is extra rules (scope them to a
// layout or a tone, never restyle a layout's geometry). Layouts never pick a hex code, so a palette reaches every slide.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'theme/palettes');

export function listPalettes() {
	return fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)) : [];
}

async function load(ref, seen = new Set()) {
	if (!ref || ref === 'microsoft') {
		return { name: 'microsoft', vars: {}, fonts: [], css: '' };
	}
	let raw = ref;
	if (typeof ref === 'string') {
		const file = /\.mjs$/.test(ref) ? path.resolve(ref) : path.join(DIR, `${ref}.mjs`);
		if (!fs.existsSync(file)) {
			throw new Error(`Unknown palette "${ref}". Known palettes: microsoft, ${listPalettes().filter(n => n !== 'microsoft').join(', ')}`);
		}
		raw = (await import(pathToFileURL(file).href)).default;
	}
	if (seen.has(raw)) {
		throw new Error('Palettes extend each other in a loop');
	}
	seen.add(raw);
	const base = raw.extends ? await load(raw.extends, seen) : { vars: {}, fonts: [], css: '' };
	return {
		name: raw.name ?? (typeof ref === 'string' ? path.basename(ref, '.mjs') : 'custom'),
		vars: { ...base.vars, ...(raw.vars ?? {}) },
		fonts: [...base.fonts, ...(raw.fonts ?? [])],
		css: [base.css, raw.css ?? ''].filter(Boolean).join('\n'),
	};
}

/** The palette as CSS for a page in build/ (font files are linked relative to it). */
export async function loadPalette(ref) {
	const p = await load(ref);
	const faces = p.fonts.map(f => `@font-face { font-family: '${f.family}'; font-weight: ${f.weight ?? 400}; font-style: ${f.style ?? 'normal'}; src: url('../${f.file}') format('${f.file.endsWith('.woff2') ? 'woff2' : 'woff'}'); }`);
	for (const f of p.fonts) {
		if (!fs.existsSync(path.join(ROOT, f.file))) {
			throw new Error(`Palette "${p.name}": font file ${f.file} is missing (npm ci)`);
		}
	}
	const vars = Object.entries(p.vars).map(([k, v]) => `\t${k}: ${v};`).join('\n');
	p.cssText = `${faces.join('\n')}\n${vars ? `:root {\n${vars}\n}\n` : ''}${p.css}`;
	return p;
}

/** Every token's value with this palette on top: the defaults are read from theme/studio.css, var() is resolved. */
export function resolvedTokens(palette) {
	const css = fs.readFileSync(path.join(ROOT, 'theme/studio.css'), 'utf8');
	const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
	const tokens = {};
	for (const m of root.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
		tokens[m[1]] = m[2].trim();
	}
	Object.assign(tokens, palette?.vars ?? {});
	const get = (k, depth = 0) => {
		const v = tokens[k];
		const ref = /^var\((--[a-z0-9-]+)\)$/.exec(v ?? '');
		return ref && depth < 8 ? get(ref[1], depth + 1) : v;
	};
	return Object.fromEntries(Object.keys(tokens).map(k => [k, get(k)]));
}
