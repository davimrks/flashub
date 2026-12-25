import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { usePublicDestination } from '@/components/home/public-header';
import { contact } from '@/data/contact';
import { openCookiePreferences } from '@/lib/cookie-consent';
import './help.css';

function Contact() {
	const { user } = usePublicDestination();
	const [note, setNote] = useState('');
	return (
		<section className="help-contact" id="contato" tabIndex={-1}>
			<div className="help-width">
				<div>
					<h2>
						Ainda <em>com dúvida?</em>
					</h2>
					<p>Recarga que não apareceu? Fale primeiro com a operadora do eletroposto. É ela quem confirma.</p>
				</div>
				<div>
					{contact.map(({ name, value, action, href }) => (
						<div className="help-way" key={name}>
							<div>
								<b>{name}</b>
								<span>{value}</span>
							</div>
							{href ? (
								<a className="help-button" href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
									{action}
								</a>
							) : (
								<button type="button" className="help-button" onClick={() => setNote(`${name}: este contato é um modelo e ainda não recebe mensagens.`)}>
									{action}
								</button>
							)}
						</div>
					))}
					<p className="help-note" role="status">{note}</p>
					{!user && (
						<div className="help-join">
							<Link className="help-button" data-line to="/cadastro-motorista">Criar conta de motorista</Link>
							<Link className="help-button" data-line to="/cadastro-empresa">Cadastrar minha rede</Link>
						</div>
					)}
				</div>
			</div>
		</section>
	);
}

/** Header, contact and footer of the questions page and of the legal texts. */
export function HelpShell({ children }: { children: ReactNode }) {
	const { user, destination } = usePublicDestination();
	return (
		<div className="help">
			<header className="help-top help-width">
				<Link to="/" aria-label="Flashub, início">
					<Brand />
				</Link>
				<nav aria-label="Navegação principal">
					<Link to="/#motoristas">Motoristas</Link>
					<Link to="/#operadoras">Operadoras</Link>
					<Link className="help-enter" to={user ? destination : '/login'}>
						{user ? 'Meu ambiente' : 'Entrar'}
					</Link>
				</nav>
			</header>
			<main id="conteudo">{children}</main>
			<Contact />
			<footer className="help-foot">
				<div className="help-width">
					<Link to="/duvidas">Dúvidas</Link>
					<Link to="#contato">Contato</Link>
					<Link to="/privacidade">Privacidade</Link>
					<Link to="/termos">Termos de uso</Link>
					<button type="button" onClick={openCookiePreferences}>Configurações de cookies</button>
					<span>© 2026 Flashub</span>
				</div>
			</footer>
		</div>
	);
}

/** `Para |começar.` → the part after the bar in italics. */
export function TwoVoices({ text }: { text: string }) {
	const [firm, soft] = text.split('|');
	return (
		<>
			{firm}
			<em>{soft}</em>
		</>
	);
}
