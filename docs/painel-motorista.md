# Início e rankings

O Início abre com um destaque que mostra só a próxima ação. Vale a primeira situação verdadeira desta ordem:

1. Código pronto para usar. Se termina hoje ou amanhã, o prazo ganha destaque.
2. Cartão fidelidade completo, com o prêmio pronto para resgatar.
3. Os benefícios não carregaram, com **Tentar de novo**.
4. O saldo cobre um benefício, ou ele é grátis.
5. O saldo cobre, mas falta cadastrar o carro, confirmar o e-mail ou os dois.
6. A pessoa tem metade dos pontos ou mais para um benefício.
7. A pessoa tem pontos, mas menos da metade.
8. A pessoa tem pontos e não há benefício para trocar.
9. Já recarregou e não participa de programa que dê pontos.
10. Já recarregou e está com saldo zero.
11. Ainda não recarregou. Se já está em um programa, a tela diz qual.

A regra fica em `lib/home-step.ts`, com testes em `tests/home-step.test.ts`. Esgotados e códigos usados não entram. Um programa inativo ainda aceita trocas, mas nunca vira meta. Saldos de programas diferentes não se somam.

Abaixo vêm os cartões fidelidade, em uma pilha explicada em [cartao-fidelidade.md](cartao-fidelidade.md), as carteiras, as campanhas e missões ativas, o mapa da região e a energia. O mapa do Início não prende a rolagem. Um toque abre o mapa completo.

O destaque escuro traz o benefício em um vale claro: nome, loja, lugar, custo e uma barra com o que sobra ou falta. O dado do programa aparece uma vez só.

As carteiras ficam em um bloco. Em cima, a escolhida, com a cor da rede, o saldo e o benefício mais próximo. Embaixo, todas em lista. A ordem não muda ao escolher: Flashub primeiro, depois pelo saldo, e os programas inativos no fim. A lista mostra até quatro. Os programas ainda abertos ficam na última linha. O saldo continua separado por programa.

O gráfico de energia apresenta até 12 recargas confirmadas em ordem cronológica. A última é verde-clara, as anteriores são verde-escuras. A barra em uso recebe por dentro uma borda na cor da outra. Sem uma barra em uso, o número é o total de todo o histórico, e a tela diz isso. Mouse, toque e teclado trocam o total pela recarga escolhida. Sair devolve o total. Abaixo ficam a média por recarga, o dia em que a pessoa mais recarrega e o preço médio do kWh. O dia só aparece com quatro recargas ou mais e sem empate, no horário de São Paulo. A média e o preço têm uma linha do menor ao maior valor, com um ponto na média, e o dia tem as sete letras da semana. A barra em uso acende o lugar dela nas três marcas. As contas ficam em `lib/energy.ts`. Não há cálculo de potência em kW a partir do consumo.

O cartão de convite traz o link único da pessoa. Os pontos vêm de `referral_points` das redes e valem para os dois depois da primeira recarga do convidado. Se nenhuma rede dá pontos, o cartão não promete nada. As regras estão em [avisos-convites-e-perfil.md](avisos-convites-e-perfil.md).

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

O tipo de carro fica no topo e muda a tela inteira. A tela abre no tipo do carro da pessoa. Depois vêm a posição ao lado do carro, um atalho para as disputas, a classificação, a evolução e a explicação. A frase do destaque muda com a situação. As regras dela ficam em `lib/rank-step.ts`, com testes em `tests/rank-step.test.ts`.

- **Carro:** arte de frente do próprio modelo, na cor dele, atrás das informações (`car-art.tsx`). As imagens saem dos modelos 3D reais com `node tools/car-art/render-all.mjs`, que precisa do Blender. Um modelo enviado pela administração é fotografado na hora, no mesmo lugar. Modelos de licença não comercial ficam em `local-previews`, fora do git e do site. Sem modelo real, aparece a garagem vazia com o nome do carro. O crédito dos autores fica na Garagem.
- **Filtros:** período, critério e quem participa ficam dentro da classificação, sempre à vista.
- **Classificação:** mostra todos os participantes, com ouro, prata e bronze no começo e a diferença para a pessoa em cada linha. O servidor envia 100 por vez, com `offset`, e o resto chega ao rolar. A linha da pessoa fica presa à tela durante a rolagem.
- **Atualizar:** busca de novo a posição, os participantes, o carro atual e a evolução. Quem mudou de lugar desliza até ele. Se falhar, os dados anteriores ficam na tela, com o horário deles.
- **Troca de carro:** a tela pergunta o carro atual sempre que abre ou atualiza. No tipo que não é o do carro, aparece “Seu carro disputa nos híbridos.” ou “nos elétricos.”, mesmo que existam recargas antigas ali. No tipo certo, sem recarga ainda, aparece “Sua próxima recarga coloca você aqui.”
- **Disputas com prêmio:** ficam na aba escura **Disputas**. As regras estão em [disputas.md](disputas.md).
- **Comemoração:** só quando a posição melhorou desde a última visita. A última posição fica no próprio aparelho, por conta e por seleção. Com movimento reduzido, nada se move.
- **Troca de filtro:** a lista anterior fica visível até a resposta chegar. Em erro ela sai da tela, para não mostrar números de outra seleção.

A apuração, os desempates, os prêmios e o banco não mudaram.

## Títulos em duas vozes

