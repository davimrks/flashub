import { Form, Link } from 'react-router';
import { Search } from 'lucide-react';
import { QuestionRow } from '@/components/help/question';
import '@/components/help/help.css';
import { homeQuestions, questions } from '@/data/faq';

/** Six questions and a search that continues on the questions page. */
export function DriverFaq() {
	return (
		<section id="duvidas" className="story-width faq-short">
			<div>
				<h2>
					Antes de <em>recarregar.</em>
				</h2>
				<Form action="/duvidas" className="faq-find" role="search">
					<Search aria-hidden="true" />
					<input type="search" name="busca" aria-label="Buscar uma dúvida" placeholder="Ex.: meus pontos vencem?" autoComplete="off" enterKeyHint="search" />
				</Form>
				<Link className="help-button" to="/duvidas">
					Ver todas as dúvidas
				</Link>
			</div>
			<div>
				{homeQuestions.map((id) => (
					<QuestionRow key={id} question={questions.find((q) => q.id === id)!} />
				))}
			</div>
		</section>
	);
}
