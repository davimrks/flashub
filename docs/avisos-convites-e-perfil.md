# Avisos, convites, conquistas e perfil

A garagem fica sempre por perto. O eletroposto abre **Conexões**, a TV abre **Indicações**, o carro abre **Meu perfil**, a estante abre **Conquistas**, o balcão abre a **Loja** e a bancada de ferramentas abre **Personalizar**. O cartão no topo, com o nível, também abre **Meu perfil**. No celular a garagem tem três paradas: esquerda, carro e direita. Troca-se arrastando para o lado ou pelos pontos. Ao tocar, a câmera chega perto e a garagem vira o topo da tela. A miniatura na barra volta para a garagem inteira. No celular, puxar o topo para baixo faz o mesmo. Cada área tem endereço próprio, como `?aba=perfil&area=conexoes` ou `?aba=perfil&garagem=loja`, e o botão voltar do navegador funciona. Sem 3D, aparece a foto `public/garagem.webp`, tirada da própria cena com a vaga vazia. Quem mudar a cena precisa refazer essa foto.

## Convites

- Cada pessoa tem um link e um QR. O amigo cria a conta pelo link e ninguém digita código. Os códigos antigos das redes continuam valendo.
- Vale a primeira recarga confirmada em até 30 dias, em qualquer rede com pontos de indicação. Quem paga é a rede dessa recarga, o mesmo valor para os dois.
- Se quem convidou ainda não tem carteira naquela rede, ela é aberta na hora.
- Um convite por amigo. Não vale para si, para conta com mais de um dia ou para quem já recarregou.
- Se a recarga é cancelada, os pontos dos dois voltam e o convite espera de novo até o fim do prazo.
- Um vê do outro só o primeiro nome. A mensagem de lembrete é enviada pela própria pessoa.

## Avisos

O sino abre `?aba=avisos`. Cada aviso guarda um tipo e o identificador do item, nunca um endereço livre. O botão leva ao item, que chega aceso. Se ele não existe mais, a tela abre a seção e explica. Abrir o destino marca como visto. Dá para marcar um, marcar todos, desfazer e voltar a não visto. Recargas do mesmo dia viram um aviso só, e a lista mostra 20 por vez.

Há quatro saídas para a tela de onde a pessoa veio: o botão preso no topo, que diz o destino, como **Voltar ao Mapa**; o sino, que vira um X; a tecla Esc; e o botão no fim da lista. A volta usa o histórico do navegador e mantém a posição da página. Quem abre os avisos pelo endereço volta para o Início. **Marcar todos** só aparece quando há aviso novo.

Avisos antigos recebem o tipo pelo título só quando ele é certo. Os outros ficam como **Geral**, sem botão.

## Conquistas

Metas, XP e pontos não mudaram. O topo mostra o brasão mais perto de sair. O desbloqueio aparece em qualquer tela do motorista, uma vez por conquista, e espera a pessoa terminar de preencher um campo. Com várias ao mesmo tempo, mostra a maior e conta as outras. Tocar em um brasão conquistado permite rever.

## Meu perfil

O botão **Conta**, no alto de qualquer tela, leva a Meus dados, Dúvidas, Privacidade, Termos de uso e Sair. As telas de entrada e de cadastro têm os mesmos três links de ajuda.

A tela começa pelo nível, explicado em `categorias-e-experiencia.md`. Cada dado abre e salva sozinho, com **Desfazer**. Um erro mantém o que foi escrito. **Como os outros veem você** muda na hora com a opção de aparecer nos rankings. **Excluir conta** leva aos contatos em Dúvidas, porque o pedido ainda é feito por lá.

## Como ligar

A migração está em `apps/pocketbase/pb_migrations_pending/1798400000_profile.js`. A demonstração e os testes já a usam. Ela cria `invites`, acrescenta `kind`, `target` e `seen` aos avisos e `seen` às conquistas. A volta remove só isso.

Para ligar em um servidor, faça uma cópia do banco, mova o arquivo para `pb_migrations` e reinicie o PocketBase. Antes disso as telas abrem normalmente: os convites usam o código da rede e os avisos aparecem pelo título.

## Onde está

- Servidor: `pb_hooks/invites.js` e as ações `invite_status`, `invite_join`, `notices_mark` e `achievement_seen` em `ev-lib.js`.
- Telas: `components/driver/profile.tsx`, `profile-level.tsx`, `account-menu.tsx`, `referrals.tsx`, `achievements.tsx`, `unlock.tsx`, `profile-data.tsx` e `notices.tsx`. A câmera fica em `garage-scene.ts`.
- Testes: `apps/pocketbase/tests/profile.test.mjs`, `apps/web/tests/profile-space.test.ts` e os cenários IND01, INI01, PRF01, PRF02 e CTA01.
