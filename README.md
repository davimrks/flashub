# Flashub

Plataforma de eletromobilidade para motoristas, operadoras e administração. Reúne o mapa de recarga, carteiras, programas, ranking, benefícios de comércios locais e uma garagem 3D personalizável.

## Executar no Windows

Com as dependências e credenciais locais já configuradas, abra `iniciar.bat`. Ele verifica a API em 127.0.0.1:18091 e o [site local](http://127.0.0.1:13001/motorista), inicia os serviços ausentes e aguarda a resposta antes de abrir o navegador. Mantenha as janelas dos dois serviços abertas enquanto estiver usando o site.

### Inicialização manual

Ambiente testado com Node.js 24.16 e PocketBase 0.40.6. Use o pacote Windows amd64 do PocketBase em `apps/pocketbase/pocketbase.exe`. O executável, o banco e as contas locais ficam fora do Git.

1. Execute `npm ci` na raiz.
2. Em um terminal, entre em `apps/pocketbase` e execute `.\pocketbase.exe serve --http=127.0.0.1:8090 --hooksWatch=false`. A inicialização aplica as migrações. Em uma instalação existente, faça uma cópia de segurança do banco antes de atualizar.
3. Para um banco novo, crie o superusuário pelo link de instalação exibido pelo PocketBase. Configure `PB_SUPERUSER_EMAIL` e `PB_SUPERUSER_PASSWORD` apenas no arquivo local `apps/web/.env`. Nunca exponha esses valores ao cliente. Uma conta administrativa do aplicativo é um registro de users com role admin, distinto do superusuário.
4. Em outro terminal, entre em `apps/web` e execute os comandos abaixo. Acesse [o site local](http://localhost:3000).

```powershell
$env:NODE_ENV='development'
$env:POCKETBASE_URL='http://127.0.0.1:8090'
$env:PORT='3000'
node --conditions=development --env-file-if-exists=.env server.ts
```

Para reproduzir a sessão local de desenvolvimento, use 18091 na API e 13001 no site. Use sempre a mesma origem no navegador para manter a sessão. Reinicie a API após alterações nos hooks. Configure o envio de e-mails para testar verificação e recuperação de contas. Use HTTPS fora do localhost para a localização do motorista.

## Organização

- **Web** — React Router, TypeScript e Three.js em `apps/web`. As rotas estão em `src/routes`. Os componentes de motorista estão em `src/components/driver`.
- **API** — regras de negócio em `apps/pocketbase/pb_hooks/ev-lib.js`. O histórico de estrutura e permissões fica em `pb_migrations`. A migração de marca preserva IDs e saldos dos programas gerais.
- **Motorista** — mapa, sessões, programas, pontos, resgates, classificação e perfil. As regras de premiação aparecem no ranking. O saldo geral financia itens permanentes da garagem.
- **Operadora** — gestão de rede, motoristas, importação de sessões e campanhas. Os vínculos e carteiras identificam a empresa para o motorista.
- **Administração** — cadastros do mapa, parceiros, benefícios, regras de premiação e catálogo da garagem. A conta administrativa não ganha vínculos pessoais automaticamente.

## Benefícios

Cadastre e publique o eletroposto no mapa. Vincule o comércio ao ID desse ponto, ative o parceiro e configure oferta, custo, estoque, condições e validade. Confira a oferta pelo atalho na ficha do ponto. Uma loja em duas unidades precisa de vínculo próprio em cada uma.

| Entrada | Resultado esperado |
| --- | --- |
| Comércios | Consulta POST em `/api/map/stations?catalogue=1`, com a mesma deduplicação por source_id do mapa. A busca considera nome, cidade, UF, endereço e operadora. |
| Link do mapa | `/motorista?aba=beneficios&ponto=ID` abre os parceiros desse ID. Pontos sem ofertas continuam selecionáveis. |
| Operadoras | A ação hub_list entrega apenas ID e nome das empresas ativas vinculadas por motorista ou carteira de operadora da conta atual. Uma rede vem selecionada. Com várias, escolha pelo nome. |
| Flashub | Recompensas gerais e itens de personalização. |
| Tenho saldo | Ofertas com carteira, saldo suficiente e estoque, além de itens disponíveis para resgate. |

Os parâmetros tipo, ponto e rede identificam a seleção. Ao trocar de aba, a seleção é limpa. O servidor valida a oferta no resgate. Os códigos já emitidos permanecem em Meus códigos.

## Garagem

Em Perfil, toque no nome do veículo para editar marca, modelo e pintura. Arraste para girar e use os controles de zoom. O carregador DC é cenográfico. Conexões é o atalho interativo. A loja resgata itens, enquanto Personalizar mostra os itens adquiridos e padrões de cada categoria. Confira [catálogo, fontes e geração dos modelos](tools/VEICULOS.md).

## Verificações na raiz

```powershell
npm run lint --prefix apps/web
npm run typecheck --prefix apps/web
npm run build --prefix apps/web
node apps/pocketbase/tests/rankings.test.mjs
node apps/pocketbase/tests/prizes.test.mjs
node tools/test-byd.mjs
```

O teste de premiações usa um banco temporário e cobre também parceiros, vales, veículos, inventário e isolamento dos vínculos. O teste dos GLBs verifica geometria, dimensões e pintura. Para conferir a interface, teste um motorista sem vínculos, outro com uma empresa e outro com duas. Abra um ponto com promoção e outro sem. Na garagem, troque a cor, recarregue a página e confira se o item equipado continua selecionado.

## Publicação

O repositório privado guarda código e modelos, sem dados da instalação. O envio de commits não publica o site. Antes de disponibilizar o serviço, configure domínio, HTTPS, SMTP, credenciais de servidor, cópias de segurança e restauração. Valide os acessos com perfis separados e as regras dos prêmios antes de abrir uma campanha real.

## Demonstração local de benefícios

A base local de desenvolvimento recebeu dois vínculos de operadora para o motorista de demonstração, com carteiras de saldo inicial zero. Os parceiros e ofertas são fictícios, válidos apenas no teste até 31/12/2027. Cada oferta começou com 25 unidades gratuitas. Estes dados não são semeados em uma instalação nova.

| Ponto | Comércio de teste | Oferta | Rede |
| --- | --- | --- | --- |
| ParkShopping, Brasília | Café Aurora | Cappuccino da casa | Flash Hub Demo |
| ParkShopping, Brasília | Pão da Vila | Dupla de pães de queijo | Voltz Sul Demo |
| Iguatemi, São Paulo | Pit Stop Verde | Suco natural | Voltz Sul Demo |
| Eldorado, São Paulo | Estúdio Brilho | Lavagem externa | Flash Hub Demo |

Em Benefícios → Comércios, escolha um dos três destaques ou abra Ver todos para filtrar o catálogo completo por nome, endereço ou cidade. Em Operadoras, confira as duas ofertas por rede. O saldo exibido pertence à operadora selecionada. Os cartões usam a foto cadastrada ou uma ilustração conforme o benefício.

### Retirar dados de teste

- O administrador abre Benefícios, escolhe o ponto, exclui cada oferta sem resgates e depois o respectivo comércio. Uma oferta com vales fica inativa para preservar o histórico. Pause o parceiro se ainda houver ofertas vinculadas.
- Na gestão de Fidelidade e recompensas, o gestor pode excluir ofertas da própria operadora. Ele não pode excluir cadastros de comércios compartilhados nem gerenciar outras redes.
- Desvincular remove somente o vínculo de demonstração e a carteira de operadora vazia. Sessões, movimentações ou vales impedem a remoção. A empresa, o perfil e o programa permanecem cadastrados.
- Os testes isolados de PocketBase cobrem escopo de gestor, bloqueio entre empresas, exclusão, arquivamento e remoção de vínculos. Não apague a base para repetir o teste.

### Personalização

Em Perfil → Personalizar, o botão Usar aplica imediatamente o item adquirido e mantém a coleção aberta. A opção Em uso identifica a escolha atual de cada categoria. Novos resgates continuam exigindo confirmação. A validação visual incluiu desktop e viewport de 390 × 844, com aplicação e restauração de uma capa.

## Carteiras e extrato

Em **Motorista → Carteiras**, o cartão Flashub Rewards mostra o saldo geral fornecido pelas carteiras gerais. As carteiras de operadora permanecem independentes. O atalho de benefícios de cada rede abre sua seleção e o botão do cartão filtra o extrato. Quem ainda não participa do programa geral encontra o acesso a Programas.

O extrato usa as movimentações disponíveis no perfil. Entradas e saídas totalizam os créditos e débitos da seleção. Trocar a aba do extrato filtra as linhas e mantém esses totais. A opção de privacidade oculta os valores na tela durante a visita. O extrato não recalcula nem altera saldos e conserva as datas de validade dos lançamentos.

Execute `node --experimental-strip-types --test apps/web/tests/wallet-ledger.test.ts` com Node 24 para testar filtros, ordem, valores fracionários e seleção vazia. No Chrome, confira também a largura de 390 px, o foco do extrato, a troca de rede e a ocultação de pontos.

## Formulário de acesso

Os campos de entrada, cadastro e recuperação ficam bloqueados até que o React consiga processar o envio. O formulário declara POST para evitar que o envio nativo inclua campos na URL. O teste de login usa somente a conta de demonstração local. Nunca inclua URLs com parâmetros de autenticação em relatórios ou commits.

## Cartões de pontos e programas

Início, Carteiras e Programas compartilham o componente RewardsCard. O cartão verde-lima identifica o saldo geral. O nome do programa determina as iniciais e a cor de destaque das redes nas duas listas. A paleta é visual e pode se repetir entre redes. Use o nome como identificador.

Carteiras mantém os atalhos de extrato e benefícios da rede. A personalização fica em Perfil. Programas mostra primeiro os vínculos existentes e ordena os nomes em português. Com mais de quatro programas de operadora ativos, a busca ignora acentuação e caixa e pode ser combinada com o filtro “Só os meus”. A simulação local com 12 programas usa respostas temporárias do navegador e não altera o catálogo.
