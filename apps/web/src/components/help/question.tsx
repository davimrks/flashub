import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { usePublicDestination } from '@/components/home/public-header';
import type { Question } from '@/data/faq';
import { FaqDemo } from './demos';

/** Where an answer sends the person: into the driver area, after sign-in when there is no session. */
function useAnswerLink(link: Question['link']) {
	const { user } = usePublicDestination();
	if (!link) return undefined;
	if (link.to.startsWith('driver:')) {
		const path = '/motorista?aba=' + link.to.slice(7);
		return user ? path : '/login?next=' + encodeURIComponent(path);
	}
	if (user && ['/cadastro-motorista', '/login'].includes(link.to)) return undefined;
	return link.to;
}

function Answer({ a }: { a: Question['a'] }) {
	return a.map((part, i) => {
		if (Array.isArray(part))
			return (
				<ol key={i}>
					{part.map((step) => (
						<li key={step}>
							<span>{step}</span>
						</li>
					))}
				</ol>
			);
		if (i) return <p key={i}>{part}</p>;
		const [first, ...rest] = part.split(/(?<=[.!?])\s/);
		return (
			<p key={i}>
				<strong>{first}</strong> {rest.join(' ')}
			</p>
		);
	});
}

/** One question. With `anchor` it owns the address `#id`; the search results and the public page repeat it without one. */
export function QuestionRow({ question, anchor, children, onCopy, current }: {
	question: Question; anchor?: boolean; children?: ReactNode; onCopy?: (id: string) => void; current?: boolean;
}) {
	const [opened, setOpened] = useState(false);
	const to = useAnswerLink(question.link);
	return (
		<details id={anchor ? question.id : undefined} data-current={current || undefined} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
			<summary>{children ?? <span>{question.q}</span>}</summary>
			<div className="faq-answer">
				<Answer a={question.a} />
				{question.demo && opened && <FaqDemo kind={question.demo} />}
				{(to || onCopy) && (
					<div className="faq-next">
						{to && <Link to={to}>{question.link!.label}</Link>}
						{onCopy && (
							<button type="button" onClick={() => onCopy(question.id)}>
								Copiar link
							</button>
						)}
					</div>
				)}
			</div>
		</details>
	);
}
