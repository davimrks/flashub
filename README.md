# Flashub

Plataforma de eletromobilidade para motoristas, operadoras e administração. Reúne o mapa de recarga, carteiras, programas, ranking, benefícios de comércios locais e uma garagem 3D personalizável.

## Executar no Windows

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
