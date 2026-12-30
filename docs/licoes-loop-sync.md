# Lições e candidata de contenção do loop
Base: 0168f439da6035fbe25efd73c8f7b95c7b078832. Não homologada no aparelho. Não fazer merge antes da validação do usuário.

## Lições
- ad97a7f: botão que limpa loopStopped e chama sync novamente não resolve conflito.
- ce20c33: substituição textual no SW depende de coincidência exata e do SW ativo; versão visível não prova sincronização.
- pendingAgain está fora de escopo em driveMerge e no worker. Defeito conhecido preservado nesta candidata por restrição explícita de não editar driveMerge.
- correctionOnly confirma apenas parte do histórico, nunca sincronização completa.
- catch sem classificação da exceção esconde a causa.
- Pronto exige caminho real Praticar → loop → botão → sincronizado, preservando 9/766 PLN, 121/138, 15/20 e as duas questões uma única vez. Laboratório não é homologação.

## Alteração
Contenção na sessão e diagnóstico local com lista fechada de campos. Botão apenas exibe JSON, sem sync e sem envio. Combine falhando e paused-proof recusando tentam o ledger independente existente. Quando ele confirma, historyOnly impede novas conciliações completas e mantém a troca do ledger. Sem ledger reconciliável, a pausa é total. Conflito de sessão também pausa. SW entrega HTML sem patchLoop, cache diagnostic1.
A pausa não persiste após recarregar. O espelhamento de tempo permanece independente. A candidata NÃO resolve a divergência do histórico nem comprova sincronização completa.
O ramo paused-proof que lança exceção (em vez de retornar false) ainda segue o tratamento externo existente: limitação a investigar antes de homologar.

## Mapa de impacto
- Histórico pessoal: alto; parada conservadora pode deixar alterações aguardando envio.
- Interface: botão de diagnóstico substitui o botão que reiniciava.
- SW: médio/alto; validar instalação, atualização e offline.
- Dados: nenhuma restauração/limpeza/migração adicionada.
- Drive, driveMerge, comercial, Saúde, Joyce: sem edição.
- Workflow Run failed: não usar/reativar; nenhum workflow editado.

## Fallback
Manter main intacta. Na candidata, manter pausa e preservar histórico local/remoto; não restaurar backup, não importar outra vez, não limpar armazenamento. Recarregar reinicia a sessão e pode tentar novamente. Reverter código não autoriza reverter dados.

## Testes executados
node --check sw.js: passou.
node --check em cada script inline extraído do HTML: passou.
node --test tests/loop-diagnostic.test.cjs: 6 passaram, 0 falharam.
Harness usa trechos reais extraídos, duas respostas sintéticas e dependências simuladas. Exercita combine, worker, paused-proof, chamadas repetidas equivalentes às entradas do temporizador/foco e clique no diagnóstico; verifica identidade do estado e Drive inalterado.
Limitações: não clica a UI Praticar, não usa IndexedDB real, não realiza RPC/banco nem atualização real do SW. Caso normal prova apenas passagem do trecho de merge, NÃO sincronização completa. Não foi executada a suíte completa existente. Não há teste no aparelho.

## Checklist obrigatório
- [ ] Bateria verificada; carregador se necessário.
- [ ] Versão ativa diagnostic1 confirmada.
- [ ] Registrar 9/766 PLN, 121/138, 15/20 e identificar as duas questões.
- [ ] Observar mais de 5 minutos e retorno de foco.
- [ ] Botão mostra diagnóstico sem reiniciar.
- [ ] Nenhum conteúdo de estudos ou credencial no diagnóstico.
- [ ] Contagens e duas questões preservadas uma única vez.
- [ ] Caminho real chega a sincronizado após resolver a causa revelada.
- [ ] Aprovação explícita do usuário antes de merge/publicação.

