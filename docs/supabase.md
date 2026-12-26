# Supabase no Flashub

Todo o banco do Flashub fica no [Supabase](https://supabase.com): tabelas, contas, arquivos e avisos ao vivo. As regras (pontos, resgates, disputas, redes) rodam no servidor do Flashub, em [`apps/api`](../apps/api).

| Parte | Onde fica |
| --- | --- |
| Tabelas e quem lê o quê | Postgres do Supabase, criado por [`supabase/migrations`](../supabase/migrations) |
| Entrada, senha e Google | Supabase Auth |
| Fotos, logos, modelos 3D e imagens do assistente | Supabase Storage |
| Saldo e recarga que mudam na tela sem atualizar | Supabase Realtime |
| Regras e tudo o que grava | `apps/api`, no mesmo processo do site |

O navegador só lê. Cada pessoa recebe as próprias linhas, e as colunas internas não saem do servidor. Toda gravação passa pelo servidor.

## Ligar um projeto

1. No painel do Supabase, crie um projeto **vazio** na região **South America (São Paulo)**. Você escolhe a senha do banco: guarde em um gerenciador de senhas.
2. Copie `apps/web/.env.example` para `apps/web/.env` e preencha. Este arquivo fica só no computador.

| Variável | Onde achar no painel |
| --- | --- |
| `SUPABASE_URL` | Project Settings, Data API |
| `SUPABASE_PUBLISHABLE_KEY` | Project Settings, API Keys. Começa com `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | Project Settings, API Keys. Começa com `sb_secret_`. Abre tudo: nunca vai para o navegador nem para o GitHub |
| `SUPABASE_DB_URL` | Botão **Connect**, opção **Session pooler**. Troque `[YOUR-PASSWORD]` pela senha do banco. Se ela tiver símbolos como `@`, `#` ou `/`, use a forma codificada (`%40`, `%23`, `%2F`) |

3. Crie as tabelas. O comando recusa um projeto que já tenha outras coisas.

```powershell
npm run db
```

4. Abra o Flashub, crie a sua conta e passe para a gestão:

```powershell
npm run db:admin -- voce@exemplo.com
```

## Ajustes no painel

- **Authentication, URL Configuration:** em *Redirect URLs*, inclua `http://127.0.0.1:13001/**` e o endereço público do site, no mesmo formato. Sem isso, a volta do Google é recusada.
- **Authentication, Providers, Email:** deixe *Confirm email* ligado.
- **Google:** veja [google-acesso.md](google-acesso.md).

Os e-mails de confirmação, de senha e do código das redes são enviados pelo Flashub, não pelo Supabase. Veja a próxima parte.

## E-mails

O envio usa o [Resend](https://resend.com). O plano gratuito tem 3.000 e-mails por mês e 100 por dia (consultado em 26/12/2026).

1. Crie a conta e uma chave em *API Keys*, com permissão só de envio (*Sending access*). Preencha `RESEND_API_KEY`.
2. **Sem domínio próprio**, os e-mails só chegam para o endereço do dono da conta do Resend. Serve para testar.
3. **Com domínio**, adicione-o em *Domains*, escolha a região São Paulo, crie os registros DNS que o Resend mostrar e preencha `FLASHUB_MAIL_FROM` com um e-mail desse domínio.

Sem a chave, a pessoa entra, mas a confirmação e a troca de senha não chegam. Enquanto `FLASHUB_APP_URL` for `127.0.0.1`, os links dos e-mails só abrem no próprio computador. As variáveis antigas `BUILDER_MAILER_*` só valem quando não há chave do Resend.

## Variáveis opcionais

| Variável | Para quê |
| --- | --- |
| `FLASHUB_APP_URL` | Endereço do site nos links dos e-mails. Obrigatória fora do computador |
| `SUPABASE_DB_CA` | Certificado do banco, baixado em Database Settings. Com ele o servidor confere a identidade do banco. Use em produção |
| `SUPABASE_DB_CONNECTIONS` | Conexões abertas ao banco. O padrão é 8 |
| `FLASHUB_RULES_THREADS` | Regras que rodam ao mesmo tempo. O padrão é 4 |
| `FLASHUB_BACKUP_DIR` | Pasta das cópias de segurança |
| `FLASHUB_JOBS` | `off` desliga as tarefas automáticas. Com mais de um servidor, deixe ligado em um só |

## Trazer uma instalação antiga

A cópia leva contas com a mesma senha, todas as tabelas e os arquivos. O banco antigo é só lido. A cópia só entra em um Supabase sem ninguém e confere a quantidade de linhas de cada tabela.

```powershell
npm run db:copy -- "C:\caminho\pb_data"
```

O comando acima só mostra quanto iria. Para copiar, acrescente `--copiar`. Quem estava com a sessão aberta entra de novo. Pare o site antigo antes, para nenhuma recarga ficar de fora.

## Cópia de segurança

`npm run db:backup` guarda tabelas, contas com senha protegida e arquivos em `../copias-flashub`, ou na pasta de `FLASHUB_BACKUP_DIR`. O banco é só lido. Ficam os últimos 30 dias com cópia. A pasta tem dados pessoais: nunca vai para o GitHub.

Para agendar no Windows, uma vez, sem precisar de administrador:

```powershell
.\tools\backup-flashub.ps1 -Install
```

A tarefa **Flashub Copia** roda às 13h, com a sua conta aberta no Windows. Se o computador estava desligado, ela roda depois. Sem internet, tenta mais duas vezes, com cinco minutos entre elas, e então mostra um aviso na tela. O histórico fica em `copias.log`, na pasta das cópias.

Se o banco aparecer com menos da metade das linhas da cópia anterior, nenhuma cópia antiga é apagada. As cópias ficam neste computador: guarde uma também em outro lugar seguro.

Para ver o que há em uma cópia, sem alterar nada:

```powershell
npm run db:restore -- "C:\caminho\flashub-AAAA-MM-DD-HHMMSS.json.gz"
```

Para recuperar, crie um projeto vazio, preencha o `.env` com as chaves dele, rode `npm run db` e repita o comando acima com `--recuperar`. Ele recusa um projeto que já tenha pessoas e compara cada tabela com a cópia antes de confirmar. Quem estava com a sessão aberta entra de novo, e o Google se liga outra vez pelo e-mail no primeiro acesso. Use a mesma `FLASHUB_KEYS_SECRET` de antes, que não vai na cópia: guarde-a em um gerenciador de senhas.

## Mudar uma tabela

Crie um arquivo novo em `supabase/migrations`, com data no nome. Nunca altere um que já foi aplicado. Toda tabela nova precisa de `enable row level security`, das colunas liberadas uma a uma e de uma regra de leitura. Depois rode `npm run db:tables`, os testes e `npm run db`.

## Testes sem internet

Os testes e a demonstração não usam o projeto real. [`tools/supabase/stand-in.mjs`](../tools/supabase/stand-in.mjs) abre neste computador um Postgres de verdade com as mesmas migrações e responde como o Supabase. O serviço de contas, os arquivos e os avisos ao vivo são imitados. O Google e o envio de e-mails precisam ser conferidos no projeto real.

## Teste no projeto real

Com o projeto ainda sem ninguém e o site aberto, este teste cria contas fictícias, confere cadastro, senha antiga, troca de senha, leitura de cada pessoa, resgates ao mesmo tempo, avisos ao vivo e arquivos. No final apaga tudo o que criou. Ele se recusa a rodar em um projeto que já tenha contas.

```powershell
node --env-file=apps/web/.env tools/supabase/real.test.mjs
```
