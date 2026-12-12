# Assistente de Estudos

Aplicativo de preparação para concursos, com planejamento adaptativo, revisão, gamificação e recursos offline.

Este repositório é destinado apenas aos arquivos públicos do aplicativo. Dados pessoais, históricos de estudo, materiais privados e credenciais não devem ser publicados aqui.

Aplicativo publicado: https://charlesaquinoo-hub.github.io/assistente-de-estudos/

A entrega de continuidade de 01/12/2026 foi publicada pelo [PR #6](https://github.com/charlesaquinoo-hub/assistente-de-estudos/pull/6), incorporado à `main` no commit [`4be6fd4`](https://github.com/charlesaquinoo-hub/assistente-de-estudos/commit/4be6fd416e3d5e93f0f15ccea564331004de8b16). A estabilização posterior à auditoria está registrada no [PR #7](https://github.com/charlesaquinoo-hub/assistente-de-estudos/pull/7), desenvolvido na branch `ajustes/estabilizacao-auditoria-20261201`. O PR reúne as alterações, os resultados dos testes e o estado da integração.

## Constância nos estudos

O indicador de dias seguidos reúne as atividades que já contavam para a sequência: sessões de foco salvas, registros de questões e revisões de flashcards avaliadas.

A sequência considera dias corridos, inclusive dias livres do planejamento. Uma atividade curta registrada pode manter a sequência; apenas abrir o aplicativo não conta. Enquanto hoje não tiver registro, a sequência de ontem continua visível. Um dia inteiro sem atividade a interrompe, sem apagar o histórico. O foguinho aparece a partir de 15 dias (🔥) e passa a duas chamas a partir de 100 dias (🔥🔥).

As revisões passam a guardar uma presença por assunto e dia local, separada da data da última revisão usada pelo agendamento. Assim, revisar novamente ou excluir o cartão não apaga a presença anterior. Várias revisões do mesmo assunto no mesmo dia continuam contando como um único dia.

Backups anteriores continuam aceitos. Ao carregá-los, o aplicativo preserva os dias que ainda puder comprovar pelas datas de última revisão; não inventa revisões que já foram sobrescritas. A coleção opcional `reviewDays` participa do backup e da conciliação do Drive, incluindo adições simultâneas e remoções relativas à base. Assuntos compartilhados entre objetivos mantêm o escopo compartilhado existente.

As datas continuam seguindo o fuso local do aparelho. Mudar de fuso pode reinterpretar datas legadas baseadas em timestamp; este ajuste não introduz um fuso fixo nem reconstrói esse histórico.

## Navegação e acervo

Em telas de até 620 px, a barra inferior mantém **Painel, Hoje, Flashcards, Praticar e Mais**, nessa ordem. **Mais** reúne Semana, Assuntos, PDF e resumo, Edital e IA, Objetivos e Acompanhamento. O menu superior continua no desktop, e a entrada padrão permanece no Painel.

Em **Flashcards**, a fila de revisão é separada dos totais de Anki guardados neste aparelho: total do objetivo atual, liberados e aguardando liberação. Cartões de outros objetivos são informados separadamente. Os totais aparecem mesmo quando são zero; não representam uma confirmação de sincronização. O estado do Drive acompanha as notificações reais da conexão. **Ver acervo** encontra os cartões do objetivo, inclusive os retidos e os que têm revisão futura, e limpa filtros antigos ao entrar por esse atalho.

Para trazer cartões do NotebookLM, use **Flashcards → Adicionar e organizar cartões → Importar CSV**. Escolha o CSV, a matéria e um assunto já cadastrado no objetivo atual; confira a prévia antes de salvar. O importador lê pergunta e resposta (por exemplo, `Front,Back,Tags`; Tags não são importadas). Ele ignora perguntas já cadastradas no assunto, pares idênticos no objetivo e perguntas repetidas no lote. Não sobrescreve cartões nem cria assuntos. O botão **Importar Anki** continua separado.

Se uma sincronização receber alterações enquanto uma janela estiver aberta, a tela atualiza ao fechar a janela. O formulário em uso é preservado. Essa atualização de interface não altera a conciliação nem a gravação dos dados.

Em **Assuntos**, a busca aceita nomes de matérias e assuntos, sem exigir acentos. Busca, filtro e grupos abertos ficam separados por objetivo durante a navegação. A expansão temporária dos resultados não substitui os grupos que estavam abertos antes da busca. Esses estados de interface não entram no backup.

A configuração técnica da conexão fica em **Objetivos → Configuração avançada da conexão**. As comemorações mantêm os dois momentos já existentes e a preferência **Objetivos → Preferências de exibição → Mostrar comemorações**, salva neste navegador.

## Tutoria sob demanda

Use **Pedir tutoria** em Hoje, **Ajuda com esta pergunta** no quiz, **Ajuda com este cartão** nos flashcards ou **Ajuda com o trecho** na leitura de PDF.

1. Confira o assunto e escreva seu pedido.
2. Escolha **Preparar prévia** para ver o pacote completo.
3. Use **Copiar pacote** ou **Baixar pacote** para levá-lo à conversa de IA de sua preferência.
4. Se desejar usar a chave já configurada em **Edital e IA**, abra **Enviar ao Gemini (opcional)** e clique em **Enviar ao Gemini**.

Abrir, preparar, copiar ou baixar o pacote não chama uma IA. O envio opcional ao Gemini exige uma ação própria e pode estar sujeito aos limites ou à cobrança do provedor. É possível cancelar a consulta ou fechar a janela.

O protocolo embutido `tutor-estudos-v1.0` inclui orientações pedagógicas e um contexto limitado ao pedido: assunto, objetivo, autoavaliação, amostra de questões inéditas e material selecionado. Não exporta a chave, credenciais, histórico completo ou outros objetivos. Versos e gabaritos só entram se já estavam abertos; ficam identificados como referência do material, não como resultado do estudante.

A resposta aparece como texto e não é aplicada ao plano, notas, revisões ou pontuação. Esta versão atende um pedido por vez; não mantém uma conversa persistente. O transporte da tutoria é separado da análise de edital.

## Restauração e conflitos do Drive

Ao usar **Objetivos → Cópia dos seus estudos → Restaurar cópia**, o aplicativo pausa o envio ao Drive antes de substituir o histórico local. A pausa permanece após recarregar, reconectar e voltar à janela. Estudar e salvar neste aparelho continuam disponíveis. A restauração é interrompida se o navegador não conseguir guardar essa pausa.

Para retomar, conecte à conta correta e use **Conferir e usar este aparelho**. O aplicativo consulta as versões atuais do Drive e apresenta um resumo para confirmar que o histórico deste aparelho será a referência. Cancelar a conferência não envia uma nova versão. Encerre qualquer cronômetro antes de iniciar a recuperação.

A confirmação cria uma nova revisão no Drive, com as revisões anteriores como ancestrais; os arquivos anteriores permanecem preservados. A operação não escolhe automaticamente quais cartões ou atividades combinar. Por isso, a cópia local deve ter sido conferida antes dessa escolha. Se o histórico local ou as versões remotas mudarem durante a conferência, ela precisa ser refeita. Falhas de gravação ou alterações concorrentes mantêm a pausa.

O fluxo normal de conciliação continua disponível quando não há uma restauração pendente. Conflitos na lista de objetivos recebem uma orientação legível e acesso à conferência, em vez de mostrar apenas um caminho interno dos dados. Cópias de estudo e materiais pessoais nunca fazem parte deste repositório público.

## Verificação de regressões

Requer Node.js 20 ou superior, sem instalar pacotes:

```sh
node --test tests/*.test.cjs
```

A suíte verifica conservação e validação de dias, migração de backups, agendamento FSRS, escopo dos objetivos, propriedade do cronômetro, conciliação no worker do Drive, isolamento da tutoria, contagens do acervo e busca de assuntos. Inclui o recebimento de alterações do Drive com uma janela aberta e a atualização após seu fechamento. A estabilização acrescenta contratos de conexão, gravação, exportação, evidências da IA, planejamento e acompanhamento. As operações externas são simuladas; os testes não usam contas nem dados pessoais.

O workflow `.github/workflows/regressao.yml` reúne verificação da fonte, testes de contrato e um job de navegador com Playwright/Chromium e dados fictícios. Confira as execuções associadas ao commit nos checks do PR #7 ou na página Actions do repositório. Autenticação Google, conta Drive, cota Gemini e sincronização entre aparelhos reais exigem validação própria.

## Atualização e retorno de versão

O cache do aplicativo tem versão própria. A atualização não força o recarregamento de uma sessão aberta: feche as abas antigas e reabra o aplicativo para a nova versão assumir o cache offline.

Referência de recuperação anterior aos ajustes de interface de 30/11/2026: commit `adcedd30b79a55824d26f5681439fa3a11cd7052`, preservado na branch `backup/interface-20261130-adcedd3`.

Referência anterior à proteção de restauração e recuperação do Drive: commit `f633d947c27430ac054f41aaf02c87435f47443c`, preservado na branch `backup/sincronizacao-20261130-f633d94`.

Antes de publicar uma atualização, mantenha um backup dos estudos. Para retornar o código, reverta o commit da atualização e publique novamente, usando uma nova versão de cache. O campo adicional de presenças não altera o banco local nem as estruturas de agendamento existentes. Restaurar um backup substitui os dados conforme o fluxo já existente e deve ser uma decisão separada do retorno do código.

## Publicação e estabilização de 01/12/2026

A branch `ajustes/entrega-completa-20261201` originou a entrega publicada pelo PR #6. Ela reuniu proteção de importação de concursos, reaproveitamento de estudos, leitura local/por IA de editais, incidências com vínculo explícito e cópias automáticas com retenção. O registro dessa entrega permanece em [ENTREGA-20261201.md](docs/ENTREGA-20261201.md).

A estabilização parte da publicação `4be6fd4`, conservada na branch `backup/antes-estabilizacao-20261201-4be6fd4`. Seu mapa A01–A12 está em [ESTABILIZACAO-20261201.md](docs/ESTABILIZACAO-20261201.md), com as funções afetadas, decisões e limites de validação. Entre os ajustes estão a confirmação durável de substituições do histórico, a atualização da semana ao concluir assuntos e o uso do mesmo escopo de tempo no Painel e no acompanhamento.

Na estabilização, **Horas da semana** considera todo o tempo válido do objetivo, incluindo prática complementar. A cobertura do edital continua separada. O PDF de acompanhamento identifica o objetivo do snapshot, e pausar atualizações conserva o link e permite gerenciar os acessos existentes pela conexão já autorizada ou pelo Drive. Reativar exige uma nova sincronização.

A importação de concurso usa `commitStudyReplacement`, compartilhando com a restauração o contrato de só apresentar o novo histórico após a confirmação da gravação. Os testes incluem falha de gravação, espera pelo commit e reabertura de um objetivo já importado.

Consulte também [o mapa de impacto da entrega anterior](docs/MAPA-IMPACTO-20261201.md), [o formato JSON e seu validador](docs/FORMATO-CONCURSO.md) e [a política de cópias automáticas](docs/COPIAS-AUTOMATICAS.md).

```sh
node scripts/verificar-fonte.cjs
node --test tests/*.test.cjs
node scripts/validar-concurso.cjs examples/concurso-modelo.json
```

O exemplo de concurso e os acervos usados nos testes são fictícios. Os casos com 4.415 cartões são testes de escala com 4.407 registros Anki e 8 pessoais sintéticos; não demonstram acesso ou conferência do acervo real do usuário. Nenhum arquivo de estudos pessoais faz parte desta entrega.
