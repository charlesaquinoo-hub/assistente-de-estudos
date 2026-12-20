# Estudo técnico: um roteiro de estudos que não se contradiz
20/12/2026 · Base auditada: candidata 65fd6d1 (produção 437033f). Este documento não altera o aplicativo.

## Decisão recomendada

Uma agenda executável, mantida pelo Planejador. O Mentor lê a mesma agenda, avalia risco, aponta motivos e propõe ajustes, mas não monta uma segunda fila. A tela Hoje apresenta a decisão; não escolhe prioridades por conta própria. Dentro do cartão de teoria, separar visualmente “Revisar o último assunto” e “Estudar o próximo”, com um cronômetro e confirmações independentes. Não criar aba, cronômetros em paralelo nem ajuste obrigatório de 5, 15 ou 30 minutos.

Não recomendo publicar a candidata como fechamento definitivo antes de corrigir as duas pendências P0 abaixo. Núcleo duro e cotas de cartões devem ser incrementos separados, sem segurar a estabilização da agenda.

## O que o código e os testes mostram

1. **Uma questão pode quitar a revisão.** Em study-review.js, createQueue interpreta uma tentativa com quantidade positiva como recuperação; dailyRoute também usa esse sinal para retirar o lembrete do dia. No teste isolado o cartão de revisão passou de **1 para 0** após registrar **uma questão certa** do assunto. Uma questão é uma evidência útil para o Mentor, não confirmação de que a revisão terminou. Revisão cronometrada da candidata também marca como feita ao salvar qualquer duração positiva, sem decisão independente. Os flashcards devem seguir alimentando o diagnóstico, sem quitar automaticamente a tarefa.
2. **Já existe cobrança do tempo real, mas ela muda a agenda automaticamente.** Em cenário fictício de **60 min**, uma revisão opcional cronometrada de **15 min** deixou **45 min** de agenda quando o Planejador recalculou. Isso é coerente com o saldo real, mas não fica transparente que o lembrete opcional pode mudar os blocos. A distinção que falta na interface é “planejado”, “realizado” e “saldo”. Não reservar minutos para o simples lembrete; contar a revisão quando registrada. Nunca ocultar ou encurtar silenciosamente um compromisso já em andamento.
3. **Pular é local.** A candidata grava o adiamento no navegador, com chave baseada no nome do objetivo; a conclusão usa o histórico sincronizado. Isso pode reapresentar o aviso em outro aparelho, após renomear o objetivo ou em objetivos homônimos. A decisão deve usar uma identidade estável de objetivo + assunto + exposição original, não o nome nem a posição do cartão.
4. **Peso correto não implica ordem correta nem explica o primeiro lugar.** No preset oficial, confirmei Aduaneira 44, Legislação Tributária 44, Tributário/Previdenciário 40 e Contabilidade 32. O Planejador também considera cobertura da semana, carga já distribuída e desempenho. A candidata rebaixa reposições, mas o texto de Hoje ainda não recebe a causa exata da decisão de cobertura/ranking. Não há prova de por que Contabilidade apareceu no aparelho de Charles; não presumir que ele a estudou.
5. **Limite por dia não é limite de matérias no ciclo.** A divisão automática retorna 1 matéria até 119 min, 2 a partir de 120 min, e 3 a partir de 240 min só no pós-edital. Não existe uma fila configurável de núcleo duro que só introduza outra matéria quando uma termina a primeira passada.
6. **Vencidos e inéditos ainda não têm a separação necessária.** Em cenário fictício com 10.000 cartões elegíveis/vencidos, a fila ofereceu os 10.000. Isso não significa que todos eram inéditos ou que o app impõe resolver todos; significa que a fila de vencidos não impõe limite de apresentação. Já o baralho inicial ordena pelo ranking, mas não limita a entrada diária a tópicos iniciados. Quiz filtra pelo objetivo, não pelo que já foi estudado. Não mexer nos vencimentos nem inventar nova métrica pedagógica para corrigir essa apresentação.

## Regras únicas para o dia

