# Início e rankings

O Início abre com um destaque que mostra só a próxima ação. A ordem é: código pronto para usar, benefício que cabe no saldo, cadastro que falta para resgatar, benefício com pelo menos metade dos pontos e, por fim, recarregar. Quem ainda não tem recargas vê o mapa e o caminho da primeira. A regra fica em `lib/home-step.ts`. Esgotados e códigos usados não entram.

Abaixo vêm as carteiras, as campanhas e missões ativas, o mapa da região e a energia. O mapa do Início não prende a rolagem. Um toque abre o mapa completo.

A carteira aberta aparece em um cartão com setas e índice, e as outras ficam em linhas abaixo dele. O saldo continua separado por programa. A troca de carteira não abre outra página nem faz movimentações.

O gráfico de energia apresenta até 12 recargas confirmadas em ordem cronológica, com a última em verde-lima. Foco, toque e mouse mostram data, hora local, kWh e valor. As médias e a frequência por dia da semana usam todo o histórico confirmado. Empates mostram os dias empatados. Não há cálculo de potência em kW a partir do consumo.

A revisão local usou Chrome em 1280 e 390 px, com dados de demonstração, três carteiras, doze recargas e as três categorias do ranking. Nenhuma regra de apuração ou crédito foi alterada.

## Tema creme

Depois do login, o fundo é creme e os blocos de força são verde-escuros. A página pública, o login, os cadastros e o convite continuam no verde-escuro. Não há botão de tema. O `root.tsx` marca as rotas `/app`, `/motorista`, `/comercio` e `/admin` com `data-theme="cream"`, e as cores ficam em `theme.css`.

As cores são escolhidas pelo papel:

- `--lime` é só preenchimento, com texto escuro por cima.
- `--leaf` é o verde de texto, ícone, linha e foco. No creme ele é escuro, no fundo escuro ele é o verde-lima.
- `--field-edge` é a borda de campo e `--scrim` é o véu atrás das janelas.
- A classe `on-dark` devolve as cores do tema escuro a um bloco. Usam essa classe os menus, os mapas, a garagem e o destaque do Ranking.

O mapa e o cartão do mapa seguem escuros em Mapa e em Benefícios. Só o fundo da página muda.

## Ranking

A tela começa pela posição da pessoa: colocação, distância para quem está logo à frente e um botão para recarregar. Depois vêm o prêmio, as pessoas ao redor, o pódio, a classificação, a evolução e a explicação. A frase do destaque muda com a situação. As regras dela ficam em `lib/rank-step.ts`, com testes em `tests/rank-step.test.ts`.

- **Filtros:** período e carro ficam visíveis. Métrica, abrangência e rede ficam em **Mais opções**. No celular há um botão só. A seleção ativa aparece escrita.
- **Lista:** o servidor envia até 100 pessoas. Quem está abaixo disso vê a própria posição e a comparação com o líder. A linha da pessoa acompanha a rolagem da lista.
- **Prêmio:** o valor previsto só aparece em posição premiada e sem empate. Sem disputa aberta, resta uma linha discreta.
- **Pódio:** aparece com exatamente três pessoas nas três primeiras posições. Com menos gente, ou com um empate que inclua uma quarta, a lista basta.
- **Comemoração:** só quando a posição melhorou desde a última visita. A última posição fica no próprio aparelho, por conta e por seleção. Com movimento reduzido, nada se move.
- **Atualização:** ao trocar o filtro, a lista anterior fica visível até a resposta chegar. Em erro ela sai da tela, para não mostrar números de outra seleção.

A apuração, os desempates, os prêmios e o banco não mudaram.

## Títulos em duas vozes

Alguns títulos começam em letra firme e terminam em itálico serifado. O estilo é um só, a classe `duo` em `theme.css`. Vale no máximo um por tela, com 22 px ou mais, e nunca em números, nomes, botões ou erros. O itálico usa Georgia. Onde ela não existe, o navegador baixa a Gelasio, incluída em `public/fonts` com a licença OFL. O logotipo segue o mesmo desenho no aplicativo. A página pública mantém o anterior.

## Navegação entre carteiras

O cartão do Início acompanha o gesto horizontal em telas de toque. Arrastar à esquerda avança e à direita volta, inclusive entre a primeira e a última carteira. Deslocamentos curtos retornam à posição de origem. O navegador mantém a rolagem vertical e o zoom por pinça. As setas continuam disponíveis.

Ver programas envia a carteira exibida para a aba Programas. O carrossel abre nessa carteira e o extrato já usa o filtro correspondente. A entrada direta em Programas abre a carteira geral e mostra movimentações de todas as carteiras. Quando a carteira geral reúne mais de uma conta, o extrato mantém a opção agregada.

