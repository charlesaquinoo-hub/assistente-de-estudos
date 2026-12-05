# Retenção de versões do Assistente de Estudos: protótipo isolado

Este código não é chamado pelo Assistente em produção e não usa conta externa. A sincronização guarda revisões em arquivos binários de `appDataFolder`. O ID de cada arquivo é uma possível base de um aparelho offline; excluir nós desse grafo não é seguro. O protótipo reconstrói revisões antigas mantendo seu ID e seus vínculos. Preserva checkpoints completos, oito revisões recentes e cópias diárias/semanais; adia ramos e ambiguidades. Compara SHA-256 da base e do resultado, confirma a versão remota antes da troca e só aceita economia material. Não envia exclusões.

## Antes de conectar à sincronização real

1. Confirmar no navegador que o endpoint usado pelo aplicativo aceita atualização condicional efetiva (uma versão obsoleta deve falhar sem sobrescrever). O contrato do adaptador de teste não é prova de suporte HTTP no appDataFolder.
2. Exercitar duas instâncias do app, uma desatualizada e outra atualizada, primeiro em conta descartável. Instâncias antigas não entendem o formato compacto. Implementar migração que preserve rollback e não confunda uma base compacta com ausência de histórico; só ativar a escrita após validar e distribuir o leitor.
3. Confirmar que o Drive libera cota de fato depois da retenção nativa da revisão anterior. Redução do conteúdo enviado não é economia de quota instantânea.
4. Não acionar a manutenção em contas pessoais durante os testes.

Execute: `node --test tests/drive-retention.test.cjs` se os arquivos estiverem em `tests/`.
