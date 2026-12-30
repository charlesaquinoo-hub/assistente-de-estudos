# Mapa de impacto — loop de sincronizacao 2026-12-30

Fallback exato conferido antes de qualquer alteracao do app: branch qa/incremental-pessoal-29692d4, compare 29692d4...fallback = identical, ahead 0, behind 0. Branch de trabalho isolada: qa/loop-sincronizacao-20261230. Main nao muda ate bateria completa verde.

## Sintoma
Correcoes ok / historico pendente, loop por minutos mesmo com celular e Chromebook conectados. Exigencia: sincronizar sozinho em segundo plano, rapido, com prazo e quebra de ciclo; ou falha visivel com ajuste seguro no app (previa/desfazer), sem travar estudo, sem Objetivos/Drive/login repetido. Experiencia melhor que Drive.

## Areas e risco
- Sincronizacao Neon mentor-estudos-pessoal: ALTO. Nao duplicar, correcao desfeita nao conta, aplicada conta uma vez, offline em fila idempotente. Preservar 121/138 (IR 41/45, Codigo de Defesa 26/28, Fatos contabeis 28/35, Jurisdicao Aduaneira 26/30), 8/766 assuntos, historico antigo 15/20 separado, 8536 cartoes, sequencia.
- Cronometro/espelhamento (9dc6bc5 confirmado): MEDIO. Nao regredir espelhamento nem sessao ativa ao reconciliar.
- Painel/Assuntos/Mentor/Hoje percentuais: MEDIO. Auditar que usam a mesma fonte reconciliada, sem dupla contagem.
- Importacao de questoes: BAIXO/MEDIO. Nao tocar fluxo; regressao existente cobre.
- Caixinha concluir: MEDIO. Conclusao offline/online conta uma vez.
- Semana/meta: BAIXO. Nao recalcular meta a partir de historico duplicado.
- Offline: ALTO. Fila persiste, retoma sozinha, sem duplicar, com timeout/backoff limitado.
- Joyce, comercial, Saude, Drive: INTOCADOS. Nenhum arquivo/dado dessas areas.

## Criterio de publicacao
Reproduzir com dois perfis conectados em ambiente isolado + banco de teste; bateria completa antes; publicar; testar; voltar ao fallback se errado. Laboratorio nao e prova no aparelho.
