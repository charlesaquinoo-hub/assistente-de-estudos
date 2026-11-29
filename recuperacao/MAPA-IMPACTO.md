# Recuperação das animações — mapa de impacto

Base estável: main, commit 09dcb588d001c07c1e3e70b30f392af404911f16. O protótipo HTML foi resgatado; a implementação anterior não foi localizada. Os 38 testes relatados anteriormente não validam uma reconstrução.

## Requisitos recuperados
- Um personagem, escolha feminino/masculino/desativado; nenhuma presença permanente durante o estudo.
- Duas comemorações: breve para concluir uma matéria; subida curta ao topo somente ao concluir todo o objetivo cadastrado. Nada de seguir o progresso passo a passo. Matéria sem total conhecido exige encerramento explícito; não inferir quantidade de aulas. Assuntos acrescentados posteriormente devem reabrir o progresso quando aplicável.
- Exibir um fogo a partir de 15 dias consecutivos e dois a partir de 100; preservar o cálculo de constância, inclusive revisão de flashcards.
- Comemorar após a persistência bem-sucedida, nunca durante carregamento, restauração ou sincronização, nem em outro objetivo/tela. Respeitar movimento reduzido e permitir desligar o personagem.

## Áreas de risco e validação
- Conclusão de matérias/objetivo, escopo, edição e adição de assuntos: não alterar planejamento, prioridades ou algoritmo de revisão.
- Persistência, backup, migração, worker e conciliação do Drive: manter contratos e dados antigos. Não publicar dados pessoais.
- Interface: sem interromper cronômetro, quiz, leitura e tutoria; preferir componente isolado, sem dependências externas; testar telas pequenas, tema, movimento reduzido, cancelamento e duplicidade.
- Cache offline: atualizar versão junto da mudança do shell.
- Validar suíte anterior e testes novos, além de navegação real. Não integrar à main se a verificação estiver incompleta; manter branch candidata recuperável.