| Evento | O que aparece | O que registra |
|---|---|---|
| Teoria vista no dia anterior | Revisar aquele assunto, inclusive se hoje tiver 0 min; opcional. Se ele também for o assunto anterior do próximo bloco da matéria, um único lembrete no cartão de teoria. | Abrir aula, responder uma questão ou iniciar cronômetro não conclui nada por si só. |
| Avanço na mesma matéria | “Revise [último assunto] e avance para [próximo]” em duas linhas, dentro do mesmo bloco. Sem botão de pular separado. | Um cronômetro para o bloco; “Já revisei” confirma só a revisão. Teoria tem sua própria marcação. |
| Pular o lembrete de ontem | Some no dia e volta no próximo dia com estudo. Se todos os dias estiverem livres, continua disponível como opção no dia seguinte. Revisões atrasadas não abrem o dia. | Adiamento datado, nunca erro, conclusão ou tempo. Quando ambos os aparelhos mexerem no mesmo lembrete, conclusão prevalece sobre adiamento. |
| Revisão por material, quiz ou flashcards | A pessoa escolhe a via. Se confirmar a revisão, remova o lembrete correspondente sem repetir em outra tela. | Questões e cartões continuam registrando seus próprios resultados; tempo é contado uma vez por sessão. |
| Reforço do Mentor | Bloco explícito para fraqueza recorrente que possa render pontos, proteger um mínimo ou destravar pré-requisito importante. | Basear em amostra suficiente e sinal verificável; erro isolado ou ausência de evidência vira diagnóstico, não punição. |
| Reposição ou revisão vencida | Rótulo claro e fim da fila. Sem espaço real, fica pendente para outra data. | Bloco jamais se torna estudo feito ou erro só pela passagem da data. Revisão perdida não vira dívida de teoria. |

O relógio tem três medidas distintas: **disponibilidade planejada**, **tempo real por atividade** e **saldo**. Uma revisão opcional não entra no cálculo antes de acontecer nem exige duração. Depois de registrada, conta no histórico e reduz o saldo real. Se não couberem as próximas atividades, mostrar a diferença e oferecer ajustar o restante sem tocar na sessão em curso. Só o reforço do Mentor e os blocos formais precisam ser orçados de antemão. Em dia livre, revisar não reativa a teoria nem vira obrigação.

## Regra para escolher e explicar o primeiro bloco

- Preservar o que foi iniciado ou concluído.
- Escolher da **agenda aprovada do objetivo ativo**, não usar a área de resumo ou um ranking paralelo como plano.
- Usar pontos oficiais quando válidos; número de questões na falta de peso, e indicação clara se for estimativa. Não interpretar campo em branco como zero. Um zero explícito precisa ser confirmado ou sinalizado como prioridade inválida, não substituído silenciosamente.
- Cruzar peso da matéria, incidência comparável do assunto, risco em mínimos oficiais, desempenho observado, progresso e tempo disponível. Um bloco de cobertura de disciplina precisa dizer por que agora. No pós-edital, já iniciados os blocos prioritários, uma reposição não recebe preferência só pela antiguidade.
- Gravar na escolha um motivo curto com a fonte efetivamente usada: “32 pontos · primeiro bloco da disciplina nesta semana”, “mínimo em risco · 8/20 recentes” ou “reposição · agendada e não iniciada”. Esses são exemplos, não diagnósticos de Charles. Distinguir início de assunto novo, diagnóstico inicial e assunto ampliado.

## Próxima etapa: prática e núcleo sem aumentar complexidade

