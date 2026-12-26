# Flashub

**Mapa de recarga, fidelidade e benefícios para a mobilidade elétrica.**

O Flashub liga a recarga do motorista aos pontos das operadoras e às vantagens do comércio perto do eletroposto. Exemplo: a pessoa recarrega 30 kWh, a rede confirma, os pontos entram na carteira daquela rede, o cartão fidelidade ganha um carimbo e o saldo vira um café na loja ao lado.

A plataforma tem uma página pública e quatro áreas: motorista, comércio, operadora e gestão. O Flashub **não inicia nem cobra recargas**. Ele recebe a confirmação e cuida dos pontos, dos benefícios e dos resultados.

**Estágio do produto** · MVP. As redes, lojas, pessoas e recargas de demonstração são fictícias. Ainda não houve teste com uma rede real nem em celular físico.

[Situação atual](#situação-atual) · [Página pública](#página-pública-e-entrada) · [Motorista](#área-do-motorista) · [Comércio](#balcão-do-comércio) · [Operadora](#painel-da-operadora) · [Gestão](#gestão-flashub) · [Regras](#regras-de-negócio) · [Demonstração](#ver-funcionando-a-demonstração) · [Instalação](#como-rodar-no-windows) · [Arquitetura](#arquitetura) · [Testes](#validação) · [Próximas entregas](#próximas-entregas) · [Documentos](#documentação)

## Situação atual

| Parte | Situação |
| --- | --- |
| Mapa, carteiras, extrato, benefícios, códigos e ranking livre | Pronto |
| Cartão fidelidade da rede e do comércio | Pronto |
| Garagem 3D, loja, coleção, nível e conquistas | Pronto |
| Disputas com entrada voluntária e prêmio | Pronto para criar, entrar, apurar e marcar como pago |
| Recarga automática pela rede (OCPI) | Pronto com uma rede simulada. Falta homologar com uma rede real |
| Convite por link para os dois ganharem | Pronto |
| Avisos com destino, desfazer e voltar a não visto | Pronto |
| Banco, contas e arquivos no Supabase | Em uso na instalação local |
| Entrada com o Google | Pronta e testada com uma conta real |
| E-mails de confirmação e de senha | Prontos pelo Resend. Sem domínio próprio, só chegam ao dono da conta |
| Cópia de segurança diária e recuperação | Prontas. A recuperação foi testada em bancos temporários |

O banco, as contas e os arquivos ficam no Supabase. Toda instalação nasce com todas as tabelas. Veja [Supabase no Flashub](docs/supabase.md).

## Página pública e entrada

| Endereço | O que tem |
| --- | --- |
| `/` | Uma recarga contada em uma cidade 3D: mapa, recarga, comprovante, cartão da rede, café, cartão da loja e códigos. Depois, sete prévias da área do motorista, a parte das operadoras e seis dúvidas. O raio da abertura muda os kWh do exemplo. |
| `/duvidas` | 76 perguntas em dez assuntos, com busca, exemplos interativos e um endereço para cada resposta. |
| `/privacidade` e `/termos` | Textos com campos entre colchetes a preencher e revisão jurídica pendente. Até lá ficam fora dos buscadores. |
| `/login` | Entrada por e-mail ou Google, com recuperação de senha. Ao tocar em Entrar, o raio da logo enche enquanto espera, completa se der certo e esvazia se for recusado. |
| `/cadastro-motorista` | Cadastro com foto e carro opcional. |
| `/cadastro-empresa` | Pedido da operadora em duas etapas, com aprovação da gestão. |
| `/convite/:código` | Convite de um amigo, que já fica no nome de quem chamou. |

O cadastro de motorista é gratuito. Uma loja nova entra pela gestão. O e-mail e o WhatsApp de contato ainda são modelos, em `src/data/contact.ts`, e a tela avisa.

## Área do motorista

Seis seções em uma barra fixa: Início, Mapa, Programas, Benefícios, Rankings e Perfil. No alto ficam o sino de avisos e o botão **Conta**, com Meus dados, Dúvidas, Privacidade, Termos de uso e Sair.

### Início

- Um destaque com a próxima ação. Exemplo: "Seu código está pronto" ou quanto falta para um benefício.
- Cartões fidelidade em uma pilha de tamanho fixo, do mais perto do prêmio ao mais longe. **Ver cartão** abre o mesmo cartão em Programas.
- Carteiras com saldo separado por rede, campanhas e missões, mapa da região e convite para um amigo.
- Energia: até 12 recargas no gráfico, total de kWh, gasto, média por recarga, dia mais frequente e preço médio do kWh.

### Mapa

- Busca por eletroposto, endereço, cidade ou rede, e localização do aparelho com permissão.
- Filtros de potência, conector, rede, tipo de recarga, gratuidade e 24 horas.
- Ficha com conectores, potência, preço, horário, situação e comércios do local.

### Programas

- Todos os programas da pessoa, com saldo, pontos por kWh, validade e benefício mais próximo. Dá para ocultar os pontos e entrar em programas novos.
- Extrato por programa ou de todos, com filtros de entradas e saídas.
- Cartões fidelidade em **Eletropostos** e **Comércio**, com o último carimbo, e o código de seis números para carimbar no caixa.

### Benefícios

- O que cabe no saldo, no mapa e em lista, com o comércio de cada eletroposto e as vantagens exclusivas da rede.
- O código só aparece depois de **Resgatar** e vale uma vez. Prazo, saldo e estoque aparecem antes.

### Rankings e Disputas

- **Ranking livre:** elétricos e híbridos separados, por período e critério, com todos os participantes, evolução e a diferença para cada posição. Não tem prêmio.
- **Disputas:** só participa quem entra. Mostram prêmio, prazo, regras, tabela e resultado. Podem ser do Flashub ou de uma operadora.
- O ranking acompanha a troca de carro, e quem preferir aparece como anônimo.

### Perfil: a garagem

A garagem 3D é a porta de entrada do perfil. Seis objetos abrem as áreas:

| Objeto | Abre | O que tem |
| --- | --- | --- |
| Eletroposto | **Conexões** | Redes ligadas à conta, conexão com um toque e recarga ao vivo |
| TV | **Indicações** | Link, QR, mensagem pronta e situação de cada convidado |
| Carro ou cartão do topo | **Meu perfil** | Nível, brasões, origem do XP, dados que salvam sozinhos, privacidade nos rankings e carro |
| Estante | **Conquistas** | Brasões conquistados, o mais perto de sair e o caminho de cada um |
| Balcão | **Loja** | Provar na própria garagem sem gastar, resgatar com Flashub Rewards e pegar itens grátis |
| Bancada | **Personalizar** | A coleção da pessoa. Tocar já usa o item |

Há itens de cinco tipos: ambiente, portão, iluminação, emblema e capa. No computador dá para girar e aproximar. No celular a garagem tem três paradas. Sem 3D, uma foto da cena mantém todos os atalhos.

O catálogo tem BYD Dolphin Mini, Dolphin, Atto 2 DM-i Flex, Seal, King, Song Pro e Song Plus, além de GWM Ora 03, Ora 5 e Haval H6. Só aparecem **modelos 3D reais, com autor e licença**. Acompanham o repositório Dolphin Mini, Song Pro, Song Plus, Ora 03 e Haval H6. Os outros mostram a vaga vazia até a gestão enviar um arquivo licenciado. [Origem e licenças](tools/VEICULOS.md)

### Avisos

Cada aviso leva ao item de que fala. Dá para marcar um ou todos, desfazer e voltar para a tela de antes. Uma conquista nova aparece uma vez, em qualquer tela.

## Balcão do comércio

- **Balcão:** consulta e baixa de códigos, carimbo do cartão do cliente, estoque, ofertas, vales recentes e conferência de repasses.
- **Cartão da loja:** o responsável define de 5 a 12 visitas, o produto e o prazo. Os outros atendentes carimbam e validam, sem mudar a regra.
- Cada atendente vê só as lojas liberadas para ele. Um código usado não vale de novo, mesmo com dois caixas ao mesmo tempo.

## Painel da operadora

| Grupo | Telas |
| --- | --- |
| Principal | Dashboard, CRM de motoristas e segmentação |
| Crescimento | Campanhas, cupons e QR Codes, fidelidade e recompensas (com o cartão da rede), disputas e indicações |
| Gestão | Unidades, conexão da rede, importação de recargas, Copilot e configurações |

A operadora vê apenas a própria empresa. Enquanto o cadastro espera aprovação, ou se for suspenso, os módulos ficam bloqueados. O Copilot depende de um serviço externo configurado.

## Gestão Flashub

- **Contas:** empresas e aprovação, usuários e acessos.
- **Mapa:** unidades, eletropostos, importação em massa, identidade das redes e conexão das redes.
- **Vantagens:** comércios, ofertas, acessos de caixa, Flashub Rewards, itens da garagem, carros 3D e conquistas.
- **Disputas:** criação, resultado, pagamento marcado e pausa de disputas das redes.
- **Controle:** movimentações de pontos, auditoria e configurações.

Uma empresa com programa e uma rede exibida no mapa são cadastros diferentes. Publicar um ponto no mapa não cria carteira, e cadastrar uma conexão não garante que a rede esteja enviando dados.

## Perfis de acesso

| Perfil | Papel | Entrada na instalação local |
| --- | --- | --- |
| Visitante | nenhum | [Página inicial](http://127.0.0.1:13001/) |
| Motorista | `driver` | [Área do motorista](http://127.0.0.1:13001/motorista) |
| Comércio | `merchant` | [Balcão](http://127.0.0.1:13001/comercio) |
| Operadora | `operator` | [Painel](http://127.0.0.1:13001/app) |
| Gestão | `admin` | [Administração](http://127.0.0.1:13001/admin) |

O acesso ao painel do Supabase é separado da conta de gestão do Flashub.

## Regras de negócio

### 1. Recargas e identificação

1. A recarga chega por arquivo CSV ou, com a rede ligada, sozinha pelo OCPI. As regras de pontos são as mesmas. No arquivo, a operadora informa identificador externo, data com fuso horário, energia, valor, motorista e unidade quando disponíveis. A importação aceita até 500 linhas por lote.
2. O servidor verifica a combinação de empresa e identificador externo para impedir que uma sessão repetida gere novo crédito.
3. O vínculo do motorista é resolvido dentro da empresa. Uma sessão sem correspondência única precisa de revisão e não gera pontos para uma conta arbitrária.
4. Recargas confirmadas e identificadas alimentam os cálculos aplicáveis. O cancelamento exclui a sessão dos resultados confirmados e gera estornos conforme as regras do lançamento. Conquistas já concedidas permanecem registradas.
5. Pela conexão da rede, só o registro final gera ponto. Dado estranho, como energia impossível ou data futura, espera a conferência de uma pessoa. [Conexões](docs/conexoes.md)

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
- **Convite:** vale a primeira recarga confirmada do amigo em até 30 dias, em uma rede com pontos de indicação. Os dois ganham o mesmo valor. Se a recarga for cancelada, os pontos voltam. [Convites](docs/avisos-convites-e-perfil.md)
- **Cartão fidelidade:** de 5 a 12 carimbos. O da rede ganha um por recarga confirmada. O do comércio ganha no máximo um por dia, com consumo confirmado no caixa. [Cartão fidelidade](docs/cartao-fidelidade.md)
- Campanhas e missões têm condições próprias. A participação por si só não garante bônus.
- O resgate exige a carteira adequada, saldo, estoque e demais condições da oferta. A confirmação do e-mail é exigida em fluxos como adesão e resgate de benefícios. A chave da operação evita emissão em duplicidade.
- Cada comércio está associado a um **eletroposto específico**. Uma filial em outro ponto precisa de vínculo próprio. Uma oferta exclusiva da rede pode existir sem comércio. A seleção por rede mostra os dois grupos separadamente.
- A loja debita pontos gerais. Provar não gasta. O servidor confere preço e versão do item e registra a propriedade. Equipar novamente um item adquirido não faz nova cobrança.

### 3. Mapa e potência

A busca consulta o catálogo visível além da área enquadrada. Os filtros permitem combinar potência, conectores, rede, tipo de recarga, gratuidade e funcionamento 24 horas. A legenda distingue faixas de potência e dados ausentes. O filtro usa o valor disponível na ficha, inclusive o total da estação quando essa é a informação disponível. **Potência total do ponto não garante a mesma potência em uma tomada.** A localização depende da precisão fornecida pelo dispositivo. Para ver as regras implementadas, consulte [catálogo](apps/web/src/lib/map-catalogue.ts) e [normalização das estações](apps/web/src/lib/map-stations.ts).

### 4. Rankings e prêmios

- A categoria deriva da versão do veículo. Dolphin Mini, Dolphin, Seal, Ora 03 e Ora 5 BEV são elétricos no catálogo. King, Song Pro, Song Plus, Atto 2 DM-i Flex e Haval H6 são híbridos. A versão brasileira do ATTO 2 é híbrida plug-in flex. [Ficha da BYD Brasil](https://www.byd.com/br/car/atto2)
- A importação grava o veículo em `sessions.rank_vehicle`. Trocas posteriores não transferem recargas antigas entre categorias. Sem categoria reconhecida, a sessão fica apenas na comparação geral.
- A comparação livre permite todos os veículos. Cada disputa com prêmio tem **uma única motorização**, período, métrica, ordem de desempate e prêmio por colocação, em dinheiro, saldo de recarga ou pontos. Contam as recargas feitas depois da entrada. [Disputas](docs/disputas.md)
- As métricas incluem energia, recargas, unidades distintas, economia estimada e CO₂ evitado estimado. Regras publicadas ficam bloqueadas no início da disputa. Em empate, quem criou a disputa define o valor de cada pessoa. O resultado confirmado fica guardado e não muda.
- O veículo é autodeclarado e pode divergir daquele usado em uma sessão importada com atraso. Validar a identidade e o veículo antes de liberar dinheiro. O Flashub não movimenta dinheiro: quem criou a disputa paga e marca como pago. Confirme com um advogado se o prêmio precisa de autorização.

### 5. Níveis e conquistas

| Evento | XP |
| --- | ---: |
| Recarga confirmada | 20 |
| Cada kWh inteiro acumulado | 1 |
| Cada unidade distinta identificada | 40 |
| Bronze / Prata / Ouro | 500 / 1.200 / 3.000 |
| Diamante / Mestre / Lendário | 7.500 / 18.000 / 42.000 |

O nível 1 começa em zero. O primeiro avanço custa 200 XP e cada etapa acrescenta 50 XP ao custo anterior. Para alcançar o nível N são necessárias ao menos N − 1 recargas confirmadas. O excedente é preservado, sem teto de nível configurado.

| Brasão | Níveis | Brasão | Níveis | Brasão | Níveis |
| --- | --- | --- | --- | --- | --- |
| Madeira | 1 a 10 | Ouro | 31 a 40 | Ametista | 76 a 99 |
| Bronze | 11 a 20 | Platina | 41 a 50 | Estelar | 100 a 149 |
| Prata | 21 a 30 | Diamante | 51 a 75 | Supernova | 150 ou mais |

A Supernova evolui a cada 50 níveis. Cada medalha também pode liberar um bônus único na carteira geral, definido separadamente do XP.

[Categorias e experiência](docs/categorias-e-experiencia.md) · [Preços simulados e limites financeiros](docs/simulacao-progressao.md) · [Marcas e ofertas de demonstração](docs/redes-e-ofertas-demo.md)

## Ver funcionando: a demonstração

A demonstração tem banco próprio e não toca na instalação de uso diário. Funciona sem internet e sem conta no Supabase: abre um Postgres neste computador com as mesmas tabelas.

```powershell
npm ci
npm run demo
```

Abra `http://127.0.0.1:13010/login`. Os acessos de motorista, motorista novo, operadora, loja, caixa e gestão ficam em `.cache/demo/acessos.txt`, fora do Git. Um segundo endereço, no mesmo arquivo, comanda duas redes fictícias: dá para fazer uma recarga, cancelar, derrubar a rede e ler os e-mails de código. Para começar de novo, use `node tools/qa/demo.mjs --reset`.

## Como rodar no Windows

Ambiente de referência: Windows x64 com PowerShell, Git, Node.js 24.16.0 e npm, e um projeto no Supabase. O site e as regras rodam juntos em `127.0.0.1:13001`.

### 1. Preparar uma cópia nova

```powershell
git clone https://github.com/davimrks/flashub.git
Set-Location flashub
npm ci
```

### 2. Ligar o Supabase

Crie um projeto vazio, copie `apps/web/.env.example` para `apps/web/.env`, preencha as quatro variáveis `SUPABASE_*` e crie as tabelas. O arquivo `.env` fica só no computador. O passo a passo, com o lugar de cada valor no painel, está em [docs/supabase.md](docs/supabase.md).

```powershell
Copy-Item apps/web/.env.example apps/web/.env
npm run db
```

Para trazer uma instalação antiga, com contas, senhas, tabelas e arquivos, use `npm run db:copy`, explicado no mesmo guia.

### 3. Subir o Flashub

```powershell
npm run dev
```

Abra [Flashub](http://127.0.0.1:13001/) ou [Entrar](http://127.0.0.1:13001/login). Use a mesma origem no navegador para preservar a sessão. O atalho `iniciar.bat` faz o mesmo em uma instalação já preparada.

### Acesso de motorista pelo Google

O botão aparece quando o Google está ligado no projeto do Supabase. O login pede só nome, e-mail e foto. Para esse conjunto, o [Google dispensa a lista de testadores](https://support.google.com/cloud/answer/15549945?hl=pt_BR). A configuração está em [google-acesso.md](docs/google-acesso.md).

No primeiro acesso, confira o perfil importado e conclua o cadastro. O carro é opcional nessa etapa. Saia e entre novamente com a mesma conta para verificar o retorno ao painel sem novo cadastro. A suíte automatizada usa um provedor simulado. A volta do Google real precisa ser conferida em cada projeto.

Configure as credenciais separadamente por ambiente, sem incluir JSON ou segredos no Git. A publicação exige configurar o retorno HTTPS do domínio e revisar o público do aplicativo no Google.

### 4. Preparar o primeiro acesso

1. Crie a sua conta pelo site e passe para a gestão com `npm run db:admin -- voce@exemplo.com`.
2. Preencha as variáveis de e-mail para testar a confirmação e a troca de senha.
3. Cadastre uma empresa de teste, aprove o cadastro pela gestão e confira a relação do operador com a empresa. Prepare uma unidade, um programa ativo e seus parâmetros de crédito.
4. Cadastre um motorista com foto, escolha um veículo no cadastro ou na Garagem, confirme o e-mail e vincule o motorista à rede de teste. Para testar os pontos gerais, faça a adesão antes da importação.
5. Importe uma sessão identificada e confira o histórico, o extrato da rede, a carteira geral, XP e ranking. No mapa, publique um ponto e cadastre um parceiro para testar uma oferta local.

### Variáveis do servidor

| Variável | Para quê |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL` | Projeto do Supabase. A chave secreta e o endereço do banco nunca vão para o navegador |
| `FLASHUB_APP_URL` | Endereço do site nos links dos e-mails |
| `HOST`, `PORT` | Endereço em que o site atende |
| `RESEND_API_KEY`, `FLASHUB_MAIL_FROM` | Envio de e-mails pelo Resend. Veja [Supabase no Flashub](docs/supabase.md) |
| `FLASHUB_KEYS_SECRET` | 32 caracteres que protegem as chaves das redes |
| `FLASHUB_OCPI_URL` | Endereço público do site que a rede chama, em HTTPS |
| `FLASHUB_BACKUP_DIR` | Pasta das cópias de segurança. Vazio, usa `copias-flashub`, ao lado do projeto |
| `FLASHUB_LOCAL_MODELS` | `1` mostra os modelos 3D de avaliação, só neste computador |

### 5. Iniciar automaticamente com o computador

Em uma instalação já preparada, encerre os servidores manuais e abra o PowerShell **como administrador** na raiz do projeto. Use uma conta que tenha acesso ao diretório local.

```powershell
.\tools\install-flashub.ps1
Get-ScheduledTask -TaskName 'Flashub Local' | Select-Object State
Get-ScheduledTaskInfo -TaskName 'Flashub Local'
```

A tarefa usa S4U com privilégios limitados e gatilhos de inicialização do Windows, entrada na conta e repetição por minuto. Não precisa deixar um terminal aberto. Se a política local impedir S4U, a opção `-InteractiveOnly` depende de login. Veja o [guia de inicialização, diagnóstico e manutenção](docs/inicio-automatico-windows.md).

### 6. Cópia de segurança todo dia

```powershell
.\tools\backup-flashub.ps1 -Install
npm run db:backup
```

O primeiro comando agenda uma cópia por dia, às 13h. O segundo faz uma na hora. Ficam os últimos 30 dias, com tabelas, contas e arquivos. Não precisa de administrador. [Cópia e recuperação](docs/supabase.md#cópia-de-segurança)

### Quando algo não funciona

| Sintoma | Primeira verificação |
| --- | --- |
| Site indisponível | Conferir tarefa, portas e últimas linhas de `.cache/flashub-health.log`. |
| Site abre e login falha | Conferir se o projeto do Supabase está ativo, as variáveis `SUPABASE_*` e o papel da conta. |
| Recarga não aparece | Conferir empresa, identificação do motorista, confirmação, duplicidade, período e categoria do veículo. |
| Benefício ausente | Conferir publicação, vínculo ao ponto, programa, validade, saldo, estoque e filtros ativos. |
| Localização imprecisa | Conferir permissão do navegador, serviço do dispositivo e precisão informada. Fora do localhost, usar HTTPS. |

## Arquitetura

| Caminho | Responsabilidade |
| --- | --- |
| [apps/web](apps/web) | React 19, React Router com renderização no servidor, TypeScript, Vite e Tailwind. Three.js na garagem e na cidade, MapLibre no mapa. |
| [Rotas](apps/web/src/routes.ts) | Entradas públicas, áreas autenticadas e endereços da aplicação. |
| [Motorista](apps/web/src/components/driver) | Início, mapa, programas, benefícios, rankings, garagem e perfil. |
| [Fidelidade](apps/web/src/components/loyalty), [disputas](apps/web/src/components/contests) e [redes](apps/web/src/components/networks) | Partes usadas por mais de um perfil. |
| [Operadora](apps/web/src/components/workspace) e [gestão](apps/web/src/components/admin) | Painéis internos. |
| [Página pública](apps/web/src/components/home) e [dúvidas](apps/web/src/components/help) | Cidade 3D, prévias, perguntas e textos legais. |
| [Regras da interface](apps/web/src/lib) | Cálculos e frases testados sem navegador, como `crest.ts`, `rank-step.ts` e `loyalty.ts`. |
| [Servidor das regras](apps/api) | `doors.js` recebe cada pedido, `rules` guarda pontos, disputas, convites, fidelidade, redes e comércio, e `engine` roda cada regra em uma transação. |
| [Banco](supabase/migrations) | Tabelas, índices, quem lê o quê e dados iniciais, em Postgres. |
| [Ferramentas](tools) | Aplicar tabelas, copiar uma instalação antiga, cópia de segurança e recuperação, início automático, demonstração, homologação, modelos 3D e fotos dos carros. |

**Identidade visual:** verde-claro `#D4EE88` com verde-escuro `#12201D`. Depois do login o fundo é creme. Mapa, garagem e Disputas são escuros. As cores das redes e dos carros são preservadas, e a preferência por movimento reduzido vale em todas as animações.

O servidor aplica as regras de escrita e as verificações de acesso. Para mudanças de negócio, revise também as regras em `apps/api`, quem lê cada tabela e os testes. Ocultar controles na interface não substitui autorização no servidor.

## Validação

Execute na raiz do repositório após instalar as dependências. No Windows, com o Chrome instalado:

```powershell
npm run lint --prefix apps/web
npm run typecheck --prefix apps/web
npm run build --prefix apps/web
npm test
$env:QA_CHROME_CHANNEL = 'chrome'
node tools/qa/run.mjs
node tools/test-byd.mjs
```

| Camada | O que cobre | Última execução, em 26/12/2026 |
| --- | --- | --- |
| Testes de código | Pontos, estorno, ranking, disputas, redes, convites, cartões, níveis, mapa, dúvidas, veículos, contas, e-mails e recuperação da cópia de segurança | 134 de 134 |
| Homologação no navegador | 39 cenários entre visitante, motorista, comércio, operadora e gestão, em banco descartável | 39 de 39 |
| Telas | Larguras de 320 a 1920 px, com e sem 3D, celular simulado no Chrome | Sem rolagem lateral |

A compilação não comprova as integrações com parceiros. Antes de um piloto, repita os fluxos em celular físico, em Safari e com uma rede real. [Roteiro de homologação](docs/homologacao-operacional.md)

## Próximas entregas

A ordem abaixo é uma proposta de implementação. As linhas descrevem trabalho pendente, inclusive onde já há telas parciais.

| Prioridade | Entrega | Critério para considerar pronta |
| --- | --- | --- |
| P0 | **Gestão Flashub** | Aprovar e suspender parceiros, administrar equipes e permissões, revisar vínculos e acompanhar exceções com trilha de auditoria. Testar tentativas de acesso entre empresas. |
| P0 | **Acesso da operadora** | Completar cadastro, entrada, recuperação de acesso e gestão da equipe. Homologar uma rede real desde a sessão até a conferência de pontos, duplicatas, cancelamentos e divergências. |
| P0 | **Piloto do comerciante** | Validar convites pelo provedor de e-mail, atendimento no dispositivo usado pela loja e conferência do primeiro repasse contratado. |
| P0 | **Operação segura do piloto** | Separar demonstração e produção, publicar com domínio e HTTPS, validar e-mails, consentimentos e privacidade, ensaiar a recuperação em um projeto real vazio, guardar cópias fora deste computador, alertas e atendimento a incidentes. |
| P0 | **E-mails para todos** | Ligar um domínio próprio ao Resend. Sem ele, os e-mails só chegam ao dono da conta. |
| P0 | **Textos legais e contato** | Preencher razão social, CNPJ, encarregado, e-mail e WhatsApp, com revisão jurídica. |
| P1 | **Integração e conciliação** | Assinar o acordo com a primeira rede, homologar a conexão com dados reais, monitorar atualização de disponibilidade e preços, tratar falhas de sincronização e conciliar créditos, custos, resgates e repasses. |
| P1 | **Prêmios em dinheiro** | Validar veículo e elegibilidade, tratar fraude, empates e contestação, aprovar resultado, registrar pagamento e conciliar o desembolso antes de oferecer prêmios reais. |
| P2 | **Expansão** | Ampliar cobertura de redes e veículos licenciados e validar desempenho e acessibilidade em mais aparelhos. |

**Piloto recomendado:** uma operadora, um eletroposto, um comércio e um grupo controlado de motoristas. Começar com benefícios de custo conhecido e limite de estoque. Conferir recarga, crédito, resgate, validação e estorno antes de ampliar a rede. Os preços de demonstração não provam sustentabilidade financeira.

## Documentação

| Assunto | Documento |
| --- | --- |
| Página pública, cidade, dúvidas e cadastro | [pagina-publica-e-cadastro.md](docs/pagina-publica-e-cadastro.md) |
| Animação da entrada | [entrada-na-plataforma.md](docs/entrada-na-plataforma.md) |
| Banco, contas, arquivos, e-mails e cópia de segurança | [supabase.md](docs/supabase.md) |
| Acesso com Google | [google-acesso.md](docs/google-acesso.md) |
| Início, Programas, Rankings e tema | [painel-motorista.md](docs/painel-motorista.md) |
| Garagem, avisos, convites, conquistas e Meu perfil | [avisos-convites-e-perfil.md](docs/avisos-convites-e-perfil.md) |
| Loja, coleção e materiais da garagem | [garagem-materiais.md](docs/garagem-materiais.md) |
| Categorias, XP, níveis e brasões | [categorias-e-experiencia.md](docs/categorias-e-experiencia.md) |
| Cartão fidelidade | [cartao-fidelidade.md](docs/cartao-fidelidade.md) |
| Disputas com prêmio | [disputas.md](docs/disputas.md) |
| Conexões e recargas automáticas | [conexoes.md](docs/conexoes.md) |
| Balcão, estorno e repasse | [operacao-do-comercio.md](docs/operacao-do-comercio.md) |
| Homologação entre perfis | [homologacao-operacional.md](docs/homologacao-operacional.md) |
| Preços simulados e limites financeiros | [simulacao-progressao.md](docs/simulacao-progressao.md) |
| Marcas e ofertas de demonstração | [redes-e-ofertas-demo.md](docs/redes-e-ofertas-demo.md) |
| Modelos 3D, autores e licenças | [VEICULOS.md](tools/VEICULOS.md) |
| Início automático no Windows | [inicio-automatico-windows.md](docs/inicio-automatico-windows.md) |
| Auditorias anteriores | [funcional](docs/auditoria-funcional-flashub.md), [visual](docs/auditoria-visual-flashub.md) e [plano de ação](docs/plano-de-acao-auditoria-flashub.md) |

## Manutenção

Toda entrega atualiza este README e os documentos do assunto, e vai em um commit detalhado, no formato [Conventional Commits](https://www.conventionalcommits.org/pt-br/), com motivo, comportamento, testes e limitações. Credenciais, dados pessoais, arquivos de ambiente e cópias do banco ficam fora do repositório. Enviar o código ao GitHub não publica o serviço na internet.
