import { useState } from 'react';
import { Link } from 'react-router';
const questions = [
	{
		q: 'Como sei se o carregador serve para o meu carro?',
		a: 'No mapa, filtre pelo conector do veículo. Abra a estação e confira potência, preço e horário. A potência que o carro aceita pode ser menor que a indicada no posto.',
		group: 'Recargas e eletropostos',
	},
	{
		q: 'Preciso liberar a localização?',
		a: 'Não. Busque uma cidade, endereço ou estação. Se quiser centralizar o mapa em você, use Minha localização e autorize o navegador.',
		group: 'Recargas e eletropostos',
	},
	{
		q: 'Toda recarga gera pontos?',
		a: 'A recarga precisa ser confirmada e atender às regras do programa participante. Em Programas, confira a adesão, a taxa por kWh, a validade e o extrato de cada carteira.',
		group: 'Programas e pontos',
	},
	{
		q: 'Posso juntar os saldos das carteiras?',
		a: 'Cada carteira tem seu próprio saldo. Use o Flashub Rewards para personalizações e os pontos da operadora nas ofertas da respectiva rede.',
		group: 'Programas e pontos',
	},
	{
		q: 'Onde vejo os comércios parceiros?',
		a: 'Abra Benefícios, escolha Comércios e selecione o eletroposto. Cada unidade tem seus próprios parceiros. Confira a validade e as condições antes do resgate.',
		group: 'Benefícios e resgates',
	},
	{
		q: 'Preciso cadastrar o carro?',
		a: 'Você pode criar a conta sem o veículo. Para resgatar benefícios, cadastre o carro em Perfil, na Garagem. O modelo também define a categoria nos rankings.',
		group: 'Conta e garagem',
	},
	{
		q: 'Minha recarga não apareceu. E agora?',
		a: 'Confira a rede e a data em Minhas recargas. A sessão depende da confirmação da operadora. Se continuar ausente, consulte a rede com o comprovante.',
		group: 'Recargas e eletropostos',
	},
	{
		q: 'Onde confiro a validade dos pontos?',
		a: 'Em Programas, abra os detalhes da carteira e consulte o extrato. Cada rede define suas regras de acúmulo e validade.',
		group: 'Programas e pontos',
	},
	{
		q: 'XP e pontos são a mesma coisa?',
		a: 'XP aumenta seu nível ao recarregar e desbloquear conquistas. Para resgatar um benefício, use o saldo da carteira indicada na oferta.',
		group: 'Rankings e conquistas',
	},
	{
		q: 'Como funciona a premiação do ranking?',
		a: 'Abra Rankings e confira categoria, período, colocações premiadas e desempate. A comparação geral inclui outros tipos de veículos, mas cada disputa segue suas próprias regras.',
		group: 'Rankings e conquistas',
	},
	{
		q: 'Como cadastro minha rede?',
		a: 'Escolha Cadastrar minha empresa na área de operadoras. Depois da análise do cadastro, você poderá gerenciar estações e configurar o programa da rede.',
		group: 'Operadoras',
	},
];
const groups = [
	'Recargas e eletropostos',
	'Programas e pontos',
	'Benefícios e resgates',
	'Rankings e conquistas',
	'Conta e garagem',
	'Operadoras',
];
const fold = (s: string) =>
	s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim();
export function DriverFaq({ driverLink }: { driverLink: (tab: string) => string }) {
	const [query, search] = useState(''),
		[group, select] = useState('Todos');
	const visible = questions.filter(
		(item) => (group === 'Todos' || item.group === group) && fold(item.q + ' ' + item.a).includes(fold(query)),
	);
	return (
		<section id="duvidas" className="story-width faq-guide">
			<header>
				<h2>
					Antes de <em>recarregar.</em>
				</h2>
				<label>
					Buscar nas perguntas
					<input
						type="search"
						value={query}
						placeholder="Ex. validade dos pontos"
						onChange={(e) => search(e.target.value)}
					/>
				</label>
			</header>
			<div className="guide-columns">
				<nav aria-label="Filtrar dúvidas por assunto">
					{['Todos', ...groups].map((name) => (
						<button key={name} aria-pressed={name === group} onClick={() => select(name)}>
							{name}
						</button>
					))}
				</nav>
				<div>
					<small role="status">
						{visible.length} {visible.length === 1 ? 'pergunta' : 'perguntas'}
					</small>
					{visible.map(({ q, a, group }) => (
						<details key={q}>
							<summary>{q}</summary>
							<p>{a}</p>
							<Link
								to={
									group === groups[5]
										? '/cadastro-empresa'
										: driverLink(['mapa', 'programas', 'beneficios', 'rankings', 'perfil'][groups.indexOf(group)])
								}
							>
								{group === groups[5] ? 'Cadastrar empresa' : 'Abrir ' + group.toLowerCase()} ↗
							</Link>
						</details>
					))}
					{!visible.length && (
						<button
							onClick={() => {
								search('');
								select('Todos');
							}}
						>
							Limpar busca e ver todas
						</button>
					)}
				</div>
			</div>
		</section>
	);
}
