// Example: a defence. A short pitch (at most five slides) for a jury, then a backup section that answers their
// questions: an index from question to slide, a glossary, two slides per part, the limits and the demo.
// It uses a palette (jade-amber), motion for the animated player and the bundled font, so it plays the same anywhere.
// Every name and number here is made up. Build: node src/build.mjs --deck defence, then npm run present -- --deck defence
const SAMPLE = 'Sample data, made up for this example';

export default {
	title: 'Fabrikam room booking: the defence',
	file: 'defence',
	ref: 'Fabrikam room booking  ·  Defence  ·  14 Dec 2026',
	palette: 'jade-amber',
	brand: 'Fabrikam  ·  Data team',
	motion: 'subtle',
	font: 'inter',
	sections: [
		{
			id: 'pitch', title: 'Pitch', slides: [
				{ id: 'cover', layout: 'title', bg: 'dark', eyebrow: 'Room booking database', title: 'No room is ever\n{{blue|booked twice}}', sub: 'Bookings, rooms and payments in one relational database.',
					speaker: { initials: 'DT', name: 'The data team', role: 'Fabrikam  ·  14 Dec 2026' },
					card: { label: 'Use cases', big: '3', sub: 'in order of priority', rows: [{ title: 'Book a room', value: 3, note: '1' }, { title: 'Bill the extras', value: 2, note: '2' }, { title: 'See the occupancy', value: 1, note: '3' }] },
					notes: 'Two sentences: what the database is for, and the one promise it keeps.' },
				{ id: 'tests', layout: 'counters', eyebrow: 'Validation', title: '40 checks, none of them fails',
					items: [{ value: '36', label: 'Pass', sub: 'A rule holds', tone: 'green' }, { value: '4', label: 'Confirmed limit', sub: 'A known gap is shown', tone: 'orange' }, { value: '0', label: 'Fail', tone: 'neutral' }],
					clicks: [{ caption: 'The rules that hold', say: 'Thirty-six checks show a rule holds.' }, { caption: 'The limits we know', say: 'Four show a limit we documented.' }, { caption: 'Nothing fails', say: 'And none fails.' }],
					sources: [SAMPLE], notes: 'A confirmed limit is a test that proves a gap we wrote down, not a rule that holds.' },
				{ id: 'lock', layout: 'sequence', eyebrow: 'Two at once', title: 'One lock per room stops double bookings',
					parties: [{ icon: 'person', title: 'Desk A', tone: 'blue' }, { icon: 'database', title: 'Database', tone: 'neutral' }, { icon: 'person', title: 'Desk B', tone: 'purple' }],
					steps: [{ from: 0, to: 1, text: 'Book room 12, lock it' }, { from: 2, to: 1, text: 'Book room 12: waits' }, { from: 0, to: 1, text: 'Commit', reply: 'Saved', replyTone: 'green' }, { from: 1, to: 2, text: 'Refused: room taken', tone: 'red', lineTone: 'red' }],
					clicks: [{ caption: 'Desk A locks the room', say: 'The first booking locks the room.' }, { caption: 'Desk B has to wait', say: 'The second one waits for the lock.' }, { caption: 'Desk A commits', say: 'The first one is saved.' }, { caption: 'Desk B is refused', say: 'Then the second is refused, and nothing is half saved.' }],
					nosrc: true, notes: 'The lock only orders bookings of the same room; other rooms are booked in parallel.' },
				{ id: 'index', layout: 'bars', eyebrow: 'Speed', title: 'The index reads 60 times fewer pages', horizontal: true,
					bars: [{ label: 'No index', value: 12000, text: '12’000' }, { label: 'Index on (room, start)', value: 8000, text: '8’000' }, { label: 'Index on (room, end)', value: 200, text: '200', tone: 'green' }],
					note: 'Pages read to find the free rooms for one week.', sources: [SAMPLE], notes: 'The end date is selective, the start date is not: almost every booking started before next week.' },
			],
		},
		{
			id: 'backup', title: 'Backup', backup: true, slides: [
				{ id: 'appendix', layout: 'section', bg: 'dark', number: 'A', eyebrow: 'Backup', title: 'Answers to your questions', sub: 'Say a slide number and we jump there.', chips: ['Model', 'Schema', 'Tests', 'Speed and locks'], notes: 'Only for questions: not part of the pitch.' },
				{ id: 'questions', layout: 'matrix', eyebrow: 'Index', title: 'Every question has its slide', maxWords: 60, motion: 'fade',
					columns: [{ label: 'They may ask', width: '1.6fr' }, { label: 'Slide', width: '160px' }],
					rows: [['Which rule does the database itself protect?', { text: '8', mono: true }], ['When does the index not help?', { text: '9', mono: true }], ['What did you choose not to guarantee?', { text: '10', mono: true }], ['Can you show it running?', { text: '11', mono: true }]],
					notes: 'The page to open when a question comes. Type the number and Enter in the player.' },
				{ id: 'glossary', layout: 'grid', eyebrow: 'Glossary', title: 'Every short form on one page', maxWords: 60, motion: 'fade', cols: 3,
					items: [{ icon: 'key', title: 'PK, FK', text: 'Primary and foreign key' }, { icon: 'branch', title: 'BCNF', text: 'No dependency on a non-key' }, { icon: 'lock', title: 'Row lock', text: 'Others wait for this row' }, { icon: 'checkmark', title: 'Pass', text: 'The rule holds' }, { icon: 'warning', title: 'Confirmed limit', text: 'A known gap, shown by a test' }, { icon: 'document', title: 'WAL', text: 'The log that survives a crash' }],
					defines: ['BCNF', 'WAL'], notes: 'Read only if someone asks what a short form means.' },
				{ id: 'protects', layout: 'split', eyebrow: 'Schema', title: 'Keys protect a lot, not everything', motion: 'fade',
					left: { label: 'The schema itself', tone: 'green', icon: 'checkmark', lines: [{ text: 'Start before end', ok: true }, { text: 'Prices at least zero', ok: true }, { text: 'No booking without a guest', ok: true }] },
					right: { label: 'Needs the lock', tone: 'orange', icon: 'warning', lines: [{ text: 'No overlap in one room', ok: false }, { text: 'Whole suite or nothing', ok: false }] },
					notes: 'Rules over several rows cannot be a CHECK: they need the trigger with its lock.' },
				{ id: 'no-help', layout: 'breakdown', eyebrow: 'Index', title: 'The index costs space and helps one question', motion: 'fade',
					items: [{ title: 'Free rooms', sub: 'One week', value: '−98%', tone: 'green', detail: 'Pages read' }, { title: 'Occupancy', sub: 'Every month', value: '0%', tone: 'neutral', detail: 'Reads all rows anyway' }, { title: 'Writing', sub: 'Per booking', value: '+3 µs', tone: 'orange', detail: 'Index upkeep' }],
					sources: [SAMPLE], notes: 'A report over every booking has no selective condition, so the plan stays the same.' },
				{ id: 'limits', layout: 'checklist', eyebrow: 'Limits', title: 'What we chose not to guarantee', motion: 'fade',
					items: [{ icon: 'warning', tone: 'orange', title: 'Reopening a cancellation skips the check', sub: 'Book again instead' }, { icon: 'warning', tone: 'orange', title: 'Stricter isolation hides the other booking', sub: 'We stay at read committed' }, { icon: 'info', tone: 'neutral', title: 'Made-up, evenly spread data', sub: 'Pages count, times only show size' }],
					notes: 'Each limit is written down and has a test that shows it.' },
				{ id: 'demo', layout: 'demo', bg: 'blue', title: 'Run it yourself', sub: 'One script builds and checks everything.', motion: 'fade',
					watch: [{ icon: 'play', text: 'run_all ends with 40 checks, 0 fail' }, { icon: 'people', text: 'Two windows book the same room' }],
					notes: 'If the demo machine fails, slides 2 and 3 show the same results.' },
			],
		},
	],
};
