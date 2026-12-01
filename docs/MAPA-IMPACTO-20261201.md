# Entrega de continuidade — mapa de impacto

Base conferida: `fc5a2007fb01ce9e410be0fc72657aa3fe842e60` (main). Entrega em branch separada; sem publicação.

## Decisões preservadas

- Navegação móvel: Painel → Hoje → Flashcards → Praticar → Mais.
- Histórico, cartões Anki/pessoais, agendamento FSRS, revisões e dias de estudo não podem ser zerados por importação de concurso.
- Analista e Auditor são objetivos distintos. A opção Criar objetivo conserva o anterior; Atualizar exige o mesmo nome normalizado.
- Matérias manuais, inclusive sem tópicos ou quantidade de aulas, continuam válidas.
- Comemorações breves e opcionais, foguinho a partir de 15/100 dias e tutoria somente acionada pelo usuário permanecem.
- Pesos oficiais, quantidades históricas e incidências de uma amostra têm origens diferentes e devem ser identificados.
- Arquivos pessoais, credenciais e o acervo real do usuário não pertencem a este repositório público.

## Dependências e riscos antes das alterações

| Fluxo | Dependências reais | Mudança necessária | Verificação |
| --- | --- | --- | --- |
| JSON → rascunho → objetivo | leitura JSON, makePlan, applyPreset, startContest/updateContestPlan, persist | validação, origem, guarda por nome, cópia antes da alteração, confirmação de gravação | criar Auditor preservando Analista e 4.415 cartões sintéticos; falhas sem mutação |
| Reaproveitamento | IDs globais, bindings por objetivo, cards/logs globais, focusHistory/stages por objetivo | usar objetivo de origem explícito; incluir assuntos com estudo; reaproveitar progresso apenas por identidade exata | revisões e dados anteriores idênticos, cobertura complementar separada |
| PDF/TXT → análise | extractPages, parser local, Gemini, validação de citações | conectar parser, dividir documentos longos, impedir truncamento silencioso | parser, extração simulada e respostas de API simuladas |
| Ranking → prioridade | dados históricos, incidence, planningContext, viewPriorityRanking | exibir histórico sem pesos; vincular referência com escolha explícita | fonte, escopo, cargo e cálculo separados |
| Cópias → restauração | IndexedDB, scheduleSave, restoreStudyBackup, pausa Drive | retenção de cópias recuperáveis confirmadas; manter ancestrais do DAG | falhas de gravação, concorrência, retenção e restauração |
| Offline | sw.js, scripts locais | incluir módulos e renovar cache ao integrar | carregamento e reabertura offline |

## Evidência recuperada

A branch `feat/edital-gemini-preservacao-20261201` continha somente documentação. A branch `feature/importador-programatico-20261201` continha somente um parser ainda não chamado pelo aplicativo. A suíte da base passou em 50 testes.

O arquivo original `concurso_rfb_auditor_provisorio.json` e seu PDF não foram encontrados nos arquivos acessíveis nesta retomada. Os números 14 disciplinas/880 tópicos e 4.415 cartões são referências trazidas pelo usuário, não uma conferência do arquivo ou do acervo real nesta execução. Os testes de preservação usam dados sintéticos na mesma escala.

## Limites de validação

Os testes locais e de navegador usam dados fictícios. Autenticação OAuth, disponibilidade/cota do Gemini e sincronização entre aparelhos pessoais só podem ser comprovadas com a conta correspondente. Nenhuma consulta ao acervo real, restauração de conta ou publicação é necessária para preparar esta versão.
