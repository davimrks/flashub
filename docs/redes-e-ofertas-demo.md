# Marcas e benefícios de rede

Em Benefícios → Operadoras, Exclusivos da rede reúne resgates sem comércio. As vantagens de comércio continuam restritas ao eletroposto indicado. A seleção de rede limita ambos os conjuntos.

## Operação local

Na primeira carga foram cadastradas quatro ofertas de demonstração nos programas de teste ativos. Cada rede tem um resgate gratuito e outro de 50 pontos, com estoque inicial de 25. São simulações sem valor comercial. Nenhum vínculo foi criado com comércios ou redes reais. Os símbolos das duas operadoras fictícias são ilustrativos e dão lugar à identidade cadastrada quando disponível.

As cinco imagens do mapa vieram dos endereços oficiais abaixo. Foram ajustadas para PNG de 256 px com proporções preservadas e gravadas no campo logo de station_operators. A Shell usa o símbolo institucional. A origem da imagem não comprova parceria nem autorização para campanha publicitária.

- [Tupi](https://tupimob.com/wp-content/uploads/2024/05/tupi-simbolo-favicon.png)
- [Turbo Station](https://www.turbostation.com.br/brands/turbo_station/apple-touch-icon.png)
- [YellotMob](https://yellotmob.com.br/wp-content/themes/yellotmob/images/apple-touch-icon.png)
- [Isofen Mobi](https://static.wixstatic.com/media/010b19_fb822071831c4b339553fe28732db1d6~mv2.png)
- [Shell Recharge](https://www.shell.com.br/etc.clientlibs/amidala/clientlibs/theme-base/resources/favicon/apple-touch-icon.png)

O Git guarda o código e este registro operacional. A carga local de imagens e ofertas não é uma migração automática de produção. Nenhum crédito foi concedido.

Os preços iniciais foram substituídos na [simulação de progressão](./simulacao-progressao.md).

## Verificação inicial

Os cinco arquivos responderam HTTP 200 como image/png. Em Chrome com 390 e 1280 px, a aba mostrou quatro ofertas exclusivas e quatro comerciais. Cada operadora selecionada exibiu quatro ofertas. Nenhum voucher foi consumido.

## Correção de cores

Isofen Mobi usa azul-turquesa `#06b6d4` e YellotMob usa roxo `#7c3aed`. A migração 1797600014 troca somente as cores antigas dessas redes e dos pontos que ainda as usam. As logos e cores personalizadas permanecem registradas. O mapa e os cartões também reconhecem as marcas na ausência de uma cor cadastrada.

A migração foi validada em base vazia e aplicada à base local após backup e reinício monitorado do PocketBase. Duas redes e cinco pontos tiveram a cor corrigida. O Chrome confirmou ambas as cores na lista de filtros.