## Lição da regressão detectada no PR
Pausar antes de correctionOnly bloqueia correções declaradas e seu desfazer durante conflito independente nos cartões. O contrato de navegador QA_UNRELATED detectou o que o laboratório inicial não cobria. Preservamos esse contrato integralmente. A candidata agora separa pausa da conciliação completa (historyOnly) de parada total (loopStopped). O ledger continua usando merge por ID e tombstones existentes, sem escolher vencedor para cartões divergentes nem substituir logs de questões. O teste comportamental verifica um merge completo, uma aplicação por ID e propagação posterior de desfazer; Chromium verifica armazenamento e banco simulados reais do aplicativo.

O estado 9/766 PLN, 121/138, 15/20 e as duas questões são referências obrigatórias no aparelho, não garantias comprovadas por dados sintéticos. Nenhuma instalação/publicação autorizada. Checks desta revisão ainda devem ser confirmados no PR.

## 30/12 — correção candidata da prova de histórico (base 8d3f24c)
Candidata supervisionada, NÃO publicada nem homologada fisicamente. O estado declared-only, com sessionConflict=false, é emitido depois do sucesso do ledger independente, tanto quando combine falha quanto quando pausedBankUnion nega a prova; a mensagem antiga não permite distinguir os dois. Geração IndexedDB e revisão do servidor são contadores distintos (não devem ser comparados entre si nem igualados artificialmente).

Causa reproduzida em Chromium: a UI Praticar registra quizExposures em playQuiz, trialQuizDays em quizPick e quizHistory em quizNext. pausedBankUnion exigia igualdade de todos os campos do plano exceto foco, estágio, comprovantes declarados e timer. Logo a conclusão válida de uma rodada faz a prova rejeitar o histórico mesmo com merge possível, sessão sem conflito e correções declaradas convergidas. Além disso historyOnly não voltava a tentar combine após novas evidências. Não corrigir isso resetando flags por botão/relógio.

### Mapa de impacto
- Exclusivamente sincronização do banco: pausedBankUnion reconhece as três coleções de Praticar sob prova conservadora. Exposições/dias: união exata de chaves válidas, sem remover antigas, sem inventar registro. Rodadas sem ID único: prefixo antigo intacto e extensão unilateral ou cópias idênticas; duas extensões divergentes recusadas. As validações globais e a prova dos demais campos permanecem. Alterações de cartões (inclusive criação por erro no quiz) seguem protegidas; não há prova automática de origem de cartão só pela presença de duas questões. Caso com cartão realmente divergente continua pendente, não declarado resolvido.
- historyOnly: só reavalia merge quando mudam geração local, edição, revisão remota ou estado de pausa; mantém ledger independente sem novo merge para evidência igual. O botão não altera estado. Diagnóstico fechado e sem conteúdo distingue blockedBy=combine/paused-proof/unknown. Obtenção de prova integral (recibo/cursor) remove diagnóstico e pausa do banco; não remove pausa do Drive.
- Exceção na prova não vira sucesso nem retry infinito; mantém bloqueio. driveMerge e todo o trecho Drive com o mesmo hash anterior, sem alteração funcional; revisão/geração não remapeadas. Sem alteração comercial, Saúde, Joyce, banco de dados externo, credenciais, DB RPC/CAS, scripts de workflow ou lógica dos contadores. SW muda somente a identificação e a validação do shell (sem patch textual).
- Fallback: permanecer ou reverter código para 8d3f24c, preservando todas as cópias/recibos, sem restauração, limpeza, reimportação ou alteração de Drive. O fallback contém a limitação de declared-only.

### Provas locais
482 testes Node (zero falhas), verificador de fonte e concurso de exemplo. Chromium com IndexedDB real e RPC fictício, usando o HTML de 8d3f24c no início e o HTML da candidata após recarga. Seed fictício com 9/766, 121/138 e 15/20 independente; navegação UI Praticar, duas respostas corretas, rodada concluída. Base reproduziu Correções OK / histórico pendente com revisão sintética 3; candidata convergiu em revisão 4, exatamente um commit integral. Ambos os contextos preservaram os números, a rodada de 2 e os logs; pausa do Drive continuou. Avanço de relógio simulado de 310.000 ms e retorno de foco, sem revisão duplicada; não é observação de 5 minutos físicos no dispositivo. Ensaios Chromium QA_UNRELATED=0 e 1 também passaram (ledger/undo, conflito de cartão preservado). Teste não conecta conta externa; SW real e bateria física são passos de homologação, não alegar aprovação pelo teste isolado.

