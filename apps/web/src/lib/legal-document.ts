/** Reads the Markdown of the privacy policy and the terms: headings, paragraphs, lists and one table. */
export type LegalBlock = { kind: 'text'; text: string } | { kind: 'list'; items: string[] } | { kind: 'table'; head: string[]; rows: string[][] };
export type LegalSection = { id: string; title: string; blocks: LegalBlock[] };
export type LegalDocument = { intro: string[]; sections: LegalSection[]; draft: boolean };

const cells = (line: string) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function blocks(body: string): LegalBlock[] {
	const out: LegalBlock[] = [];
	let open = false;
	for (const line of body.split(/\r?\n/).map((l) => l.trim())) {
		const last = open ? out.at(-1) : undefined;
		open = Boolean(line);
		if (!line) continue;
		if (line.startsWith('- ')) {
			if (last?.kind === 'list') last.items.push(line.slice(2));
			else out.push({ kind: 'list', items: [line.slice(2)] });
		} else if (line.startsWith('|')) {
			if (last?.kind !== 'table') out.push({ kind: 'table', head: cells(line), rows: [] });
			else if (!line.includes('---')) last.rows.push(cells(line));
		} else if (last?.kind === 'text') last.text += ' ' + line;
		else out.push({ kind: 'text', text: line });
	}
	return out;
}

const slug = (title: string) => title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function readLegal(source: string): LegalDocument {
	const [head, ...parts] = source.split(/\r?\n## /);
	return {
		intro: blocks(head.replace(/^# .*/, '')).flatMap((b) => (b.kind === 'text' ? [b.text] : [])),
		sections: parts.map((part) => {
			const [title, ...body] = part.split(/\r?\n/);
			return { id: slug(title), title, blocks: blocks(body.join('\n')) };
		}),
		/** Company details still in [brackets]. */
		draft: /\[[^\]]+\]/.test(source),
	};
}

/** Splits **bold** and [to fill in] from the plain text. */
export const legalPieces = (text: string) =>
	text
		.split(/(\*\*.+?\*\*|\[.+?\])/)
		.filter(Boolean)
		.map((p) => (p.startsWith('**') ? { kind: 'bold' as const, text: p.slice(2, -2) } : p.startsWith('[') ? { kind: 'blank' as const, text: p.slice(1, -1) } : { kind: 'plain' as const, text: p }));
