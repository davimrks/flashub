# Lista de ações após a auditoria funcional

Documento para colar ou anexar no próximo chat. Use o [relatório de evidências](auditoria-funcional-flashub.md) como referência e trabalhe por tópico. **P0** bloqueia a operação completa ou uma nova homologação confiável. **P1** corrige inconsistências e fecha cenários antes de ampliar o piloto.

## P0 · Acesso próprio para o comércio

- [ ] **COM-01 — Gerar o perfil e o vínculo de loja.** Entregar migração para a identidade do comerciante, vínculo do usuário às lojas que atende, permissões e situação do vínculo. Na gestão, gerar convite, atribuir a loja, revogar acesso e auditar cada ação. No comércio, entregar entrada, recuperação e tela inicial.
- [ ] **COM-02 — Gerar o fluxo de balcão.** Mostrar ao atendente apenas suas lojas, ofertas e vales. Permitir buscar ou ler o código do vale, confirmar o ponto e consumir uma única vez. Mostrar motivo e estado para vale vencido, já utilizado, estornado ou de outra loja. Usar o vínculo com o comércio e a loja para determinar quem valida, inclusive quando o pagamento saiu da carteira geral. Usar os estados já existentes de resgate na transição.
- [ ] **COM-03 — Gerar gestão de ofertas, estoque e conciliação.** Definir quem pode criar, aprovar, publicar e pausar ofertas. Mostrar validade, saldo de estoque, vales emitidos, utilizados e estornados. Quando houver repasse contratado, gerar relatório com custo, financiador, valor e situação de conciliação. Preservar histórico e trilha de auditoria.
- **Aceite do tópico:** gestão cadastra duas lojas e dá um acesso a cada uma. Motorista resgata uma oferta com carteira de rede e outra com carteira geral. O caixa da loja correta valida, a segunda tentativa preserva o estado, a outra loja não recebe o vale, e motorista e gestão veem o resultado. Testar também dois caixas apresentando o mesmo vale ao mesmo tempo.

## P0 · Operação de rede e controle da gestão

- [ ] **OPE-01 — Gerar o roteiro de homologação da operadora.** Criar contas sintéticas para gestão, duas empresas, operadores e motoristas. Exercitar solicitação, pendência, aprovação, equipe, recuperação de acesso, suspensão e retomada. Documentar quem aprova as ações e o que o operador verá em cada estado.
- [ ] **OPE-02 — Gerar o CSV de referência e a conferência operacional.** Incluir lote válido, duplicata, motorista desconhecido, unidade inválida, linha inválida e recarga cancelada. Exercitar importação pela interface, conferir CRM, extrato das duas carteiras, notificação, XP, ranking, custo de campanha, cupom e auditoria. Cobrir primeira recarga, retorno, indicação, missão, limite e orçamento.
- [ ] **OPE-03 — Gerar uma matriz de responsabilidade por oferta.** Definir quem publica, valida, estorna e concilia uma oferta geral, de operadora ou de parceiro. Validar a visão de cada perfil nos painéis. Na versão auditada, a operadora viu o vale da própria rede. O vale geral ficou na administração.
- **Aceite do tópico:** uma recarga importada gera os registros esperados em cada painel, o estorno atualiza histórico e custo, e a segunda empresa permanece isolada nas telas. O operador consegue reconciliar suas ações sem recorrer à conta técnica do PocketBase.

## P0 · Suíte de testes e dados de homologação

- [ ] **QA-01 — Corrigir as fixtures versionadas.** Em `apps/pocketbase/tests/rankings.test.mjs`, carregar a dependência de progressão e o caminho de hooks na VM. Em `apps/pocketbase/tests/prizes.test.mjs`, reproduzir o carregamento de módulos e o esquema atual no PocketBase descartável. Atualizar as fixtures que seguem contratos antigos, incluindo motorização da disputa e pré-requisito de veículo, conforme verificação. Exigir que os dois testes cheguem às asserções de negócio.
- [ ] **QA-02 — Gerar dados sintéticos e testes entre painéis em CI.** Criar um comando de QA que suba a base limpa com as migrações, sem ler contas locais, e execute os cenários de aprovação, recarga, oferta, vale, validação, pausa e estorno. Incluir um fluxo de Chrome móvel e outro de desktop. Guardar saída dos testes e evidência da falha por cenário, sem publicar credenciais ou dados pessoais.
- **Aceite do tópico:** o mesmo comando roda em ambiente limpo e separa falha de preparação de falha do produto. A suíte fica verde no CI e cobre os cenários novos de comércio à medida que forem implementados.

## P1 · Motorista, progressão e notificações

- [ ] **MOT-01 — Fazer a conquista inativa respeitar o controle da gestão.** Reproduzir I07. Definir a visibilidade de conquistas já obtidas e o tratamento de bônus antigos. Fazer metas inativas deixarem de desbloquear novas medalhas, gerar pontos ou notificar. Testar que a ativação permite um único desbloqueio quando a meta é atingida.
- [ ] **MOT-02 — Tornar a adesão idempotente para notificações.** Reproduzir I08 no programa da rede e cobrir o programa geral. Repetir o clique ou a requisição deve preservar carteira, vínculo e uma única mensagem de boas-vindas.
- [ ] **MOT-03 — Gerar a cobertura de uso no celular.** Exercitar cadastro com e sem veículo, confirmação, alteração de perfil, privacidade, busca e filtros do mapa, extrato, Pass, resgate pela tela do motorista, consulta do vale e garagem 3D. Verificar os mesmos registros no operador ou na gestão quando houver ação correspondente.

## P1 · Integrações e operação fora do ambiente local

- [ ] **EXT-01 — Gerar ambiente de homologação e roteiro de integrações.** Usar caixa de e-mail de teste, credenciais de sandbox para fornecedores, ponto e recarga reais autorizados para OCPI e dois celulares. Verificar entrega de e-mail, convites, recuperação, geolocalização, atualização do catálogo, recarga recebida, comportamento do Copilot com provedor configurado e retorno quando o serviço estiver indisponível.
- [ ] **EXT-02 — Definir o ciclo de premiação real.** Gerar critérios de elegibilidade e desempate, homologação do resultado, contestação, aprovação, comprovante e conciliação. A auditoria local confirmou publicação e consulta de premiação, com valores simulados.
- [ ] **EXT-03 — Corrigir o diário local no Windows.** O hook de diário tenta executar `sh` e emite falha de encaminhamento. Gerar saída compatível com Windows e Linux para o diário ou configurar explicitamente o destino por ambiente. Verificar o registro em ambos os sistemas e conferir separadamente a trilha de auditoria funcional.

## Instrução pronta para o próximo chat

Implemente primeiro os P0 de comércio, operação de rede e suíte, em commits por assunto. Reutilize os registros de ofertas, vales, carteiras e auditoria do Flashub. Entregue cada fluxo com as telas, as regras do servidor e um teste de ponta a ponta acionado nos perfis que participam dele. Use dados sintéticos e aplique os critérios de aceite deste documento. Em seguida, reproduza e corrija I07 e I08. Registre no GitHub o comportamento entregue, a evidência dos testes e o que depende de integração externa.
