# Miniaturas do Flashub

## Modelos adaptados do Sketchfab

Duas malhas usam a licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mantemos os créditos no GLB e na garagem. Cada modelo recebeu ajustes de geometria, pintura e vidros.

- [2024 BYD Dolphin Mini](https://sketchfab.com/3d-models/2024-byd-dolphin-mini-c4a97baaadda487faa7ed90ecd1b057d) por [tonielpro520](https://sketchfab.com/tonielpro520). A pintura usa a superfície Carro_Pintura.
- [2023 BYD Song Plus](https://sketchfab.com/3d-models/2023-byd-song-plus-46546075cf4a40d4b75f010685168b9f) por [Nazh Design](https://sketchfab.com/NazhDesign). O arquivo de origem do ZIP contém uma malha com cores por vértice. O conversor separa a carroceria branca, acabamentos, vidros e lanternas. Essa separação é uma aproximação.

Para reproduzir com gltfpack 0.25.0, use os arquivos originais como mini.glb e song.glb em uma pasta temporária. Execute a partir da raiz e ajuste os caminhos de entrada e saída.

    gltfpack -i mini.glb -o mini-packed.glb -si 0.8 -km -noq -ke
    node tools/prepare-sketchfab.mjs dolphin-mini mini.glb mini-packed.glb
    node tools/song-plus.mjs song.glb song-mesh.glb
    gltfpack -i song-mesh.glb -o song-packed.glb -si 0.55 -km -noq
    node tools/prepare-sketchfab.mjs song-plus song.glb song-packed.glb
    node tools/test-byd.mjs

O catálogo do administrador mantém prioridade. O modelo local funciona sem sessão do Sketchfab. O visualizador externo nos créditos exige internet.

## Miniaturas originais

As outras 11 malhas GLB são modelagens originais e aproximadas para a garagem. O código em `tools/build-byd.mjs` gera os arquivos com Three.js a partir das proporções de comprimento, largura, altura e entre-eixos de fichas técnicas e estimativas visuais. Os detalhes da carroceria e dos acabamentos são interpretações. As malhas são interpretações próprias, sem arquivos CAD de fábrica.

- [Shark](https://www.byd.com/material/byd-site/br/fichas-tecnicas-2026/Ficha%20Tecnica%20-%20BYD%20Shark%20-%20v1.pdf#page=2)
- [Dolphin Mini](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.4%20-%20FICHA%20TECNICA%20DOLPHIN%20MINI_v4.pdf#page=2)
- [Dolphin](https://www.byd.com/content/dam/byd-site/br/fichas-t%C3%A9cnicas---update-2025/agosto/Ficha_Tecnica_Dolphin_08_09_2025.pdf#page=2)
- [Seal](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.6%20-%20FICHA%20TECNICA%20-%20SEAL_V2.pdf#page=2)
- [Yuan Plus](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.8%20-%20FICHA%20TECNICA%20YUAN%20PLUS.pdf#page=2)
- [Yuan Pro](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356-1575-7758-2-Ficha%20T%C3%A9cnica-9x16-RGB-YUAN%20PRO_v4.pdf#page=2)
- [Song Plus](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356-1245-7291-2-Ficha%20T%C3%A9cnica-Song%20Plus-Lan%C3%A7amento-v2.pdf#page=2)

Execute `node tools/build-byd.mjs` na raiz do projeto e depois `node tools/test-byd.mjs` para validar. Os arquivos ficam em `apps/web/public/vehicles/`. A pintura usa o material BodyPaint. O arquivo do painel administrativo prevalece quando existe para a mesma marca e modelo. A visualização externa de referência é opcional.

## Referências de desenho

- [BYD Dolphin Mini](https://autoesporte.globo.com/setor-automotivo/mercado-automotivo/noticia/2025/07/carros-eletricos-hibridos-mais-vendidos-brasil-1o-semestre-2025.ghtml)
- [BYD Dolphin GS](https://www.automaistv.com.br/avaliacao/byd-dolphin-gs-e-tao-certinho-que-ate-irrita-avaliacao/)
- [BYD Seal](https://autoesporte.globo.com/testes/noticia/2023/08/teste-byd-seal-custa-r-296800-e-abre-portas-para-carros-esportivos-chineses-no-brasil.ghtml)
- [BYD Yuan Plus](https://www.noticiasautomotivas.com.br/webstories/byd-oferece-carros-eletricos-com-seguro-gratis-por-1-ano-em-novembro/)
- [BYD Yuan Pro](https://www.agazeta.com.br/motor/byd-yuan-pro-chega-como-o-suv-eletrico-mais-barato-do-brasil-0924)
- [BYD Song Plus](https://motor1.uol.com.br/reviews/682989/teste-byd-song-plus-hibrido/)
- [BYD Shark](https://autopapo.com.br/curta/byd-150-mil-carros-brasil/)
- [GWM Ora 03](https://autopapo.com.br/noticia/precos-carros-gwm/)
- [GWM Ora 5](https://carros.ig.com.br/veiculos-eletricos/2026-06-24/gwm-ora-5-chega-159-mil-quer-baguncar-suvs-compactos.html)
- [GWM Haval H6](https://www.gwm-mx.com/content/dam/gwm/pages/mx/es/car-model/h6-2026/gwm-h6-ficha-tecnica.pdf#page=9)
- [Volvo EX30](https://azure-eu-assets.contentstack.com/v3/assets/blt84e01a6904dbd2e8/blt3767aaf4c77c097e/EX30#page=9)
- [Tesla Model 3 Highland](https://www.forotesla.com/model-3/fotos-del-tesla-model-3-hiighland-2026-con-palancas-y-camara-frontal/)
- [Renault Kwid E-Tech](https://www.renault.com.co/electricos/kwid-etech0/galeria.html)
- [Dimensões do Ora 5 na ficha da GWM](https://www.gwmmotors.com.br/content/dam/gwm/pages/br/pt/models/ora-5-bev45/ora-5-bev45-ficha-tecnica.pdf)

O gerador mantém o nome histórico build-byd.mjs. A carroceria usa seções longitudinais. Cada versão recebe proporções e detalhes de iluminação, grade, rodas e acabamento. O Ora 5 usa 4,471 m de comprimento, 1,833 m de largura, 1,641 m de altura e 2,720 m entre eixos. Espelhos, pneus e frisos alteram os limites externos do arquivo. O modelo exibido é escalado para caber na vaga. As fotos servem de referência e não são distribuídas com o projeto.

Para ampliar o catálogo, adicione a variante em vehicle.tsx, sua geometria e marca no gerador e o caminho esperado no teste. A convenção é vehicles/marca/modelo.glb em minúsculas com hífens no lugar de espaços. Para um GLB próprio, use o painel de administração, confira os direitos de uso e configure material de pintura e rotação. Use GLB 2.0 de até 12 MB, sem dependências externas nem compressões Draco, Meshopt ou Basis. Confira a visualização com uma cor clara e outra escura.

## Acabamento e validação

As variantes geradas localmente incluem para-brisa curvo translúcido, bancos, encostos, volante, painel e espelho interno. A carroceria recebe verniz físico no carregamento. A garagem usa refletores de estúdio e mapa de sombras estático. O teste de GLB confere também se a camada Windows tem transparência. O Ora 5 foi conferido visualmente no navegador com pintura escura. As proporções e os detalhes continuam aproximados.


## Garagem interativa

A oficina 3D voltou a usar as paredes, a iluminação, a sinalização de piso, o raio e o mural de indicações do ambiente anterior à experiência fotográfica. A vitrine de vidro com troféus e os modelos de carro aperfeiçoados permanecem. A posição inicial mostra o carro de frente. O cenário é renderizado em Three.js e não requer download do panorama HDR. O panorama experimental e os créditos correspondentes permanecem no histórico do commit 981986b.

A restauração não altera os registros do veículo, itens adquiridos ou iluminação selecionada. Para revisar, abra Perfil, confira as posições de Indicações, Conquistas, Meu perfil e Conexões, gire a câmera e restaure o ângulo. Validação visual no Chrome em 1280 × 800 e 390 × 844. As carrocerias geradas continuam aproximadas.

## Prévia local dos BYD e cores

Os cinco arquivos de Ddiaz Design têm licença [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br). As adaptações locais mantêm essa licença e os créditos no GLB e no aplicativo. A prévia depende dos arquivos locais, de Vite em desenvolvimento e do acesso por localhost ou 127.0.0.1. O catálogo administrativo tem prioridade. Não enviar os GLBs de avaliação ao repositório ou à distribuição comercial.

| Cadastro | Arquivo em apps/web/local-previews | Original de Ddiaz Design |
| --- | --- | --- |
| Seal | seal.glb | [Seal 2024](https://sketchfab.com/models/2e82d2aaaa3d47debf39b1160d3fe376) |
| Song Plus | song-plus.glb | [Seal U DM-i 2024](https://sketchfab.com/models/e3a2ef09dcc547ccafe1687328ec05f0) |
| Dolphin | dolphin.glb | [Dolphin 2024](https://sketchfab.com/models/e8f3cf54c0e545b1b290d7a55ca77fca) |
| King | king.glb | [Seal 5 DM-i 2025](https://sketchfab.com/models/c3bdefa332384e95a9fd249d0abb25c3) |
| Atto 2 | atto-2.glb | [Atto 2 2024](https://sketchfab.com/models/2e04b67017ed49e982a1f0737eb7f0ae) |

Os arquivos originais foram simplificados com gltfpack 0.25.0 usando -si 0.35 -km -ke. O carregador ajusta escala e material de pintura. Na ausência dos arquivos, continuam disponíveis o Song Plus 2023 atribuído a Nazh Design e as aproximações locais. King e Atto 2 usam a carroceria genérica na ausência de um modelo licenciado.

O catálogo em apps/web/src/lib/vehicle-colors.ts registra uma edição de referência, a fonte e os tons aproximados por modelo. As amostras RGB não são códigos de oficina. Os nomes comerciais equivalentes identificam representações para a garagem. Não há seleção de ano ou acabamento. Uma cor anterior fora da paleta permanece no registro até que o motorista escolha uma nova pintura e salve. O seletor livre é reservado ao cadastro manual de modelos desconhecidos. A restrição da paleta é feita na interface.
