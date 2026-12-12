// Deep jade with lantern amber and mint: white content slides with jade ink and a teal accent, full-colour pages
// (bg: 'dark') in jade with cream text and amber highlights. Titles in Bricolage Grotesque, eyebrows in JetBrains Mono.
// The meaning colours (green good, red bad, orange attention, purple the AI) stay as they are.
const FONT = 'node_modules/@fontsource';

export default {
	name: 'jade-amber',
	vars: {
		'--ink': '#0d2622',
		'--body': '#4a5b57',
		'--muted': '#5f706b',
		'--faint': '#b4c2be',
		'--line': '#e2e8e6',
		'--line-strong': '#d0dad7',
		'--surface': '#f4f7f6',
		'--surface-2': '#fafcfb',
		'--track': '#ebf0ee',
		'--connector': '#a9c2bb',
		'--blue': '#0e6b5c', // the accent (MS-Deck calls it blue): mint, darkened to 6.4:1 on white
		'--blue-tint': '#e7f4f1',
		'--neutral': '#4a5b57',
		'--neutral-tint': '#f4f7f6',
		'--amber': '#f4ab3c',
		'--amber-tint': '#fde9c6',
		'--mint': '#62c7b2',
		'--cream': '#f3eee2',
		'--mono': "'JetBrains Mono', 'Menlo', 'Consolas', monospace",
		'--display': "'Bricolage Grotesque', var(--sans)",
		'--eyebrow-font': 'var(--mono)',
		'--eyebrow-spacing': '.14em',
		'--wordmark': '#5f706b',
		'--page-dark': '#0d2622',
		'--on-dark': '#f3eee2',
		'--on-dark-body': '#c5d6d0',
		'--on-dark-muted': '#8fc1b9',
		'--on-dark-accent': '#f4ab3c',
		'--on-dark-orange': '#ff9a6e',
		'--page-accent': '#0e6b5c',
		'--on-accent': '#ffffff',
	},
	fonts: [600, 700, 800].map(w => ({ family: 'Bricolage Grotesque', weight: w, file: `${FONT}/bricolage-grotesque/files/bricolage-grotesque-latin-${w}-normal.woff2` })),
	css: `
.st-title, .st-title-xl { font-weight: 700; letter-spacing: -.02em; }
.st-eyebrow { font-weight: 700; }
/* Highlighted words: an amber marker on white pages, amber text on jade pages. */
.slide:not(.bg-dark):not(.bg-blue) .mark.t-blue { color: var(--ink); background: linear-gradient(to top, transparent .04em, var(--amber-tint) .04em, var(--amber-tint) .5em, transparent .5em); }
.progress > i { background: var(--amber); }
.bg-dark .progress > i { background: var(--amber); }
`,
};
