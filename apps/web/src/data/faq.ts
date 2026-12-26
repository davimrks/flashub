/** The questions page: subjects, answers and the words people use to look for them. The order here is the order on the page. */
export type Demo = 'points' | 'wallets' | 'code' | 'card' | 'level' | 'profile';

export type Question = {
	/** Address of the answer: `/duvidas#id`. Links already sent to people depend on it, so do not rename. */
	id: string;
	q: string;
	/** Paragraphs. A list inside is a sequence of steps. The first sentence answers and appears in bold. */
	a: (string | string[])[];
	/** Other words that should find this answer. */
	words?: string;
	demo?: Demo;
	/** `driver:tab` opens the driver area, after sign-in when needed. */
	link?: { label: string; to: string };
};

export type Subject = {
	id: string;
	name: string;
	/** The part after `|` is in italics. */
	title: string;
	lead: string;
	/** Where the subject lives in the city picture, in % of its width and height. */
	at: [number, number];
	questions: Question[];
};

export const subjects: Subject[] = [
	{
		id: 'comecar',
		name: 'Começar',
		title: 'Para |começar.',
		lead: 'O que é, quanto custa e por onde ir.',
		at: [91, 50],
		questions: [
			{
				id: 'o-que-e',
				q: 'O que é o Flashub?',
				a: [
					'É onde o motorista de carro elétrico ou híbrido encontra eletropostos, junta pontos nas redes participantes e troca por benefícios. Operadoras usam a plataforma para manter o programa de pontos, e lojas próximas oferecem vantagens.',
				],
				words: 'serve plataforma aplicativo site funciona',
			},
			{
				id: 'quanto-custa',
				q: 'Quanto custa para o motorista?',
				a: [
					'Nada. A conta é gratuita. A recarga continua sendo paga à operadora, do jeito dela.',
				],
				words: 'preço pagar mensalidade grátis gratuito taxa assinatura cobra valor',
				link: { label: 'Criar conta', to: '/cadastro-motorista' },
			},
			{
				id: 'quem-cobra',
				q: 'O Flashub inicia ou cobra a recarga?',
				a: [
					'Não. Você inicia e paga a recarga pelo meio que a operadora oferece. O Flashub recebe a confirmação e registra os pontos.',
				],
				words: 'pagar cartão crédito pix ligar carregador começar cobrança pagamento',
			},
			{
				id: 'primeiros-passos',
				q: 'Por onde eu começo?',
				a: [
					[
						'Crie a conta e confirme o e-mail.',
						'Cadastre o carro na Garagem.',
						'Entre em um programa.',
						'Recarregue na rede desse programa.',
					],
				],
				words: 'cadastro cadastrar entrar usar primeiro passo criar conta',
				link: { label: 'Criar conta', to: '/cadastro-motorista' },
			},
			{
				id: 'contato-flashub',
				q: 'Como falo com o Flashub?',
				a: [
					'Por e-mail ou WhatsApp. Os dois contatos estão no fim desta página.',
				],
				words: 'falar conversar contato email whatsapp telefone suporte ajuda atendimento reclamar',
				link: { label: 'Ver contatos', to: '#contato' },
			},
			{
				id: 'instalar',
				q: 'Preciso instalar um aplicativo?',
				a: [
					'Não. O Flashub abre no navegador do celular ou do computador.',
				],
				words: 'app baixar celular play store iphone android',
			},
			{
				id: 'hibrido',
				q: 'Serve para carro híbrido?',
				a: [
					'Sim, para os híbridos que recarregam na tomada. No ranking, elétricos e híbridos têm categorias separadas.',
				],
				words: 'plug-in combustão phev',
			},
		],
	},
	{
		id: 'recarga',
		name: 'Mapa e recarga',
		title: 'Mapa e |recarga.',
		lead: 'Achar o eletroposto certo e acompanhar o que acontece depois.',
		at: [43, 38],
		questions: [
			{
				id: 'conector',
				q: 'Como sei se o carregador serve no meu carro?',
				a: [
					'Filtre o mapa pelo conector do seu carro. Depois abra o eletroposto e confira potência, preço e horário.',
				],
				words: 'tomada plugue ccs2 tipo compatível encaixa conector qual',
				link: { label: 'Abrir o mapa', to: 'driver:mapa' },
			},
			{
				id: 'potencia',
				q: 'Por que a potência que recebo é menor que a anunciada?',
				a: [
					'O carro tem um limite próprio. Um eletroposto de 120 kW não passa do que o seu carro aceita. A carga da bateria e a temperatura também mudam o ritmo.',
				],
				words: 'lento devagar demora kw velocidade carregando',
			},
			{
				id: 'localizacao',
				q: 'Preciso liberar a localização?',
				a: [
					'Não. Busque por cidade, endereço ou eletroposto. A localização só serve para centralizar o mapa em você.',
				],
				words: 'gps permissão onde estou perto próximo mais',
			},
			{
				id: 'preco-certo',
				q: 'O preço e a disponibilidade estão sempre certos?',
				a: [
					'Podem mudar antes da sua chegada. Veja a data da última atualização e confirme no local.',
				],
				words: 'ocupado livre fila errado horário valor kwh atualizado',
			},
			{
				id: 'quais-dao-pontos',
				q: 'Todo eletroposto do mapa dá pontos?',
				a: [
					'Não. Só as redes com programa ativo no Flashub dão pontos. Um eletroposto pode aparecer no mapa sem participar.',
				],
				words: 'posto participante rede parceira',
			},
			{
				id: 'rota',
				q: 'Como traço o caminho até lá?',
				a: [
					'Abra o eletroposto e toque em “Como chegar”.',
				],
				words: 'rota chegar navegar waze gps endereço',
			},
			{
				id: 'recarga-nao-apareceu',
				q: 'Minha recarga não apareceu. E agora?',
				a: [
					'Ela só aparece depois que a operadora confirma. Confira a data e a rede em Minhas recargas. Se continuar fora da lista, fale com a operadora e informe o e-mail da sua conta e o comprovante.',
				],
				words: 'sumiu cadê falta pontos não caiu não entrou carreguei não recebi registro',
				link: { label: 'Ver Minhas recargas', to: 'driver:inicio' },
			},
			{
				id: 'recarga-cancelada',
				q: 'A recarga foi cancelada. O que acontece?',
				a: [
					'Os pontos e o carimbo dela são retirados. Se você já tinha gastado os pontos, o saldo pode ficar negativo até a próxima recarga.',
				],
				words: 'cancelamento estorno saldo negativo perdi pontos',
			},
		],
	},
	{
		id: 'pontos',
		name: 'Pontos e programas',
		title: 'Pontos e |programas.',
		lead: 'Quanto cada recarga rende e onde o saldo vale.',
		at: [43, 14],
		questions: [
			{
				id: 'toda-recarga',
				q: 'Toda recarga gera pontos?',
				a: [
					'Não. A rede precisa participar, você precisa estar no programa e a operadora precisa confirmar a recarga.',
				],
				words: 'ganhar pontuar sempre qualquer',
				link: { label: 'Ver programas', to: 'driver:programas' },
			},
			{
				id: 'quantos-pontos',
				q: 'Quantos pontos eu ganho?',
				a: [
					'Cada programa define os pontos por kWh. Com 1 ponto por kWh, uma recarga de 36 kWh rende 36 pontos. Frações são arredondadas para baixo.',
				],
				words: 'cálculo vale rende kwh calcular quanto',
				demo: 'points',
			},
			{
				id: 'dois-programas',
				q: 'A mesma recarga pode render em dois programas?',
				a: [
					'Sim. Ela pode render no programa da operadora e no Flashub Rewards, se você participa dos dois.',
				],
				words: 'dobro acumular juntos ao mesmo tempo',
			},
			{
				id: 'diferenca-programas',
				q: 'Qual é a diferença entre o Flashub Rewards e o programa da operadora?',
				a: [
					'O Flashub Rewards é o programa geral. Os pontos dele servem para a Garagem e para as ofertas que o aceitam. Os pontos da operadora servem para as ofertas ligadas àquela rede.',
				],
				words: 'rewards geral rede qual',
			},
			{
				id: 'juntar-saldos',
				q: 'Posso juntar os saldos?',
				a: [
					'Não. Cada carteira só paga as ofertas do próprio programa.',
				],
				words: 'somar transferir passar carteira unir trocar entre redes',
				demo: 'wallets',
			},
			{
				id: 'quando-caem',
				q: 'Quando os pontos caem?',
				a: [
					'Quando a operadora confirma a recarga. O tempo depende de cada rede.',
				],
				words: 'demora prazo tempo horas dias entrar receber cair',
			},
			{
				id: 'pontos-vencem',
				q: 'Os pontos vencem?',
				a: [
					'O prazo é definido por cada programa e aparece em Programas. O extrato mostra as entradas, os usos e o que venceu.',
				],
				words: 'expirar validade prazo perder expiram vencimento',
				link: { label: 'Ver programas', to: 'driver:programas' },
			},
			{
				id: 'varios-programas',
				q: 'Posso entrar em mais de um programa?',
				a: [
					'Sim, em quantos quiser.',
				],
				words: 'vários participar limite',
			},
			{
				id: 'nao-consigo-participar',
				q: 'Por que não consigo participar?',
				a: [
					'Confirme o e-mail e cadastre o carro. Os dois são necessários para entrar em um programa.',
				],
				words: 'erro bloqueado entrar programa participar',
				link: { label: 'Ir para a Garagem', to: 'driver:perfil' },
			},
			{
				id: 'programa-inativo',
				q: 'O programa ficou inativo. Perco meus pontos?',
				a: [
					'O saldo continua na carteira e o extrato segue disponível. Novas recargas deixam de pontuar nele.',
				],
				words: 'acabou encerrou saiu operadora desativado',
			},
		],
	},
	{
		id: 'beneficios',
		name: 'Benefícios e códigos',
		title: 'Benefícios e |códigos.',
		lead: 'Do saldo ao balcão da loja.',
		at: [28.6, 28],
		questions: [
			{
				id: 'onde-resgatar',
				q: 'Onde vejo o que posso resgatar?',
				a: [
					'Em Benefícios. “Para você” mostra o que cabe no seu saldo e quanto falta para o próximo.',
				],
				words: 'trocar prêmio lista ofertas benefício disponível',
				link: { label: 'Ver benefícios', to: 'driver:beneficios' },
			},
			{
				id: 'para-resgatar',
				q: 'O que preciso para resgatar?',
				a: [
					'Saldo na carteira indicada, e-mail confirmado e carro cadastrado. A oferta também precisa estar disponível.',
				],
				words: 'não consigo resgatar trocar requisitos',
			},
			{
				id: 'usar-codigo',
				q: 'Como uso o código?',
				a: [
					[
						'Resgate o benefício. O código aparece na hora.',
						'Mostre o código no balcão da loja indicada.',
						'O atendente valida, e o código fica marcado como usado.',
					],
				],
				words: 'voucher cupom mostrar balcão validar vale resgate usar',
				demo: 'code',
			},
			{
				id: 'perdi-codigo',
				q: 'Fechei a tela. Perdi o código?',
				a: [
					'Não. Ele fica em Benefícios, em “Meus códigos”.',
				],
				words: 'sumiu voucher onde está vale encontrar achar',
				link: { label: 'Ver Meus códigos', to: 'driver:beneficios' },
			},
			{
				id: 'qualquer-loja',
				q: 'Posso usar em qualquer loja da rede?',
				a: [
					'Não. O código vale para a loja e o eletroposto indicados na oferta.',
				],
				words: 'outra unidade lugar voucher',
			},
			{
				id: 'prazo-codigo',
				q: 'O código tem prazo?',
				a: [
					'Ofertas de lojas têm data final, mostrada antes do resgate. Depois dela, a loja não consegue validar.',
				],
				words: 'validade voucher vence até quando vale',
			},
			{
				id: 'resgate-errado',
				q: 'Resgatei por engano. Recebo os pontos de volta?',
				a: [
					'O cancelamento não é automático. Quem administra a oferta pode estornar um código ainda não usado, e os pontos voltam para a mesma carteira.',
				],
				words: 'devolver cancelar resgate estorno errado desfazer arrependi',
				link: { label: 'Ver contatos', to: '#contato' },
			},
			{
				id: 'codigo-vencido',
				q: 'O código venceu. Os pontos voltam?',
				a: [
					'Não voltam sozinhos. Confira o prazo antes de resgatar.',
				],
				words: 'voucher expirou expirado devolução',
			},
			{
				id: 'esgotado',
				q: 'O que quer dizer “esgotado”?',
				a: [
					'A quantidade daquela oferta acabou. Ela pode voltar se quem oferece repuser.',
				],
				words: 'acabou estoque indisponível',
			},
		],
	},
	{
		id: 'cartao',
		name: 'Cartão fidelidade',
		title: 'Cartão |fidelidade.',
		lead: 'Carimbos que viram prêmio, na rede e na loja.',
		at: [15, 42],
		questions: [
			{
				id: 'como-funciona-cartao',
				q: 'Como funciona?',
				a: [
					'Cada recarga ou compra confirmada vale um carimbo. Com o cartão completo, você resgata o prêmio.',
				],
				words: 'cartão fidelidade carimbo selo prêmio dez recargas',
				demo: 'card',
			},
			{
				id: 'rede-ou-loja',
				q: 'Qual é a diferença entre o cartão da rede e o da loja?',
				a: [
					'O da rede recebe carimbo a cada recarga confirmada, em qualquer eletroposto dela. O da loja recebe carimbo no caixa, um por dia.',
				],
				words: 'diferente cartão',
			},
			{
				id: 'inscrever-cartao',
				q: 'Preciso me inscrever?',
				a: [
					'Para o cartão da rede, entre no programa da operadora. Para o da loja, basta mostrar o seu código no caixa.',
				],
				words: 'participar cartão fidelidade ativar',
			},
			{
				id: 'codigo-no-caixa',
				q: 'Qual código mostro no caixa?',
				a: [
					'Em Programas, toque em “Mostrar meu código”. São seis números que dizem ao caixa qual conta é a sua. Eles não cobram nada nem gastam pontos.',
					'O caixa digita o código, confirma o consumo e o carimbo aparece na hora. Cada código vale um carimbo e dura cinco minutos.',
				],
				words: 'seis números carimbar loja cliente',
				link: { label: 'Ver programas', to: 'driver:programas' },
			},
			{
				id: 'recargas-antigas',
				q: 'Recargas antigas contam?',
				a: [
					'Não. Só contam as recargas feitas depois que o cartão foi publicado.',
				],
				words: 'anteriores passadas carimbo retroativo',
			},
			{
				id: 'prazo-premio',
				q: 'O prêmio tem prazo?',
				a: [
					'Sim. A rede ou a loja define o prazo, que começa quando o cartão se completa.',
				],
				words: 'validade cartão completo vence',
			},
			{
				id: 'regra-mudou',
				q: 'A regra mudou no meio do meu cartão. E agora?',
				a: [
					'O cartão que você já começou termina com a regra antiga.',
				],
				words: 'mudança cartão alterou',
			},
			{
				id: 'recarga-gratis',
				q: 'Como recebo uma recarga grátis ou um desconto?',
				a: [
					'Informe o código à operadora. Ela confere e aplica o prêmio no sistema dela.',
				],
				words: 'ganhar prêmio cartão operadora aplicar desconto gratuita',
			},
		],
	},
	{
		id: 'ranking',
		name: 'Ranking, nível e conquistas',
		title: 'Ranking, nível e |conquistas.',
		lead: 'Como a disputa funciona e o que faz você subir.',
		at: [43, 69],
		questions: [
			{
				id: 'pontos-ou-xp',
				q: 'Pontos e XP são a mesma coisa?',
				a: [
					'Não. Pontos pagam benefícios. XP faz você subir de nível e não pode ser gasto.',
				],
				words: 'experiência diferença',
			},
			{
				id: 'subir-nivel',
				q: 'Como subo de nível?',
				a: [
					'Cada recarga confirmada vale 20 XP, cada kWh inteiro vale 1 XP e cada eletroposto novo vale 40 XP. As conquistas também dão XP.',
				],
				words: 'xp experiência ganhar nivel level',
				demo: 'level',
			},
			{
				id: 'conquistas-pontos',
				q: 'Conquistas dão pontos?',
				a: [
					'Algumas dão pontos no Flashub Rewards. O valor aparece na própria conquista.',
				],
				words: 'medalha troféu emblema',
			},
			{
				id: 'como-funciona-ranking',
				q: 'Como funciona o ranking?',
				a: [
					'Ele compara as recargas confirmadas em um período. Você pode ver por energia, número de recargas, eletropostos visitados, CO₂ evitado ou economia. Os dois últimos são estimativas.',
				],
				words: 'posição classificação co2 economia disputa',
				link: { label: 'Ver rankings', to: 'driver:rankings' },
			},
			{
				id: 'categorias',
				q: 'Por que existem categorias?',
				a: [
					'Para comparar carros parecidos. Elétricos e híbridos disputam separados, e “Todos” junta os dois.',
				],
				words: 'elétrico híbrido separado',
			},
			{
				id: 'troquei-de-carro',
				q: 'Troquei de carro. Muda alguma coisa?',
				a: [
					'As recargas antigas continuam na categoria do carro que você tinha. As novas entram na categoria do carro atual.',
					'Nas disputas com prêmio vale o mesmo: só somam as recargas feitas com o tipo de carro da disputa.',
				],
				words: 'novo carro trocar mudar veículo ranking',
			},
			{
				id: 'premio-ranking',
				q: 'Tem prêmio?',
				a: [
					'Sim, nas disputas. Você escolhe se quer entrar, é grátis e só contam as recargas feitas depois da entrada. O ranking livre ainda não tem prêmio.',
					'Cada disputa mostra o prêmio, quem paga, o prazo, o desempate e como receber.',
				],
				words: 'dinheiro ranking ganhar disputa premiação',
				link: { label: 'Ver rankings', to: 'driver:rankings' },
			},
			{
				id: 'perfil-publico',
				q: 'Como aparecem meu nome e minha foto?',
				a: [
					'Você decide em Meus dados. Com o perfil público desligado, você participa como anônimo.',
				],
				words: 'anônimo esconder ranking privado aparecer',
				demo: 'profile',
			},
		],
	},
	{
		id: 'conta',
		name: 'Conta, carro e privacidade',
		title: 'Conta, carro e |privacidade.',
		lead: 'Seu cadastro, sua garagem e quem vê o quê.',
		at: [28.6, 54],
		questions: [
			{
				id: 'cadastrar-carro',
				q: 'Preciso cadastrar o carro?',
				a: [
					'Para criar a conta e ver o mapa, não. Para entrar em programas e campanhas e para resgatar, sim.',
				],
				words: 'obrigatório veículo garagem sem carro',
				link: { label: 'Ir para a Garagem', to: 'driver:perfil' },
			},
			{
				id: 'carro-fora-da-lista',
				q: 'Meu carro não está na lista. O que faço?',
				a: [
					'Cadastre a marca e o modelo manualmente. Você usa a plataforma normalmente e aparece no ranking geral.',
				],
				words: 'modelo marca outro não achei veículo tesla volvo',
			},
			{
				id: 'carro-3d',
				q: 'Por que meu carro não aparece em 3D?',
				a: [
					'Alguns modelos ainda não têm um arquivo 3D disponível. Isso não muda pontos, programas nem benefícios.',
				],
				words: 'garagem vazia modelo imagem',
			},
			{
				id: 'email-confirmacao',
				q: 'Não recebi o e-mail de confirmação.',
				a: [
					'Confira a caixa de spam. Depois, em Meus dados, toque em “Confirmar e-mail” para receber outro.',
				],
				words: 'confirmar verificar spam chegou link',
			},
			{
				id: 'esqueci-senha',
				q: 'Esqueci a senha.',
				a: [
					'Na tela de entrada, peça um link para criar outra.',
				],
				words: 'login acesso recuperar redefinir trocar entrar conta não consigo',
				link: { label: 'Criar outra senha', to: '/login' },
			},
			{
				id: 'google',
				q: 'Posso entrar com o Google?',
				a: [
					'Sim, quando o botão estiver disponível na tela de entrada.',
				],
				words: 'login gmail conta',
			},
			{
				id: 'trocar-email',
				q: 'Posso trocar o e-mail da conta?',
				a: [
					'Ainda não pela tela. Nome, telefone, cidade e foto podem ser mudados em Meus dados.',
				],
				words: 'mudar alterar dados telefone nome foto',
			},
			{
				id: 'quem-ve-dados',
				q: 'Quem vê meus dados?',
				a: [
					'Outros motoristas só veem nome, foto e carro se o seu perfil for público. A operadora vê o cadastro e as recargas feitas na rede dela.',
				],
				words: 'lgpd segurança privacidade compartilhar vendem',
				link: { label: 'Ler a política de privacidade', to: '/privacidade' },
			},
			{
				id: 'cookies',
				q: 'Posso recusar cookies?',
				a: [
					'Sim. Os essenciais mantêm o site funcionando. Os outros são opcionais.',
				],
				words: 'rastreamento privacidade',
			},
		],
	},
	{
		id: 'convites',
		name: 'Convites',
		title: '|Convites.',
		lead: 'Chame alguém. Os dois podem ganhar pontos.',
		at: [71, 69],
		questions: [
			{
				id: 'convidar',
				q: 'Como convido alguém?',
				a: [
					'Abra Indicações, no Perfil, e envie o seu link ou mostre o QR. É um só para todas as redes.',
				],
				words: 'amigo indicar indicação código chamar compartilhar',
				link: { label: 'Ver indicações', to: 'driver:perfil' },
			},
			{
				id: 'ganho-convite',
				q: 'O que cada um ganha?',
				a: [
					'Os dois ganham a mesma quantidade de pontos, na rede em que a pessoa convidada fizer a primeira recarga. Cada operadora define o valor, e a lista aparece em Indicações.',
				],
				words: 'convite indicação pontos amigo bônus',
			},
			{
				id: 'codigo-convite',
				q: 'O que a outra pessoa precisa fazer?',
				a: [
					'Criar a conta pelo link e fazer a primeira recarga em até 30 dias, em uma rede que pague por convite. Ela não digita código. Não vale para quem já tinha conta ou já recarregou.',
				],
				words: 'convidado convite indicação amigo código link usar',
			},
			{
				id: 'quando-convite',
				q: 'Quando os pontos chegam?',
				a: [
					'Assim que a primeira recarga da pessoa convidada é confirmada. Se a recarga for cancelada, os pontos dos dois voltam.',
				],
				words: 'convite indicação amigo prazo',
			},
		],
	},
	{
		id: 'operadoras',
		name: 'Para operadoras',
		title: 'Para |operadoras.',
		lead: 'Cadastro da rede, chegada das recargas e prêmios.',
		at: [71.4, 39],
		questions: [
			{
				id: 'cadastrar-rede',
				q: 'Como cadastro minha rede?',
				a: [
					'Preencha o cadastro de empresa. A equipe do Flashub analisa e libera o painel. Enquanto isso, a tela mostra “em análise”.',
				],
				words: 'empresa operadora eletroposto parceiro aprovação cpo',
				link: { label: 'Cadastrar minha rede', to: '/cadastro-empresa' },
			},
			{
				id: 'painel-operadora',
				q: 'O que consigo fazer no painel?',
				a: [
					'Acompanhar motoristas e recargas, definir pontos por kWh e validade, criar benefícios, campanhas e o cartão fidelidade da rede.',
				],
				words: 'crm gestão campanha relatório recursos',
			},
			{
				id: 'integracao',
				q: 'Como as recargas chegam ao Flashub?',
				a: [
					'Por arquivo CSV ou por integração OCPI, um padrão usado entre redes de recarga.',
				],
				words: 'ocpi csv api integrar sistema importar planilha',
			},
			{
				id: 'sistema-cobranca',
				q: 'Preciso trocar meu sistema de cobrança?',
				a: [
					'Não. A cobrança continua no seu sistema. O Flashub cuida da relação com o motorista.',
				],
				words: 'ocpp software gestão pagamento migrar',
			},
			{
				id: 'identificar-motorista',
				q: 'Meu motorista já é identificado?',
				a: [
					'A ligação usa o e-mail ou o identificador enviado com a recarga. Sem identificação, a recarga entra no painel e não gera pontos.',
				],
				words: 'cliente ligação email sem conta',
			},
			{
				id: 'quem-paga',
				q: 'Quem paga os prêmios?',
				a: [
					'Cada benefício registra quem financia. A conferência fica no Flashub, e o pagamento entre empresas acontece fora dele.',
				],
				words: 'custo financiar repasse benefício operadora loja',
			},
			{
				id: 'cancelar-operadora',
				q: 'Cancelei uma recarga. O que o sistema faz?',
				a: [
					'Retira os pontos e o carimbo dela, e guarda o registro no histórico.',
				],
				words: 'estorno sessão operadora',
			},
		],
	},
	{
		id: 'lojas',
		name: 'Para lojas',
		title: 'Para |lojas.',
		lead: 'Participar, validar códigos e ter um cartão próprio.',
		at: [57, 54],
		questions: [
			{
				id: 'loja-participar',
				q: 'Minha loja pode participar?',
				a: [
					'Sim, com aprovação da administração do Flashub. A loja fica ligada a um eletroposto próximo.',
				],
				words: 'comércio parceiro café restaurante cadastrar loja virar',
				link: { label: 'Ver contatos', to: '#contato' },
			},
			{
				id: 'equipamento',
				q: 'Preciso de equipamento?',
				a: [
					'Não. O atendente entra pelo navegador, no celular ou no computador do caixa.',
				],
				words: 'leitor maquininha aparelho loja',
			},
			{
				id: 'validar-codigo',
				q: 'Como valido um código?',
				a: [
					'Digite o código, confira o eletroposto e confirme. Cada código só pode ser usado uma vez.',
				],
				words: 'caixa baixar voucher atendente loja conferir',
			},
			{
				id: 'cartao-da-loja',
				q: 'Como funciona o cartão da loja?',
				a: [
					'O responsável escolhe o prêmio e de 5 a 12 carimbos. No caixa, o atendente digita os seis números do cliente e confirma a compra.',
				],
				words: 'carimbar cliente fidelidade comércio',
			},
			{
				id: 'regras-cartao-loja',
				q: 'Quem pode mudar as regras do cartão?',
				a: [
					'Só o responsável pela loja. Os atendentes carimbam e validam.',
				],
				words: 'responsável gerente atendente',
			},
			{
				id: 'acesso-atendente',
				q: 'Posso tirar o acesso de um atendente?',
				a: [
					'Sim. A administração do Flashub remove o acesso, e o histórico fica guardado.',
				],
				words: 'funcionário demitido remover caixa',
			},
		],
	},
];

export const questions = subjects.flatMap((subject) => subject.questions.map((question) => ({ ...question, subject })));

/** Shown under the search, before anyone types. */
export const firstAsked = [
	['toda-recarga', 'Toda recarga gera pontos?'],
	['recarga-nao-apareceu', 'Minha recarga não apareceu'],
	['usar-codigo', 'Como uso o código?'],
	['cadastrar-carro', 'Preciso cadastrar o carro?'],
];

/** The six on the public page. */
export const homeQuestions = ['conector', 'quantos-pontos', 'recarga-nao-apareceu', 'usar-codigo', 'cadastrar-carro', 'quanto-custa'];
