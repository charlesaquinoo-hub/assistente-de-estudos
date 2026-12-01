# Importação segura de concursos

Para acrescentar um concurso, importe o `assistente-concurso-v1` em **Edital e IA → Criar objetivo**. O objetivo anterior, os cartões e o histórico são preservados. **Atualizar objetivo atual** serve para revisar o programa do mesmo objetivo; a atualização com nome de outro cargo é bloqueada. **Restaurar cópia** trabalha com o backup completo dos estudos e substitui o histórico local após conferência.

Antes de importar, exporte também `meus-estudos.json` em Objetivos. O aplicativo valida a configuração, cria uma cópia recuperável do histórico anterior e confirma a gravação local do candidato antes de exibir o novo estado. Mudanças concorrentes são verificadas; uma falha de gravação não deve apresentar o candidato como uma importação concluída. Em modo de proteção do armazenamento, use as opções de exportação antes de reabrir o aplicativo.

Assuntos idênticos podem reaproveitar progresso e tempo registrado. Materiais de disciplinas equivalentes com títulos diferentes ficam em prática complementar; essa vinculação não transfere automaticamente todo o desempenho nem conta como conclusão do novo edital.

## Leitura e conferência do edital

O Gemini recebe o **texto extraído** do documento, com os índices originais de página. A falha em separar disciplinas pelo leitor local não impede a análise pelo Gemini. PDFs grandes são processados em partes, com sobreposição quando necessária, confirmação das páginas de cada resposta e rejeição de respostas truncadas. Um trecho interrompido por limite de saída é subdividido; falhas de cota ou cancelamento não aplicam um resultado parcial ao objetivo.

Essas verificações protegem o fluxo de leitura, mas não provam que o modelo transcreveu integralmente o programa. A resposta aceita preenche um rascunho para conferir cargo, disciplinas, assuntos, fontes e medidas. Evidências numéricas ambíguas ficam pendentes. Compare o resultado com o documento antes de criar ou atualizar o objetivo.

**PDFs compostos por imagens precisam passar por OCR.** Esta implementação não envia o PDF binário nem suas imagens ao Gemini. Em documentos mistos, páginas sem texto extraível são sinalizadas e também precisam de conferência. Os limites de tamanho e de quantidade de partes geram erro explícito, sem cortar silenciosamente o restante do arquivo.

Os testes automatizados executam funções e handlers reais com documentos, respostas de IA e transporte simulados. Eles não substituem uma consulta real ao Gemini nem certificam a fidelidade de um edital específico.
