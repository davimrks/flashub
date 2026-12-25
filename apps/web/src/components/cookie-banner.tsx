import { useEffect } from 'react';
import { Link } from 'react-router';
import { useCookieBanner } from '@/hooks/use-cookie-banner';
import { CookieConsentCategory, isConsentGranted } from '@/lib/cookie-consent';

/**
 * Loads external web fonts (Google Fonts / Manrope) only after the visitor
 * grants analytics consent. Until then the site uses its system sans-serif
 * fallback — no third-party cookies are set.
 */
function ConsentFonts() {
	useEffect(() => {
		const inject = () => {
			if (document.getElementById('consent-fonts')) return;
			const link = document.createElement('link');
			link.id = 'consent-fonts';
			link.rel = 'stylesheet';
			link.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap';
			document.head.appendChild(link);
		};

		if (isConsentGranted(CookieConsentCategory.Analytics)) {
			inject();
		}

		const sync = () => {
			if (isConsentGranted(CookieConsentCategory.Analytics)) inject();
		};
		window.addEventListener('cc:onConsent', sync);
		window.addEventListener('cc:onChange', sync);
		return () => {
			window.removeEventListener('cc:onConsent', sync);
			window.removeEventListener('cc:onChange', sync);
		};
	}, []);

	return null;
}

export function CookieBanner() {
	const banner = useCookieBanner();

	useEffect(() => {
		const element = document.querySelector('.cookie-banner');
		if (!element) return;
		const style = document.documentElement.style;
		const update = () => {
			const height = element.getBoundingClientRect().height + 'px';
			style.setProperty('--consent-height', height);
			style.scrollPaddingBottom = height;
		};
		const observer = new ResizeObserver(update);
		observer.observe(element);
		update();
		return () => { observer.disconnect(); style.removeProperty('--consent-height'); style.scrollPaddingBottom = ''; };
	}, [banner.isOpen]);

	if (!banner.isOpen) return null;

	return (
		<div className="cookie-banner" role="dialog" aria-label="Consentimento de cookies">
			<div className="cookie-banner-inner">
				<p>
					<strong>Cookies e privacidade.</strong> Cookies essenciais mantêm o site funcionando.
					Com sua permissão, também carregamos fontes externas, ferramentas de análise e o Google Maps.{' '}
					<Link to="/privacidade#cookies" className="underline">Política de privacidade</Link>
				</p>

				{banner.isCustomizing && (
					<div className="cookie-custom">
						<label>
							<input type="checkbox" checked={banner.choices.analytics} onChange={(e) => banner.setChoice('analytics', e.target.checked)} />
							<span>Análise <small>(fontes externas e estatísticas)</small></span>
						</label>
						<label>
							<input type="checkbox" checked={banner.choices.marketing} onChange={(e) => banner.setChoice('marketing', e.target.checked)} />
							<span>Marketing <small>(anúncios, personalização e Google Maps)</small></span>
						</label>
						<label>
							<input type="checkbox" checked={banner.choices.platformAnalytics} onChange={(e) => banner.setChoice('platformAnalytics', e.target.checked)} />
							<span>Plataforma <small>(Hostinger/Amplitude)</small></span>
						</label>
					</div>
				)}

				<div className="cookie-actions">
					<button className="btn" onClick={banner.rejectOptional}>Recusar opcionais</button>
					{banner.isCustomizing
						? <button className="btn btn-primary" onClick={banner.saveChoices}>Salvar escolhas</button>
						: <button className="btn btn-quiet" onClick={banner.customize}>Personalizar</button>}
					<button className="btn btn-primary" onClick={banner.acceptAll}>Aceitar todos</button>
				</div>
			</div>
			<ConsentFonts />
		</div>
	);
}
