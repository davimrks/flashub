import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { Search, X } from 'lucide-react';
import { firstAsked, subjects } from '@/data/faq';
import { excerpt, highlight, searchQuestions } from '@/lib/faq-search';
import { HelpShell, TwoVoices } from './help-shell';
import { QuestionRow } from './question';

const CITY = '/cidade/duvidas.webp';
/** The label of each place floats above its middle, so the picture is framed one point higher. */
const spot = ([x, y]: [number, number]) => ({ '--x': `${-x}%`, '--y': `${1 - y}%` }) as CSSProperties;

function Marked({ text, query }: { text: string; query: string }) {
	return highlight(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text));
}

/** The subject being read. The camera and the list follow it. */
function useReading(paused: boolean) {
	const [current, setCurrent] = useState(subjects[0].id);
	useEffect(() => {
		if (paused) return;
		let frame = 0;
		const read = () => {
			frame = 0;
			const line = innerWidth < 1001 ? 170 : innerHeight * 0.34;
			const passed = subjects.filter((s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) <= line);
			setCurrent((passed.at(-1) ?? subjects[0]).id);
		};
		const ask = () => {
			frame ||= requestAnimationFrame(read);
		};
		read();
		addEventListener('scroll', ask, { passive: true });
		addEventListener('resize', ask);
		return () => {
			cancelAnimationFrame(frame);
			removeEventListener('scroll', ask);
			removeEventListener('resize', ask);
		};
	}, [paused]);
	return current;
}

