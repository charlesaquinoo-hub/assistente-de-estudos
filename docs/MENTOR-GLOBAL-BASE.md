# Assistente de Estudos — candidata do Mentor global

Base conferida em 437033ff317ed0254133195e21d0d7878e942f7c. Esta cópia contém o aplicativo, o mapa de impacto e os testes. Não contém estudos pessoais. Para experimentar, extraia a pasta e abra index.html em um perfil separado do navegador. A instalação offline depende de hospedagem segura ou localhost. Os testes usaram dados fictícios.

## Mapa de impacto

| Área | Comportamento e limite |
| --- | --- |
| Cadastro | Aceita uma matéria por linha ou Matéria \| Assunto. A fonte só é necessária para informar incidência. |
| Planejamento | Sem pesos, alterna as matérias e os assuntos. Registrar tempo não conclui a teoria. O registro geral permanece no histórico quando surgem assuntos detalhados. |
| Mentor | Adaptação da V5. No modo adaptativo ou intensivo, bases completas e comparáveis permitem metas de prática de 88% a partir de 1,25 vez a média, 85% a partir de 0,75 e 80% abaixo disso. Metas explícitas positivas prevalecem. Sem amostra suficiente, o desempenho fica a medir. |
| Estatística | Mantém a matriz do Mentor e o intervalo de Wilson. A cobertura usa incidência quando há uma amostra compatível que soma 100%. O custo usa a mediana de pelo menos três assuntos concluídos com tempo. O acréscimo por oportunidade é limitado a 30%. |
| Revisões | A reserva varia com o prazo e a disponibilidade, limitada a 45 minutos, preservando ao menos 25 minutos para estudo quando disponíveis. |
| Objetivos | Começar do zero isola a evidência de questões. Nas opções com progresso, um assunto identificado conserva a conclusão. Uma matéria sem assuntos volta como iniciada para evitar concluir automaticamente um programa novo. O objetivo anterior mantém a conclusão. |
| Dados e atualização | Mudanças em index.html, mentor.js, study-review.js e sw.js. O plano semanal é recalculado. Não há migração do banco nem alteração no mecanismo de rotação do Drive. |

## Verificação

Execute `node --test tests/*.test.cjs` com Node 24. Foram aprovados 345 testes. Incluem 180 dias com 11 matérias, 130 sessões, três formas de trocar de objetivo e 10 mil cartões simulados por cenário. O teste adicional `node browser.cjs` usa Playwright e Chromium, com caminho opcional em CHROMIUM_PATH. Exercita cadastro, tempo manual, troca de objetivo e reabertura em largura de 390 pixels. A sincronização autenticada e o uso em aparelhos físicos não foram repetidos nesta etapa.
