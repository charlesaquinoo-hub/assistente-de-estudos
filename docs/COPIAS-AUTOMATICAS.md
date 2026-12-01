# Cópias automáticas e retenção

## O que esta versão faz

O aplicativo cria cópias locais de recuperação no IndexedDB já utilizado pelos estudos, sem alterar a versão do banco nem o formato do histórico. As cópias são criadas ao iniciar um navegador com dados válidos e depois de uma gravação bem-sucedida, respeitando o intervalo de 30 minutos. Não existe temporizador de fundo quando o aplicativo está fechado.

Além dessas cópias automáticas, `createStudyCheckpoint('antes-importacao', snapshot)` permite guardar o estado anterior à importação de um concurso. A restauração de arquivos e de cópias automáticas guarda obrigatoriamente o estado anterior com o motivo `antes-restauracao`. Se essa cópia não puder ser gravada, a substituição é interrompida.

A restauração e a importação gravam o candidato antes de trocar o histórico visível. Durante essa transação, entradas e ações de estudo ficam temporariamente bloqueadas. Se a primeira gravação falha, a cópia anterior continua em memória, no histórico principal e no checkpoint. O helper `commitStudyReplacement(next,{previous,edit})` verifica a referência, a versão de edição e o conteúdo anterior, confirma a escrita e só depois atualiza `state`, renderiza e agenda sincronização. Um produtor assíncrono que ainda altere o estado durante a espera impede a substituição visível e provoca uma gravação compensatória da edição mais recente.

Se essa gravação compensatória também falhar depois de o candidato ter sido gravado, o histórico principal pode conter o candidato. A edição mais recente permanece em memória para exportação, e a cópia anterior continua no checkpoint. O aplicativo entra em **Estudos em proteção** e comunica a falha, sem anunciar sucesso; nesse caso, baixe a cópia exibida antes de recarregar.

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

As cópias locais continuam sujeitas à limpeza de dados do navegador. A opção **Exportar cópia** permanece disponível para guardar o histórico fora do aparelho.

## Armazenamento indisponível e cópias legadas

Se IndexedDB não puder ser aberto ou uma gravação falhar, o aplicativo entra em **Estudos em proteção**. Não usa localStorage para continuar gravando: isso impediria a conferência de revisão entre abas e a gravação atômica do histórico com a base do Drive. As ações de estudo ficam bloqueadas. Um painel separado permite baixar a cópia exibida, baixar o conteúdo original da compatibilidade quando disponível e reabrir o aplicativo. A cópia exibida não é anunciada como a versão mais recente quando o armazenamento principal não pôde ser lido.

O conteúdo de `assistente-estudos-v1` e o vínculo legado do Drive não são apagados nem sobrescritos. Na primeira migração para um banco vazio, são mantidos no formato original e a fonte é registrada por checksum. Quando o banco já contém estudos e uma fonte legada diferente é encontrada, o aplicativo conserva o histórico IndexedDB ativo e cria uma cópia identificada como **Recuperada do armazenamento de compatibilidade**. Não escolhe automaticamente qual é a versão certa. A versão legada original também pode ser baixada em **Cópias automáticas**, inclusive se não houver espaço para criar o checkpoint. Um marcador no próprio IndexedDB evita gerar novamente a mesma cópia a cada abertura; uma alteração posterior do legado por uma versão antiga volta a ser detectada.

O marcador usa um registro adicional no mesmo object store, sem alterar a versão do banco ou o formato do histórico. Arquivos de backup e acervos antigos continuam compatíveis.

## Identidade e conciliação do Drive

Uma sincronização fixa a conexão desde o início e a passa explicitamente por consultas, leitura de revisões e envio. Mudança de conexão interrompe o fluxo antes de reaproveitar dados com outra credencial. A autenticação permite uma tentativa pendente por vez e descarta callbacks de gerações anteriores. Se um POST já tiver sido enviado antes de a conexão mudar, ele pertence à conta original; a operação não confirma o vínculo local usando a nova conexão.

Para reconciliar dois ramos, o aplicativo identifica o ancestral comum mais recente no grafo, sem depender da ordem de uma busca. Quando há múltiplas bases comuns independentes, pausa para conferência e preserva todas as revisões; não escolhe arbitrariamente uma base.

## Verificações

`node --test tests/*.test.cjs` inclui compressão e recuperação de uma base **sintética** com 4.415 cartões (4.407 com identificação Anki e 8 pessoais), retenção limitada, transação abortada por quota, conteúdo corrompido, índice inválido, gravações concorrentes, relógio corrigido, suporte sem compressão e preservação do histórico principal. Os testes de restauração também verificam que falha no checkpoint ou edição concorrente impede a substituição.

Não foram usados registros pessoais nem uma conta real do Drive nesses testes.

`tests/storage-sync-safety.test.cjs` acrescenta regressões para callbacks OAuth obsoletos, mudança de conta em cada fronteira importante do envio, fluxo normal com identidade fixa, grafo após merges e bases ambíguas, recuperação sem escrita em duas abas, retorno do IndexedDB com 4.415 cartões legados, fonte legada alterada, quota na recuperação, proteção de edição durante o commit e falha do commit da restauração. Usa funções reais, validação real do histórico, compressão real, armazenamento transacional e HTTP simulados. Não substitui validação de OAuth ou interação visual em navegador real.
