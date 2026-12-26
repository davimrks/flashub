# Ambientes da garagem

Em Perfil → Loja, toque em um item para prová-lo na própria garagem. Provar não gasta pontos. O botão mostra o preço e a linha acima dele mostra o saldo antes e depois. O resgate usa apenas Flashub Rewards, exige carro cadastrado e já coloca o item em uso. Se falhar, a garagem e o saldo voltam como estavam, com o motivo. Sem pontos suficientes, a tela diz quantos faltam e leva ao mapa.

Em **Minha coleção**, tocar já usa. Escolha Sem textura em Ambientes ou Portão para voltar ao liso. O piso e as três paredes recebem o mesmo pacote de ambiente. O portão é uma escolha separada, e a câmera vai até ele durante a prova. A iluminação é independente e muda o brilho atrás da logo, a linha da parede e a vaga.

| Ambiente | Piso | Parede | Preço inicial |
|---|---|---|---:|
| Sem textura | Liso | Lisa | Incluído |
| Estúdio de concreto | Concreto | Painéis de concreto | 60 pts |
| Oficina industrial | Concreto | Tijolo aparente | 80 pts |
| Loft em ardósia | Ardósia | Madeira | 120 pts |
| Galeria de mármore | Mármore | Madeira | 160 pts |

O portão começa liso. A loja oferece Concreto pérola (60 pts), Madeira mel (70 pts) e Ardósia azul (90 pts). Cada opção combina material e cor.

A administração ajusta preço, nome, disponibilidade e tonalidade no catálogo. A cor multiplica os dois materiais. Cores próximas do branco preservam os detalhes. Os modelos vêm da biblioteca local. A retirada da loja preserva o inventário de quem já resgatou.

## Materiais e licença

Fontes da Poly Haven sob [CC0, inclusive uso comercial](https://polyhaven.com/license). Arquivos derivados de mapas de cor, normal OpenGL e rugosidade em 1K, redimensionados e codificados em WebP a 512 px, sem dependência de CDN em execução.

- [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02)
- [Concrete Panels](https://polyhaven.com/a/concrete_panels)
- [Slate Floor](https://polyhaven.com/a/slate_floor)
- [Dark Wooden Planks](https://polyhaven.com/a/dark_wooden_planks)
- [Marble Tiles](https://polyhaven.com/a/marble_tiles)
- [Brick Wall 003](https://polyhaven.com/a/brick_wall_003)

Essa licença cobre somente os materiais listados. Os [veículos](../tools/VEICULOS.md) mantêm licenças próprias.

## Renderização e verificação

A cena conserva a geometria agrupada e projeta UVs em coordenadas da sala para evitar emendas entre peças. Só o pacote selecionado entra na GPU. O carregamento é assíncrono e ignora pedidos já substituídos. Na loja, cada miniatura é um quadro da própria cena, feito um por vez. Enquanto ele não chega, a amostra usa as imagens de cor. Sem WebGL, a amostra de materiais continua disponível.

A configuração inicial não baixa mapas de acabamento. Em telas estreitas ou com ponteiro impreciso, a cena usa até seis mapas (quatro do ambiente e dois do portão), rugosidade constante, sombras de 512 px e até 680 mil pixels em repouso. O desktop usa até nove mapas. Materiais repetidos compartilham os arquivos carregados. O orçamento cai para 165 mil pixels durante o movimento. A renderização ocorre sob demanda.

O cenário LOJ01 percorre a loja inteira na tela. O cenário I09b verifica propriedade, débito único, aplicação, retorno ao padrão e preservação da iluminação e do portão em base isolada. O teste de navegador com emulação móvel não mede desempenho térmico ou FPS de um telefone físico.
