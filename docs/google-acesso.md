# Acesso com Google no Flashub

O login e o cadastro do motorista perguntam ao Supabase se o Google está ligado. Quando o Google está desativado ou indisponível, o botão explica o motivo e o acesso por e-mail continua disponível.

## Ativação por ambiente

1. No [Google Cloud](https://developers.google.com/identity/protocols/oauth2/web-server), configure a tela de consentimento e um cliente OAuth de aplicação web. Em teste, inclua as contas autorizadas.
2. No cliente, em *Authorized redirect URIs*, registre o endereço que o painel do Supabase mostra em Authentication, Providers, Google. Ele tem a forma `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
3. Nesse mesmo lugar do painel, ligue o Google e cole o ID e o segredo do cliente. Em Authentication, URL Configuration, inclua o endereço do site em *Redirect URLs*, por exemplo `http://127.0.0.1:13001/**`.
4. Mantenha o acesso por e-mail ativado. Verifique se o botão Google fica disponível ao abrir novamente a página.

## Regras e validação

- Uma conta nova pelo Google começa como motorista com perfil privado. O Google fornece o e-mail. A pessoa revisa o nome e a foto, pode informar telefone e escolher o carro. Se a foto não vier do provedor, o formulário solicita o envio.
- Uma conta existente mantém o perfil de acesso. O cadastro de empresa segue o fluxo separado de aprovação pela administração.
- Teste uma conta nova, outra existente e a desistência no meio do caminho. Confira o destino de cada perfil, a foto salva, a seleção de veículo e a recuperação por e-mail. Verifique a volta ao site também em navegador móvel.
- O cenário U06 verifica o provedor desativado. O U09 usa um provedor simulado em uma base descartável, sem acessar o Google. Ele cobre cadastro sem foto importada, envio da foto, saída, novo login e unicidade da conta. A entrada real com o Google foi feita em 26/12/2026, na instalação local, com uma conta que já existia. Falta testar uma conta nova. A validação de consentimento depende da configuração externa de cada ambiente. Nunca inclua segredos, dados pessoais, capturas da conta ou arquivos da base no Git.
