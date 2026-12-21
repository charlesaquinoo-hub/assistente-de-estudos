# Candidata integrada — Mentor Global + roteiro + capacidade líquida
Data: 20/12/2026. Base do ZIP Mentor Global: 437033ff317ed0254133195e21d0d7878e942f7c. Base Git do roteiro: e0bc08fc4e57346f1c67d855419c4acf89dbf83e.

## Estratégia de integração
Comparação de três vias com a base comum. Apenas os quatro arquivos de execução alterados no ZIP foram integrados (index.html, mentor.js, study-review.js, sw.js); não houve substituição do aplicativo inteiro. Os demais arquivos da candidata, documentação, scripts de recuperação, materiais e testes foram mantidos. Este documento prevalece sobre as regras de capacidade antigas nos documentos das duas bases.

## Mapa de impacto
| Área | Mudança na candidata | Limite e proteção |
|---|---|---|
| Cadastro | Matérias ou matéria e assunto, sem edital, fonte, pesos e questões. | Preserva histórico geral quando adiciona assunto específico; não ativa regras da Receita por nome. |
| Prioridade | Rodízio equilibrado sem dados; metas relativas e oportunidade e custo medidos com amostra comparável quando há dados; matriz original do Mentor preservada. | Sem porcentagem fictícia; sem exigir diagnóstico ou API. |
| Capacidade | Mentor.dayFit é a regra de capacidade compartilhada entre makeWeek, rotação, seleção e projeção. | Tempo disponível define limites; fase modifica intensidade e tipo de trabalho, não número de matérias. |
| Hoje e Semana | Mesmos slots com atividade explícita; informação de tempo real e saldo, pausas sugeridas e continuidade. | Preserva bloco iniciado e feito, não cria outro cronômetro. |
| Alta carga | Limite de 1–3 blocos intensos e de minutos intensos; teoria nova, questões de recuperação complexas, simulado e discursiva são distinguidos de manutenção/consolidação. | Não diagnostica fadiga; sugere pausas. Atividades preexistentes/iniciadas e obrigações da prova podem ocupar o orçamento, sem cancelamento automático. |
| Encaixe | Teoria 25 min no dia curto, 40–90 min nos demais; prática/moderada, manutenção/consolidação 20 min; prática complexa 30, diagnóstico 15–25, revisão ativa 5–10. | Tempo residual curto pode ser continuidade ou encaixe excepcional, não nova teoria. Simulados/discursivas conservam requisitos específicos. |
| Revisões | Primeiro lembrete opcional não reserva tempo. Aviso antes de avançar na própria matéria, com confirmação independente. Revisão espaçada só progride após confirmação explícita. | Questões e cartões são evidência; cronômetro registra tempo, não confirma revisão. Revisão feita por qualquer via exige “Já revisei” (ou marcar explicitamente bloco de revisão feito). Dados antigos não são reclassificados retroativamente. |
| Pular hoje | Registro por objetivo, ID do assunto, data da exposição e data de adiamento; volta no próximo dia disponível ou no dia seguinte se não houver dias úteis cadastrados. | Merge existente de campos independentes, sem alterar retenção do Drive. Compatibilidade de leitura para adiamento local anterior. Confirmação prevalece no cálculo do lembrete. |
| Reposição | Prioridade para o primeiro bloco teórico; reposições não iniciadas e revisões atrasadas ficam ao final; saldo mantém dívida. | Não substitui timer em curso. |
| Horizonte | Usa o mesmo limite de carga do dia e desconta compromissos e reserva (sem somá-los duas vezes). | Projeção por capacidade potencial, não promessa de que todos os assuntos serão concluídos. |
| Drive | Nenhuma alteração em rotacao-drive.js, ETag, DELETE, política de 8 cópias, API ou autenticação. | Apenas novo campo de adiamento incluído no snapshot normal. Merge fictício testado, nenhuma conta real. |
| Links, histórico, flashcards e simulados | Dados e arquivos existentes preservados; teste de 766 entradas e 563 links mantido; 10 mil cartões em três modos de troca de objetivo. | Sem mudança no SRS ou retroação de conclusão. |
| Atualização | Versão conjunta do service worker e dos scripts; invalidação da assinatura semanal. | Não migra banco nem substitui dados existentes. |

