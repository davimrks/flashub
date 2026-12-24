# Início e rankings

A carteira geral e as carteiras individuais compartilham um cartão com setas, índice e prévia da cor seguinte. O saldo continua separado por programa. A troca de carteira não abre outra página nem faz movimentações.

O gráfico de energia apresenta até 12 recargas confirmadas em ordem cronológica, com a última em verde-lima. Foco, toque e mouse mostram data, hora local, kWh e valor. As médias e a frequência por dia da semana usam todo o histórico confirmado. Empates mostram os dias empatados. Não há cálculo de potência em kW a partir do consumo.

A categoria do carro recebe destaque próprio. A comparação livre permite elétricos, híbridos ou todos. A abrangência geográfica e por rede permanece independente da motorização. Em telas pequenas o botão Filtros exibe o critério e período. O resumo unifica colocação, pontuação, distância e variação. A classificação lista os participantes e o pódio ganhou uma visualização exclusiva. A comparação com todos continua fora das premiações.

A revisão local usou Chrome em 1280 e 390 px, com dados de demonstração, três carteiras, doze recargas e as três categorias e visualizações do ranking. Nenhuma regra de apuração ou crédito foi alterada.

## Navegação entre carteiras

O cartão do Início acompanha o gesto horizontal em telas de toque. Arrastar à esquerda avança e à direita volta, inclusive entre a primeira e a última carteira. Deslocamentos curtos retornam à posição de origem. O navegador mantém a rolagem vertical e o zoom por pinça. As setas continuam disponíveis.

Ver programas envia a carteira exibida para a aba Programas. O carrossel abre nessa carteira e o extrato já usa o filtro correspondente. A entrada direta em Programas abre a carteira geral e mostra movimentações de todas as carteiras. Quando a carteira geral reúne mais de uma conta, o extrato mantém a opção agregada.

Na verificação, a tarefa Flashub Local estava parada e foi reativada sem alterar sua configuração. No Chrome com toque simulado em 390 px foram conferidos os dois sentidos, rolagem vertical, retorno à carteira geral e abertura das duas redes com extrato correspondente. Em 1280 px foi conferida a seleção por seta. As verificações de tipos, lint, compilação e 23 testes passaram. Não foi utilizado celular físico.

## Extrato em Programas e capas da garagem

O botão Extrato de pontos aparece no topo da aba Programas e leva ao resumo da carteira selecionada. O resumo mostra até quatro movimentações recentes. O controle Ver extrato completo alterna entre a lista inteira e o resumo. A troca de carteira, de filtro ou o atalho do programa retorna à prévia. Totais de entradas e saídas usam todos os lançamentos da seleção. O extrato ampliado ainda usa todos os registros já carregados pelo aplicativo.

Programas usa uma pilha de carteiras com setas e gesto lateral. Na abertura, o cartão mostra o nome e o saldo. **Ver detalhes** abre o cartão em largura total, com saldo, pontos por kWh e validade na mesma linha quando há espaço. A descrição fica no rodapé com o botão **Ver benefícios** ou **Participar**. **Recolher detalhes** retorna ao tamanho inicial. O extrato fica ao lado com o cartão reduzido em telas largas e abaixo em telas estreitas ou com o cartão expandido. O atalho do topo expande o cartão quando necessário, aguarda a transição e leva o foco ao extrato. As listras variam em posição e brilho sem depender de hover e ficam estáticas quando há preferência por movimento reduzido.

O padrão da capa se move no cartão de identidade compacto e no perfil ampliado. O circuito desloca as linhas em ciclos curtos e as outras capas percorrem um trajeto suave. O movimento usa CSS e respeita a preferência do sistema por movimento reduzido. A foto, o texto e os emblemas ficam fixos.

O Chrome foi testado a 390 e 1280 px. A lista de demonstração passou de quatro para 22 registros e voltou ao resumo. Também foram verificados a troca de carteira, o estado sem saídas, a continuidade do circuito e da onda e o modo de movimento reduzido. O teste de capas usou respostas de demonstração no navegador, sem gravar mudanças no inventário.

## Cabeçalho de Programas e posições no ranking

O título de Programas ocupa uma linha própria com o controle de privacidade. O Extrato de pontos é a primeira ação da linha seguinte. Em telas estreitas, Benefícios e Conexões ficam lado a lado abaixo do atalho. O Chrome confirmou o título em uma linha e a abertura do extrato com quatro registros em 320, 390, 768, 1024 e 1280 px.

Os três primeiros recebem acabamentos de ouro, prata e bronze com números escuros. As demais colocações usam um acabamento neutro. O reflexo discreto e o realce ao passar o mouse foram conferidos no navegador, junto com a preferência por movimento reduzido.

## Pódio, cadastro do veículo e marca

O pódio usa as mesmas cores da classificação. Os degraus exibem a colocação e o acabamento em texto. Ao passar o mouse, o avatar e o degrau sobem ligeiramente e um reflexo atravessa a superfície. Em movimento reduzido, o acabamento permanece estático. O Chrome foi conferido em 320, 390 e 1280 px, com os degraus acima da navegação fixa ao final da rolagem.

O cadastro de motorista oferece modelo e cor de forma opcional. A mesma operação grava a conta e o veículo escolhido. Sem veículo, a navegação continua disponível e o aviso leva ao editor da Garagem. O servidor bloqueia adesão a programas, ingresso em campanhas, resgate de benefícios e resgate de itens da Garagem. Depois de salvar um carro, continuam valendo as demais regras da ação, incluindo verificação de e-mail onde exigida. O PocketBase foi testado em uma base temporária com cadastro com carro, cadastro sem carro, modelo inválido e bloqueios antes e depois do registro. [Hooks do PocketBase](https://pocketbase.io/docs/js-event-hooks/)

A identidade voltou ao raio original com o fundo verde-lima, conforme a preferência do projeto. A mesma identidade é usada no cabeçalho, na placa da Garagem, na aba do navegador e na tela inicial. O painel de entrada usa uma versão ampliada do raio com iluminação reativa.

## Benefícios

A aba tem quatro entradas. **Para você** mostra o que cabe no saldo, quanto falta para o próximo benefício e os eletropostos com ofertas na região. **Comércios** abre o mapa. **Operadoras** e **Flashub** reúnem o que não depende de um lugar.

No mapa, cada comércio aparece com o nome e um ícone do ramo. Ao tocar, a tela aproxima o eletroposto e lista as lojas e ofertas dali. O cadastro do comércio não tem posição nem logo próprias. Por isso o marcador usa a posição do eletroposto ao qual a loja está vinculada, e o ícone é escolhido pelo nome da loja.

O código é criado pelo servidor na confirmação do resgate e não aparece antes dela. Dois toques seguidos geram um único pedido. **Meus códigos** guarda os vales prontos e os usados.

O aplicativo usa somente o tema verde-escuro. Não há botão de tema.

O Chrome foi testado de 360 a 1920 px, com toque simulado nas larguras de celular. Foram conferidos o caminho do mapa ao código, saldo insuficiente, oferta esgotada, e-mail não confirmado, conta sem carro, mapa indisponível, busca vazia e eletroposto sem loja. Os resgates foram feitos em uma base temporária. Não foi utilizado celular físico.
