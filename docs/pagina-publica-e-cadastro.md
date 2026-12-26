# Página pública, tela de entrada e cadastro móvel

A página pública apresenta o mapa, a atividade, os pontos e os benefícios. Os painéis Mapa, Pontos e Benefícios têm dados ilustrativos e controles interativos. Os atalhos autenticados abrem a seção correspondente do motorista. Quando é preciso entrar, o formulário conserva o destino nas três rotas permitidas. O acesso de operadoras continua disponível pelo cadastro da empresa.

A foto da abertura foi gerada para este projeto e exportada em WebP. A tela de entrada usa a logo do Flashub, que mostra se o acesso está em espera, entrou ou foi recusado. O comportamento está em [entrada-na-plataforma.md](entrada-na-plataforma.md). O formulário conserva seus campos e operações de conta.

## Uma recarga pela cidade

A página acompanha a mesma recarga do começo ao fim. Segurar o raio da abertura aumenta os kWh, e os botões − e + ajustam de um em um. O valor escolhido segue pelas etapas seguintes. Ao rolar, a câmera passa por uma maquete de cidade:

- **Mapa** mostra a cidade à noite, com seis eletropostos: Alameda, Hospital, Shopping, Praia, Mercado e Parque. Cada um tem um raio aceso com o mesmo traçado da logo (`bolt-path.ts`). A cor do raio indica a rede: violeta para a Rede Violeta (Alameda, Hospital e Mercado) e verde para a outra (Shopping, Praia e Parque). As duas ficam misturadas pela cidade. Tocar em um raio abre nome, rede e potência. A história segue por Alameda.
- A cidade tem quatro colunas de três quadras. A última é só da praia: farol, surfe, sorveteria, eletroposto na orla, quiosque, restaurante e píer com barcos. A quadra ao lado da Alameda é o cinema.
- **Recarga** mostra a estação, com uma coluna de pontos por programa. Uma chave por programa mostra que só pontua quem participa.
- **Comprovante** se divide em dois papéis, um para cada carteira. **Como funciona** explica em três passos.
- **Cartão da rede** mostra a cidade inteira de dia e liga os eletropostos da mesma operadora. Tocar em um carimbo acende o lugar da recarga. O prêmio escolhido aparece no último carimbo.
- **Café** levanta o telhado e mostra o balcão. Cada opção traz o desconto por pontos e o prêmio do cartão da loja.
- **Cartão da loja** soma visitas com consumo confirmado no balcão. A loja escolhe o número de visitas, de 5 a 12.
- **Códigos** reúne um benefício da rede e dois da loja. O código só aparece depois de **Resgatar** e vale uma vez.

O cartão fidelidade existe no sistema e está descrito em [cartao-fidelidade.md](cartao-fidelidade.md).

Depois da cidade, a área do motorista reúne sete assuntos em abas: Minhas recargas, Mapa, Programas, Benefícios, Garagem, Conquistas e Ranking. As contas usam o mesmo exemplo da recarga. Em seguida vêm a parte das operadoras, as dúvidas e o cadastro. Cidade, estações, lojas, motoristas e valores são fictícios, e a página informa isso.

A cena está em `home/city/scene.ts` e `model.ts`, os textos e controles em `city-story.tsx` e as abas em `home/driver`. Tudo é gerado em código com Three.js, sem os modelos de veículos listados em `tools/VEICULOS.md`. As imagens de `public/cidade` foram geradas da própria maquete. A luz do dia e da noite fica em `light.ts`. Só a chegada é noturna. As outras cenas são de dia.

Sem WebGL, a página mostra as mesmas etapas com imagens e mantém os controles. A cena e as transições respeitam a preferência por movimento reduzido.

Conferido no Chrome em 1440×900 e 390×844, com celular emulado. Não houve medição de desempenho em aparelho físico nem teste em Safari.

## Dúvidas, privacidade e termos

`/duvidas` reúne 76 perguntas em dez assuntos. Cada assunto é um lugar da cidade, e a imagem lateral acompanha a leitura. Cada pergunta tem endereço próprio (`/duvidas#perdi-codigo`), que abre a resposta. A busca roda no navegador e entende acento, plural e palavras do dia a dia. A página inicial mostra seis perguntas e leva o texto da busca para a página completa.

- **Perguntas e respostas:** `src/data/faq.ts`. A busca fica em `src/lib/faq-search.ts` e os exemplos interativos em `components/help/demos.tsx`.
- **E-mail e WhatsApp:** `src/data/contact.ts`. Os dois são modelos. Enquanto forem, os botões avisam que o contato ainda não recebe mensagens. Ao trocar pelos verdadeiros, passam a abrir a conversa.
- **Privacidade e termos:** `src/content/*.md`. O que está entre colchetes precisa ser preenchido: razão social, CNPJ, endereço, encarregado e data. Até lá, `/privacidade` e `/termos` pedem para ficar fora dos buscadores e do `sitemap.xml`. Os textos precisam de revisão jurídica antes da publicação.
- **Entradas:** rodapé, entrada e cadastros, aviso de cookies, menu **Conta** do motorista, menu da operadora e balcão da loja.

## Verificação da interface

O Chrome foi testado em larguras de 320, 390, 768 e 1440 px sem rolagem horizontal. Foram conferidos o clique nos pinos, o detalhe do ponto, a troca de carteiras de demonstração e o painel de benefícios. O painel de entrada foi conferido com mouse, toque simulado e movimento reduzido. A ilustração da abertura usa 139 KB.

## Cadastro de motorista

O teste de ponta a ponta usou Chrome com viewport de 390 px e suporte a toque em uma instância isolada do banco da época e do site. Foram criadas duas contas pelo formulário, uma com Dolphin Mini e outra sem veículo. As contas de teste foram marcadas como verificadas e receberam 100 pontos cada pela administração da base isolada. A entrega de e-mail ficou fora do teste.

- Cadastro com carro e cor persistidos. O motorista abriu a oferta e resgatou por 20 pontos.
- Cadastro sem carro. O servidor recusou a confirmação, o saldo ficou em 100 pontos, o estoque não caiu e nenhum código foi emitido.
- Depois de cadastrar um Dolphin na Garagem, a segunda conta resgatou a mesma oferta por 20 pontos. Cada conta terminou com 80 pontos e um código válido na base temporária. O estoque do benefício de teste chegou a zero após os dois resgates.

A base de uso diário ficou fora dessa simulação. Os próprios serviços temporários foram encerrados ao final do roteiro.
