# Miniaturas do Flashub

As 13 malhas GLB são modelagens originais e aproximadas para a garagem. O código em `tools/build-byd.mjs` gera os arquivos com Three.js a partir das proporções de comprimento, largura, altura e entre-eixos de fichas técnicas e estimativas visuais. Os detalhes da carroceria e dos acabamentos são interpretações. As malhas são interpretações próprias, sem arquivos CAD de fábrica.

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

As 13 variantes locais incluem para-brisa curvo translúcido, bancos, encostos, volante, painel e espelho interno. A carroceria recebe verniz físico no carregamento. A garagem usa refletores de estúdio e mapa de sombras estático. O teste de GLB confere também se a camada Windows tem transparência. O Ora 5 foi conferido visualmente no navegador com pintura escura. As proporções e os detalhes continuam aproximados.


## Garagem interativa

A oficina 3D voltou a usar as paredes, a iluminação, a sinalização de piso, o raio e o mural de indicações do ambiente anterior à experiência fotográfica. A vitrine de vidro com troféus e os modelos de carro aperfeiçoados permanecem. A posição inicial mostra o carro de frente. O cenário é renderizado em Three.js e não requer download do panorama HDR. O panorama experimental e os créditos correspondentes permanecem no histórico do commit 981986b.

A restauração não altera os registros do veículo, itens adquiridos ou iluminação selecionada. Para revisar, abra Perfil, confira as posições de Indicações, Conquistas, Meu perfil e Conexões, gire a câmera e restaure o ângulo. Validação visual no Chrome em 1280 × 800 e 390 × 844. As carrocerias continuam aproximadas.
