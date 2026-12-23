# Acesso com Google no Flashub

O login e o cadastro do motorista consultam os provedores da coleção `users` do PocketBase. Quando o Google está desativado ou indisponível, o botão explica o motivo e o acesso por e-mail continua disponível.

## Ativação por ambiente

1. No [Google Cloud](https://developers.google.com/identity/protocols/oauth2/web-server), configure a tela de consentimento e um cliente OAuth de aplicação web. Em teste, inclua as contas autorizadas.
2. Autorize a origem usada pelo navegador. Para desenvolvimento local com o proxy do Flashub, registre a URI de redirecionamento exata `http://localhost:13001/hcgi/platform/api/oauth2-redirect`. Em produção substitua a origem pelo endereço HTTPS do site. O prefixo deve corresponder ao cliente PocketBase e o proxy deve encaminhar as conexões em tempo real.
3. No painel do [PocketBase](https://pocketbase.io/docs/authentication/), abra a configuração de autenticação da coleção `users`, habilite OAuth2 e configure o provedor Google com o ID e o segredo do cliente. Mantenha o segredo apenas no servidor. Configure os mapeamentos de nome para `name` e de foto para `avatar` se desejar importar esses campos.
4. Mantenha o acesso por e-mail ativado. Verifique se o botão Google fica disponível ao abrir novamente a página.

## Regras e validação

- Uma conta nova pelo Google começa como motorista com perfil privado. O Google fornece o e-mail. A pessoa revisa o nome e a foto, pode informar telefone e escolher o carro. Se a foto não vier do provedor, o formulário solicita o envio.
- Uma conta existente mantém o perfil de acesso. O cadastro de empresa segue o fluxo separado de aprovação pela administração.
- Teste uma conta nova, outra existente e o cancelamento da janela. Confira o destino de cada perfil, a foto salva, a seleção de veículo e a recuperação por e-mail. Verifique a volta ao site também em navegador móvel.
- O cenário U06 verifica o provedor desativado. O U09 usa um provedor local simulado e o PocketBase real em uma base descartável, sem acessar o Google. Ele cobre cadastro sem foto importada, envio da foto, saída, novo login e unicidade da conta. A validação de consentimento real depende da configuração externa de cada ambiente. Nunca inclua segredos, dados pessoais, capturas da conta ou arquivos da base no Git.
