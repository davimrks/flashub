// Approximate sRGB samples for manufacturer exterior paint names.
export const paints: Record<string, { version: string; source: string; colors: Record<string, string> }> = {
	'BYD Dolphin Mini': {
		version: 'GL / GS · Brasil · rev. 09/07/2026',
		source:
			'https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinMini_V2.pdf#page=6',
		colors: {
			'Sprout Green': '#a8d5bb',
			'Obsidian Black': '#171a20',
			'Glacier Blue': '#99bed1',
			'Apricity White': '#f4f3ee',
		},
	},
	'BYD Dolphin': {
		version: 'GS · Brasil · rev. 09/07/2026',
		source:
			'https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinGS_V2.pdf#page=6',
		colors: {
			'Dolphin Grey': '#727981',
			'Sand White': '#f2f0df',
			'Delan Black': '#15181c',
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
	'BYD Song Pro': {
		version: 'DM-i GL · Brasil 2026',
		source:
			'https://www.byd.com/material/byd-site/br/fichas-tecnicas-2026/356.1575.7802.4%20-%20FICHA%20TECNICA%20SONG%20PRO%20GL_v4.pdf#page=6',
		colors: {
			Branco: '#f5f5f4',
			Cinza: '#727981',
			Azul: '#37546e',
			Preto: '#171a20',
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
		version: 'DM-i Flex GL e GS · Brasil',
		source:
			'https://www.byd.com/material/byd-site/br/product/atto-2-dmi/Ficha%20Tecnica%20-%20BYD%20Atto%202%20DM-i%20Flex%20-%20v1.pdf#page=6',
		colors: {
			'Time Grey': '#727981',
			'Skiing White': '#eff1f1',
			'Obsidian Black': '#15181c',
			'Malachite Darkcyan (GS)': '#1d4250',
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
};