### Antes de publicar
Checar todos os checks do PR e diff/branch base. Autorização explícita de Charles obrigatória. No aparelho, antes de qualquer validação, confirmar bateria/carregador e 9/766 PLN, 121/138, 15/20 e as duas questões. Não repetir as duas questões como teste; conferir que sincroniza sozinho, revisar diagnóstico quando existir, aguardar mais de 5 minutos e retornar foco, confirmar números e ausência de duplicação. Não limpar cache/dados/Drive ou restaurar nada. Se divergência real, manter dados e apresentar diagnóstico sem conteúdo pessoal. Nenhuma alegação de causa exata no aparelho até observar essa validação.

## 30/12 — auditoria de cobertura integral e arquitetura enxuta (requisito de homologação)
O Banco deve sincronizar **estado de estudo e metadados de todas as funções persistentes** entre aparelhos: identidade do objetivo, registros/resultado, acertos e erros, progresso, revisões, correções, agendas, e referência de arquivo quando existir. Arquivos pesados ficam no Drive autorizado; **não duplicar o binário no banco**. Não transferir arquivos/mudar Drive, storage, RPC, schema ou comercial nesta candidata. Este é um critério do produto, não uma migração de dados autorizada.

### Fronteiras verificadas no código
- A gravação local central é `persist → scheduleSave → dbWrite`; substituições grandes passam por `commitStudyReplacement → validate → scheduleSave`. `dbWrite` compara a geração IDB antes da transação; marca dirty e invalida recibo. O banco remoto serializa o snapshot de estado (encode/decodeRaw, diff, pack, CAS upload, head, finishCursor); **não é um banco só de tempo**. A trilha focus é independente, e o ledger declared-only também; nenhuma confirmação parcial prova o estado integral.
- Com Drive **não pausado**, compare/merge/validate deve levar o snapshot integral, sujeito a identidade, geração e CAS. Com Drive pausado (pode representar restauração antiga/conflito), `pausedBankUnion` exige base comum e prova de cada alteração. Não basta o worker conseguir serializar ou a interface mostrar verde.
- Regra atual do PR #33: campos fora da lista explicitamente comprovada precisam permanecer iguais. `historyOnly` não reconhece tipos de dados; após prova recusada, só reanalisa quando geração/edição/revisão/pausa mudam. Não elimina lacunas no contrato, e não autoriza manipular a pausa do Drive.

