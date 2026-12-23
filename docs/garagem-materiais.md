# Ambientes da garagem

Em Perfil → Garagem → Loja → Ambientes, toque no pacote para ver o piso e a parede no enquadramento atual. A prévia não debita pontos. O resgate confirmado usa apenas Flashub Rewards, exige carro cadastrado e equipa o ambiente. Em Personalizar → Ambientes, volte ao Estúdio ou reaplique o que já possui. A iluminação é independente.

| Ambiente | Piso | Parede | Preço inicial |
|---|---|---|---:|
| Estúdio | Concreto | Painéis de concreto | Incluído |
| Oficina industrial | Concreto | Tijolo aparente | 80 pts |
| Loft em ardósia | Ardósia | Madeira | 120 pts |
| Galeria de mármore | Mármore | Madeira | 160 pts |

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

A cena conserva a geometria agrupada e projeta UVs em coordenadas da sala para evitar emendas entre peças. Só o pacote selecionado entra na GPU. O carregamento é assíncrono e ignora pedidos já substituídos. Ao abrir a loja, as amostras usam as imagens de cor. A prévia copia um quadro da cena existente. Sem WebGL, a amostra de materiais continua disponível.

Em telas estreitas ou com ponteiro impreciso, a cena usa quatro mapas, rugosidade constante, sombras de 512 px e até 680 mil pixels em repouso. O desktop usa seis mapas. O orçamento cai para 165 mil pixels durante o movimento. A renderização ocorre sob demanda.

O cenário I09b verifica propriedade, débito único, aplicação, retorno ao padrão e preservação da iluminação em base isolada. O teste de navegador com emulação móvel não mede desempenho térmico ou FPS de um telefone físico.
