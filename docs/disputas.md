# Disputas com prêmio

Uma disputa tem início, fim, categoria (elétricos ou híbridos) e prêmio por colocação. Só participa quem entra. O ranking livre continua separado e sem prêmio.

| | Flashub | Operadora |
| --- | --- | --- |
| Onde cria | Gestão, em **Disputas** | Painel da rede, em **Disputas** |
| Recargas que contam | Todas as redes | Só as da própria rede |
| Quem pode entrar | Motorista com carro da categoria | Quem também participa da rede |
| Quem paga | Flashub | Operadora |

## Regras

- Contam as recargas confirmadas depois da entrada, feitas com carro da categoria. Uma recarga antiga importada depois fica com o carro que a pessoa tinha naquele momento.
- As regras só mudam antes do começo. Mudar uma disputa já publicada avisa quem entrou.
- A duração pode ser mensal, bimestral, trimestral, semestral, anual ou por datas. Ao terminar, a mesma disputa pode começar de novo, e quem quiser participar entra outra vez.
- O prêmio pode ser dinheiro, saldo de recarga ou pontos, com quantas colocações forem necessárias. O Flashub não movimenta dinheiro nem saldo: quem criou entrega e marca como pago. Pontos entram na carteira quando são marcados.
- Quem criou confere o resultado e confirma. Nesse momento a tabela inteira é guardada e não muda mais. Em empate, quem criou define o valor de cada pessoa.
- A gestão vê as disputas de todas as redes e pode pausar uma delas, com motivo. Pausada, ela não recebe novas entradas.
- Quem não quer aparecer fica como participante anônimo. Só quem criou a disputa vê o nome e o e-mail dos vencedores.

Antes de publicar prêmio em dinheiro, confirme com um advogado se é preciso autorização (Lei 5.768/1971 e Decreto 70.951/1972).

## Onde está

- Servidor: `apps/api/rules/contests.js`.
- Telas: `components/driver/contests.tsx` e `components/contests`. As frases e os filtros ficam em `lib/contests.ts`.
- Testes: `apps/api/tests/contests.test.mjs`, `apps/web/tests/contests.test.ts` e os cenários I11, DSP01 e DSP02.
