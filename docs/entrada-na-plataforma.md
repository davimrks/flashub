# Animação da entrada

A logo ao lado do acesso segue o ciclo de sempre até a pessoa tocar em **Entrar**. A partir daí ela mostra o que está acontecendo:

- **Esperando:** as partículas se juntam e o raio enche. Ele nunca chega ao fim antes da resposta.
- **Entrou:** o raio completa e a logo cobre o painel. A troca de tela não espera a animação.
- **Recusado:** o raio esvazia, a logo balança e o motivo aparece no formulário.

Vale também para o Google e para o cadastro de empresa. O botão de pausar continua, e a logo ainda responde ao **Entrar** quando está pausada. Com movimento reduzido ela fica parada. O desenho está em `components/auth/mark-loop.ts` e o estado em `login-energy.tsx`.
