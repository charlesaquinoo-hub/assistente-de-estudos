# Missões — regra acordada para o experimento

Estado: **especificação**, ainda não integrada à aplicação. A versão publicada permanece intocada.

## Três papéis sem duplicação

1. **Quiz principal**: apresenta as questões normalmente e registra os acertos e erros. Não recebe um novo algoritmo de espaçamento. O estudante pode continuar consultando os erros e a revanche do próprio Quiz.
2. **Flashcards**: um erro no Quiz já chama `recordQuizError(item, form)`, que alimenta `rememberCard(..., 'erro')`. O fluxo existente de revisão dos cartões usa FSRS em `fsrsGrade`. Só os flashcards agendam as revisões; não duplicar FSRS ou adicionar cronograma próprio para questões do Quiz.
3. **Jogos → Missões**: modalidade opcional que reutiliza **somente enunciados e alternativas das questões efetivamente erradas no Quiz**, mantendo o mesmo ID e gabarito. Nunca selecionar por todo o assunto de um cartão nem usar questões fictícias como fonte na integração definitiva. O jogador pode escolher cenário ou usar rotação automática; meta e chefes são apenas feedback do jogo.

## Identificação da fila de erros

- O código atual registra `plan().quizHistory[].missed` por questão (ID), mas isso ocorre na conclusão da rodada. Para manter erros de rodadas interrompidas, será necessário avaliar uma forma confiável e compatível de registrar o evento por questão — **sem criar algoritmo de intervalos**.
- Respeitar o objetivo ativo. Não misturar questões de objetivos diferentes, e não inferir que todo o conteúdo de um assunto foi errado.
- Questões removidas, ou indisponíveis no acervo, não devem aparecer no jogo. Deduplicar IDs de questões erradas.
- A fila de Missões pode usar o histórico de erros, independentemente de o cartão FSRS correspondente estar ou não vencido. Não alterar o vencimento do flashcard ao jogar.
- Respostas em Missões geram estatísticas próprias de jogo; não contam como nova tentativa de Quiz nem como revisão de flashcard. Acertos em Missões não apagam erros históricos.

## Segurança e experiência

- Preservar a aba Quiz e o cronograma FSRS já existente.
- Não modificar o banco pessoal, a conciliação do Drive, a sequência de estudos, a avaliação do Quiz ou o controle de flashcards para suportar pontuação do jogo.
- Animações fixas que não causem deslocamentos de página; manter perguntas e alternativas imediatamente acessíveis e textos curtos na interface.
- A mudança visual da tipografia de enunciados do Quiz (~35% solicitada) é tarefa separada; validar em telas pequenas e considerar limites mínimos legíveis.
- O protótipo `missoes-quiz.html` é ilustrativo com questões fictícias, **não** uma integração real com histórico. Não publicá-lo como se estivesse conectado ao Quiz.

## Testes de aceite pendentes

1. Erro no Quiz produz cartão de revisão agendado **somente** pelo FSRS existente.
2. Missões recebe a mesma questão, e nunca perguntas apenas do mesmo assunto que não foram erradas.
3. Acerto no Quiz não entra na fila de erros; erro em objetivo A não contamina objetivo B.
4. Jogar Missões não altera `due`/FSRS, sequência, histórico nem pontuação do Quiz.
5. Atualização/sincronização preserva os históricos de estudo; nenhuma migração destrutiva.
6. Jogabilidade móvel sem salto de layout e com modo de jogos opcional.