Na verificação, a tarefa Flashub Local estava parada e foi reativada sem alterar sua configuração. No Chrome com toque simulado em 390 px foram conferidos os dois sentidos, rolagem vertical, retorno à carteira geral e abertura das duas redes com extrato correspondente. Em 1280 px foi conferida a seleção por seta. As verificações de tipos, lint, compilação e 23 testes passaram. Não foi utilizado celular físico.

## Extrato em Programas e capas da garagem

O botão Extrato de pontos aparece no topo da aba Programas e leva ao resumo da carteira selecionada. O resumo mostra até quatro movimentações recentes. O controle Ver extrato completo alterna entre a lista inteira e o resumo. A troca de carteira, de filtro ou o atalho do programa retorna à prévia. Totais de entradas e saídas usam todos os lançamentos da seleção. O extrato ampliado ainda usa todos os registros já carregados pelo aplicativo.

Programas usa uma pilha de carteiras com setas e gesto lateral. Na abertura, o cartão mostra o nome e o saldo. **Ver detalhes** abre o cartão em largura total, com saldo, pontos por kWh e validade na mesma linha quando há espaço. A descrição fica no rodapé com o botão **Ver benefícios** ou **Participar**. **Recolher detalhes** retorna ao tamanho inicial. O extrato fica ao lado com o cartão reduzido em telas largas e abaixo em telas estreitas ou com o cartão expandido. O atalho do topo expande o cartão quando necessário, aguarda a transição e leva o foco ao extrato. As listras variam em posição e brilho sem depender de hover e ficam estáticas quando há preferência por movimento reduzido.

O padrão da capa se move no cartão de identidade compacto e no perfil ampliado. O circuito desloca as linhas em ciclos curtos e as outras capas percorrem um trajeto suave. O movimento usa CSS e respeita a preferência do sistema por movimento reduzido. A foto, o texto e os emblemas ficam fixos.

O Chrome foi testado a 390 e 1280 px. A lista de demonstração passou de quatro para 22 registros e voltou ao resumo. Também foram verificados a troca de carteira, o estado sem saídas, a continuidade do circuito e da onda e o modo de movimento reduzido. O teste de capas usou respostas de demonstração no navegador, sem gravar mudanças no inventário.

## Cabeçalho de Programas

O título de Programas ocupa uma linha própria com o controle de privacidade. O Extrato de pontos é a primeira ação da linha seguinte. Em telas estreitas, Benefícios e Conexões ficam lado a lado abaixo do atalho. O Chrome confirmou o título em uma linha e a abertura do extrato com quatro registros em 320, 390, 768, 1024 e 1280 px.

## Cadastro do veículo e marca

O cadastro de motorista oferece modelo e cor de forma opcional. A mesma operação grava a conta e o veículo escolhido. Sem veículo, a navegação continua disponível e o aviso leva ao editor da Garagem. O servidor bloqueia adesão a programas, ingresso em campanhas, resgate de benefícios e resgate de itens da Garagem. Depois de salvar um carro, continuam valendo as demais regras da ação, incluindo verificação de e-mail onde exigida. O PocketBase foi testado em uma base temporária com cadastro com carro, cadastro sem carro, modelo inválido e bloqueios antes e depois do registro. [Hooks do PocketBase](https://pocketbase.io/docs/js-event-hooks/)

A identidade voltou ao raio original com o fundo verde-lima, conforme a preferência do projeto. A mesma identidade é usada no cabeçalho, na placa da Garagem, na aba do navegador e na tela inicial. O painel de entrada usa uma versão ampliada do raio com iluminação reativa.

## Benefícios

A aba tem quatro entradas. **Para você** mostra o que cabe no saldo, quanto falta para o próximo benefício e os eletropostos com ofertas na região. **Comércios** abre o mapa. **Operadoras** e **Flashub** reúnem o que não depende de um lugar.

No mapa, cada comércio aparece com o nome e um ícone do ramo. Ao tocar, a tela aproxima o eletroposto e lista as lojas e ofertas dali. O cadastro do comércio não tem posição nem logo próprias. Por isso o marcador usa a posição do eletroposto ao qual a loja está vinculada, e o ícone é escolhido pelo nome da loja.

O código é criado pelo servidor na confirmação do resgate e não aparece antes dela. Dois toques seguidos geram um único pedido. **Meus códigos** guarda os vales prontos e os usados.

O Chrome foi testado de 360 a 1920 px, com toque simulado nas larguras de celular. Foram conferidos o caminho do mapa ao código, saldo insuficiente, oferta esgotada, e-mail não confirmado, conta sem carro, mapa indisponível, busca vazia e eletroposto sem loja. Os resgates foram feitos em uma base temporária. Não foi utilizado celular físico.