Alguns títulos começam em letra firme e terminam em itálico serifado. O estilo é um só, a classe `duo` em `theme.css`. Vale no máximo um por tela, com 22 px ou mais, e nunca em números, nomes, botões ou erros. O itálico usa Georgia. Onde ela não existe, o navegador baixa a Gelasio, incluída em `public/fonts` com a licença OFL. O logotipo segue o mesmo desenho no aplicativo. A página pública mantém o anterior.

## Programas

A tela mostra todos os programas da pessoa em uma lista. O escolhido abre ao lado, na cor da rede, com saldo, benefício mais próximo, pontos por kWh, validade e nível, quando houver. No celular a lista vira uma faixa que rola para o lado. Com mais de seis programas aparece a busca. Um programa inativo continua na lista, no fim, com o extrato disponível.

- **Ocultar pontos** esconde os saldos, as barras e o que falta para o benefício.
- **Extrato de pontos:** ocupa a largura toda. Os botões do topo escolhem um programa ou todos, e os totais de entradas (verde) e saídas (vermelho) também filtram a lista. Mostra as cinco últimas; **Ver extrato completo** abre as demais no mesmo lugar, vinte por vez. Em **Todos**, o total soma o movimento e a linha abaixo separa cada programa, porque os saldos continuam valendo só na própria rede.
- **Cartões fidelidade:** ficam em uma seção só, com os eletropostos primeiro e o **Comércio** depois. O programa escolhido mostra o andamento do cartão dele e leva até lá.
- **Código do comércio:** a explicação fica sempre ao lado do botão **Mostrar meu código**. As regras estão em `cartao-fidelidade.md`.
- **Participar:** os programas abertos ficam no fim da tela. Ao entrar, o programa novo já fica selecionado. Quem ainda não participa de nenhum vê três passos e os programas abertos.
- **Campanhas e missões** da rede escolhida aparecem abaixo do cartão.

**Ver programas**, no Início, envia a carteira exibida em `carteira`, e a tela abre nela. No celular, o cartão do Início também troca com o gesto lateral. O navegador mantém a rolagem vertical e o zoom por pinça.

O Chrome foi testado de 320 a 1920 px, com toque simulado, mouse e teclado, de nenhum a oito programas. Não foi utilizado celular físico.

## Barra de seções

A barra fica solta do fundo e o destaque verde-claro desliza até a seção aberta (`components/driver/driver-nav.tsx`). As páginas reservam o espaço dela com `--bar-room`. Use essa variável em tudo que fica preso ao fim da tela. No celular os nomes têm 12 px, e 11 px abaixo de 360 px, para os seis caberem.

## Capas da garagem

O padrão da capa se move no cartão do motorista, na garagem e em Meu perfil. O circuito desloca as linhas em ciclos curtos e as outras capas percorrem um trajeto suave. O movimento usa CSS e respeita a preferência do sistema por movimento reduzido. A foto, o texto e os emblemas ficam fixos.

## Cadastro do veículo e marca

O cadastro de motorista oferece modelo e cor de forma opcional. A mesma operação grava a conta e o veículo escolhido. Sem veículo, a navegação continua disponível e o aviso leva ao editor da Garagem. O servidor bloqueia adesão a programas, ingresso em campanhas, resgate de benefícios e resgate de itens da Garagem. Depois de salvar um carro, continuam valendo as demais regras da ação, incluindo verificação de e-mail onde exigida. O banco da época foi testado em uma base temporária com cadastro com carro, cadastro sem carro, modelo inválido e bloqueios antes e depois do registro. [Hooks do PocketBase](https://pocketbase.io/docs/js-event-hooks/)

A identidade voltou ao raio original com o fundo verde-lima, conforme a preferência do projeto. A mesma identidade é usada no cabeçalho, na placa da Garagem, na aba do navegador e na tela inicial. O painel de entrada usa uma versão ampliada do raio com iluminação reativa.

## Benefícios

A aba tem quatro entradas. **Para você** mostra o que cabe no saldo, quanto falta para o próximo benefício e os eletropostos com ofertas na região. **Comércios** abre o mapa. **Operadoras** e **Flashub** reúnem o que não depende de um lugar.

No mapa, cada comércio aparece com o nome e um ícone do ramo. Ao tocar, a tela aproxima o eletroposto e lista as lojas e ofertas dali. O cadastro do comércio não tem posição nem logo próprias. Por isso o marcador usa a posição do eletroposto ao qual a loja está vinculada, e o ícone é escolhido pelo nome da loja.

O código é criado pelo servidor na confirmação do resgate e não aparece antes dela. Dois toques seguidos geram um único pedido. **Meus códigos** guarda os vales prontos e os usados.

O Chrome foi testado de 360 a 1920 px, com toque simulado nas larguras de celular. Foram conferidos o caminho do mapa ao código, saldo insuficiente, oferta esgotada, e-mail não confirmado, conta sem carro, mapa indisponível, busca vazia e eletroposto sem loja. Os resgates foram feitos em uma base temporária. Não foi utilizado celular físico.

## Conexões

Em **Perfil → Conexões**, o motorista conecta a conta dele em cada rede e acompanha a recarga ao vivo. As regras estão em [conexoes.md](conexoes.md).

## Avisos, convites, conquistas e dados

A garagem leva às quatro áreas do perfil e o sino abre a tela de avisos. As regras estão em [avisos-convites-e-perfil.md](avisos-convites-e-perfil.md).