- **Flashcards:** conservar a agenda de vencimento. Separar manutenção de introdução: vencidos ativos continuam disponíveis; mostrar uma sessão sugerida, não esconder o restante. Para novos, usar um limite diário global configurável e distribuir entre assuntos iniciados por fila, não uma cota cheia por matéria. Usar identidade estável do cartão e confirmação de introdução ao sincronizar; duas sessões no mesmo dia ou outro aparelho não reiniciam a cota. Sem inventar nova data de vencimento para cartões existentes.
- **Quizzes:** a prática recomendada mistura assuntos iniciados e elegíveis do objetivo, com erros úteis e perguntas inéditas identificadas. Diagnóstico de assunto novo só quando solicitado/rotulado. O banco manual continua acessível e não é apagado. Um resultado de simulado não deve virar uma segunda tentativa ao registrar as questões.
- **Missões:** derivar do trabalho efetivamente feito. Ausência ou adiamento não cria falha de conteúdo nem conclui assunto. Na retomada, manter novas missões adequadas à disponibilidade; atrasos não tomam a primeira posição.
- **Pré-edital:** núcleo inicial configurável por área, com referência histórica identificada. Separar grupo ativo, espera e manutenção. Ao concluir a primeira passada de uma matéria, mover para manutenção e abrir uma vaga, sem apagar questões, cartões, horas ou conclusão. O padrão não é “sete para todo concurso”; matéria manual, sem edital, também precisa funcionar.
- **Pós-edital:** manter o mesmo objetivo e dados. Usar pesos, mínimos e data do edital ativo, proposta de cobertura realista e aprovação para recorte de conteúdo. Após prova/descanso, volta ao pré com o mesmo histórico, sem herdar data passada como prazo nem refazer conteúdo reaproveitável.

## Ordem de entrega e critérios de aceite

**P0, antes de publicar a revisão:** separar prova de atividade de confirmação da revisão; tornar adiamento consistente entre aparelhos sem reabrir a arquitetura do Drive; exibir planejado, realizado, saldo e motivo verdadeiro do primeiro bloco. Fixar o risco de autoalterar agenda após a revisão opcional: histórico conta, tarefa iniciada não se move. Não retroagir conclusões nem migrar dados por semelhança de nomes. 
**P1:** validar núcleo e cotas de novos em candidata isolada, com casos de 11 e 21 matérias. Preservar fallback manual e permitir comparar antes de aplicar. 
**P2:** amarrar recomendação de quiz e missões às evidências, sem bloquear banco, estudo livre ou configurações atuais.

Testes de aceite:
- Dia livre com revisão de ontem: sem teoria automática; pular, reabrir e sincronizar no segundo aparelho; no próximo dia disponível aparece uma vez. Um quiz de uma questão não quita; confirmação explícita quita em ambos.
- Dois assuntos da mesma matéria, revisão e teoria no mesmo cartão: um cronômetro; teoria pode ser registrada sem quitar revisão; novo estudo não reabre tarefa já confirmada nesse dia.
- Dia de 60 min, 15 min de revisão, 30 min de teoria e reposição: 45 min reais usados uma vez; 15 min de saldo; sem realocação silenciosa nem soma acima da capacidade formal.
- Atraso sem nunca ter aberto a aula permanece reposição. Sem espaço, preserva a dívida. Com bloco iniciado, não troca ordem nem referência do cronômetro.
- Peso 44 versus 32, campo opcional vazio, zero explícito, mínimos e amostra insuficiente: verificar primeiro cartão e motivo, não apenas a soma do plano.
- 21 matérias com dois blocos por dia na divisão automática, nenhum avanço falso, entrada da próxima só após concluir a primeira passada; pós-edital até 3 se houver 4 h, com pesos e mínimo. Virada pós-prova, prova em data antiga, troca de objetivo e partida limpa sem perda de histórico anterior.
- 10.000 cartões importados, retorno após dias offline, dois aparelhos e sessões concorrentes: respeitar cota de inéditos, manter agendamento existente, revisão pendente não equivale a nota, sem duplicar horas nem questões. Confirmar preservação da retenção de oito cópias sem chamar exclusão de Drive no teste.

Critério final de publicação: testes automatizados, fluxo de Hoje/adeus ao atraso no Chromium móvel, comparação antes/depois com dois perfis e dados fictícios, e confirmação de que histórico, cartões, pesos e rotina permanecem legíveis. Nenhuma exclusão ou teste com os dados reais de Charles é necessário para aprovar essa candidata.
