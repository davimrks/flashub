# Simulação de progressão e preços

## Alterações operacionais locais

A simulação permite exercitar os rankings com recargas nas duas redes fictícias. Foi feita uma cópia local de segurança antes da migração 1797600013 e do reinício da API. A migração triplica os valores padrão das 17 conquistas quando categoria, meta e bônus original coincidem. Não recria lançamentos antigos. Os XP usam a nova tabela também para medalhas já obtidas.

Foram criados seis motoristas fictícios, três elétricos e três híbridos, com avatares de iniciais, e duas unidades simuladas por rede. A API de importação recebeu 35 recargas por operadora, com identificadores externos próprios, sem duplicatas e sem linhas sem motorista. As unidades de simulação não são eletropostos públicos. Contas, credenciais, dados de sessão e cópias locais ficam fora do Git. Não usar esta base de teste para pagamento de premiações.

## Economia das recompensas

XP serve para evoluir. A conquista também pode creditar pontos uma única vez na carteira geral. A soma de todos os bônus padrão é 3.885 pontos por motorista, antes de expiração e resgates. A primeira recarga rende 30 pontos de bônus. O programa geral só pontua a energia se já houver adesão no momento da importação. A criação da carteira por uma conquista não pontua retroativamente as sessões do lote anterior.

A loja conserva três itens gratuitos e os direitos já adquiridos. Seis itens digitais de demonstração foram ativados localmente. Luzes custam 180 e 340 pontos, emblemas 240 e 480, capas 650 e 950. O total é de 2.840 pontos. O outro benefício geral de 10.000 pontos foi mantido. Os bônus de todas as conquistas, por si sós, não cobrem esse resgate.

Os pontos de uma operadora só pagam ofertas do próprio programa. O bônus de conquista não subsidia as ofertas abaixo. A simulação usa um ponto por kWh com arredondamento para baixo por sessão.

| Oferta simulada | Pontos |
| --- | ---: |
| Isenção da taxa de início | 40 |
| Cappuccino | 60 |
| Suco | 80 |
| Pães de queijo | 90 |
| Desconto de 20% | 160 |
| 15 minutos de recarga | 250 |
| Crédito de 10 kWh | 360 |
| Lavagem | 420 |

São preços de teste. Os custos cadastrados estão zerados, sem informação suficiente para validar margem. Antes do uso comercial, registrar custo líquido por unidade após subsídio, teto monetário de descontos e orçamento por programa. Para uma referência conservadora, dividir custo líquido máximo pelo orçamento disponível por ponto emitido e arredondar para cima. Sem orçamento positivo, manter o resgate comercial suspenso. Conferir também a exposição de todo o estoque e os pontos já emitidos. Nenhum bloqueio financeiro automático foi introduzido.

## Interface e validação

O Início usa programas ativos, mantém bônus temporários e resume apenas as recargas confirmadas dos cadastros do motorista. O gráfico usa até 12 sessões recentes, enquanto os totais e detalhes abrangem todo o histórico confirmado. Em Programas, fixados vêm primeiro e o restante segue saldo decrescente ou nome. A preferência é local ao navegador, por conta. O extrato fica após as operadoras. No mapa, a marca vem da operadora vinculada ao ponto e a cor identifica a borda.

No Chrome em 390 e 1280 px foram conferidos os detalhes de recarga, ordenação, fixação, extrato por rede, categorias do ranking, brasão e mensagem de bônus. Na comparação geral apareceram sete participantes. O filtro do mapa carregou cinco logos de 256 px. Testes automatizados cobrem duplicidade, estorno, isolamento das carteiras e progressão. Não foi realizado resgate com valor comercial.
