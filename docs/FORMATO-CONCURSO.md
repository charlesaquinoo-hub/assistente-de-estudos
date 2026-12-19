# Configuração portátil de concurso

Formato público: `assistente-concurso-v1`. Referência executável: `validateContestPreset` em `index.html`; validador local `scripts/validar-concurso.cjs`; exemplo fictício em `examples/concurso-modelo.json`.

Esse arquivo descreve um concurso. Ele não é uma cópia dos estudos e não contém cartões, revisões, sessões ou credenciais. Para preservar/restaurar dados pessoais, use **Cópia dos seus estudos**.

## Campos

| Campo | Tipo e significado |
| --- | --- |
| `format` | Texto obrigatório, exatamente `assistente-concurso-v1`. |
| `name` | Nome do objetivo e cargo; obrigatório, até 240 caracteres. Atualizar exige o mesmo nome normalizado do objetivo ativo. |
| `source` | Origem do programa: título, ano, endereço e/ou páginas. Se ausente, o nome do JSON é usado como referência. |
| `examDay` | Texto opcional com orientações verificadas para o dia da prova. Não é a data usada para o prazo da estratégia. |
| `groups` | Lista obrigatória de 1 a 200 disciplinas. Nomes sem duplicatas após normalização. |
| `groups[].name` | Nome da disciplina ou bloco oficial. |
| `groups[].body` | Assuntos em texto, um por linha. Preserve a redação e a numeração do documento. Pode ser vazio para uma matéria sem assuntos cadastrados. |
| `groups[].weight` | Pontos totais oficiais/informados do bloco, número não negativo. Use `null` quando desconhecido; não use zero para representar ausência. |
| `groups[].questions` | Quantidade de questões no documento atual: inteiro positivo ou `null`. |
| `groups[].historicalQuestions` | Quantidade histórica: inteiro positivo ou `null`. Exige `historicalSource`. |
| `groups[].historicalSource` | Fonte e ano da quantidade histórica. Não transforma esse número em peso do próximo concurso. |
| `groups[].source`, `note` | Fonte da disciplina e observações para conferência. |
| `groups[].basis` | `pontos` para pontos informados; `historico` para uma referência histórica. Pode ser omitido. |
| `groups[].category` | Classificação opcional `exatas` ou `humanas`. |
| `groups[].parts` | Divisões de um bloco: objetos com `name`, `share` e `source`. Proporções só devem ser informadas com fonte. |
| `incidences` | Lista opcional de percentuais por assunto; veja abaixo. |
| `strategy` | `{mode,deadline,coverage,unknownShare}`: modo `original`, `adaptive` ou `intensive`; data `YYYY-MM-DD` ou vazia; cobertura de 1 a 100; reserva para desconhecidos de 0 a 100. |
| `capacity` | `{auto,minutes,block}`: sete minutos diários na ordem domingo–sábado (0 a 720 cada), bloco de 1 a 180 minutos. |
| `minimums` | Objeto nome exato da disciplina → mínimo percentual de 0 a 100. |
| `startingLevels` | Objeto nome exato da disciplina → `novo`, `basico`, `intermediario` ou `avancado`. |
| `examRules` | Regras opcionais de prova, validadas integralmente na importação de um arquivo novo; veja os tipos e limites abaixo. Use somente regras verificadas para o cargo/documento indicado. |

## Incidências

Cada registro contém `group`, `topic`, `value`, `source`. `group` e `topic` devem corresponder a uma disciplina e a uma linha do programa; diferenças apenas de acentos/maiúsculas são normalizadas. Cada assunto aceita um registro.

`value` é um número entre 0 e 100 ou `null`. Um número, inclusive zero, exige fonte não vazia. `null` significa dado ausente. O campo `scope` explicita a base: `materia`, `bloco` ou `prova`. `sampleGroup` identifica a matéria/categoria da amostra. `priority` admite 0.5, 1 ou 2 e `prerequisites` é uma lista de nomes de assuntos.

`sampleId` é um identificador opcional da amostra: texto não vazio, com até 240 caracteres. Use o mesmo identificador somente quando os percentuais tiverem a **mesma amostra e o mesmo denominador**, ainda que as citações apontem para páginas ou categorias diferentes. Por exemplo, `"sampleId":"fgv-2022-portugues-amostra-a"` pode identificar uma única base conferida. Cargo, banca, período e população da amostra devem estar documentados na fonte; compartilhar o identificador não torna duas bases diferentes comparáveis.

O ranking e a cobertura acumulada do modo intensivo usam a mesma identidade, considerando disciplina do objetivo, `sampleGroup`, `scope` e `sampleId`. O identificador é preservado ao importar e exportar. Em registros antigos sem esse campo, a fonte normalizada distingue as amostras. O catálogo histórico incorporado possui uma identidade comum entre suas citações de páginas e categorias, mantendo separados os escopos e as matérias. Percentuais sem referência não consomem a cobertura acumulada de outro assunto.

Não divida nem copie o mesmo percentual para vários tópicos apenas porque parecem semelhantes. Não transfira percentuais entre cargos automaticamente. O catálogo histórico incorporado ao app permite selecionar explicitamente a correspondência para Auditor-Fiscal RFB.

## Regras de prova

Em um arquivo novo, `examRules` deve ser um objeto. Campos fornecidos precisam respeitar estes contratos:

