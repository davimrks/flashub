import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { legalPieces, type LegalBlock, type LegalDocument } from '@/lib/legal-document';
import { HelpShell, TwoVoices } from './help-shell';

function Text({ children }: { children: string }) {
	return legalPieces(children).map((p, i) => (p.kind === 'bold' ? <strong key={i}>{p.text}</strong> : p.kind === 'blank' ? <mark key={i}>{p.text}</mark> : p.text));
}

function Block({ block }: { block: LegalBlock }) {
	if (block.kind === 'text') return <p><Text>{block.text}</Text></p>;
	if (block.kind === 'list')
		return <ul>{block.items.map((item) => <li key={item}><Text>{item}</Text></li>)}</ul>;
	return (
		<table>
			<thead><tr>{block.head.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
			<tbody>{block.rows.map((row) => <tr key={row[0]}>{row.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
		</table>
	);
}

/** Privacy policy and terms. The words live in `src/content`; what is in [brackets] there still has to be filled in. */
export function LegalPage({ title, document: text }: { title: string; document: LegalDocument }) {
	const [current, setCurrent] = useState(text.sections[0].id);
	useEffect(() => {
		const read = () => {
			const passed = text.sections.filter((s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) <= 160);
			setCurrent((passed.at(-1) ?? text.sections[0]).id);
		};
		read();
		addEventListener('scroll', read, { passive: true });
		return () => removeEventListener('scroll', read);
	}, [text]);
	return (
		<HelpShell>
			<article className="legal help-width">
				<header>
					<h1><TwoVoices text={title} /></h1>
					{text.intro.map((p) => <p key={p}><Text>{p}</Text></p>)}
				</header>
				<nav aria-label="Seções">
					{text.sections.map((s) => (
						<Link key={s.id} to={'#' + s.id} aria-current={s.id === current ? 'true' : undefined}>{s.title}</Link>
					))}
				</nav>
				<div>
					{text.sections.map((s) => (
						<section key={s.id} id={s.id}>
							<h2>{s.title}</h2>
							{s.blocks.map((b, i) => <Block key={i} block={b} />)}
						</section>
					))}
				</div>
			</article>
		</HelpShell>
	);
}
