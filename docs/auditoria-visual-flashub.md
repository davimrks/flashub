# Auditoria visual do Flashub

## Diagnóstico antes das alterações

Revisão de rotas, componentes e estilos do site público, login, cadastro, motorista, administração e operadora. A inspeção no Chrome usou contas sintéticas em uma base local isolada, com desktop a 1440 px e celular emulado a 390 px. Os módulos adjacentes foram cruzados com a auditoria funcional, incluindo os estados de menu, cadastro, recuperação e operação.

| Área | Evidência | Direção |
| --- | --- | --- |
| Página pública | A fotografia e o título competem no desktop. Em celular, a fotografia vira uma seção independente. O demonstrador de mapa, pontos e ofertas já responde a comandos. | Enquadrar a foto como parte da composição. Fazer o demonstrador responder com transição breve à escolha deliberada. |
| Login e cadastro | A órbita e o brilho da marca rodam em loop. No celular, o bloco empurra a primeira ação para baixo. | Colocar a marca em uma cena editorial no desktop e deixar o formulário começar logo abaixo da marca no celular. |
| Motorista | Mapa, carteira e atividade aparecem na mesma altura visual. No celular, a altura da prévia coloca o saldo abaixo da primeira tela. | Dar prioridade à carteira no celular, deixar o mapa em destaque no desktop e preservar o gesto horizontal dos cartões. |
| Gestão | A lista de empresas fica abaixo de quatro caixas de indicadores. A busca atualiza o contador, mas usa a lista original para renderizar as linhas. | Reunir os indicadores em uma faixa compacta e manter busca, total e linhas coerentes. |
| Operadora | O painel abre com saudação, três ações e uma pergunta genérica antes dos dados. Os cartões de indicadores têm o mesmo peso visual do próximo passo. | Dar o nome da rede ao painel, dar um título específico à ação sugerida e agrupar métricas em uma superfície estável. |

## Critério de movimento

Os controles frequentes respondem diretamente. A transição de explicação da landing pode acompanhar a troca do conteúdo. A entrada da arte de login acontece uma vez no desktop. Dados, números, mapa e navegação lateral ficam estáveis durante o uso. Nas transições, priorizar opacidade e deslocamentos curtos, respeitar a preferência por movimento reduzido e restringir efeitos de mouse a ponteiros finos.

Referências de design engineering e movimento. [emilkowalski/skills](https://github.com/emilkowalski/skills), [Find Animation Opportunities](https://aiforui.dev/skills/find-animation-opportunities) e [Animation Performance](https://aiforui.dev/skills/animation-performance).

## Verificação

O Chrome carregou 16 rotas ou estados a 320, 390 e 1440 px. O roteiro verificou seleção das abas públicas com teclado e toque, troca de carteira na demonstração, navegação do motorista, filtro da lista de empresas e seletor de período da operadora. Nenhuma das 48 combinações apresentou rolagem horizontal na página ou erro JavaScript. A preferência por movimento reduzido foi usada na sessão de 320 px. A avaliação móvel usou emulação.
