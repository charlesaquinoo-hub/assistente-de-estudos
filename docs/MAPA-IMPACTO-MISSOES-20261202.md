# Mapa de impacto — Missões (02/12/2026)

## Base e retorno
- **Candidata anterior à alteração:** commit `95664b240a83bbc5b68ae29a039643063068ef61`, branch `backup/candidata-antes-missoes-20261202`.
- **Backup anterior ao primeiro protótipo:** `backup/congelado-antes-missoes-20261202` no commit `ab1e53be61d9507b73a000e4de890eaf3bdfe2a3`.
- Desenvolvimento isolado: `feature/missoes-erros-reais-20261202`. **Não mesclar na main sem revisar os testes e experiência mobile.**
- Retorno: abandonar a branch experimental ou reverter o PR antes de merge; depois do merge, reverter seus commits em nova publicação, incluindo a versão do cache. Código e dados são independentes; antes de alterar dados, exportar `meus-estudos.json`.

## Impacto por arquivo
| Arquivo | Alteração | Risco |
| --- | --- | --- |
| `index.html` | Adiciona os atalhos **Meus erros** e **Missões** em `Praticar → Jogar`, roteia ações do jogo, reduz ~35% somente o tamanho do enunciado do Quiz. | Médio: interface e navegação |
| `missions.js` | Obtém IDs de `quizHistory[].missed` das rodadas concluídas; alterna cenários, dá feedback e calcula vitória em rodada de até 20 questões. | Baixo: somente leitura dos dados |
| `missions.css` | Estilo compacto, área de cenário com altura fixa, alternativas visíveis, suporte a movimento reduzido. | Baixo: estilo isolado |
| `sw.js` | Atualiza versão do cache e inclui os dois novos arquivos offline. | Médio: atualização offline |
| `scripts/browser-smoke.cjs` | Permite servir recursos locais do jogo no teste de navegador. | Baixo: infraestrutura de teste |

## Regras de negócio
1. **Quiz permanece principal e independente.** `quizPick` / `recordQuizError` continuam enviando erros ao fluxo de flashcards.
2. **FSRS não foi alterado.** Sem novo algoritmo de agendamento e sem revisões adicionais criadas pelo jogo.
3. **Missões usa apenas questões realmente erradas**, pela identidade exata (`q.id`) registrada em `plan().quizHistory[].missed`. Não usa outras questões do mesmo assunto.
4. **Objetivo isolado:** `quizHistory()` e `quizPool()` usam somente o objetivo ativo. Questões removidas ficam fora do banco disponível.
5. **Histórico preservado:** Missões não chama `persist`, `fsrsGrade`, `recordQuizError` nem atualiza o histórico do Quiz; pontuação do jogo é temporária.
6. Rodadas de até **20 questões**; **70% de acertos** vence o chefe; cenas `Água`, `Bomba` e `Chefe`; **Automático** muda de cena após cada bloco de 20 respostas, inclusive ao começar outra rodada.
7. Cronômetro de **2min30s opcional** e pausado quando a página deixa de estar visível; sem prazo, o jogador pode responder sem pressão.
8. "Meus erros" no Quiz reapresenta questões erradas do histórico, sem calendário de revisão novo. O agendamento permanece com os flashcards.

## Limitações explícitas
- O histórico legado grava erros **quando uma rodada de Quiz termina**. Erros de uma rodada abandonada antes da conclusão podem não aparecer em Missões. Não se introduziu migração de dados nem novo esquema.
- Respostas dadas em Missões não ficam salvas ao reiniciar o navegador. Isso evita tocar na sincronização e nas notas do Quiz na primeira experiência.
- Personagens e cenários são ilustrações simples, não animações avançadas.
- A candidata e a produção não recebem esta mudança enquanto o PR estiver em rascunho.

## Validação para aceite
- Sintaxe e regressões automáticas do repositório.
- Navegador com dados fictícios, inclusive celular.
- Verificar que erro do Quiz gera cartão FSRS normalmente, que apenas IDs exatos entram em Missões e que resposta em Missões não altera dados.
- Verificar troca de modo, nenhuma oscilação do layout e funcionamento sem tempo.
- Confirmação de retorno para a candidata preservada.

## Entrega da correção do cronômetro

| Arquivo | Impacto desta revisão |
| --- | --- |
| `missions.js` | Distingue questão aberta de tempo encerrado. Ao esgotar 2min30s, bloqueia respostas, mostra a solução e libera avançar. Ao redesenhar a tela, recupera o feedback e o tempo da questão encerrada. |
| `sw.js` | Atualiza o cache do aplicativo e busca os recursos da versão ao instalar. |
| `tests/missions.test.cjs` | Cobre identidade exata, repetição de IDs, última forma errada, questões removidas, limite da rodada, troca automática e meta de 70%. |
| `scripts/browser-smoke.cjs` | Joga um Quiz fictício no Chromium, confere os cartões de erro, joga Missões e compara o estado inteiro em memória e no IndexedDB. |

**Resultado local.** 149 testes passaram. O verificador de fontes, o concurso de exemplo e os oito fluxos de navegador passaram. Em área móvel de 390 × 844, o Quiz registrou erros em A e C e acerto em B do mesmo assunto. Somente A e C entraram na missão. O teste esgotou o prazo, tentou responder depois, redesenhou a tela, avançou, acertou a segunda questão e concluiu com 1/2. Cenário, enunciado, alternativas e botão de avanço conservaram a posição nos casos medidos. Bomba, Chefe e Automático também abriram sem cronômetro. Validação móvel em Chromium com dados fictícios. Teste em aparelho físico pendente.
