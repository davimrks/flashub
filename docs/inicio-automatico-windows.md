# Início automático no Windows

O iniciador manual abria dois processos independentes. Depois de reiniciar o Windows, eles não tinham como voltar sem intervenção. Na máquina local não havia tarefa de inicialização do Flashub. Nos dez dias consultados não apareceu evento de falha de aplicativo do Node ou PocketBase. Isso explica a interrupção após reinicialização, mas não prova a causa de cada parada anterior.

A tarefa **Flashub Local** foi registrada pelo instalador em tools/install-flashub.ps1 para a sessão interativa do usuário atual, com privilégios limitados, inclusive na bateria. Usa o Node instalado e o caminho atual do projeto. O Agendador tenta recuperar o monitor se ele encerrar com erro. Depois de mover o projeto, revise o caminho da tarefa antes de registrar a nova localização.

O monitor tools/flashub-local.mjs inicia a API local na porta 18091 e aguarda a saúde da API antes de iniciar o site na porta 13001. Confere periodicamente a API e a página de login. Após uma queda com porta liberada, volta a iniciar o serviço. Os eventos ficam em .cache/flashub-health.log fora do Git. Não encerra processos em portas ocupadas, não recria uma base ausente e não corrige falhas de compilação.

## Verificação e limites

A tarefa foi iniciada no Agendador e os dois processos foram interrompidos de forma controlada. O monitor recuperou ambos, a API ficou saudável e a página de login respondeu HTTP 200 após a atualização de componentes. Houve um erro transitório da aplicação durante a edição. O navegador voltou a autenticar e carregar dados. O Windows não foi reiniciado para o teste. O site é local e fica disponível após entrar na conta, enquanto o computador estiver acordado.

Para manutenção, desabilite e encerre a tarefa no Agendador antes de parar os processos, evitando que sejam recriados. Para retomar, habilite e execute a tarefa. Para remover a inicialização automática, exclua apenas a tarefa Flashub Local. Não remova a pasta de dados.
