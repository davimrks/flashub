# Miniaturas do Flash Hub

As sete malhas GLB são modelagens originais e aproximadas para a garagem. O código em `tools/build-byd.mjs` gera os arquivos com Three.js a partir das proporções de comprimento, largura, altura e entre-eixos das fichas abaixo. Os detalhes da carroceria e dos acabamentos são interpretações. A fabricante não forneceu os modelos.

- [Shark](https://www.byd.com/material/byd-site/br/fichas-tecnicas-2026/Ficha%20Tecnica%20-%20BYD%20Shark%20-%20v1.pdf#page=2)
- [Dolphin Mini](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.4%20-%20FICHA%20TECNICA%20DOLPHIN%20MINI_v4.pdf#page=2)
- [Dolphin](https://www.byd.com/content/dam/byd-site/br/fichas-t%C3%A9cnicas---update-2025/agosto/Ficha_Tecnica_Dolphin_08_09_2025.pdf#page=2)
- [Seal](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.6%20-%20FICHA%20TECNICA%20-%20SEAL_V2.pdf#page=2)
- [Yuan Plus](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356.1575.7802.8%20-%20FICHA%20TECNICA%20YUAN%20PLUS.pdf#page=2)
- [Yuan Pro](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356-1575-7758-2-Ficha%20T%C3%A9cnica-9x16-RGB-YUAN%20PRO_v4.pdf#page=2)
- [Song Plus](https://www.byd.com/content/dam/byd-site/br/fichas-tecnicas-2026/356-1245-7291-2-Ficha%20T%C3%A9cnica-Song%20Plus-Lan%C3%A7amento-v2.pdf#page=2)

Execute `node tools/build-byd.mjs` na raiz do projeto e depois `node tools/test-byd.mjs` para validar. Os arquivos ficam em `apps/web/public/vehicles/byd/`. A pintura usa o material BodyPaint. O arquivo do painel administrativo prevalece quando existe para a mesma marca e modelo. A visualização externa de referência é opcional.
