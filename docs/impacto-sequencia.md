# Restauração do indicador de constância (20270102-sequencia1)

Causa: e17cfc3 (24/12/2026) retirou a métrica do Painel e reduziu sua grade a duas colunas. O cálculo `studyRhythm`, o recorde e `journeyFlames` foram preservados, mas não ficaram visíveis no fluxo normal.

Escopo: restaurar a terceira métrica do Painel com o cálculo e a apresentação originais (15 dias: 🔥; 100: 🔥🔥; recorde em destaque), sem mudanças em critérios, dados, sincronização, FSRS, Mentor, matriz ou Semana. O shell recebe identificador novo para atualização coerente. A grade móvel existente continua em uma coluna.

Provas: teste de regressão do Painel com 0/14/15/99/100 dias, quebra de sequência e recorde preservado (sem mutação), smoke em desktop e celular, suíte integral e validação do shell. Fallback: a versão oficial anterior c8496d0 mantém o cálculo, mas não exibe o indicador; recuperar somente o código, nunca substituir o histórico. Preservar a bateria anterior e verificar todas as regressões antes da publicação.

Também corrigida a expansão automática das correções declaradas: removido somente o atributo `open` de `details[data-declared-scores]`. O título, fonte, valores, ação de desfazer e contagem permanecem. O teste no navegador verifica que começa recolhido, pode abrir pelo resumo e desfazer continua acessível; o teste de contrato confirma projeção e estado inalterados.
