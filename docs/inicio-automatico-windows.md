# Flashub Local no Windows

## Diagnóstico

O iniciador manual abria processos independentes. A primeira tarefa automática dependia de login e registrou duas vezes o resultado 3221225786 (0xC000013A), compatível com interrupção do console. O código não identifica quem ou o que interrompeu o processo. O monitor estava parado e não havia um próximo horário agendado. Encerrar o monitor deixava o site e a API sem recuperação.

## Instalação

Ligue o Supabase e configure o ambiente conforme o [README](../README.md). Em PowerShell como administrador, dentro do projeto, execute:

```powershell
.\tools\install-flashub.ps1
```

Use a mesma conta que tem acesso aos arquivos do projeto. Se a elevação usar outra identidade, informe a conta de destino em `-Account 'COMPUTADOR\usuario'`. O registro exige elevação, a execução usa permissões limitadas. O modo S4U não armazena senha. Mantenha o projeto e as dependências em disco local, acessíveis à conta da tarefa. Se a política da máquina não permitir S4U, a alternativa `-InteractiveOnly` exige entrada na conta.

A tarefa **Flashub Local** dispara na inicialização do Windows, na entrada da conta e a cada minuto. O Agendador ignora disparos quando a instância já está em execução. A repetição independente recupera o próprio monitor se ele parar. O monitor consulta o login na porta 13001 a cada 20 segundos em operação normal. Reinicia processos ausentes se a porta estiver livre. Não encerra um serviço desconhecido em porta ocupada, não abre sem o arquivo `apps/web/.env` e não corrige erros de compilação. Os eventos locais ficam em `.cache/flashub-health.log`.

## Verificação

```powershell
Get-ScheduledTask -TaskName 'Flashub Local' | Select-Object State, Triggers
Get-ScheduledTaskInfo -TaskName 'Flashub Local'
Get-Content .cache/flashub-health.log -Tail 12
Invoke-RestMethod http://127.0.0.1:13001/api/health
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:13001/login).StatusCode
```

Na implantação local, a tarefa interativa foi parada e o disparo periódico a recuperou. O registro final foi confirmado em S4U com três gatilhos e nível limitado. Durante a troca um processo interativo antigo sobreviveu ao novo registro e competiu pela porta web. Ele foi encerrado e o instalador passou a parar a tarefa anterior antes de substituí-la. Após a recuperação, API e site responderam em sessão 0 com o mesmo processo pai. Em 26/12/2026 a tarefa passou a abrir a versão com Supabase e voltou sozinha depois de o processo do site ser encerrado. O teste não incluiu reiniciar fisicamente a máquina.

## Trocar de pasta ou de versão

O instalador recusa uma tarefa **Flashub Local** que aponte para outra pasta. Antes de instalar a nova, desabilite e exclua a tarefa antiga e encerre os processos dela. Se mudar o `.env`, encerre o processo da porta 13001: o monitor abre outro, já com as chaves novas.

## Manutenção

Para manutenção, desabilite e encerre a tarefa no Agendador antes de encerrar os serviços. Confirme os processos pelas portas e pelos caminhos. Os dados ficam no Supabase. O plano gratuito não faz backup automático e pausa um projeto sem uso: agende a [cópia de segurança](supabase.md#cópia-de-segurança). Para retomar, habilite e execute a tarefa. Para retirar o início automático, exclua a tarefa e preserve os dados. Se mover o projeto, remova o registro antigo e instale novamente. A aplicação depende de o PC estar acordado e dos arquivos e portas estarem disponíveis. O acesso é local.
