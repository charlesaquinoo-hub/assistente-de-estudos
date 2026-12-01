# Cópias automáticas e retenção

## O que esta versão faz

O aplicativo cria cópias locais de recuperação no IndexedDB já utilizado pelos estudos, sem alterar a versão do banco nem o formato do histórico. As cópias são criadas ao iniciar um navegador com dados válidos e depois de uma gravação bem-sucedida, respeitando o intervalo de 30 minutos. Não existe temporizador de fundo quando o aplicativo está fechado.

Além dessas cópias automáticas, `createStudyCheckpoint('antes-importacao', snapshot)` permite guardar o estado anterior à importação de um concurso. A restauração de arquivos e de cópias automáticas guarda obrigatoriamente o estado anterior com o motivo `antes-restauracao`. Se essa cópia não puder ser gravada, a substituição é interrompida.

Em **Objetivos → Cópia dos seus estudos → Cópias automáticas**, o usuário pode conferir datas e quantidades de cartões, baixar um JSON completo ou restaurar a versão escolhida. Restaurar continua pausando o Drive até a conferência explícita dos históricos.

## Política

- Até 8 cópias mais recentes.
- Até 1 cópia em cada um dos 7 períodos diários mais recentes.
- Até 1 cópia em cada um dos 4 períodos semanais mais recentes.
- A união dessas seleções conserva no máximo 19 cópias; as sobreposições normalmente resultam em menos arquivos.
- Os períodos são intervalos fixos de 24 horas e 7 dias, calculados em UTC; a interface exibe data e hora locais.
- A cópia recém-criada é mantida mesmo se o relógio do aparelho tiver sido corrigido para trás.

As cópias são comprimidas com gzip quando o navegador oferece suporte, com alternativa JSON. Cada cópia é decodificada e validada antes da gravação e tem um checksum SHA-256 conferido quando é aberta. A nova cópia, a atualização do índice e a remoção das excedentes pertencem à **mesma transação IndexedDB**. Falha de espaço, interrupção ou abortamento revertem inclusive as remoções. A rotação nunca começa apagando as cópias antigas para tentar liberar espaço.

Os registros `history`, sua revisão de concorrência e o identificador da base do Drive não são alterados pela retenção. As cópias não incluem a chave Gemini nem o token OAuth, pois esses valores não pertencem ao estado de estudos.

## Relação com o Drive

Esta é a retenção das cópias de recuperação **deste navegador**. Os arquivos `estudos-revisao-v1` do Drive formam um grafo de revisões imutáveis usado na conciliação entre aparelhos. Um aparelho que permaneceu offline pode precisar de uma revisão antiga como base exata para combinar alterações.

Por isso, esta implementação não apaga nem modifica essas revisões remotas. Limitar arbitrariamente os ancestrais do grafo por quantidade ou idade quebraria a compatibilidade com aparelhos offline e versões antigas. Uma futura compactação desse grafo requer um protocolo de migração e identificação de aparelhos; não é a mesma operação que rotacionar cópias de recuperação.

As cópias locais continuam sujeitas à limpeza de dados do navegador. A opção **Exportar cópia** permanece disponível para guardar o histórico fora do aparelho. Se IndexedDB estiver indisponível, os estudos continuam no modo de compatibilidade existente; operações que exigem uma cópia de segurança são interrompidas com orientação para exportar e verificar o armazenamento.

## Verificações

`node --test tests/*.test.cjs` inclui compressão e recuperação de uma base **sintética** com 4.415 cartões (4.407 com identificação Anki e 8 pessoais), retenção limitada, transação abortada por quota, conteúdo corrompido, índice inválido, gravações concorrentes, relógio corrigido, suporte sem compressão e preservação do histórico principal. Os testes de restauração também verificam que falha no checkpoint ou edição concorrente impede a substituição.

Não foram usados registros pessoais nem uma conta real do Drive nesses testes.
