// Approximate sRGB samples for manufacturer exterior paint names.
export const paints: Record<
	string,
	{ version: string; source: string; colors: Record<string, string> }
> = {
	'BYD Dolphin Mini': {
		version: 'Brasil · 2024',
		source:
			'https://www.byd.com/br/noticias-byd-brasil/BYD-Dolphin-Mini-chega-para-revolucionar-o-mercado-de-carros-no-Brasil',
		colors: {
			'Sprout Green': '#a8d5bb',
			'Polar Night Black': '#171a20',
			'Peach Pink': '#e897b6',
			'Apricity White': '#f4f3ee',
		},
	},
	'BYD Dolphin': {
		version: 'Brasil · 2026',
		source:
			'https://prod.byd.com/material/byd-site/br/fichas-tecnicas-2026/356.1575.7802.5%20-%20Ficha%20T%C3%A9cnica%20-%20Dolphin%20-%20V2.pdf#page=6',
		colors: {
			'Cheese White': '#f2f0df',
			'Time Grey': '#727981',
			'Obsidian Black': '#15181c',
		},
	},
	'BYD Seal': {
		version: 'Brasil · 2026',
		source:
			'https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.6%20-%20FICHA%20TECNICA%20-%20SEAL_V2.pdf#page=7',
		colors: {
			'Atlantis Grey': '#727e89',
			'Courtyard Green': '#657c74',
			'Bright White': '#f3f4f4',
			'Glacier Blue': '#92bfd7',
			'Cosmos Black': '#18191e',
			'Rosemary Grey': '#a9a9ad',
		},
	},
	'BYD King': {
		version: 'GL · Brasil',
		source:
			'https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.13%20-%20King%20-%20Ficha%20Tecnica%20-%20GL.pdf#page=6',
		colors: {
			'Snow White': '#f5f5f4',
			'Inkstone Blue': '#32445a',
			'Time Grey': '#727981',
			'Cosmos Black': '#18191e',
		},
	},
	'BYD Song Plus': {
		version: 'DM-i · Brasil 2025',
		source:
			'https://www.byd.com/content/dam/byd-site/br/fichas-t%C3%A9cnicas---update-2025/julho/Ficha_Tecnica_Song_Plus_21.07.2025.pdf#page=6',
		colors: {
			'Time Grey': '#727981',
			'Snow White': '#f5f5f4',
			'Delan Black': '#171a20',
			'Smoke Grey': '#b3bbc1',
		},
	},
	'BYD Atto 2': {
		version: 'EV · Reino Unido',
		source:
			'https://www.byd.com/material/byd-site/byd-uk/specifications/ATTO%202%20EV%20UK%20Leaflet.pdf#page=6',
		colors: {
			'Time Grey': '#727981',
			'Hiking Green': '#9eac83',
			'Skiing White': '#eff1f1',
			'Obsidian Black': '#15181c',
		},
	},
	'BYD Yuan Pro': {
		version: 'Brasil · 2025',
		source:
			'https://www.byd.com/material/byd-site/br/fichas-t%C3%A9cnicas---update-2025/Ficha_Tecnica_Yuan_Pro_06_2025.pdf#page=6',
		colors: {
			Branco: '#f3f4f4',
			Cinza: '#878b90',
			'Azul escuro': '#243855',
			'Rosa claro': '#e9babb',
			'Verde claro': '#a8c5a9',
		},
	},
	'BYD Yuan Plus': {
		version: 'Brasil · 2026',
		source:
			'https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.8%20-%20FICHA%20TECNICA%20YUAN%20PLUS.pdf#page=7',
		colors: {
			'Ski White': '#f5f6f7',
			'Boulder Grey': '#808b93',
			'Surf Blue': '#4983ac',
			'Obsidian Black': '#15181c',
		},
	},
	'BYD Shark': {
		version: 'Brasil',
		source:
			'https://www.byd.com/material/byd-site/br/fichas-tecnicas-2026/Ficha%20Tecnica%20-%20BYD%20Shark%20-%20v1.pdf#page=8',
		colors: {
			Branco: '#f3f4f4',
			Preto: '#171a20',
			Azul: '#375675',
		},
	},
	'GWM Ora 03': {
		version: 'BEV58 · Brasil',
		source:
			'https://www.gwmmotors.com.br/pt/media-center/news/2026/gwm-amplia-opcoes-do-ora-03-bev58-no-brasil-com-novas-cores-e-visual-atualizado',
		colors: {
			'Azul Electric': '#2988dc',
			'Cinza Zenith': '#687279',
			'Azul Copacabana': '#235463',
			'Vermelho Brava': '#bc2138',
			'Branco Ágata': '#f4f5ef',
			'Preto Hematita': '#171a20',
		},
	},
	'GWM Ora 5': {
		version: 'BEV45 · Brasil',
		source:
			'https://www.gwmmotors.com.br/content/dam/gwm/pages/br/pt/models/ora-5-bev45/gwm-ficha-tecnica.pdf#page=7',
		colors: {
			'Verde Tijuca': '#344f43',
			'Cinza Zenith': '#687279',
			'Cinza Quartzo': '#a8b3be',
			'Branco Cristal': '#f3f4f4',
			'Preto Khalifa': '#16191b',
		},
	},
	'GWM Haval H6': {
		version: 'HEV2 · Brasil',
		source:
			'https://www.gwmmotors.com.br/content/dam/gwm/pages/br/pt/models/haval-hev2-my25/ficha-te%CC%81cnica-haval-h6-hev2-flex-gwm.pdf#page=1',
		colors: {
			'Cinza Amazonita': '#606b76',
			'Cinza Diamante': '#b3b7ba',
			'Branco Ágata': '#f4f5ef',
			'Azul Cianita': '#243d60',
			'Preto Hematita': '#171a20',
		},
	},
	'Volvo EX30': {
		version: 'Brasil · 2025',
		source: 'https://www.volvocars.com/br/cars/ex30-electric/',
		colors: {
			'Onyx Black': '#171a20',
			'Vapour Grey': '#a4a8a6',
			'Crystal White': '#f3f4f4',
			'Cloud Blue': '#c2d7dc',
			'Moss Yellow': '#c4bd55',
		},
	},
	'Tesla Model 3': {
		version: '2024+ · Referência global',
		source:
			'https://service.tesla.com/docs/Model3/ServiceManual/2024/en-us/GUID-769C9625-76EE-467B-B756-C9032AC2B99A.html',
		colors: {
			'Deep Blue Metallic': '#193660',
			'Diamond Black': '#151719',
			'Frost Blue Metallic': '#a9cbdf',
			'Marine Blue': '#244578',
			'Pearl White Multi-Coat': '#f3f4f4',
			Quicksilver: '#a8b3be',
			'Solid Black': '#111314',
			'Stealth Gray': '#50565b',
			'Ultra Red': '#aa1423',
		},
	},
	'Renault Kwid E-Tech': {
		version: 'Brasil · 2026',
		source:
			'https://quilowatt.com.br/renault-kwid-e-tech-chega-renovado-e-segue-como-o-eletrico-mais-barato-do-brasil/',
		colors: {
			'Azul Slate': '#517797',
			'Vermelho Terracota': '#ae4436',
			'Branco Glacier': '#f3f4f4',
			'Prata Étoile': '#a8b3be',
			'Verde Noronha': '#567068',
		},
	},
};
