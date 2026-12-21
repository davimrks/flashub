# Categorias, disputas e experiência

## Regra de participação

O motorista sem veículo entra na escolha do carro ao abrir a área autenticada. O catálogo do servidor classifica os modelos e fornece os rótulos ao formulário. A comparação livre começa na categoria do motorista e permite Todos. Um veículo manual sem correspondência exata no catálogo participa só da comparação geral.

- 100% elétricos incluem BYD [Dolphin Mini](https://www.byd.com/br/car/dolphin-mini), [Dolphin](https://www.byd.com/br/car/dolphin.html), [Seal](https://www.byd.com/br/car/seal), [Atto 2 EV](https://www.byd.com/uk/configurator/atto-2), GWM [Ora 03](https://www.gwmmotors.com.br/pt/media-center/news/2025/gwm-brasil-apresenta-linha-2026-do-ora-03-com-nova-identidade-visual-e-mais-tecnologia) e [Ora 5 BEV](https://www.gwmmotors.com.br/pt/media-center/news/2026/gwm-inicia-vendas-do-ora-5-bev45-que-tem-autonomia-de-ate-345-km).
- Híbridos incluem BYD [King](https://www.byd.com/br/car/king.html), Song Plus DM-i, Song Pro DM-i e GWM Haval H6 híbrido. Outras motorizações de mesmo nome precisam de um identificador de versão antes da inclusão.

O administrador escolhe uma categoria por disputa. Para premiar ambas, publique duas disputas com orçamentos separados. O servidor aplica a categoria salva antes de pontuar, ordenar, desempatar e calcular a evolução. O modelo exibido é o da última sessão considerada. Perfis privados de terceiros revelam somente a categoria.

A migração 1797600012 adiciona sessions.rank_vehicle. A importação registra o modelo do motorista vinculado naquele instante. Trocar de carro não move sessões anteriores. Registros sem identificação ou anteriores à migração ficam apenas em Todos. A base local não tinha sessões nem premiações na migração. Disputas antigas sem categoria exigem revisão antes de uso em outro ambiente.

**Limite para prêmios em dinheiro**. O cadastro é autodeclarado. Uma importação tardia pode refletir um carro diferente do usado na data da recarga. Antes de pagar, valide o veículo com a operadora e revise as trocas de categoria. A aplicação não faz pagamento automático.

## Níveis

O servidor recalcula a experiência das carteiras do motorista sem criar lançamentos financeiros. Cada recarga confirmada vale 20 XP, cada kWh inteiro no total acumulado vale 1 XP e cada unidade distinta com ID vale 40 XP. Cancelamentos retiram a atividade do cálculo. Medalhas já desbloqueadas permanecem e contam uma vez por definição existente.

| Bronze | Prata | Ouro | Diamante | Mestre | Lendário |
| --- | --- | --- | --- | --- | --- |
| 300 | 600 | 1.050 | 1.650 | 2.400 | 3.600 |

O brasão ao redor da foto evolui nos níveis quadrados perfeitos. A madeira começa em 1, bronze em 4, prata em 9, ouro em 16, platina em 25, diamante em 36, ametista em 49 e estelar em 64. As séries estelares seguintes mudam de cor e número, sem criar novas imagens. A faixa do brasão cresce a cada nível e o saldo de XP aparece na barra do perfil. A animação de brilho da capa respeita a preferência de movimento reduzido.

O nível 1 exige 200 XP para avançar. Cada etapa seguinte custa mais 50 XP. Para chegar ao nível N são necessárias pelo menos N menos uma recargas confirmadas. O excedente é preservado e não há teto de nível configurado. O XP é separado do saldo de resgate. O cartão da garagem abre o detalhamento em tela cheia e dá acesso à edição e à vitrine por raridade.

## Verificação inicial

22 testes Node passaram, incluindo importações repetidas, troca de carro, cancelamento, categorias de disputa, anonimato e nível 10.001. Foram usados registros isolados. Lint, tipos, build e conferência dos oito GLBs passaram. O Chrome local foi testado em 1280 × 844 e 390 × 844, com seleção de categoria, tela cheia medida, filtro Lendário e simulação de cadastro sem carro. Nenhuma competição real foi publicada.
