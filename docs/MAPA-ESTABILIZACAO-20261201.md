# Estabilização após auditoria — mapa de impacto

Base: publicação `4be6fd416e3d5e93f0f15ccea564331004de8b16`, árvore `3af501535f13a9dff53765a4c88c2081c098d05e`.
Branch de integração: `ajustes/estabilizacao-auditoria-20261201`.

O usuário aprovou a implementação das correções da auditoria. Esta rodada conserva o formato de estudos e o acervo; não acrescenta recursos ao escopo de produto. O histórico anterior permanece na publicação e em sua referência de recuperação.

## Contratos preservados

- Criar Auditor mantém Analista; atualizar continua exigindo o mesmo objetivo.
- Cartões, revisões FSRS, dias de estudo, registros e material complementar não são descartados.
- O acervo de 4.415 cartões usado nas regressões é sintético. Nenhuma credencial ou dado pessoal é incluído no repositório.
- Navegação móvel, busca de assuntos, estudo manual sem edital, tutor sob demanda e comemorações opcionais permanecem.
- Gemini continua interpretando o texto do edital mesmo quando a separação local de disciplinas falha. PDF sem texto extraível continua exigindo OCR.
- Revisões imutáveis do Drive não são eliminadas. A retenção desta versão é de cópias locais.

## Dependências e alterações delimitadas

| Achado | Cadeia afetada | Correção e verificação |
| --- | --- | --- |
| A01: identidade OAuth | driveConnect → driveSync → driveFiles/readRevision/writeRevision → driveRequest | Fixar conexão por operação e invalidar callbacks obsoletos; simular troca antes/depois do worker e da rede. |
| A02: contingência local | initStorage → scheduleSave → dbWrite | Modo de recuperação/exportação quando não for possível gravar com segurança; detectar cópia legada divergente sem substituição silenciosa; testar duas abas, retorno ao banco e falhas. |
| A03: ancestral do merge | ancestors → driveSync → driveMerge | Calcular base comum adequada, recusando múltiplas bases ambíguas; testar grafo com merges anteriores. |
| A04: commit de restauração | restoreStudyBackup → checkpoint → gravação → state/render | Mostrar candidato só após confirmação durável; manter original em falha. Aplicar o mesmo contrato à importação de concurso. |
| A05: ida e volta do JSON | updateContestPlan → exportContest → validateContestPreset | Filtrar configurações pela composição atual e validar a exportação; preservar cartões e complemento. |
| A06: medidas da IA | citedNumber/validateAI → prévia editável | Exigir vínculo de cargo, disciplina e unidade; deixar ambiguidades pendentes; testar respostas corretas e incorretas. |
| A07: amostra de incidência | priorityBands/incidenceRankingGroups → adaptiveRank | Compartilhar identidade de amostra e não acumular referências incompatíveis. |
| A08: regras novas inválidas | validateContestPreset → applyPreset/cleanExamRules | Validar tipos/limites do arquivo novo; conservar sanitização tolerante de legado. |
| A09: cache semanal | journeySaveStages → weekly → makeWeek | Invalidar quando a situação muda e manter blocos feitos/timer. |
| A10: escopo de tempo | dashboardOverview/focusTimeBySubject/followMetrics | Somar tempo válido do objetivo, incluindo complemento, mantendo cobertura do edital separada. |
| A11/A12: acompanhamento | followMetrics/followPdf/followScreen/followAction | Identificar objetivo; pausa com link/orientação executável para acessos existentes. |
| Textos e resíduos | renderizadores e dispatch de ações | Simplificar avisos repetidos e retirar apenas rotas legadas comprovadas, sem refatoração geral. |
| Regressão e atualização | scripts/tests → workflow; HTML → parser → sw.js | Verificar fonte completa, executar suíte automaticamente e versionar recurso do parser/cache. |

## Estratégia de integração

Três worktrees partem da mesma publicação: dados/sincronização, importação/IA e estudo/interface. Cada frente registra commits locais; a integração confere sobreposições, executa a suíte completa e verifica o diff antes de salvar a branch remota.

As reproduções da auditoria serão convertidas em testes que esperam o comportamento corrigido. Passar esses testes não equivale a validar login Google, cota Gemini ou navegador real. A entrega final diferencia explicitamente código testado, integrações simuladas e verificações pessoais pendentes.

## Retorno

O código-base publicado é `4be6fd4`. Retornar código exige nova versão do cache; não exige apagar IndexedDB ou restaurar estudos. Os dados e o código possuem processos de recuperação distintos.
