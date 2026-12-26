/** The three help pages, under every access form. They open in another tab, so nothing typed is lost. */
export function HelpLinks() {
	return (
		<nav className="access-help" aria-label="Ajuda">
			<a href="/duvidas" target="_blank" rel="noreferrer">Dúvidas</a>
			<a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a>
			<a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>
		</nav>
	);
}

/** Opens in another tab, so nothing typed in the form is lost. */
export function LegalNotice() {
	return (
		<small>
			Ao se cadastrar, você concorda com os{' '}
			<a className="underline" href="/termos" target="_blank" rel="noreferrer">
				Termos de uso
			</a>{' '}
			e com a{' '}
			<a className="underline" href="/privacidade" target="_blank" rel="noreferrer">
				Política de privacidade
			</a>
			.
		</small>
	);
}