## Capacidade de referência (tempo líquido)
| Minutos | Até matérias principais | Até blocos intensos novos | Alvo de duração automática |
|---:|---:|---:|---:|
|30|1|1|30|
|60|1|1|60|
|90|2|2|45|
|120|2|2|60|
|180|3|2|60|
|240|3|2|60|
|300|4|2|60|
|360|4|3|72|
|420|4|3|84|
|480|4|3|80|
|481–720|4|3|até 90, com períodos adicionais de prática/consolidação|

São possibilidades e limites prudentes, não cotas. Revisões curtas de assuntos anteriores e atividades obrigatórias podem ser adicionais à diversidade principal. Uma única matéria pode ocupar todo o dia. Pré/livre: mais base e profundidade. Pós: mais prática, revisão, cobertura e proteção eliminatória; quando o assunto já começou e existe evidência suficiente é possível priorizar questões. Sem dados, diagnóstico opcional ou recuperação ativa sem inventar questões; teoria não se torna concluída por tempo registrado. Pausas de 5–10 min após blocos prolongados são sugeridas fora do relógio líquido. Os números são heurísticas testáveis, não limites universais de aprendizagem.

## Verificação
- ZIP original: 345/345 testes.
- roteiro original: 331/331 testes.
- integração: 353/353 testes (incluem rodízio em 180 dias, minutos e carga em pré/pós, contexto manual homônimo, 10 mil cartões, merge e retenção fictícios).
- sintaxe e referência local: scripts/verificar-fonte.cjs; exemplo JSON válido.
- cenário Chromium novo incluído em scripts/browser-smoke.cjs: perfil descartável no servidor 127.0.0.1, bloqueio de todas as origens externas. Validação de navegador pendente até resultado de execução, não presumida pelo sucesso unitário.
- Nada foi publicado na main ou executado contra Drive real. Dados utilizados são fictícios.

## Piloto funcional — segundo ciclo de validação
- Simulação de 35 dias com agenda variável (0, 30, 60, 120, 180 e 360 min), seis matérias livres, ausências e registro manual. Todas foram visitadas, sem ultrapassar a disponibilidade diária nem inventar questões ou conclusões.
- Em 3h pós-edital, após 105 min nos dois blocos intensos, o saldo líquido é 75 min, mas há zero novas vagas intensas. A projeção anteriormente retornava 75 min de teoria nova; agora desconta também os lugares e minutos de carga intensa já ocupados, inclusive por atividades especiais previstas. Véspera com simulado e discursiva não promete teoria nova quando os dois lugares intensos já estão ocupados.
- Em 65–85 min, o encaixe automático mantém um bloco de teoria de qualidade em vez de dividir o período em dois blocos insuficientes. Nenhum novo nível ou classificação de estudante.
- Identificado risco ainda não corrigido: faltas repetidas acumulam reposições sem prazo, embora o rodízio continue funcionando. Em 90 dias com rotina irregular de 30 min, 780 min de reposições não alocadas. A regra anterior de retenção da dívida foi preservada enquanto se decide o tratamento do estudo livre.
- 356/356 testes locais aprovados; validação do navegador desta revisão depende da execução de CI na candidata.

## Estudo livre sem prazo — replanejamento sem dívida (decisão de Charles)
- O rodízio de objetivos em modo **Estudo livre** usa os contatos reais por cronômetro, lançamento ou questões. Blocos sugeridos e não iniciados, inclusive reposições automáticas antigas, não são carregados como uma dívida de minutos. A ausência não avança o rodízio artificialmente nem muda a conclusão de assunto.
- A mesma regra é aplicada na atualização de Hoje/Semana e na prévia/aplicação do Mentor. A disponibilidade continua limitando a agenda. Blocos iniciados ou concluídos, histórico, pontos de retomada, revisões e dados dos outros objetivos não são removidos.
- Em objetivos estruturados ou com prazo, a política anterior de reposição é preservada. Reestudo solicitado explicitamente no Mentor mantém marca própria e continua pendente até ser encaixado e realizado. Filas antigas sem marca não permitem identificar a origem de pedidos explícitos anteriores; no estudo livre, apenas propostas antigas não realizadas são descartadas, sem tocar nos estudos registrados.
- A exposição de revisão do dia seguinte e a conclusão explícita de revisão são independentes da fila de reposições.
- Repetição do cenário de 90 dias (seis matérias, 30 min, cinco dias da semana, ausências alternadas): 39 sessões reais, 1.170 min registrados, 6–7 sessões por matéria, zero minutos de dívida, zero questões ou conclusões inventadas. A antiga dívida de 780 min desaparece ao recalcular exclusivamente a agenda livre.

