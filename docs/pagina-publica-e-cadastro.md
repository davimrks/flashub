# Página pública, tela de entrada e cadastro móvel

A página pública apresenta o mapa, a atividade, os pontos e os benefícios. Os painéis Mapa, Pontos e Benefícios têm dados ilustrativos e controles interativos. Os atalhos autenticados abrem a seção correspondente do motorista. Quando é preciso entrar, o formulário conserva o destino nas três rotas permitidas. O acesso de operadoras continua disponível pelo cadastro da empresa.

A foto da abertura foi gerada para este projeto e exportada em WebP. A tela de entrada usa o raio original do Flashub em um painel com brilho e reflexo. O mouse orienta a luz e o toque alterna a intensidade. Com movimento reduzido, os ciclos de animação ficam estáticos. O formulário conserva seus campos e operações de conta.

## Verificação da interface

O Chrome foi testado em larguras de 320, 390, 768 e 1440 px sem rolagem horizontal. Foram conferidos o clique nos pinos, o detalhe do ponto, a troca de carteiras de demonstração e o painel de benefícios. O painel de entrada foi conferido com mouse, toque simulado e movimento reduzido. A ilustração da abertura usa 139 KB.

## Cadastro de motorista

O teste de ponta a ponta usou Chrome com viewport de 390 px e suporte a toque em uma instância isolada do PocketBase e do site. Foram criadas duas contas pelo formulário, uma com Dolphin Mini e outra sem veículo. As contas de teste foram marcadas como verificadas e receberam 100 pontos cada pela administração da base isolada. A entrega de e-mail ficou fora do teste.

- Cadastro com carro e cor persistidos. O motorista abriu a oferta e resgatou por 20 pontos.
- Cadastro sem carro. O servidor recusou a confirmação, o saldo ficou em 100 pontos, o estoque não caiu e nenhum código foi emitido.
- Depois de cadastrar um Dolphin na Garagem, a segunda conta resgatou a mesma oferta por 20 pontos. Cada conta terminou com 80 pontos e um código válido na base temporária. O estoque do benefício de teste chegou a zero após os dois resgates.

A base de uso diário ficou fora dessa simulação. Os próprios serviços temporários foram encerrados ao final do roteiro.