### Matriz por operação (fonte index.html, salvo indicação)
| Operação / função | Estado/metadado que precisa convergir | Arquivo pesado / referência | Prova com Drive pausado de #33 | Cobertura a fazer antes de homologar |
|---|---|---|---|---|
| Cronômetro iniciado/pausado/concluído, espelho (startFocus/startCountdown, timerToggle/Finish, focus/focusMerge) | timer/sessionId, timestamps, focusHistory, recibos focus, minutos | nenhum | Sim, só recibo autenticado e união identidade/tempo exatos; não todas as mudanças de timer | testes existentes sync-lifecycle/session-completion; comparar pausa, retorno, disputa e reinício |
| Tempo manual/livre, ajustes (manualStudyRecord/adjustToday/resetJourneyTime) | freeTimer, freeFocusHistory, manualId, focusHistory, vínculos e journey | nenhum | NÃO geral: novos focusHistory só aceitos com sessionId; demais campos fixos | criar/editar/desvincular e restauração concorrente; prova por manualId e tombstone |
| Registrar questões (study, scoreReceipt) | logs: n/ok/fresh/eventId, origem, sessão, assunto e activity, stage | nenhum | Somente novo log cronometro ligado a sessão íntegra; manual e stage 0→1 não provados; não confundir com quiz | UI manual e por sessão em dois perfis; stage/resultado/erro e ausência de duplicata; definir prova da origem manual |
| Declarações/desfazer, suspensões (reconcileDeclaredOnly, reviewScore) | declaredScores, undo, declaredReceipts, scoreActions e projeção | nenhum | Declarações e recibos delimitados, estágio 2 provado; scoreActions não aceitos com pausa | ledger/undo já exercitado; testar suspensão independente, repetição e colisão |
| Quiz/Praticar (playQuiz, quizPick, quizNext) | quizExposures, trialQuizDays, quizHistory, acertos, ids e erros | nenhum | Sim união exata de exposição/dia e extensão de rodada comprovada; NÃO nova/alteração de card por erro; não resolve duas extensões divergentes sem identidade | caso #33 aprovado; teste errado, parcial, abandono, reabertura e duplo aparelho; prova de erro/card ligada à pergunta |
| Criar/colar/importar/editar/remover perguntas (createQuestion, openQuestionPaste, openMockBulkImport, manageAsset) | myQuestions, ids/sourceId, flags quiz/simulado, catalog e remoção, histórico de uso | arquivo de entrada só local; banco registra perguntas aceitas | NÃO; campos root diferentes | UI real criar, importar lote, editar e remover; preservar histórico e evitar repetição IDs |
| Pares e missões (createPair/startPairs/pairPick, missions.js) | myPairs, cards/erros, exposições, resultados persistidos; rodada em memória não é estado durável | nenhum | NÃO alterações em myPairs/cards; somente campos de quiz previstos | testar cadastrar/jogar pares; missões e erro/acerto; definir se sessão incompleta precisa persistir |
| Flashcards (flashEditor, gradeCard, rememberCard, applyAnki, import CSV, liberar, manageAsset) | cards, FSRS/due/step/lastReview, reviewDays, seenStarters, ankiKey/held, ankiMedia | Anki contém imagens; hoje ankiMedia é data URL dentro de state e entra no snapshot/pack do banco (lacuna de arquitetura). Não migrar nesta candidata; futuro: referência hash/ID no Drive mais cache offline | NÃO alterações de cards/media/reviewDays/seenStarters; igualdade pesada é permitida, não divergência | UI criar/revisar/editar/liberar/importar, erros de quiz; metadata/hash, remoção e conflito |
| Simulados externos (openExternalMock/storeExternalMock/removeExternalMock) | plans[].externalMocks: id, nome, data, pesos, regra, linhas, resultados, revisão e anexos | arquivo opcional enviado ao Drive em openExternalMockAttachment; registro guarda attachment/recibo e ID, não binário no estado do simulado | NÃO alteração em externalMocks | 5 simulados independentes, edição/remoção/desfazer, ponderado/CESPE, segundo contexto, integridade das referências |
| Simulados próprios do banco (openOwnMock, geração/exposição, conclusão) | externalMocks.own, questões sorteadas/ids, exposições, respostas/pontuação | sem binário; anexo, se aplicável, referência | exposição monotônica isolada sim; resultado externalMocks não | criar/realizar/concluir, exclusão de perguntas vistas, evitar duplicação de resultados e separar totais |
| PDF e Resumo Vivo (openReading, localReadingFile, saveReadingMark, editReadingNote, remover/desfazer) | state.notes: topic/file/hash/page/quote/body/cor/âncora e progresso; pin/posição do leitor são locais | PDF pin em IndexedDB separado, não em state; hash/arquivo/página não garantem disponibilidade remota. Critério futuro: referência Drive autorizada, abrir sob demanda; não copiar PDF ao banco | NÃO alterações em notes; armazenamento local de binário fora do canal | dois aparelhos: grifo/nota/editar/excluir, reabrir referência sem copiar PDF, preservar offline |
| Objetivos/edital/matérias/assuntos (newPlan/addTopic/applyContestDraft/changeArchive/Incidence) | plans, topics, ids, active, edital/bindings, pesos, incidência, archive e metas | arquivo edital local, dados extraídos no snapshot; referência Drive só se explicitamente anexado | NÃO criação/edição/arquivamento/mudança active; mudança stage 2 só delimitada | UI criar/editar/arquivar/restaurar e trocar objetivo; preservar registros, não mesclar perfis |
| Semana/Hoje/roteiro/Mentor (recordStudyDay, saveCheck, deferReview, ajuste de agenda) | week, backlog, studyReviewDays/theoryDays/deferrals, sessionChecks, capacidade, meta, mentor, mentor28 | nenhum salvo materiais com link próprio | NÃO mudança geral; week e mentor28 podem ter merge normal especial, não prova pausada | UI ajustar dia/roteiro/Meta, registrar revisão, check e alteração em dois contextos |
| Ponto de retomada/material (saveStudyResumePoint, Mentor.rowMaterial, editar) | resumePoints, readingMaterials/materials, ocultação/links, checks | referência URL/ID quando existe; nunca binário só pela URL | NÃO campo alterado | editar/remover/reabrir referências, conflito de duas edições requer decisão |
| Preferência visual, modal, navegação, caches e tutoria | distinguir campos de estado persistente de localStorage/controles transitórios; credenciais e tutor temporário não são histórico de estudo | sem upload extra; não serializar token/cache/segredo | NÃO promessa de sincronizar preferências locais; se produto exigir preferências multi-aparelho, definir campo explícito | confirmar distinção entre status/progresso persistente e UI transitória; não tornar token dado de estudo |