## Retomada após expirar a referência antiga do Drive
- Sintoma relatado: aparelho antigo lista oito versões, mas a sincronização não confirma a revisão vinculada; nenhuma alteração é enviada. A contagem de versões não prova que a cópia aberta esteja atualizada.
- Quando a base offline verificável existe, a sincronização automática e o merge normal permanecem. Se a revisão vinculada deixou de estar acessível e a base offline não puder ser confirmada, pausar e apresentar “Conferir e resolver”.
- Na recuperação de referência não confirmada, só permitir abrir a versão atual no aparelho, após conferir a conta e confirmar explicitamente. Não oferecer a opção de promover a cópia local antiga. Exigir uma única versão atual, preservar o histórico local completo em checkpoint, revalidar a versão antes e depois da troca, gravar e conferir uma nova base offline local antes de liberar a sincronização.
- Se a conta vinculada for comprovadamente outra, a identidade não puder ser consultada, as versões estiverem concorrentes, a cópia ou a gravação falhar, ou houver mudanças durante a conferência, preservar os dados e manter o bloqueio. Sem base comprovada, estudos offline exclusivos não podem ser combinados automaticamente; continuam disponíveis no checkpoint e na exportação.
- Não modificar política de oito versões, ETag, índices, exclusão, compactação, API de gravação ou fluxo normal. O caminho excepcional de recuperação usa somente leitura do Drive e gravações locais. Nenhuma conta real utilizada no teste.

### Continuidade e registro de blocos (21/12/2026)

- Uma sugestão sem estudo não vira reposição nova, inclusive em plano com prazo. Pedidos de reestudo e saldos de blocos iniciados seguem as regras próprias. A retomada automática desempata prioridades equivalentes. Tempo sem vínculo, sessão inferior a um minuto e questão alheia ao roteiro não cancelam esse desempate.
- A retomada manual preserva a preferência quando o dia disponível muda e cede ao líder do ranking com risco eliminatório medido. Repetir o pedido com o dia já encerrado preserva a ordem salva.
- Semana permite antecipar pelo cronômetro com o tipo da atividade original. A confirmação manual fica restrita ao dia atual. Confirmar teoria guarda uma evidência por assunto e data, sem gerar tempo ou concluir o assunto. Desfazer remove a marca manual e conserva sessões reais.
- O cronômetro soma parciais com identificador comum do mesmo bloco, assunto e data. O regressivo sugere o saldo. Registros antigos sem identificador permanecem no histórico sem associação presumida. Revisões continuam exigindo confirmação.
- Se o diagnóstico de 25 minutos deixaria menos de 10 minutos avulsos, ele incorpora a sobra, até 34 minutos. A matriz, a fórmula V5 e o orçamento diário permanecem iguais.

### Ajuste de metas, retomada parcial e encaixe (candidata de 21/12/2026)

- A matriz usa o maior valor entre o mínimo da matéria e a referência de treino (88%, 85%, 80% ou 70% sem pesos comparáveis). Os mínimos cadastrados, módulos e regras de eliminação continuam independentes. Não há margem automática de dez pontos.
- A preferência automática para desempate considera os assuntos ainda sem contato no roteiro exibido. Conclusão, questões ou estudo registrado a partir de um minuto tiram o respectivo assunto dessa preferência. Revisões, cartões e tempo livre não encerram o roteiro. Um novo simulado pode exigir recalcular a ordem. O registro local anterior com marca global de conclusão não permite reconstruir pendências já descartadas.
- A continuação tem piso de 15 min. Os mínimos específicos maiores continuam valendo. A revisão de 10 min em dias curtos continua separada. O planejamento tenta redistribuir sobras. Se não couber um novo bloco, o saldo fica livre e não gera estudo fictício. A projeção não soma frações diárias menores que 15 min. Reposição inferior ao piso pode ser complementada com consolidação dentro do orçamento do dia.
- Discursiva, simulado misto e teoria dividem o limite intenso. Se o misto de pelo menos 60 min não couber com a discursiva, a agenda preserva a discursiva e respeita o teto do dia.

### Cronômetro entre aparelhos

