# Leitura de edital: implementação e limites

## Fluxo entregue

- PDF e TXT alimentam uma conferência local. Nenhum estudo ou objetivo é modificado durante a leitura.
- O leitor local reconhece disciplinas e itens numerados, inclusive uma única disciplina, títulos quebrados em linhas e subitens. Disciplinas repetidas conservam os itens divergentes; não escolhe automaticamente apenas o maior texto.
- Havendo cabeçalhos explícitos de mais de um cargo, o usuário seleciona o cargo antes de usar o programa local. A análise da IA também retira seções explicitamente identificadas de outros cargos.
- **Ler sem IA** permite refazer essa leitura após escolher o cargo. **Analisar com IA** é uma ação separada; somente ela envia texto ao Gemini.
- Cada trecho da consulta mantém o índice original de sua página. Páginas grandes são divididas com sobreposição, sem cortar a cauda do documento. As consultas são sequenciais.
- Respostas interrompidas por limite de saída são recusadas e o trecho é subdividido. Respostas bloqueadas, JSON inválido, citações sem correspondência literal, assuntos fora do trecho e falta de confirmação de páginas impedem concluir a análise.
- Uma falha de cota interrompe a análise. As partes válidas permanecem em memória nesta sessão para a próxima tentativa; não há insistência automática sobre a cota. Fechar ou recarregar a aba descarta esse cache.
- **Cancelar análise** interrompe a chamada. Trocar o documento/cargo durante uma resposta pendente também impede aplicar essa resposta.
- A análise completa preenche apenas o rascunho. O usuário confere disciplinas, assuntos, fontes e pesos antes de criar/atualizar o objetivo.

## Pesos e completude

A leitura local deixa pesos e quantidades de questões vazios. A IA precisa citar a disciplina junto da medida; um total genérico de questões não pode virar a quantidade de cada matéria. Medidas conflitantes ficam sem valor e exigem conferência. A lista local serve de verificação adicional das disciplinas e assuntos extraídos por IA quando o formato permite essa comparação.

O resultado continua exigindo conferência humana de fidelidade ao PDF: citações existentes e confirmação de partes não provam, sozinhas, que um modelo extraiu todo o programa. Páginas sem texto extraível são sinalizadas, inclusive em PDFs mistos; imagens e PDFs digitalizados precisam passar por OCR. O limite de 50 MB por arquivo e de 180 partes é informado com erro, sem truncar o conteúdo.

## Gemini

O padrão para novas configurações é `gemini-3.5-flash-lite`. Preferências de modelo já salvas não são substituídas. Chave e modelo continuam configuráveis no aparelho; a chave fica fora dos pacotes, backups e dados sincronizados.

Verificação em 01/12/2026 nas fontes oficiais:

- [Notas de versão](https://aistudio.google.com/docs/changelog): a partir de 01/12/2026 o identificador `gemini-2.5-flash` é roteado para `gemini-3.5-flash-lite`.
- [Preços e faixa gratuita](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite): a elegibilidade depende do modelo e da conta.
- [Limites da API](https://aistudio.google.com/docs/rate-limits): quotas por projeto, limites de requisições e tokens; os limites ativos devem ser conferidos no AI Studio.
- [GenerateContent](https://aistudio.google.com/api-reference/generate-content): resposta JSON e motivos de término, incluindo `STOP`, `MAX_TOKENS` e `CONTINUATION`.

## Verificação realizada

`node --test tests/exam-import.test.cjs` cobre leitor local, separação por cargo, retenção de texto de documentos extensos, recursos da extração PDF, fluxo de seleção do arquivo, consultas por partes, limite de saída, cota e retomada, cancelamento, resposta atrasada, fontes e medidas. O transporte Gemini e a biblioteca PDF são simulados nesses testes. Os handlers reais do aplicativo são executados, sem contas, chaves de produção nem dados pessoais.

O arquivo original de Auditor-Fiscal e a chave pessoal não estão presentes neste checkout. Portanto, estes testes não representam uma consulta real ao Gemini nem a conferência integral daquele PDF específico.
