# Conexões e recargas automáticas

A rede diz quem são os clientes dela, e o motorista só confirma que é um deles. Depois disso, cada recarga entra sozinha e vira pontos pelas mesmas regras da importação por arquivo.

## Como funciona

1. **Quem administra liga a rede uma vez**, em **Conexão das redes** (administração) ou **Conexão da rede** (operadora, só a própria): endereço, chave e a confirmação de que existe um acordo. O Flashub troca as chaves com a rede e pede uma recarga de teste, que não gera pontos. Só depois disso a rede vai ao ar.
2. **A rede envia a lista de clientes**: nome, e-mail, CPF, telefone e o código do cliente. O código precisa ser o mesmo que vai em cada recarga (`uid` ou `contract_id`).
3. **O motorista conecta com um toque.** O e-mail confirmado dele é procurado na lista.
4. **Se o e-mail for outro**, ele informa o CPF, e um código chega no e-mail que a rede tem. O CPF sozinho nunca basta, e a resposta é a mesma quando o CPF não está na lista.
5. **Último recurso:** posto, horário e energia de um recibo dos últimos 30 dias. Precisa existir uma única recarga assim. São 3 buscas por dia.

## O que gera pontos

| O que chega | O que acontece |
| --- | --- |
| `sessions` | Mostra a recarga ao vivo. Nunca gera ponto |
| `cdrs` | Registro final. Só ele gera ponto, uma vez |
| `cdrs` com `credit` | Cancela a recarga original e devolve os pontos |
| Dado estranho (energia impossível, data futura, outra moeda, possível repetida) | Fica em conferência até alguém aprovar ou recusar |
| Código que não está na lista | Fica guardada sem motorista, sem pontos |

A rede pode enviar cada recarga na hora. Se ela não envia, o Flashub busca a cada 5 minutos. Se envia, busca uma vez por hora para recuperar o que faltou. Rede fora do ar: novas tentativas com intervalos maiores, e "Com problema" depois de 15 minutos.

## Onde fica

- `pb_hooks/network.js`: regras, clientes e conferências. `ocpi-client.js`: o que o Flashub pede à rede. `ocpi-server.js`: o que a rede envia ao Flashub, em `/api/ocpi`. `network.pb.js`: endereços e a busca de cada minuto.
- `pb_migrations_pending/1798300000_networks.js`: tabelas novas. **Só rodam na demonstração e nos testes.** Sem elas, a tela mostra as redes em **Aguardando a rede**.
- A busca de eletropostos do mapa continua na conexão antiga (`ocpi.js`), separada desta.

## Configuração do servidor

| Variável | Para quê |
| --- | --- |
| `FLASHUB_KEYS_SECRET` | 32 caracteres. Protege as chaves das redes e embaralha o CPF. Se mudar, as redes precisam ser ligadas de novo e as listas, reenviadas |
| `FLASHUB_OCPI_URL` | Endereço público da API, em HTTPS. É o que a rede chama |
| `BUILDER_MAILER_API_URL`, `BUILDER_MAILER_API_KEY`, `BUILDER_MAILER_SENDER_ADDRESS` | Envio do código por e-mail |
| `FLASHUB_OCPI_LOCAL` | `1` só na demonstração e nos testes: aceita uma rede neste computador |

## Demonstração

`node tools/qa/demo.mjs` liga duas redes fictícias pelo mesmo caminho de uma rede real. O endereço do painel que comanda as recargas fica em `.cache/demo/acessos.txt`. Ali dá para fazer uma recarga, cancelar, enviar energia impossível, derrubar a rede e ler os e-mails de código. Tupi, Turbo Station, Isofen Mobi, YellotMob e Shell Recharge aparecem só pelo nome, como **Aguardando a rede**: nenhuma delas está ligada.

## Limites

- Uma rede real precisa de acordo assinado, chave dela e o Flashub publicado em HTTPS. Ainda não houve teste com uma rede real.
- A rede não é obrigada a enviar as recargas feitas no aplicativo dela, nem a lista de clientes. As duas coisas precisam estar no acordo.
- O acordo e o texto de autorização precisam de revisão jurídica (LGPD) antes de clientes reais.
- Durante a recarga, a rede manda só o código do eletroposto. Na primeira recarga de um eletroposto novo, a tela mostra o nome da rede, e o nome do posto aparece no registro final.
- O Flashub não inicia nem cobra recargas.

Testes: `apps/pocketbase/tests/networks.test.mjs`, `apps/web/tests/network-format.test.ts` e o cenário `NET01` de `tools/qa/scenarios.mjs`.