- Cada início ou retomada gera uma chave aleatória para identificar a contagem local. O navegador guarda somente a chave atual. A troca de perfil, a limpeza do armazenamento ou uma sessão antiga em andamento podem exigir conferência. Uma sessão remota continua intacta até a confirmação.
- Em outro aparelho, confira a origem antes de assumir. Para relógio em andamento, informe o tempo líquido, em vez de aceitar automaticamente o intervalo de relógio. Confirmar guarda a correção pausada ou retoma a partir de agora. Parar e salvar registra o tempo no histórico. O formulário rejeita alterações se a sessão mudou durante a conferência.
- Sessões menores que um minuto ou a partir de duas horas exigem conferência ao finalizar. Não há corte automático. A duração corrigida é usada para o saldo do bloco, histórico e métricas. Revisões continuam exigindo conclusão explícita.
- Pausar, retomar, corrigir, descartar ou finalizar solicita sincronização logo depois da gravação local quando há conexão autorizada. Uma sincronização em andamento dá lugar a nova tentativa ao terminar. Aguardar a indicação de sincronizado antes de fechar. A suspensão do aparelho pode interromper o envio.
- Duas finalizações divergentes do mesmo cronômetro vinculado com identificador de sessão geram conflito em vez de somar minutos. O cronômetro livre mantém o identificador próprio. Não existe bloqueio remoto de outro aparelho sem rede. Sessões antigas não recebem estimativas retroativas.

## Revisão pedagógica da candidata de 21/12

- A matriz conserva suas seis ações e o intervalo de Wilson de 95%. A interface separa a taxa observada do grau de evidência. As constantes da V5 harmonizada continuam iguais.
- O módulo de prática só pode elevar urgência com 20 inéditas em dois dias por disciplina nos últimos 28 dias e quantidades de prova conhecidas em todas elas. A média ponderada pelas quantidades deve ficar abaixo do mínimo e o limite superior individual também. Uma taxa baixa isolada pede conferência. Risco participa do rodízio e só supera a retomada explícita quando a matéria em risco lidera o ranking.
- Na Receita, o último simulado compatível vale por 28 datas, contando a aplicação. O alerta do módulo continua coletivo. O multiplicador por módulo só alcança a disciplina abaixo de 50% e a proteção contra zero é independente. O histórico permanece.
- Quando uma pendência supera o tempo central dos concluídos da matéria, a V5 suspende a previsão e o incentivo de término daquela matéria. A projeção global tem sua própria mediana e suspende o preenchimento automático se uma pendência a ultrapassa.
- De 180 a 239 minutos, até duas matérias principais por padrão. Em Semana > Ajustar disponibilidade, uma terceira leve é opcional. O orçamento de teoria continua o mesmo. Revisões e tarefas especiais têm reservas próprias.
- O tempo informado como Flashcards ou Revisão reduz o saldo e o teto de novas revisões. O registro manual e o cronômetro livre não quitam revisão. Não se deduzem minutos a partir de cliques. Minutos de flashcards e de revisão do conteúdo ficam separados mesmo no mesmo assunto.

### Comparação com 816a146

Com dados fictícios, cruzamos 5 durações (30, 60, 180, 360 e 480 minutos), 2 fases, presença ou ausência de pesos e 6 históricos (inicial, antigo, estagnado, módulo parcial, ausência e dia parcialmente cumprido). Em 20 cenários parciais, o risco de B e C baseado somente em 8/20 de B caiu de 20 para zero. Nos 24 dias de 3h, três matérias passaram a duas por padrão, com três ao ativar a opção leve. Os 20 casos de ausência completa preservaram retomada automática. Nenhum dia passou do tempo. A grade adicional de 1.388 casos por configuração cobriu os minutos inteiros entre 30 e 480 em três modos e 35 durações na Receita. Sem excesso de tempo, violação de mínimo por atividade ou estouro de carga intensa. Três sobras na véspera foram mantidas. São testes de comportamento do planejamento. Efeito sobre aprendizagem, adesão e acerto exige acompanhamento real.

## Ajustes de prioridade 1 sobre 2ab8d54

