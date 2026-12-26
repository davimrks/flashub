# Cartão fidelidade

Cada carimbo é uma recarga confirmada na rede ou um consumo confirmado na loja. Com o cartão completo, a pessoa resgata o prêmio e recebe um código que vale uma vez.

| | Cartão da rede | Cartão da loja |
| --- | --- | --- |
| Quem configura | Operadora, em **Fidelidade** | Responsável da loja, no balcão |
| Carimbo | Automático, quando a recarga é confirmada | O caixa lê o código do cliente e confirma o consumo |
| Limite | Um por recarga | Um por dia na mesma loja |
| Prêmio | Recarga grátis, desconto, saldo ou pontos extras | Um produto da loja |
| Quem valida o código | Operadora | Caixa da loja |

## Regras

- O cartão tem de 5 a 12 carimbos. Só conta o que acontece depois da publicação.
- O cartão da rede exige participação no programa daquela operadora.
- Uma recarga cancelada perde o carimbo. O carimbo de um prêmio já usado fica no histórico.
- Quem já começou um cartão termina com a regra antiga. A mudança vale para o próximo.
- O prêmio fica guardado pelo prazo definido, de 30 dias por padrão.
- Pontos extras entram direto na carteira da operadora. Os outros prêmios da rede geram um código.
- O Flashub não inicia recarga nem faz cobrança. A operadora confere o código e aplica o prêmio no próprio sistema.
- O código do cliente tem seis números e muda a cada cinco minutos.

No Início, os cartões da rede e do comércio ficam em uma pilha, do mais perto do prêmio ao mais longe, até cinco. O cartão tem tamanho fixo, com um check em cada carimbo e um presente no último. **Ver cartão** leva ao mesmo cartão em Programas, que chega aceso. As setas e o gesto lateral trocam o cartão. Em Programas, os cartões das lojas aparecem em **Comércio**, e cada cartão diz onde e quando veio o último carimbo.

A gestão define quem é o responsável por cada loja. Os demais atendentes carimbam e validam, mas não mudam a regra do cartão.

## Onde está

- Servidor: `pb_hooks/loyalty.js`, com as tabelas `loyalty_cards`, `loyalty_holders` e `loyalty_stamps`, criadas em `1798100000_loyalty_cards.js`.
- Telas: `components/loyalty`, `workspace/loyalty.tsx` e `components/driver/loyalty-prizes.tsx`.
- Testes: `apps/pocketbase/tests/loyalty.test.mjs`, `apps/web/tests/loyalty.test.ts` e os cenários FID01, FID02 e INI01. A pilha do Início está em `components/driver/home-loyalty.tsx`.

Um servidor sem essas tabelas continua funcionando. O cartão não aparece para o motorista, e a operadora e a loja veem que o recurso ainda não está ligado.

## Demonstração

`node tools/qa/demo.mjs` sobe uma base separada com acessos de teste, 15 participantes fictícios no ranking e disputas em todas as situações, em `http://127.0.0.1:13010`. Os acessos ficam em `.cache/demo/acessos.txt`, fora do Git. Use `--reset` para começar de novo. É preciso gerar o site antes, com `npm run build`.
