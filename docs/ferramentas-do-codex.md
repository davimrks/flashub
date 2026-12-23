# Ferramentas do Codex

As instalações são do ambiente de desenvolvimento. O Flashub pode ser compilado e executado com as dependências do repositório.

| Ferramenta | Instalação local | Verificação |
| --- | --- | --- |
| [Headroom](https://github.com/headroomlabs-ai/headroom) | Skill oficial e CLI Python em ambiente isolado | `headroom --help` |
| [Graphify](https://github.com/Graphify-Labs/graphify) | Skill oficial para Codex e pacote `graphifyy` | `graphify --help` |
| [RTK](https://github.com/rtk-ai/rtk) | Precompilado Windows 1.4.0 verificado com SHA-256 e skill local que aponta para o executável | `rtk --version` |
| [Context Mode](https://github.com/mksglu/context-mode) | CLI 2.2.24, servidor MCP local e skills de diagnóstico, estatísticas e atualização | Servidor cadastrado no Codex e inicialização MCP respondida |
| [Vibe Coding Toolkit](https://github.com/soumatheusgomes/vibe-coding-toolkit) | Repositório baixado com uma skill local para consultar o playbook | Presença de `SKILL.md` e do playbook |
| [Emil Kowalski](https://github.com/emilkowalski/skills) | Skills `emil-design-eng` e `choreograph` | Aplicadas ao desenho da página pública e às interações de Programas |

O servidor Context Mode foi registrado como MCP sem alterar os hooks existentes. O Headroom foi instalado para uso local, sem redirecionamento de tráfego do Codex. O RTK está acessível pela skill, com caminho para o binário oficial. Abra uma nova sessão do Codex para carregar o catálogo e o MCP atualizados.
