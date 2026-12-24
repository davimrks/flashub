# Flashub

**Mapa de recarga, fidelidade e benefícios para a mobilidade elétrica.**

O Flashub conecta a recarga de um motorista aos programas das operadoras e aos benefícios de parceiros próximos ao eletroposto. Com a mesma conta, o motorista pode acompanhar os gastos em energia, consultar saldos por rede, disputar rankings e personalizar uma garagem virtual.

**Estágio do produto** · MVP com áreas de motorista, balcão de comércio, operadora e gestão. A homologação usa contas e transações sintéticas. O piloto com parceiros precisa validar a entrega de e-mails, a integração das recargas e a conciliação financeira.

[Perfis](#perfis-e-acessos) · [Motorista](#jornada-do-motorista) · [Regras](#regras-de-negócio) · [Instalação](#como-rodar-no-windows) · [Testes](#validação) · [Próximas entregas](#próximas-entregas)

## Perfis e acessos

Consulte a [auditoria visual](docs/auditoria-visual-flashub.md) e o [roteiro de homologação entre perfis](docs/homologacao-operacional.md).

| Perfil | Entrada local | Implementação atual | O que ainda precisa ser entregue |
| --- | --- | --- | --- |
| Visitante | [Página inicial](http://127.0.0.1:13001/) e [login](http://127.0.0.1:13001/login) | Apresentação, escolha de perfil, cadastro, autenticação, recuperação de senha e links de convite | Homologar e-mails e jornada de entrada em ambiente publicado |
| Motorista | [Área do motorista](http://127.0.0.1:13001/motorista) | Mapa, veículo, programas, extratos, benefícios, rankings e perfil | Validar integrações, resgates e premiações com parceiros reais |
| Comerciante | [Balcão](http://127.0.0.1:13001/comercio) | Acesso por loja, consulta e baixa de vales, estoque e relatório de repasses contratados | Homologar convites, rotina de caixa e repasses com o parceiro |
| Operadora | [Solicitação de cadastro](http://127.0.0.1:13001/cadastro-empresa) e [painel atual](http://127.0.0.1:13001/app) | Estrutura de empresa, CRM, campanhas, fidelidade, unidades e sessões | Completar o acesso de ponta a ponta, integração com a rede, equipe, suporte e conciliação |
| Gestão Flashub | [Administração atual](http://127.0.0.1:13001/admin) | Administração de cadastros, parâmetros, premiações e auditoria | Completar governança, permissões por função, operação financeira e controle de exceções |

As rotas exigem uma sessão com permissões compatíveis. Os papéis são `driver`, `merchant`, `operator` e `admin`. A gestão concede o acesso de cada atendente às lojas que ele atende. O superusuário técnico do PocketBase é separado do administrador do Flashub. Consulte o [guia de operação do comércio](docs/operacao-do-comercio.md).

## Jornada do motorista

| Área | O que o motorista consegue fazer |
| --- | --- |
| **Início** | Abrir o mapa, alternar carteiras por setas ou gesto lateral, continuar no programa selecionado, consultar atividade, indicações, programas, missões e bônus temporários. |
| **Minhas recargas** | Consultar energia, gasto total, médias por recarga e dia da semana mais frequente. O gráfico mostra até 12 recargas recentes. Toque, foco ou mouse revelam data, hora, kWh e valor. Os totais usam todo o histórico confirmado. |
| **Mapa** | Pesquisar por unidade, endereço, cidade ou rede, localizar o aparelho com permissão, explorar grupos por zoom, conferir legenda e ficha do ponto, conectores, potência, disponibilidade, preços, horários e parceiros cadastrados. |
| **Programas** | Consultar Flashub Rewards e programas de rede, aderir quando elegível, ver saldo, taxa por kWh e validade, ocultar pontos, fixar redes e ordenar por nome ou saldo. O extrato tem atalho no topo, prévia de quatro movimentações, expansão para o histórico e filtros por carteira, entrada e saída. |
| **Benefícios** | Ver o que cabe no saldo, achar no mapa os comércios de cada eletroposto pelo nome, consultar ofertas da operadora e do Flashub, conferir condições, saldo e estoque, resgatar e abrir os códigos emitidos. O código aparece somente depois do resgate. |
| **Rankings** | Selecionar motorização, abrangência, período e métrica. Consultar classificação, evolução, pódio, distância para a posição acima e regras das disputas premiadas. |
| **Perfil** | Editar dados e foto, cadastrar veículo e cor, abrir o cartão em tela cheia, acompanhar nível e conquistas por raridade, acessar indicações, conexões, loja e coleção. |
| **Garagem 3D** | Explorar o ambiente com rotação e zoom, acessar atalhos, experimentar itens, adquirir personalizações e equipar itens próprios. O carregador da cena é decorativo. |

Motoristas podem escolher o carro ao criar a conta ou cadastrar depois em Perfil → Garagem. O carro salvo é requisito para aderir a programas, participar de campanhas e resgatar benefícios ou personalizações. O catálogo inclui BYD Dolphin Mini, Dolphin, Atto 2 DM-i Flex, Seal, King, Song Pro e Song Plus, além de GWM Ora 03, Ora 5 e Haval H6. A pintura depende da edição cadastrada. Há modelos aproximados e carrocerias genéricas. Consulte [origem, versões e limitações dos veículos](tools/VEICULOS.md).

## Ferramentas internas existentes

### Operadora

- **Cadastro e aprovação** — a solicitação cria uma empresa pendente. A liberação depende da gestão.
- **Relacionamento** — dashboard, CRM de motoristas, segmentação e acompanhamento de indicações.
- **Crescimento** — campanhas com período, orçamento e incentivos, cupons, QR Codes, regras de pontos, recompensas e missões.
- **Operação** — cadastro de unidades e carregadores, prévia de importação CSV, identificação de duplicidades e cancelamento de sessões.
- **Configurações** — dados da empresa e interface do Copilot. A disponibilidade da assistência por IA depende da configuração dos serviços externos.

### Gestão da plataforma

- Empresas, aprovação de operadores, usuários, unidades, configurações, notificações e auditoria.
- Catálogo do mapa, operadores de estação, identidade visual, cadastro e importação de pontos, preços e configuração de conexões OCPI.
- Comércios e ofertas, Flashub Rewards, pontos, conquistas, catálogo de personalização e regras de premiação.

Uma empresa que oferece um programa e uma operadora exibida no mapa têm cadastros distintos. O vínculo de marca permite usar a logo e a cor da rede nos cartões. Publicar um ponto no mapa não cria uma carteira para o motorista. Cadastrar uma conexão também não garante que o parceiro esteja enviando dados.

## Regras de negócio

### 1. Recargas e identificação

1. A operadora importa a sessão com identificador externo, data com fuso horário, energia, valor, motorista e unidade quando disponíveis. A importação aceita até 500 linhas por lote.
2. O servidor verifica a combinação de empresa e identificador externo para impedir que uma sessão repetida gere novo crédito.
3. O vínculo do motorista é resolvido dentro da empresa. Uma sessão sem correspondência única precisa de revisão e não gera pontos para uma conta arbitrária.
4. Recargas confirmadas e identificadas alimentam os cálculos aplicáveis. O cancelamento exclui a sessão dos resultados confirmados e gera estornos conforme as regras do lançamento. Conquistas já concedidas permanecem registradas.

Exemplo fictício de CSV com separador por ponto e vírgula. Substitua os identificadores pelos registros da empresa de teste.

```csv
external_id;driver_id;unit;occurred;kwh;amount;status
teste-001;motorista-001;unidade-001;2026-01-15T14:30:00-03:00;18.5;31.45;confirmed
```

### 2. Carteiras, campanhas e resgates

| Saldo | Como é obtido | Como é usado |
| --- | --- | --- |
| Flashub Rewards | Recargas elegíveis das redes participantes após adesão e bônus de conquistas | Recompensas gerais e itens permanentes do perfil |
| Carteira de operadora | Recargas e ações elegíveis daquela rede | Benefícios do programa correspondente |
| XP | Atividade confirmada e conquistas | Progressão do perfil, sem gasto ou conversão em dinheiro |

- A recarga pode gerar dois créditos independentes. Para cada programa aplicável, a base é a parte inteira de **kWh da sessão × pontos por kWh**. Uma sessão de 18,5 kWh a 2 pontos por kWh rende 37 pontos. O saldo geral não soma novamente os saldos das carteiras de rede.
- O crédito geral por energia depende de carteira existente na importação. Não há crédito retroativo automático. Validade e taxa são configuráveis por programa.
- Indicações dependem da primeira recarga confirmada elegível. Campanhas e missões têm condições próprias. A participação por si só não garante bônus.
- O resgate exige a carteira adequada, saldo, estoque e demais condições da oferta. A confirmação do e-mail é exigida em fluxos como adesão e resgate de benefícios. A chave da operação evita emissão em duplicidade.
- Cada comércio está associado a um **eletroposto específico**. Uma filial em outro ponto precisa de vínculo próprio. Uma oferta exclusiva da rede pode existir sem comércio. A seleção por rede mostra os dois grupos separadamente.
- A loja debita pontos gerais. O servidor confere preço e versão do item e registra a propriedade. Equipar novamente um item adquirido não faz nova cobrança.

### 3. Mapa e potência

A busca consulta o catálogo visível além da área enquadrada. Os filtros permitem combinar potência, conectores, rede, tipo de recarga, gratuidade e funcionamento 24 horas. A legenda distingue faixas de potência e dados ausentes. O filtro usa o valor disponível na ficha, inclusive o total da estação quando essa é a informação disponível. **Potência total do ponto não garante a mesma potência em uma tomada.** A localização depende da precisão fornecida pelo dispositivo. Para ver as regras implementadas, consulte [catálogo](apps/web/src/lib/map-catalogue.ts) e [normalização das estações](apps/web/src/lib/map-stations.ts).

### 4. Rankings e prêmios

- A categoria deriva da versão do veículo. Dolphin Mini, Dolphin, Seal, Ora 03 e Ora 5 BEV são elétricos no catálogo. King, Song Pro, Song Plus, Atto 2 DM-i Flex e Haval H6 são híbridos. A versão brasileira do ATTO 2 é híbrida plug-in flex. [Ficha da BYD Brasil](https://www.byd.com/br/car/atto2)
- A importação grava o veículo em `sessions.rank_vehicle`. Trocas posteriores não transferem recargas antigas entre categorias. Sem categoria reconhecida, a sessão fica apenas na comparação geral.
- A comparação livre permite todos os veículos. Cada disputa com prêmio tem **uma única motorização**, período, métrica, ordem de desempate e valores por colocação. Para premiar as duas categorias, crie duas disputas com orçamentos separados.
- As métricas incluem energia, recargas, unidades distintas, economia estimada e CO₂ evitado estimado. Regras publicadas ficam bloqueadas no início da disputa. Empate persistente exige análise. Perfis privados podem aparecer anonimizados.
- O veículo é autodeclarado e pode divergir daquele usado em uma sessão importada com atraso. Validar a identidade e o veículo antes de liberar dinheiro. O sistema exibe valores previstos e não executa pagamentos automáticos.

### 5. Níveis e conquistas

| Evento | XP |
| --- | ---: |
| Recarga confirmada | 20 |
| Cada kWh inteiro acumulado | 1 |
| Cada unidade distinta identificada | 40 |
| Bronze / Prata / Ouro | 500 / 1.200 / 3.000 |
| Diamante / Mestre / Lendário | 7.500 / 18.000 / 42.000 |

O nível 1 começa em zero. O primeiro avanço custa 200 XP e cada etapa acrescenta 50 XP ao custo anterior. Para alcançar o nível N são necessárias ao menos N − 1 recargas confirmadas. O excedente é preservado, sem teto de nível configurado. O brasão evolui ao redor da foto. Cada medalha também pode liberar um bônus único na carteira geral, definido separadamente do XP.

[Categorias e experiência](docs/categorias-e-experiencia.md) · [Preços simulados e limites financeiros](docs/simulacao-progressao.md) · [Marcas e ofertas de demonstração](docs/redes-e-ofertas-demo.md)

## Como rodar no Windows

Ambiente de referência para desenvolvimento local em Windows x64 com PowerShell, Git, Node.js 24.16.0, npm e PocketBase 0.40.6. As instruções abaixo usam uma única combinação de portas. O navegador acessa a aplicação em `127.0.0.1:13001` e o servidor encaminha as chamadas do PocketBase para `127.0.0.1:18091`.

### 1. Preparar uma cópia nova

```powershell
git clone https://github.com/devvmarks/flashub.git
Set-Location flashub
npm ci
```

Baixe o [PocketBase 0.40.6 para Windows amd64](https://github.com/pocketbase/pocketbase/releases/tag/v0.40.6), extraia o executável para `apps/pocketbase/pocketbase.exe` e confira a versão.

```powershell
node --version
.\apps\pocketbase\pocketbase.exe --version
```

Se já existe uma instalação, preserve os arquivos de ambiente e faça backup consistente de `apps/pocketbase/pb_data` com a API parada antes de atualizar. Não execute outra cópia da API sobre a mesma base. Os dados simulados da instalação de desenvolvimento não são carregados por um clone novo.

### 2. Configurar o ambiente antes da primeira migração

Crie **apenas localmente** o arquivo `apps/web/.env` em UTF-8. Substitua os exemplos por um e-mail controlado por você e uma senha forte, aleatória e exclusiva. Nunca envie o arquivo ao GitHub. Use as mesmas credenciais nos dois processos.

```dotenv
PB_SUPERUSER_EMAIL=seu-email@example.invalid
PB_SUPERUSER_PASSWORD=substitua-por-uma-senha-longa-e-exclusiva
POCKETBASE_URL=http://127.0.0.1:18091
HOST=127.0.0.1
PORT=13001
NODE_ENV=development
```

A [migração inicial](apps/pocketbase/pb_migrations/1764579159_create_superuser.js) lê as variáveis de ambiente do **processo do PocketBase**. O executável não lê automaticamente o arquivo do site. O comando abaixo usa o Node para carregar o arquivo e repassar as variáveis ao processo filho.

### 3. Subir a API e o site

**Terminal 1 — API**. A partir da raiz, execute:

```powershell
Set-Location apps/pocketbase
node --env-file=../web/.env -e "const r=require('node:child_process').spawnSync('./pocketbase.exe',['serve','--http=127.0.0.1:18091','--hooksWatch=false'],{stdio:'inherit'}); if(r.error) throw r.error; process.exit(r.status ?? 1)"
```

Aguarde as migrações e confira a [saúde da API](http://127.0.0.1:18091/api/health). Se aparecer erro de e-mail ou senha em branco, confira o arquivo e as variáveis do primeiro terminal. Reinicie a API após alterações nos hooks.

**Terminal 2 — aplicação web**. Abra outro PowerShell na raiz:

```powershell
Set-Location apps/web
node --conditions=development --env-file=.env server.ts
```

Abra [Flashub](http://127.0.0.1:13001/) ou [Entrar](http://127.0.0.1:13001/login). Use a mesma origem no navegador para preservar a sessão. O atalho `iniciar.bat` é destinado a uma instalação local já preparada.

### Acesso de motorista pelo Google

O ambiente local usa um cliente OAuth Web em modo de teste. O login solicita somente `userinfo.email` e `userinfo.profile`. Para esse conjunto, o [Google dispensa a lista de testadores](https://support.google.com/cloud/answer/15549945?hl=pt_BR). Reavalie o público se acrescentar permissões. Habilite Google na coleção `users` do PocketBase, com nome e foto mapeados para `name` e `avatar`. Autorize estes retornos no cliente web:

- `http://127.0.0.1:13001/hcgi/platform/api/oauth2-redirect`
- `http://localhost:13001/hcgi/platform/api/oauth2-redirect`

No primeiro acesso, confira o perfil importado e conclua o cadastro. O carro é opcional nessa etapa. Saia e entre novamente com a mesma conta para verificar o retorno ao painel sem novo cadastro. Esse fluxo foi validado com o Google real em 127.0.0.1. A suíte automatizada continua usando provedor simulado em base isolada.

Configure as credenciais separadamente por ambiente, sem incluir JSON, segredos ou migrações geradas com essas configurações no Git. A publicação exige configurar o retorno HTTPS do domínio e revisar o público do aplicativo no Google.

### 4. Preparar o primeiro acesso

1. No [painel técnico do PocketBase](http://127.0.0.1:18091/_/), use o superusuário configurado na instalação. Crie uma conta separada em `users` com papel `admin` para a gestão do Flashub. Não compartilhe credenciais técnicas.
2. Configure envio de e-mail e URL da aplicação no PocketBase para testar verificação e recuperação de senha.
3. Cadastre uma empresa de teste, aprove o cadastro pela gestão e confira a relação do operador com a empresa. Prepare uma unidade, um programa ativo e seus parâmetros de crédito.
4. Cadastre um motorista com foto, escolha um veículo no cadastro ou na Garagem, confirme o e-mail e vincule o motorista à rede de teste. Para testar os pontos gerais, faça a adesão antes da importação.
5. Importe uma sessão identificada e confira o histórico, o extrato da rede, a carteira geral, XP e ranking. No mapa, publique um ponto e cadastre um parceiro para testar uma oferta local.

### 5. Iniciar automaticamente com o computador

Em uma instalação já preparada, encerre os servidores manuais e abra o PowerShell **como administrador** na raiz do projeto. Use uma conta que tenha acesso ao diretório local.

```powershell
.\tools\install-flashub.ps1
Get-ScheduledTask -TaskName 'Flashub Local' | Select-Object State
Get-ScheduledTaskInfo -TaskName 'Flashub Local'
```

A tarefa usa S4U com privilégios limitados e gatilhos de inicialização do Windows, entrada na conta e repetição por minuto. Não precisa deixar um terminal aberto. Se a política local impedir S4U, a opção `-InteractiveOnly` depende de login. Veja o [guia de inicialização, diagnóstico e manutenção](docs/inicio-automatico-windows.md).

| Sintoma | Primeira verificação |
| --- | --- |
| Site indisponível | Conferir tarefa, portas e últimas linhas de `.cache/flashub-health.log`. |
| Site abre e login falha | Verificar saúde da API, endereço do PocketBase, papel da conta e origem do navegador. |
| Recarga não aparece | Conferir empresa, identificação do motorista, confirmação, duplicidade, período e categoria do veículo. |
| Benefício ausente | Conferir publicação, vínculo ao ponto, programa, validade, saldo, estoque e filtros ativos. |
| Localização imprecisa | Conferir permissão do navegador, serviço do dispositivo e precisão informada. Fora do localhost, usar HTTPS. |

## Arquitetura

| Caminho | Responsabilidade |
| --- | --- |
| [apps/web](apps/web) | React, React Router, TypeScript e servidor Node. A garagem usa Three.js e o mapa usa MapLibre. |
| [Rotas](apps/web/src/routes.ts) | Entradas públicas, áreas autenticadas, mapa, conexões e endpoints da aplicação. |
| [Componentes do motorista](apps/web/src/components/driver) | Experiência do motorista, navegação e visualização dos dados. |
| [Painel da operadora](apps/web/src/components/workspace) e [administração](apps/web/src/components/admin) | Ferramentas internas já implementadas. |
| [Hooks do PocketBase](apps/pocketbase/pb_hooks) | Ações autenticadas, regras de negócio, carteiras, campanhas, sessões, premiações e progressão. |
| [Migrações](apps/pocketbase/pb_migrations) | Estrutura, índices, permissões e dados iniciais. |
| [Ferramentas](tools) | Inicialização local, preparação e verificação dos modelos 3D. |

O servidor aplica as regras de escrita e as verificações de acesso. Para mudanças de negócio, revise também os hooks, as permissões das coleções e os testes. Ocultar controles na interface não substitui autorização no servidor.

## Validação

Execute na raiz do repositório após instalar as dependências.

```powershell
node --experimental-strip-types --test apps/web/tests/*.test.ts
node tools/test-byd.mjs
npm run lint --prefix apps/web
npm run typecheck --prefix apps/web
npm run build --prefix apps/web
```

Os testes cobrem cenários de recargas, vínculos, saldo, estorno, campanhas, mapa, veículos, classificação e experiência. A checagem dos GLBs valida os arquivos de distribuição. A compilação não comprova funcionamento das integrações de parceiros. Antes de um piloto, repetir os fluxos em celular físico e com contas isoladas de empresas diferentes.

## Próximas entregas

A ordem abaixo é uma proposta de implementação. As linhas descrevem trabalho pendente, inclusive onde já há telas parciais.

| Prioridade | Entrega | Critério para considerar pronta |
| --- | --- | --- |
| P0 | **Gestão Flashub** | Aprovar e suspender parceiros, administrar equipes e permissões, revisar vínculos e acompanhar exceções com trilha de auditoria. Testar tentativas de acesso entre empresas. |
| P0 | **Acesso da operadora** | Completar cadastro, entrada, recuperação de acesso e gestão da equipe. Homologar uma rede real desde a sessão até a conferência de pontos, duplicatas, cancelamentos e divergências. |
| P0 | **Piloto do comerciante** | Validar convites pelo provedor de e-mail, atendimento no dispositivo usado pela loja e conferência do primeiro repasse contratado. |
| P0 | **Operação segura do piloto** | Separar demonstração e produção, publicar com domínio e HTTPS, validar e-mails, consentimentos e privacidade, testar restauração de backup, alertas e atendimento a incidentes. |
| P1 | **Integração e conciliação** | Homologar conectores com dados reais, monitorar atualização de disponibilidade e preços, tratar falhas de sincronização e conciliar créditos, custos, resgates e repasses. |
| P1 | **Prêmios em dinheiro** | Validar veículo e elegibilidade, tratar fraude, empates e contestação, aprovar resultado, registrar pagamento e conciliar o desembolso antes de oferecer prêmios reais. |
| P2 | **Expansão** | Ampliar cobertura de redes e veículos licenciados e validar desempenho e acessibilidade em mais aparelhos. |

**Piloto recomendado:** uma operadora, um eletroposto, um comércio e um grupo controlado de motoristas. Começar com benefícios de custo conhecido e limite de estoque. Conferir recarga, crédito, resgate, validação e estorno antes de ampliar a rede. Os preços de demonstração não provam sustentabilidade financeira.

## Documentação e manutenção

- [Página pública, tela de entrada e teste de cadastro móvel](docs/pagina-publica-e-cadastro.md)
- [Painel do motorista e navegação](docs/painel-motorista.md)
- [Diagnóstico e recuperação no Windows](docs/inicio-automatico-windows.md)
- [Regras de categoria e XP](docs/categorias-e-experiencia.md)
- [Simulação de progressão e custos](docs/simulacao-progressao.md)
- [Marcas e ofertas de teste](docs/redes-e-ofertas-demo.md)
- [Modelos 3D e atribuições](tools/VEICULOS.md)

Registre alterações por assunto, com motivo, comportamento, testes e limitações. Mantenha credenciais, dados pessoais, arquivos de ambiente e cópias da base fora do repositório. Publicar código no GitHub não publica o serviço na internet.
