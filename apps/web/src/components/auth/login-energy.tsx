import './login-energy.css';

export function LoginEnergy() {
	return (
		<div className="login-energy" aria-hidden="true">
			<img
				src="/flashub-recarga-noturna.webp"
				alt=""
				width={1440}
				height={960}
				decoding="async"
			/>
			<span className="login-energy-rail" />
		</div>
	);
}
