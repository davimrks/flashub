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