| Campo | Tipo e limites |
| --- | --- |
| `nonZero` | Booleano. Indica a regra de não zerar; valores como `"yes"` ou `1` são recusados. |
| `historical` | Booleano opcional que identifica uma referência histórica. Não transforma a regra em exigência de um próximo edital. |
| `modules` | Array, que pode ser vazio. Cada módulo deve conter `groups` e `minimum`. |
| `modules[].groups` | Lista não vazia dos nomes exatos das disciplinas existentes na configuração, sem repetição dentro do módulo. |
| `modules[].minimum` | Número entre 0 e 100, expresso como percentual. |
| `discursive` | Pode ser omitido, ser `null` ou ser um objeto com `groups`, `points` e mínimo opcional. |
| `discursive.groups` | Lista não vazia de disciplinas existentes, com nomes exatos e sem repetição. |
| `discursive.points` | Número positivo de pontos. |
| `discursive.minimum` | Percentual de 0 a 100; pode ser omitido ou ser `null` quando desconhecido. |

Uma regra inválida impede a importação do novo JSON e informa o campo a conferir. O sanitizador de dados legados continua tolerante para permitir a leitura de históricos existentes; essa compatibilidade não dispensa a validação integral de arquivos novos.

## Conversão de PDF por uma IA ou skill

1. Identifique cargo e edição. Não misture programas de cargos diferentes.
2. Transcreva todos os assuntos sem resumir; preserve itens que atravessem páginas.
3. Mantenha matérias agrupadas no quadro oficial. Não invente a divisão de questões/pontos.
4. Quando o edital atual não informar peso ou quantidade, use `null`. Coloque referências antigas somente nos campos históricos, com a fonte.
5. Informe incidências somente com correspondência conferida, percentual, escopo e fonte. Se usar `sampleId`, confira a identidade da amostra e do denominador antes de reutilizá-lo entre assuntos.
6. Gere UTF-8 e execute o validador. Compare também a totalidade do conteúdo com o documento; validação estrutural não prova fidelidade.
7. Importe por **Criar objetivo** para conservar o objetivo anterior. A tela permite conferir o nome, as disciplinas e as opções de reaproveitamento antes de aplicar.

```sh
node scripts/validar-concurso.cjs examples/concurso-modelo.json
node scripts/validar-concurso.cjs /caminho/concurso.json
```

## Reaproveitamento e preservação

Cartões e registros de questões permanecem globais por ID de assunto. A importação reaproveita IDs apenas quando título e disciplina correspondem; não copia nem reinicia revisões. Marcar reaproveitamento também conserva, no novo objetivo, os estágios de assuntos idênticos e uma cópia identificada das sessões anteriores desses assuntos. Esse reaproveitamento de tempo é uma fotografia da importação; novas sessões continuam pertencendo ao objetivo em que foram realizadas.

Materiais de disciplinas em comum com títulos diferentes são prática complementar, fora da cobertura do novo edital. Uma matéria sem tópicos não herda automaticamente a conclusão de uma matéria inteira. A opção de reutilizar incidências é separada e exige conferir a aplicabilidade da fonte/banca.

A importação faz uma cópia recuperável antes da mudança e espera a confirmação de gravação. Atualizar outro objetivo por engano é bloqueado. O objetivo antigo é preservado ao criar outro; seu histórico e acervo não são removidos.

Ao exportar uma configuração depois de retirar disciplinas do programa, metas e diagnósticos são limitados às disciplinas presentes no arquivo. O objeto exportado passa pelo mesmo validador de importação. Os materiais e registros das disciplinas complementares permanecem nos estudos e continuam pertencendo à cópia completa do histórico.

## Arquivo de Auditor-Fiscal citado na conversa

O JSON provisório de 14 disciplinas e 880 tópicos e seu PDF original não estavam entre os arquivos recuperados. O exemplo deste repositório é fictício e não o substitui. A suíte usa configuração fictícia com 14 disciplinas/880 tópicos e 4.415 cartões sintéticos para verificar escala e preservação, sem afirmar fidelidade de um edital não disponível.

## Preparar um lote opcional de incidências sem editar o histórico

Para já ter um JSON do concurso e acrescentar uma lista de evidências conferidas, use `scripts/importar-incidencias.cjs`. O modelo `examples/incidencias-modelo.json` demonstra o formato independente `assistente-incidencias-v1`: informe o nome e a fonte do **objetivo exato**, e uma linha por evidência com disciplina, assunto inteiro numerado (quando houver), percentual, fonte e escopo. Registre banca, cargo, período e denominador na referência. Um percentual é uma evidência fornecida; este utilitário não lê apostilas nem verifica a frequência real da banca.

```sh
# Conferência: nenhum arquivo é alterado.
node scripts/importar-incidencias.cjs examples/concurso-modelo.json examples/incidencias-modelo.json
# Cria um arquivo novo, apenas depois da conferência. Nunca sobrescreve.
node scripts/importar-incidencias.cjs examples/concurso-modelo.json examples/incidencias-modelo.json --output concurso-com-incidencias.json
```

O relatório identifica os itens adicionáveis, os casos não aplicados por linha e os assuntos ainda sem percentual. Não aproxima títulos, não propaga um percentual a tópicos filhos e não aplica referências duplicadas nem substitui registros já cadastrados. `0` é aceito apenas como observação documentada; vazio e `null` não preenchem o assunto. O programa, as regras da prova e os demais campos permanecem iguais. Esse fluxo gera configuração portátil: não sincroniza ou altera o objetivo pessoal e não é uma integração com o Telegram.
