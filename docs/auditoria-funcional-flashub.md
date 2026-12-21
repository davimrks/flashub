# Auditoria funcional do Flashub

**Referência testada:** `0ffa07f959d751c15342989d38dab6d21601ca1e` em `main`. **Ambiente:** Windows, Node 24.16.0, Bun 1.4.4, PocketBase 0.40.6 e Chrome headless. O site rodou a partir do build de produção, com PocketBase local em loopback, migrações versionadas e base descartável. Foram usadas contas, recargas, ofertas e prêmios fictícios. A verificação de e-mail foi simulada para habilitar as ações de negócio.

## Resultado

O fluxo integrado **gestão → operadora → motorista → operadora** funcionou para aprovação de empresa, importação de recarga, pontuação, publicação de oferta local, resgate e validação do vale vinculado à carteira da rede. Em Chrome, a operadora marcou o vale como utilizado, e a API do motorista devolveu o novo estado. O fluxo de comércio autônomo permanece incompleto. O comércio já existe como parceiro que a gestão cadastra e associa a um ponto. O modelo de usuários oferece os perfis motorista, operador e administrador. Falta um acesso por parceiro ou loja para quem precisa validar o vale no balcão e acompanhar sua operação.

**Automação:** 14 de 16 cenários adicionais aprovados. A suíte já versionada teve 26 aprovações e dois arquivos de teste que falharam na preparação. Compilação, checagem TypeScript, lint e leitura dos oito modelos GLB passaram.

## Evidência dos fluxos integrados

| Caso | Exercício e resultado observado | Situação |
| --- | --- | --- |
| I01 | Solicitação pública de operadora, situação pendente, aprovação administrativa, programa próprio e lançamento na auditoria. | Passou |
| I02 | Motorista criado com foto, confirmação simulada, adesão recusada antes de salvar carro, veículo salvo, carteiras geral e de rede criadas. O motorista apareceu no CRM da rede. | Passou |
| I03 | Operadora cadastrou unidade, campanha e cupom. Motorista participou. Uma recarga de 24 kWh rendeu 73 pontos na rede, somando 48 da recarga e 25 da campanha, além de crédito na carteira geral. A reimportação acusou duplicata. O cupom registrou um uso e a campanha registrou 5 de custo. | Passou |
| I04 | Gestão publicou ponto, comércio e oferta vinculada à rede. O Hub do motorista devolveu comércio e oferta ativa. | Passou |
| I05 | Resgate local gerou um vale com ponto, comércio e condições. Repetir a mesma operação devolveu o mesmo código e manteve um único débito de três pontos e uma única baixa de estoque. Operadora enxergou o vale. | Passou |
| I06 | Motorista recebeu o estado utilizado após validação. Gestão pausou a oferta e ela sumiu do Hub. Operadora cancelou a recarga, o estado apareceu no histórico do motorista e o custo da campanha voltou a zero. | Passou |
| I07 | Gestão criou conquista inativa com meta de uma recarga. Após a importação, a consulta do motorista a retornou desbloqueada. | Falhou |
| I08 | Motorista repetiu a adesão a um programa de rede do qual já participava. As notificações de vínculo subiram de uma para duas. | Falhou |
| I09 | Gestão publicou item de garagem, motorista consultou, resgatou e viu o item equipado. | Passou |
| I10 | Erro na segunda linha do lote de recargas rejeitou o lote completo. A primeira linha também ficou ausente do histórico. | Passou |
| I11 | Gestão criou rascunho de prêmio e publicou a disputa de veículos elétricos. O motorista viu apenas o prêmio publicado e consultou seu ranking. Valores usados apenas como simulação. | Passou |
| I12 | Motorista resgatou oferta local pela carteira geral. Administração viu o vale e o estornou. Estoque, saldo e estado foram restaurados conforme o estorno. O vale estava fora da lista da operadora. | Passou |
| U01 | Login no Chrome com viewport de 390 × 844, seleção de Início, Mapa, Programas, Benefícios, Rankings e Perfil e conferência da oferta publicada na tela. | Passou |
| U02 | Login de operadora no Chrome desktop, carregamento dos 11 módulos e validação do vale em **Fidelidade e recompensas → Resgates**, com estado **Utilizado** na tabela. | Passou |
| U03 | Login administrativo no Chrome desktop e carregamento das 15 abas, incluindo empresas, usuários, eletropostos, importação, redes, OCPI, benefícios, premiações, garagem, conquistas, pontos e auditoria. | Passou |
| U04 | Página inicial, entrada e cadastro de empresa retornaram HTTP 200. Visita sem sessão ao painel da operadora abriu a tela de entrada. | Passou |

Os casos `I` usam chamadas HTTP pelo proxy da aplicação até o PocketBase. Os casos `U` exercitam o navegador. Abrir uma aba confirma o carregamento do módulo. A cobertura de gravações e transições é a indicada em cada caso.

## Suíte do repositório

| Comando | Resultado |
| --- | --- |
| `node --test apps/web/tests/*.test.ts apps/pocketbase/tests/*.test.mjs` | 26 passaram. `rankings.test.mjs` falhou com `require is not defined` na VM. `prizes.test.mjs` falhou ao rodar a migração de fixture com `Invalid module`. Os dois arquivos falharam antes das asserções de negócio. O cenário I11 passou com as migrações e os hooks reais. |
| `bun run --cwd apps/web lint` | 0 avisos, 0 erros. |
| `bun run --cwd apps/web typecheck` | Código de saída 0. |
| `bun run --cwd apps/web build` | Build de cliente e servidor concluído. |
| `node tools/test-byd.mjs` | Oito GLBs lidos e conferidos pelo verificador existente. |

Os 26 testes aprovados cobrem cenários de CSV, carteiras, idempotência, autorização de negócio, estorno, indicação, orçamento, progressão, mapas, classificação, catálogo e cores. A falha inicial de preparação da base limpa exigiu fornecer as variáveis do superusuário via processo, como previsto no README. Durante a bateria houve avisos do hook de diário do PocketBase por falta de `sh` no Windows. As ações de negócio continuaram e o evento de aprovação foi encontrado na trilha de auditoria funcional.

## Limites da homologação

- Comércio só pôde ser testado pelo fluxo existente de gestão administrativa, exposição ao motorista e tratamento de vales pelos perfis atuais. A carteira de origem muda quem enxerga o vale na operação atual.
- Recebimento de e-mail, recuperação de senha, convites reais, IA, mapa com serviços externos, OCPI com uma rede real, pagamentos de premiação e repasses comerciais estão pendentes de homologação. O mapa foi aberto no navegador e os filtros foram cobertos pela suíte.
- Não houve teste em telefone físico, implantação pública, medição de carga ou validação de concorrência em múltiplos caixas. A bateria adicional rodou em scripts locais descartáveis. A lista de execução abaixo descreve os testes que devem ficar automatizados junto com as correções.
- A intervenção foi de QA e documentação. As ações a seguir ficam para a etapa de implementação.

[Lista de ações para o próximo chat](plano-de-acao-auditoria-flashub.md)