export function QuestionsPage() {
	const [params] = useSearchParams();
	const asked = params.get('busca') ?? '';
	const { hash, key } = useLocation();
	const [query, setQuery] = useState(asked);
	const [picked, setPicked] = useState(-1);
	const [toast, setToast] = useState('');
	const field = useRef<HTMLInputElement>(null);
	const results = useRef<HTMLDivElement>(null);
	const list = useRef<HTMLElement>(null);
	const typed = query.trim();
	const found = useMemo(() => searchQuestions(typed), [typed]);
	const current = useReading(Boolean(typed));

	const search = (text: string) => {
		setQuery(text);
		setPicked(-1);
		if (text && field.current && field.current.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: 'instant' });
	};
	useEffect(() => {
		setQuery(asked);
		setPicked(-1);
	}, [asked]);

	/* An address with # leaves the search, opens the question and stops on it. */
	useEffect(() => {
		const id = decodeURIComponent(hash.slice(1));
		if (!id) return;
		if (id !== 'contato') setQuery('');
		const frame = requestAnimationFrame(() => {
			const target = document.getElementById(id);
			if (target instanceof HTMLDetailsElement) {
				target.dataset.now = '';
				target.open = true;
			}
			target?.scrollIntoView();
			if (target instanceof HTMLDetailsElement) requestAnimationFrame(() => delete target.dataset.now);
		});
		return () => cancelAnimationFrame(frame);
	}, [hash, key]);

	/* On phones the list is a strip, and the current subject stays in the middle of it. */
	useEffect(() => {
		const strip = list.current;
		const item = strip?.querySelector<HTMLElement>('[aria-current]');
		if (strip && item && strip.scrollWidth > strip.clientWidth)
			strip.scrollTo({ left: item.offsetLeft - strip.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
	}, [current]);

	useEffect(() => {
		const slash = (e: globalThis.KeyboardEvent) => {
			if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select')) return;
			e.preventDefault();
			scrollTo({ top: 0, behavior: 'instant' });
			field.current?.focus({ preventScroll: true });
		};
		addEventListener('keydown', slash);
		return () => removeEventListener('keydown', slash);
	}, []);

	useEffect(() => {
		if (!toast) return;
		const timer = setTimeout(() => setToast(''), 2600);
		return () => clearTimeout(timer);
	}, [toast]);

	async function copy(id: string) {
		try {
			await navigator.clipboard.writeText(`${location.origin}/duvidas#${id}`);
			setToast('Link copiado');
		} catch {
			setToast('Não foi possível copiar. O link termina em #' + id);
		}
	}
	function keys(e: KeyboardEvent) {
		if (e.key === 'Escape') search('');
		if (!found.length || !typed) return;
		const rows = results.current!.querySelectorAll('details');
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			const next = e.key === 'ArrowDown' ? (picked + 1) % rows.length : (Math.max(picked, 0) - 1 + rows.length) % rows.length;
			setPicked(next);
			rows[next].scrollIntoView({ block: 'nearest' });
		}
		if (e.key === 'Enter') {
			const row = rows[Math.max(picked, 0)];
			row.open = !row.open;
		}
	}

	const count = found.length === 1 ? '1 resposta' : `${found.length} respostas`;
	return (
		<HelpShell>
			<section className="faq-hero" data-searching={typed ? '' : undefined}>
				<div className="help-width">
					<div>
						<h1>
							Pode <em>perguntar.</em>
						</h1>
						<form className="faq-find" role="search" onSubmit={(e) => e.preventDefault()}>
							<Search aria-hidden="true" />
							<input
								ref={field}
								type="search"
								name="busca"
								aria-label="Buscar uma dúvida"
								placeholder="Ex.: meus pontos vencem?"
								autoComplete="off"
								enterKeyHint="search"
								value={query}
								onChange={(e) => search(e.target.value)}
								onKeyDown={keys}
							/>
							{query ? (
								<button type="button" aria-label="Limpar busca" onClick={() => { search(''); field.current?.focus(); }}>
									<X aria-hidden="true" />
								</button>
							) : (
								<kbd aria-hidden="true">/</kbd>
							)}
						</form>
						<p className="sr-only" role="status">
							{typed && (found.length ? count : 'Nenhuma resposta encontrada')}
						</p>
						{!typed && (
							<ul className="faq-first">
								{firstAsked.map(([id, text]) => (
									<li key={id}>
										<Link to={'#' + id}>{text}</Link>
									</li>
								))}
							</ul>
						)}
					</div>
					{!typed && (
						<div className="faq-town">
							<img src={CITY} width={2700} height={1724} alt="Cidade do Flashub vista de cima" fetchPriority="high" />
							{subjects.map((s) => (
								<Link key={s.id} to={'#' + s.id} style={{ left: s.at[0] + '%', top: s.at[1] + '%' }}>
									<span>{s.name}</span>
								</Link>
							))}
						</div>
					)}
				</div>
			</section>

			{typed && (
				<div className="faq-found help-width" ref={results}>
					{found.length ? (
						<>
							<p>
								{count} para “{typed}”
							</p>
							{found.map((q, i) => (
								<QuestionRow key={q.id} question={q} onCopy={copy} current={i === picked}>
									<span>
										<span>
											<Marked text={q.q} query={typed} />
										</span>
										<small className="faq-excerpt">
											<Marked text={excerpt(q, typed)} query={typed} />
										</small>
										<small className="faq-from">{q.subject.name}</small>
									</span>
								</QuestionRow>
							))}
						</>
					) : (
						<div className="faq-none">
							<h2>
								Não encontramos <em>essa resposta.</em>
							</h2>
							<p>Tente outra palavra, veja um assunto ou fale com a gente.</p>
							<ul>
								{subjects
									.filter((s) => ['comecar', 'recarga', 'pontos', 'beneficios', 'conta'].includes(s.id))
									.map((s) => (
										<li key={s.id}>
											<Link to={'#' + s.id}>{s.name}</Link>
										</li>
									))}
							</ul>
							<Link className="help-button" data-dark to="#contato">
								Falar com o Flashub
							</Link>
						</div>
					)}
				</div>
			)}

			<div className="faq-read help-width" hidden={Boolean(typed)}>
				<aside>
					<div className="faq-camera" aria-hidden="true">
						<img src={CITY} alt="" loading="lazy" style={spot(subjects.find((s) => s.id === current)!.at)} />
					</div>
					<nav aria-label="Assuntos" ref={list}>
						{subjects.map((s) => (
							<Link key={s.id} to={'#' + s.id} aria-current={s.id === current ? 'true' : undefined} data-cut={s.id === 'operadoras' || undefined}>
								{s.name}
							</Link>
						))}
					</nav>
				</aside>
				<div>
					{subjects.map((s) => (
						<section key={s.id} id={s.id}>
							<div className="faq-place" aria-hidden="true">
								<img src={CITY} alt="" loading="lazy" style={spot(s.at)} />
							</div>
							<h2>
								<TwoVoices text={s.title} />
							</h2>
							<p>{s.lead}</p>
							{s.questions.map((q) => (
								<QuestionRow key={q.id} question={q} anchor onCopy={copy} />
							))}
						</section>
					))}
				</div>
			</div>
			<div className="help-toast" role="status" data-on={toast ? '' : undefined}>{toast}</div>
		</HelpShell>
	);
}