### Arquitetura de cobertura completa — critério, não atalho
A prova pausada deve ser por domínio de estado e identidade, não uma lista de campos que qualquer mudança pode contornar. Para cada domínio: (1) registrar operação legítima, geração/base/dados de identidade; (2) comparar e provar exatamente o efeito autorizado (append/merge de campos/edição/remoção explícita com recibo e tombstone quando aplicável); (3) validar que demais dados não mudaram, nenhuma restauração de base antiga passou como atualização; (4) validar snapshot antes do CAS, reread de recibos e cursor durável; (5) nunca marcar completo com ledger parcial. Arquivos pesados devem ter uma identidade estável de Drive/hash/metadata/tamanho e controle de conta, com upload explícito autorizado, referência somente após confirmação e leitura sob demanda; sem binário duplicado no banco. Não remover a mídia Anki existente nem alterar o Drive para alcançar este critério sem uma migração separada e validada.

### Bateria de homologação (responsabilidade do desenvolvimento, não do usuário)
Executar cada linha da matriz: UI real → salvar em IndexedDB → offline/online → RPC fictício → recepção em segundo perfil → conferência do estado e dos IDs → recarga/foco >5 min → número de commits estável. Repetir quando Drive pausado, com base antiga, ação concorrente incompatível, perda de rede/timeout, revisão alterada e retry. Nos casos que ainda estão fora da prova, o esperado de segurança de #33 é conservar registro local, recusar promoção do cursor e informar pendência (não considerar a lacuna resolvida). Testar anexos em API fictícia com recibo e verificar que payload de banco contém só metadados/referência; nunca arquivos reais. Só homologar quando a matriz tiver prova positiva de cada função legítima e negativa das verdadeiras divergências, sem perder contagens/progresso e sem duplicar. O teste físico de Charles é exclusivamente a validação controlada acordada; ele não é auditor dos módulos.

### Progresso adicional da bateria
- QA_STATE_AUDIT com dois contextos Chromium, IndexedDB real, RPC fictício, Drive **não pausado**: UI criou questão e par, cadastrou cinco simulados distintos (resultados 5/10 a 9/10), criou e revisou flashcard, registrou duas corretas em três questões manuais. Cada etapa leu o registro no segundo aparelho, comparou exatamente os campos e conferiu revisão estável após foco. Também injetou um recibo fictício de anexo pelo mesmo storeExternalMock após upload, comprovando recepção da referência e dos cinco metadados, **não** OAuth/upload real. Zero erros de página; nenhuma conta real. Teste integrado ao browser-smoke existente, sem alterar workflow.
- 496 testes Node aprovados, incluindo 14 casos de inventário que demonstram as recusas da prova pausada para famílias faltantes. São testes de proteção, não cobertura positiva. A matriz de homologação permanece aberta. A lógica da aplicação e SW permanecem byte a byte iguais a 1970526; este complemento é exclusivamente documentação/testes.
