# Homologação do piloto

Execute `npm ci` com Node 24 e instale o navegador com `npx playwright-core install chromium`. No Linux, use `npx playwright-core install --with-deps chromium`. A suíte aceita o executável PocketBase 0.40.6 em `POCKETBASE_BIN` ou na pasta `apps/pocketbase`. No Windows com Chrome instalado, também é possível definir `QA_CHROME_CHANNEL=chrome`.

O comando `npm run qa` executa lint, tipos, compilação, testes de negócio e homologação entre perfis. Cada execução inicia duas portas temporárias em loopback, cria um banco descartável e gera senhas aleatórias. A saída dos cenários e as capturas de falhas ficam em `.cache/qa-results`. A configuração para Windows e Linux fica em [github-actions.yml](../tools/qa/github-actions.yml). Para ativar a execução remota, um mantenedor com acesso de escrita a workflows deve colocá-la em `.github/workflows/qa.yml`.

A suíte tem 38 cenários. Os mais recentes cobrem o cartão do Início (INI01), as áreas da garagem (PRF01), a loja e a coleção (LOJ01), o menu Conta (CTA01), os avisos (PRF02), os convites (IND01), as disputas (DSP01 e DSP02) e a conexão de uma rede simulada (NET01).

## Operação da rede

1. A operadora solicita o acesso. Enquanto aguarda aprovação, vê a situação da empresa. A gestão aprova o pedido, provisiona a equipe, suspende ou retoma o acesso. Na suspensão, os módulos operacionais ficam bloqueados.
2. Em **Importar recargas**, carregue o CSV de exemplo com o identificador do motorista e o nome ou ID de uma unidade da rede. A prévia identifica linhas inválidas e duplicadas. O servidor rejeita a unidade desconhecida e reverte o lote. Um motorista desconhecido pode gerar uma sessão sem pontuação. A sessão cancelada também fica no histórico. [Arquivo de referência](../tools/qa/recargas-exemplo.csv)
3. No CRM e no histórico, confira a unidade, o motorista e a sessão confirmada. Confira os créditos nas carteiras elegíveis e a notificação do motorista. Para uma campanha com cupom, confira também participação, consumo do cupom e custo da conversão. O cancelamento de uma recarga deve reverter o efeito financeiro correspondente. A segunda empresa deve continuar com acesso apenas aos seus registros.
4. Uma conquista inativa permanece no histórico de quem já a obteve, com o XP e os pontos recebidos. Para os demais motoristas ela sai da lista e deixa de conceder bônus. Adesões repetidas conservam o vínculo e a carteira. A mensagem de boas-vindas é criada junto da nova carteira.

## Homologação externa pendente

| Dependência | Procedimento | Evidência esperada |
| --- | --- | --- |
| Caixa de e-mail de teste | Usar endereços autorizados para convite de caixa, confirmação e redefinição de senha | Recebimento e conclusão de cada ação, sem registrar tokens |
| OCPI e ponto autorizado | Sincronizar catálogo, alterar o estado no sandbox e emitir uma sessão autorizada | ID externo, horários da atualização e correspondência no mapa e no extrato |
| Copilot | Enviar uma consulta com fornecedor configurado e repetir com o fornecedor indisponível | Resposta contextual e mensagem recuperável em caso de falha |
| Dois celulares físicos | Testar localização concedida e negada, recuperação de sessão, resgate e apresentação do vale | Modelo do aparelho, navegador, cenário e resultado, sem endereço pessoal |
| Repasse e premiação | Conferir a obrigação com o parceiro e reconciliar o comprovante em ambiente autorizado | Responsável, referência e decisão de conciliação |

### Premiação em dinheiro

Antes de abrir inscrições, a gestão publica período, motorização elegível, métrica, critérios ordenados de desempate e valor por colocação. Ao encerrar, preserva uma cópia do resultado com o período e as regras usados. Um segundo responsável confere recargas, estornos, elegibilidade e empates antes da aprovação. A gestão comunica o resultado provisório e o prazo de contestação divulgado para aquela disputa. Registra cada contestação com evidência, decisão e responsável. Só depois publica o resultado final e autoriza o pagamento. O financeiro vincula o comprovante à colocação e reconcilia o valor. As etapas posteriores ao ranking são um procedimento proposto para o piloto e exigem responsáveis e prazo definidos antes de oferecer prêmios reais.

### Diário técnico

`FLASHUB_LOG_TARGET=database` mantém o diário no PocketBase. É o padrão local. `stdout` encaminha os eventos ao processo, padrão em produção. O hook usa os recursos nativos do PocketBase nos dois sistemas. A trilha funcional de aprovações, importações, alterações e vales usa a coleção independente `audit_logs`.