- A V5 mantém 65/35, referência de 240 min, incentivo máximo de 15% e teto de 30%. Sem referência de custo, a eficiência provisória é 0,80. Uma previsão invalidada usa o menor valor entre 0,80 e a eficiência deduzida da referência anterior, sem anunciar duração nem bonificar término.
- A matriz mantém as seis decisões e o intervalo de Wilson. Os textos apresentam acerto, meta e ação em linguagem comum. A teoria sugere prática e correção dentro do bloco em Hoje e Semana. Não cria sessão, questão, revisão ou conclusão automática.
- Com sinal abaixo do mínimo a partir de 5 inéditas e avaliação incompleta, o Mentor pede confirmação. Em uma oportunidade leve depois de teoria, prioriza conferir a disciplina afetada e depois medir lacunas do módulo. Respeita retomada, vagas, rodízio vencido e risco sustentado. Até um diagnóstico por dia e uma promoção por grupo na prévia.
- Na Receita, para o zero no simulado compatível, o fator começa em 2 e cai linearmente de 2 a 1 do 7º ao 28º dia de diferença. Só entram no reteste inéditas posteriores em 2 ou mais datas, com 20 questões ou mais, descontando acertos inseguros. Limite superior abaixo de 50% confirma o zero para fins de proteção até expirar. Taxa de pelo menos 50% limita o fator a 1,50. Limite inferior de pelo menos 50% reduz o teto a 1,15 e remove a urgência do simulado. A avaliação independente de treino continua valendo.

### Comparações com dados fictícios

Dos 120 cenários correspondentes, 6 agendas mudaram e nenhuma trocou o primeiro bloco. Houve 20 retomadas em 20 ausências, sem extrapolação de tempo. A grade de 1.388 encaixes por configuração não mostrou estouro, excesso de carga intensa ou bloco abaixo dos pisos verificados. A simulação de 28 dias na Receita, com 3h/dia e zero em Português, alterou fatores mas não alterou o tempo acumulado da disciplina. Nenhum resultado demonstra superioridade de aprendizagem.

As alternativas de prioridade 2 ficaram fora do motor. Em 168 dias simulados de 5h a 5h59, a versão com teto de três matérias preservou os mesmos 924 blocos totais. Em 180 disputas matemáticas por alternativa, retirar o incentivo apenas do concorrente estagnado mudou 59 vencedores. Usar 120 ou 360 minutos em vez de 240 para ambos mudou 9 ou 12 vencedores. Os testes isolados também compararam validade de 14/28/42 dias, classificação pela média ou pela metade do maior peso e fatores de extensão 0,7/1/1,8.

## Piloto depois de f67d944

- O registro opcional de sessão usa o identificador do cronômetro ou do lançamento manual. Também está disponível ao vincular tempo livre e nas dez sessões recentes elegíveis do objetivo. Prática, correção, comparabilidade e retomada são autodeclarações. Questões e acertos continuam no registro próprio. Nenhuma dessas marcas cria minutos, questões, conclusão ou revisão.
- A estagnação reaproveita as duas janelas de 14 dias do conselho de troca, com 20 inéditas e duas datas por janela, tempo válido, desempenho baixo com limites superiores abaixo da meta e nenhuma evolução. Para suspender o incentivo de conclusão da matéria é preciso haver assunto pendente nessa situação, correção declarada com dificuldade comparável na janela recente e reteste posterior. Proteções e pré-requisitos prevalecem. O fator de necessidade, a matriz e o peso original permanecem. A suspensão termina ao faltar qualquer condição.
- A referência do edital usa os grupos de pontuação vinculados ao programa, excluídos os itens apenas de prática. Filtros e subdivisões internas preservam a referência. Não se adivinham vínculos entre grupos cadastrados separadamente.
- De 300 a 359 minutos, até três matérias principais por padrão, quarta leve opcional em Semana. A opção de 180 a 239 minutos continua independente.
- Em 180 casos sintéticos, a confirmação mudou 55 primeiros blocos. Com 168 dias de 5h a 5h59, as trocas entre matérias passaram de 680 para 658. A grade de 1.388 encaixes e os 120 cenários gerais foram repetidos contra f67d944.
- Apenas em simulação, em 28 dias de 6h com zero e reteste ruim na Receita, Português concentrou 5.085 de 10.080 min. Com teto de 1,50, foram 5.054. Testar uma alternativa de consolidação de teoria entre práticas consecutivas reduziu a 1.885. O limite e a distribuição de consolidações permanecem inalterados no piloto. O caso precisa de atenção antes de publicar.
