# Assistente de Estudos

Aplicativo de preparação para concursos, com planejamento adaptativo, revisão, gamificação e recursos offline.

Este repositório é destinado apenas aos arquivos públicos do aplicativo. Dados pessoais, históricos de estudo, materiais privados e credenciais não devem ser publicados aqui.

Aplicativo publicado: https://charlesaquinoo-hub.github.io/assistente-de-estudos/

## Constância nos estudos

O indicador de dias seguidos reúne as atividades que já contavam para a sequência: sessões de foco concluídas, registros de questões e revisões de flashcards. O símbolo 🔥 acompanha o número de dias.

As revisões passam a guardar uma presença por assunto e dia local, separada da data da última revisão usada pelo agendamento. Assim, revisar novamente ou excluir o cartão não apaga a presença anterior. Várias revisões do mesmo assunto no mesmo dia continuam contando como um único dia.

Backups anteriores continuam aceitos. Ao carregá-los, o aplicativo preserva os dias que ainda puder comprovar pelas datas de última revisão; não inventa revisões que já foram sobrescritas. A coleção opcional `reviewDays` participa do backup e da conciliação do Drive, incluindo adições simultâneas e remoções relativas à base. Assuntos compartilhados entre objetivos mantêm o escopo compartilhado existente.

As datas continuam seguindo o fuso local do aparelho. Mudar de fuso pode reinterpretar datas legadas baseadas em timestamp; este ajuste não introduz um fuso fixo nem reconstrói esse histórico.

## Tutoria sob demanda

Use **Pedir tutoria** em Hoje, **Ajuda com esta pergunta** no quiz, **Ajuda com este cartão** nos flashcards ou **Ajuda com o trecho** na leitura de PDF.

1. Confira o assunto e escreva seu pedido.
2. Escolha **Preparar prévia** para ver o pacote completo.
3. Use **Copiar pacote** ou **Baixar pacote** para levá-lo à conversa de IA de sua preferência.
4. Se desejar usar a chave já configurada em **Edital e IA**, abra **Enviar ao Gemini (opcional)** e clique em **Enviar ao Gemini**.

Abrir, preparar, copiar ou baixar o pacote não chama uma IA. O envio opcional ao Gemini exige uma ação própria e pode estar sujeito aos limites ou à cobrança do provedor. É possível cancelar a consulta ou fechar a janela.

O protocolo embutido `tutor-estudos-v1.0` inclui orientações pedagógicas e um contexto limitado ao pedido: assunto, objetivo, autoavaliação, amostra de questões inéditas e material selecionado. Não exporta a chave, credenciais, histórico completo ou outros objetivos. Versos e gabaritos só entram se já estavam abertos; ficam identificados como referência do material, não como resultado do estudante.

A resposta aparece como texto e não é aplicada ao plano, notas, revisões ou pontuação. Esta versão atende um pedido por vez; não mantém uma conversa persistente. O transporte da tutoria é separado da análise de edital.

## Verificação de regressões

Requer Node.js 20 ou superior, sem instalar pacotes:

```sh
node --test tests/regression.test.cjs
```

A suíte verifica conservação e validação de dias, migração de backups, agendamento FSRS, escopo dos objetivos, propriedade do cronômetro, conciliação no worker do Drive e isolamento da tutoria. As chamadas de IA são simuladas; os testes não usam contas nem dados pessoais. A apresentação visual, autenticação real e disponibilidade dos provedores precisam de verificação própria.

## Atualização e retorno de versão

O cache do aplicativo tem versão própria. A atualização não força o recarregamento de uma sessão aberta: feche as abas antigas e reabra o aplicativo para a nova versão assumir o cache offline.

Antes de publicar uma atualização, mantenha um backup dos estudos. Para retornar o código, reverta o commit da atualização e publique novamente, usando uma nova versão de cache. O campo adicional de presenças não altera o banco local nem as estruturas de agendamento existentes. Restaurar um backup substitui os dados conforme o fluxo já existente e deve ser uma decisão separada do retorno do código.
