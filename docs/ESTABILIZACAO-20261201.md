# Estabilização após auditoria — 01/12/2026

## Estado da revisão

A entrega anterior foi publicada pelo [PR #6](https://github.com/charlesaquinoo-hub/assistente-de-estudos/pull/6) e incorporada à `main` no commit [`4be6fd416e3d5e93f0f15ccea564331004de8b16`](https://github.com/charlesaquinoo-hub/assistente-de-estudos/commit/4be6fd416e3d5e93f0f15ccea564331004de8b16), árvore `3af501535f13a9dff53765a4c88c2081c098d05e`.

A estabilização parte dessa publicação e está registrada no [PR #7](https://github.com/charlesaquinoo-hub/assistente-de-estudos/pull/7), a partir da branch `ajustes/estabilizacao-auditoria-20261201`. Este documento descreve os contratos da rodada, as funções principais afetadas e o que a validação pode demonstrar. O estado da integração e os resultados de CI estão nos checks do PR; cada execução identifica o commit testado.

As alterações foram divididas entre dados/sincronização, importação/IA e estudo/interface. A integração confere os pontos de contato, principalmente a substituição durável do histórico na importação e na restauração. O [mapa de impacto da estabilização](MAPA-ESTABILIZACAO-20261201.md) registra essas dependências.

## Contratos preservados

- **Criar objetivo** conserva o objetivo anterior. **Atualizar** exige o mesmo objetivo, com conferência explícita.
- Cartões, revisões FSRS, presenças diárias, questões, notas e prática complementar conservam seus vínculos. A cobertura do edital continua distinta do acervo e das atividades complementares.
- A navegação móvel permanece **Painel → Hoje → Flashcards → Praticar → Mais**. Busca de assuntos, plano manual, tutoria sob demanda e comemorações opcionais permanecem disponíveis.
- O Gemini continua interpretando o texto extraído do edital, inclusive quando a divisão local de disciplinas falha. Um PDF sem texto extraível exige OCR ou outra fonte de texto; esta rodada não implementa visão direta das páginas pelo Gemini.
- A retenção automática trata de cópias locais. Revisões remotas imutáveis do Drive necessárias à conciliação não são apagadas.
- As fixtures de 4.415 cartões são **sintéticas**: 4.407 registros Anki e 8 pessoais. Nenhum teste dessa rodada comprova acesso, recuperação ou conferência dos 4.415 cartões reais do usuário.

## Mapa A01–A12

| Achado | Funções e chamada principal | Decisão da estabilização | Verificação necessária |
| --- | --- | --- | --- |
| **A01 — Identidade da conexão** | `driveConnect` → `driveSync` → `driveFiles` / `readRevision` / `writeRevision` → `driveRequest`; `assertDriveConnection` | Capturar a conexão por operação, revalidá-la após esperas e descartar callbacks antigos do login. Uma operação iniciada numa conexão não deve continuar silenciosamente em outra. | Troca antes/depois de rede e worker; resposta de login atrasada; ausência de envio à conexão substituta. |
| **A02 — Contingência local** | `initStorage` → `dbRead`; `preserveLegacyStudy`; `scheduleSave` → `dbWrite` | Tornar explícito o modo de recuperação/exportação quando a gravação segura não está disponível. Uma cópia legada divergente é preservada para conferência, sem substituir silenciosamente a principal. | Falha do IndexedDB, cópia antiga divergente, reinicialização, retorno ao banco e conflito entre duas abas. |
| **A03 — Base comum do merge** | `ancestors` → `commonDriveAncestor` → `driveSync` → `driveMerge` | Escolher a base comum mais recente adequada no grafo. Bases comuns independentes e ambíguas geram conflito para conferência. | Grafos com merges anteriores e mais de uma base candidata; revisões preservadas quando a decisão é ambígua. |
| **A04 — Confirmação durável da substituição** | `restoreStudyBackup` / `applyContestDraft` → checkpoint → `commitStudyReplacement` → `scheduleSave` / `dbWrite` → `state` / `render` | O histórico candidato só deve aparecer depois da confirmação da gravação. A importação de concurso usa `commitStudyReplacement`, compartilhando o contrato da restauração. | Falha inicial conserva o histórico anterior; alterações concorrentes exigem revalidação. Se uma edição surgir depois do commit e a gravação compensatória falhar, entrar em proteção, conservar a edição em memória para exportação e não informar sucesso. Confirmar esse contrato no hash final. |
| **A05 — Ida e volta do JSON** | `updateContestPlan` → `exportContest` → `validateContestPreset` | Exportar configurações compatíveis com a composição atual do concurso; filtrar parâmetros de grupos antigos e validar antes do download. | Atualizar, exportar, validar e reler a configuração; preservar cartões, agenda e complemento. |
| **A06 — Medidas fornecidas pela IA** | `validateAI` / `validatedExamRules` → `citedNumber` / `examMeasureValue` → `examEvidenceScope` | Um número precisa de evidência vinculada ao cargo, à disciplina e à unidade correta. Uma citação literal isolada não basta. Ambiguidades ficam pendentes de revisão. | Evidência correta, de outro cargo, de outro grupo, com unidade incorreta ou sem contexto suficiente. |
| **A07 — Identidade da amostra de incidência** | `historicalReferenceSample` / `incidenceSample` → `priorityBands` / `incidenceRankingGroups` → `adaptiveRank` | Usar a mesma identidade de amostra para agrupamento e prioridade. Referências incompatíveis não consomem cumulativamente a mesma cobertura. | Fontes distintas, identificadores explícitos, registros antigos com fonte textual, zero conhecido e ausência de valor. |
| **A08 — Regras inválidas em arquivos novos** | `validateContestPreset` → `applyPreset` → `cleanExamRules` | Recusar tipos, limites e grupos inválidos de novas configurações. Manter sanitização compatível para o legado, sem transformar a importação nova numa correção silenciosa. | Campos booleanos, pontos, mínimos, grupos repetidos/inexistentes e arquivos antigos aceitos pelo contrato de compatibilidade. |
| **A09 — Cache do planejamento semanal** | `journeySaveStages` → `weekly` → `makeWeek` | Incluir as situações dos assuntos na assinatura de planejamento. Concluir um assunto recalcula os blocos pendentes, preservando blocos feitos e cronômetro ativo. | Alteração da recomendação no mesmo dia e conservação dos objetos de bloco concluído, bloco ativo e cronômetro. |
| **A10 — Escopo do tempo** | `focusTimeSummary` → `dashboardOverview` / `focusTimeBySubject` / `followMetrics` | Somar sessões válidas do objetivo, incluindo prática complementar. Excluir outro objetivo, durações inválidas e término no futuro. A cobertura do edital permanece separada. | Uma mesma sessão complementar aparece no tempo semanal, no total e no acompanhamento; os filtros por objetivo e período são respeitados. |
| **A11 — Identificação no acompanhamento** | `followMetrics` → `followHash` / `followPdf` / `followWrite` | Levar o nome do objetivo e o escopo do snapshot para os indicadores e o PDF. Trocar o objetivo ativo depois não altera o nome de um snapshot já produzido. | Conferência do snapshot e do texto/renderização do PDF com nomes curtos e longos. |
| **A12 — Pausar e gerenciar acessos** | `followAction` → `followCan` / `followCanManage` → `followScreen` / `followAuto` | Pausar mantém o link e os acessos já concedidos. Consultar/revogar pela conexão já autorizada não reativa publicação. Sem autorização, a orientação leva às permissões do Drive. Reativar exige nova sincronização. | Nenhuma publicação automática durante a pausa; consulta e revogação explícitas sem envio de novos indicadores; bloqueio de publicação do snapshot anterior após reativar. |

## Decisões de interface e manutenção

### Confirmação local e falhas parciais

`commitStudyReplacement` distingue falha da primeira gravação de falha posterior a um commit já concluído. Se a primeira gravação falha, o histórico anterior permanece no disco e em memória. Se o candidato já foi gravado e um produtor assíncrono acrescenta uma edição durante a operação, o aplicativo tenta gravar essa edição antes de encerrar a substituição.

Se essa gravação compensatória também falhar, o candidato pode permanecer no disco enquanto a edição mais recente fica em memória, disponível para exportação; a cópia anterior continua no checkpoint. O aplicativo entra em proteção e não informa sucesso. Esse limite não é uma garantia de rollback durável absoluto: recarregar antes de exportar pode perder a edição que só está em memória.

### Tempo, datas e cobertura

`focusTimeSummary` é a base comum para as sessões contabilizadas. **Horas da semana** usa a semana civil local, desde segunda-feira até o momento da consulta; **Acertos por matéria · últimos 7 dias** continua sendo uma janela móvel. Esses períodos são diferentes e estão identificados na interface. O tempo total continua limitado ao objetivo selecionado.

Estudar material complementar conta como tempo do objetivo. Isso não transforma esse material em conteúdo do edital nem o inclui no denominador de assuntos concluídos. Questões inéditas, quizzes de revisão e revisões de flashcards continuam com finalidades distintas; os jogos não passam a inflar o aproveitamento em inéditas.

### Acompanhamento e PDF

O painel compartilhado continua sendo um arquivo separado de indicadores agregados. Seu cabeçalho passa a identificar o objetivo do snapshot e a explicar que ele corresponde ao objetivo ativo na sincronização. O snapshot guarda o nome integral; o cabeçalho acomoda até três linhas e usa reticências quando o nome excede a área disponível.

Pausar vale para as atualizações automáticas neste aparelho e não revoga permissões de outras pessoas. O link permanece disponível na sessão. Com a conexão adicional ainda autorizada, consultar ou revogar não exige reativar a publicação. Se essa conexão não estiver disponível, a interface orienta a abrir as permissões do arquivo no Drive. A próxima ativação exige sincronizar novamente antes de compartilhar novos indicadores.

O botão da apostila foi renomeado para **Imprimir / salvar em PDF**, pois esse fluxo usa a impressão do navegador. Ele é diferente do PDF de acompanhamento gerado pelo aplicativo.

### Textos e rotas antigas

- A justificativa do primeiro bloco de Hoje deixa de se repetir literalmente dentro do detalhamento.
- A tela vazia de Flashcards evita duplicar a mesma orientação de sincronização, mantendo totais, estado do Drive e acesso à conferência.
- Os títulos das métricas explicitam o período. **Quiz de assuntos com erros** descreve a seleção por assunto; pares **com foco nos erros** pode incluir outros pares para completar a rodada.
- Foram retirados os caminhos sem produtor na interface atual: `quizCard`, `quickQuiz`, `followDate`, aliases `deckKeep`/`deckSkip` e o estado `saved` usado pelo salvamento antigo do quiz.
- `deckScope` foi mantido. Não houve refatoração geral do CSS, das bibliotecas embutidas, das fórmulas FSRS ou da importação Anki.

## Validação e seus limites

| Camada | O que verifica | O que não demonstra |
| --- | --- | --- |
| Fonte completa | `scripts/verificar-fonte.cjs`, JavaScript inline, parser e service worker; conferência do diff | Funcionamento da interface em um navegador ou disponibilidade de um serviço externo. |
| Contratos em Node | Funções reais extraídas do aplicativo, fixtures sintéticas, falhas, concorrência e preservação de dados | OAuth real, cota Gemini, estado da conta Drive ou conferência do acervo pessoal. |
| Navegador em CI | `scripts/browser-smoke.cjs`: boot, IndexedDB, busca, revisão, importação/exportação, reabertura offline, duas abas e viewport móvel, usando contexto descartável | Aprovação por existir um script; desempenho em todo aparelho; testes com dados reais ou serviços externos. O resultado pertence à execução e ao hash do CI. |
| PDF de acompanhamento | Conteúdo e renderização de um PDF com indicadores sintéticos, objetivo curto e longo | Navegação visual completa do aplicativo ou atualização real do arquivo no Drive. |
| Teste pessoal posterior | Conta, materiais e aparelhos escolhidos pelo usuário | Não foi realizado nem pode ser presumido a partir das fixtures. |

As reproduções da auditoria viraram expectativas do comportamento correto, por exemplo a recomendação mudar depois de concluir um assunto e as horas complementares aparecerem nos indicadores. A contagem dos testes e o resultado do Chromium devem ser conferidos no workflow associado ao commit integrado, disponível nos checks do PR #7.

### Execução de referência

A [execução 46651210976](https://github.com/charlesaquinoo-hub/assistente-de-estudos/actions/runs/46651210976), associada ao commit `e1a8ac974a73eb35728ac8e8b1ad5a271c820521`, aprovou **147 testes de contrato, sem falhas**, a análise da fonte e o JSON de exemplo. O Chromium `158.0.8127.18` aprovou **7 cenários**: inicialização/migração; busca, situação e revisão; importação com preservação do objetivo anterior; exportação/releitura; reabertura offline; conflito entre duas abas; navegação móvel sem transbordamento horizontal.

Os acervos e as contas do protocolo de teste são fictícios. Nenhuma conta externa foi usada no navegador. Os resultados verificam esses fluxos e contratos; não atestam disponibilidade da API Gemini, permissões OAuth ou estado do acervo pessoal.

Comandos da branch de revisão:

```sh
node scripts/verificar-fonte.cjs
node --test tests/*.test.cjs
node scripts/validar-concurso.cjs examples/concurso-modelo.json
```

O job de navegador instala Playwright/Chromium separadamente para executar `scripts/browser-smoke.cjs`; essa dependência de teste não passa a ser dependência do aplicativo publicado. As requisições externas desse harness são bloqueadas e as interações usam dados fictícios.

## Integração, publicação e retorno

Antes de promover a estabilização, conferir os pontos de contato no código integrado, especialmente `applyContestDraft` → `commitStudyReplacement`, executar o workflow no hash final e distinguir os resultados de contrato, navegador e serviços reais. O parser externo e o cache do service worker precisam permanecer versionados em conjunto com o HTML.

A referência anterior é a publicação `4be6fd4`, preservada na branch `backup/antes-estabilizacao-20261201-4be6fd4`; ela guarda o código, sem incluir o histórico pessoal. Retornar o código exige uma nova versão de cache para distribuir a reversão. Não exige apagar IndexedDB, excluir cartões ou restaurar estudos. Uma restauração de dados continua sendo uma operação separada, com seu próprio fluxo de proteção.

## Referências

- [Registro da entrega publicada pelo PR #6](ENTREGA-20261201.md)
- [Mapa de impacto da estabilização](MAPA-ESTABILIZACAO-20261201.md)
- [Formato de configuração de concurso](FORMATO-CONCURSO.md)
- [Cópias automáticas e retenção local](COPIAS-AUTOMATICAS.md)
- [Leitura de edital e Gemini](IMPORTACAO-EDITAL-GEMINI.md)
