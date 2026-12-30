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
