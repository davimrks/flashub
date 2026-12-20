export type MobilityNetwork = {
	name: string;
	kind: string;
	region: string;
	summary: string;
};

/**
 * Redes de mobilidade elétrica de referência no mercado brasileiro.
 * Lista informativa para o operador iniciar o cadastro a partir de uma rede
 * conhecida — não representa parceria ou integração ativa com o EV Intelligence.
 */
export const MOBILITY_NETWORKS: MobilityNetwork[] = [
	{
		name: 'Tupi',
		kind: 'Eletropostos',
		region: 'Nacional',
		summary:
			'Rede de recarga para veículos elétricos com presença em rodovias e centros urbanos.',
	},
	{
		name: 'Turbo Station',
		kind: 'Recarga rápida',
		region: 'Sudeste',
		summary:
			'Eletropostos de alta potência para recarga em minutos em postos e shoppings.',
	},
	{
		name: 'Yellot',
		kind: 'Mobilidade elétrica',
		region: 'Nacional',
		summary:
			'Plataforma de mobilidade e recarga conectada para frotas e motoristas.',
	},
	{
		name: 'Isofen Mobi',
		kind: 'Mobilidade',
		region: 'Sudeste',
		summary:
			'Soluções de mobilidade elétrica e infraestrutura de recarga corporativa.',
	},
	{
		name: 'Zletric',
		kind: 'Eletropostos',
		region: 'Nacional',
		summary: 'Rede de recarga para veículos elétricos com cobertura em capitais.',
	},
	{
		name: 'Blue Corner',
		kind: 'Recarga',
		region: 'Sul e Sudeste',
		summary: 'Eletropostos em parceria com shoppings e estacionamentos.',
	},
	{
		name: 'Waze Energy',
		kind: 'Energia e recarga',
		region: 'Nacional',
		summary:
			'Comercialização de energia e infraestrutura de recarga para veículos elétricos.',
	},
	{
		name: 'Shell Recharge',
		kind: 'Recarga rápida',
		region: 'Nacional',
		summary: 'Rede de recarga presente em postos e vias de grande circulação.',
	},
];
