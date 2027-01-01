# Auditoria de evolução do Mentor — 01/01/2027

**Base oficial prévia:** `aac1544628b33262cb86bc8010e057fee4d03241` (PR #45, `20270101-denominator1`). A prova de leitura da base e 634/634 regressões locais passou antes de qualquer alteração. A correção do denominador não é uma nova entrega pedagógica.

## Escopo e fontes

A auditoria distinguiu os resultados controlados da V5.1 RC1 e de suas variantes da versão efetivamente publicada. Foram consultados os textos recuperáveis das conversas de auditoria do Wilson, da Semana, da publicação e do loop, a documentação do código, a pasta das versões, e o histórico do app. Os arquivos RC1 e relatório RC1 aparecem na Biblioteca, mas a materialização foi bloqueada por escopo; a análise original externa integral e as saídas intermediárias omitidas das conversas não estavam recuperáveis. Não concluir que não havia outras propostas. Nenhum conteúdo de histórico pessoal foi incluído neste repositório ou nas fixtures.

O objetivo é corrigir lacunas comprovadas, sem afirmar que uma hora de contato garante domínio, sem aumentar artificialmente pesos de matérias, e sem transformar roteiro, oferta, sessão, resultado de questão ou conclusão explícita no mesmo evento.

## Inventário dos pontos identificados na auditoria

| Ponto | Estado na base oficial e decisão técnica |
| --- | --- |
| 1. Wilson 95%, n mínimo e dois dias | Implementado. Classificação de domínio é evidência estatística, não autorização/bloqueio exclusivo da atividade. Preservar parâmetros. |
| 2. Faixa intermediária “Bom” e margem 8 p.p. | Hipótese não homologada; não trata a causa do pool, introduz classificação não validada. Não incorporar. |
| 3. Multiplicador do domínio (0,94 com meta 88% e 100% de acerto) | Implementado como ordenação. Variar desconto 0,1%, 6%, 30% não liberava tempo no teste anterior; não aumentar para tentar resolver uma precedência de pool. |
| 4. Meta de treino vs. mínimo e risco eliminatório | Implementado com evidências, Wilson, diagnóstico preliminar, módulos/zero/reteste/decay. Preservar. |
| 5. Índice 65/35, eficiência referência 240, finalização e tetos 15%/30% | Implementado. Sem amostra comparável o componente de cobertura por incidência não é inventado; ausência de custo não premia. Não mudar coeficientes sem prova. |
| 6. Peso, incidência, fontes e valor ausente | Implementado com pesos oficiais/históricos e bases comparáveis. Desconhecido não significa zero ou média comprovada. |
| 7. Rodízio intermatérias, capacidade diária, 7/14 dias | Implementado. O teste de 60 min/dia e a distribuição entre matérias não justificaram reescrever os pesos. |
| 8. Segundo desempate ignora contatos | Falha reproduzida no agrupamento de incidência comparável, base histórica atribuída a 5d6efaf. Verificar reparo por contatos e estabilidade. |
| 9. Frequência de manutenção depende de %5/agenda gerada | Falha histórica 4h vs 0h conforme recálculo semanal/diário. Distinguir contato real, carga em minutos, evidência de questões; não persistir projeção como contato. |
| 10. Recuperação invade pool de pendentes | Falha histórica: 60h recuperação, zero avanço em cenário 70%; multiplicador não é gate. Exige proteção de avanço mensurável sem omitir risco comprovado. |
| 11. Concentração individual e profundidade | Falha histórica 36h no mesmo tema; variante RC1 melhorou diversidade, mas 21 contatos de uma hora não são 21 consolidações. Medir máximo individual, avanço e temas com ≥2h/≥3h, sem prometer aprendizagem. |
| 12. Incidência parcial e ordem do programa | Falha histórica de posição 9/6/3% e 18 pendentes desconhecidos, inclusive RC1 a 40–70%. A alternância e teto+piso são candidatos; não atribuir incidência probabilística fictícia aos desconhecidos. |
| 13. Teto de conhecido isolado 1/3, 3/8, 2/5 | Rejeitado isoladamente na análise por deixar conhecido de 3% sem contato a 100%, outros conhecidos em 40%. Teto+piso de oportunidade para conhecidos ≥3% foi favorável em 18 simulações; testar novamente. |
| 14. Política de recuperação R=min(0,70;0,40+0,20C+0,05P+0,15E) | Hipótese RC1, testada 40–100%, com 14 dias e limite de duas recuperações consecutivas. Não é garantia de coeficiente ótimo, risco pode justificar exceção controlada. |
| 15. Manutenção temporal e overlap com revisão | Fórmula RC1 baseada em contatos reais e minutos; intervalo 5→6 perto da prova, N≥I−1, M×I<T+B, evitar reservar revisão e manutenção do mesmo tema no dia quando houver alternativa. Verificar. |
| 16. Estagnação e saída da recuperação | `progressWindows/nextBlockAdvice` já aconselha com duas janelas comparáveis, tempo, risco e pré-requisito; não atribuir retorno marginal em pontos sem evidência, nem automatizar abandono. Proteção de avanço é distinta de saída. |
| 17. Teoria/diagnóstico/prática/manutenção | Já distintas por estágio e capacidade. Domínio médio concluído pode entrar em manutenção. Não alterar estágio por pontuação ou tempo. |
| 18. Revisão espaçada | Já confirmada separadamente, intervalos 3/7/14/30, sem quitação por sugestões, cartões/questões ou minutos sozinhos. |
| 19. Progresso e denominadores | PR #45, `getGlobalCoverageSummary`, acumulado e semana separados, correções declaradas válidas, escopo programa ativo. A série de inéditas é explicitamente sem correções declaradas. Verificar filtros de contatos reais sem inflar estágio. |
| 20. Discursiva | Reserva 30 min e timer tipado já existem; falta acompanhamento da escrita, fonte da correção, nota e competências, evolução e orientação de reforço. 60/90 min é recomendação condicionada à capacidade e prazo, não obrigação. Não usar a nota como peso da matéria objetiva. |
| 21. Week.offers e vencimento | PRs #42–44 distinguem planejamento de fatos e preservam capturas/decisões. Ofertas não contam como progresso. Não normalizar conflito factual por idade. |
| 22. Passivo legado de 12 capturas/50 marcas independentes | O cenário da auditoria era sintético, a fixture original indisponível. Não afirmar que existe no banco atual nem apagar à força. A proteção deve conservar toda marca sem respaldo autoritativo; expiração de ofertas só de planejamento não exige escolha. |
| 23. Sincronização de dois aparelhos e política de atualização | PRs #33–45 tratam loop, SW, correções, timer, cadeias, Semana e denominador. Testes sintéticos e cópias reais somente leitura distintos de uma homologação física. Preservar. |
| 24. Mapa e fallback | Versionar com a entrega final, retorno só de código a aac1544, não restaurar JSON ou apagar dados. |

## Contratos de aceitação

- Novo planejamento não cria log, sessão, estágio, revisão confirmada ou conflito exclusivamente derivado. Uma divergência de duração ou marca explícita sem prova não deve ser ignorada. A prova de laboratório de 12 capturas com 50 marcas independentes mantém as 50 acessíveis no arquivo, 12 pendências factuais não resolvidas e tempo idêntico; outras 12 capturas de ofertas exclusivamente derivadas dão zero pendências, sem alterar bytes.
- Mostrar contatos por tempo válido, acertos e etapas como grandezas diferentes. Ausência de etapa não significa nunca estudado.
- A discursiva tem dados próprios, não entram em acertos de questões objetivas nem concluem assuntos; a avaliação não cria sessão de foco. A nota deve ter fonte explícita, competências e histórico comparável.
- A bateria precisa comparar cenários de 40–100%, incidência parcial e desigual, profundidade, capacidade variável, riscos de eliminação, replanejamento e offline; não declarar generalização pedagógica por simulação.
- Compare projeção de fatos do proprietário em leitura isolada, usando os mesmos bytes antes e depois, sem copiar dados pessoais para o repo. Todo teste deve passar antes de publicar. CI pós-integração e bytes servidos também precisam ser conferidos.

### Avanço — implementação e contraprova

O filtro “Ver assuntos estudados” considerava questões ou estágio formal. Foi comprovado em cópia somente leitura que assuntos com tempo consolidado e sem estágio/questões desapareciam. `studiedContactIds` inclui agora contato por sessão efetiva válida de objetivo ativo, não timer em curso, proposta ou data futura; a interface diferencia contato e etapa pendente. A prática complementar continua em grupo separado, não no denominador oficial. A consulta não altera estágio, tempos, acertos, questão, roteiro ou armazenamento. O Painel indica quantos itens do programa têm tempo com etapa ainda pendente. O ensaio em Chromium registra 30 min num tema e abre o filtro real: encontra o tema, mantém situação Pendente e mostra o detalhe “sem questões registradas”; voltar a Todos conserva os temas e a serialização. A regressão do cenário com dois objetivos, legado, complementar e dados futuros conserva o total da nota e a cobertura. Resultados numéricos pessoais ficam no relatório privado, não neste código.

### Distribuição e concentração — implementação e contraprova

A correção pertence a `planningContext`, `studyTopicOrder`, `adaptiveRank` e `makeWeek`. Contato real por assunto/dia vem de questões e/ou sessão finalizada; ambos no mesmo dia não viram dois contatos. Minutos e desempenho continuam métricas próprias. Projeções futuras acrescentam oportunidades apenas à memória do planejador durante o cálculo. A ordenação da amostra comparável restaura o desempate de contatos; a recuperação, o avanço e a manutenção competem por elegibilidade antes da ordenação. Nos modos adaptativo/intensivo o orçamento móvel de 14 dias e os contatos de até 28 dias protegem avanço e manutenção periódica, evitam redundância com revisão e preservam risco, pré-requisito, prioridade manual e continuidade real. O motor usa a política R e I descrita no inventário; eventual classe de atividade legada é inferida apenas para esta decisão, não modifica histórico nem estágio. Cap de grupo e oportunidade mínima de conhecido com fonte própria comparável; limite de concentração entre pares elegíveis, com continuidade curta de tópico iniciado, sem promover contato a conclusão. Pesos/matriz/Wilson permanecem.

O piloto reproduzível `tests/piloto/v51-distribution.cjs` é executado por `tests/v51-distribution.test.cjs`. Em 60 dias sintéticos de 60 min/dia, nove concluídos e vinte e um pendentes, a base concentrava até 60h em um tema nos cenários de fraqueza persistente. Na candidata, resultados controlados:

- 40–75%: 28h avanço, 25h recuperação e 7h manutenção, 21/21 pendentes, 7 com ≥2h e nenhum com ≥3h. A 100%: 48h avanço/12h manutenção, 21/21 pendentes com ≥2h e 6 com ≥3h; o máximo individual foi 3h.
- Incidência parcial 9/6/3% com 18 desconhecidos, 40/70/100%: 21/21 tanto com conhecidos inicialmente quanto ao final; 660/240/60 min conhecidos; máximo 11h de 60h, 16 com ≥2h e 2 com ≥3h. O teto é móvel e existe piso, não uma quota rígida de toda a trajetória.
- Risco medido a 40%: 22h avanço, 38h recuperação, todos os 21 recebem oportunidade; apenas um alcança ≥2h. Não disfarçar o custo real de proteger o mínimo.
- Duas ausências: 58h efetivas sem sessão fictícia, 21/21 com recálculo de 1/7 dias. Modo intensivo: 17/21, mantendo seu recorte. Incidências desiguais 3:1: 10/10 de alta incidência com ≥2h, baixa fica para depois onde a simulação mantém alta artificialmente pendente; não afirmar domínio de ambos nem garantir cobertura real.
- Não há calibração independente por ganho de nota. Profundidade continua uma limitação e oportunidade não equivale a consolidação. Não incorporar faixa “Bom”, aumento cego do multiplicador, teto isolado, abandono automático por retorno marginal ou alteração de peso por escrita.

A identidade da política participa da assinatura canônica existente (`week24-canonical`) apenas como entrada derivada; não muda formato de fatos, não reabre decisão, não move cronômetro vinculado nem obriga escolher a agenda. Próximas ofertas podem ser recalculadas com o motor novo.

### Discursiva — implementação e contraprova

A prova antiga permitia que tempo de teoria relacionado quitasse a reserva de escrita e que o cronômetro de escrita oferecesse concluir assunto/registrar questão objetiva. Agora só sessão discursiva tipada ou marca exclusiva conta para a reserva. O cronômetro existente continua único. No Painel e Mentor, a seção “Treino e evolução de discursiva” apresenta sessões e minutos reais, produção/correção expressamente confirmadas, nota e escala opcionais, origem (autoavaliação/rubrica ou correção externa) e competências a reforçar: estrutura, argumentação, precisão técnica, gestão do tempo. Compara somente mesma fonte e escala, ambas declaradas comparáveis. Sem nota não estima nota; o registro não cria tempo, questões ou etapa, não eleva peso da matéria, não pretende corrigir texto automaticamente.

A reserva, quando há espaço para uma teoria ordinária, prefere 60 min para produção/correção; 30 min em disponibilidade apertada. Só prefere 90 min nos 28 dias finais com correção externa recente na escala oficial abaixo do mínimo e se preserva espaço para teoria; se não houver capacidade não inventa bloco. Não promete desempenho pedagógico.

A anotação opcional `discursiveAssessments` pertence ao plano e à sessão real identificada; UUIDs append-only, validação de tipos, escala e DAG de revisões. União determinística de registros independentes; conteúdo divergente sob mesmo ID é bloqueado. Duas avaliações feitas offline na mesma sessão ficam como duas versões não consolidadas; nova avaliação expressa referencia as duas, sem apagar anteriores. Anotação sem sessão válida fica preservada fora do placar. A prova de envio com Drive pausado autoriza exclusivamente a união aditiva de avaliações cuja sessão discursiva válida/única está comprovada, sem liberar divergências em outros campos. Nenhuma alteração no transporte, autenticação, estrutura do banco, regra de conflito semanal, metadados de objetivos alheios ou anexos. O fallback aac1544 lê e preserva a propriedade desconhecida no round-trip JSON, mas não possui painel de avaliações; retorna-se ao código novo sem restaurar estudo.

Dois cenários Chromium reais isolados (`scripts/discursive-browser.cjs`, conexão normal e Drive pausado, RPC fictícia) registraram sessão discursiva pelo timer, confirmaram nota, conciliaram duas avaliações offline sem presumir nota, consolidaram explicitamente o resultado e recarregaram sem duplicação. Fixture oficial sintética permaneceu 10/766 e 167/200; prova do saldo/capacidade e dos campos independentes em `tests/discursive.test.cjs` e `tests/paused-bank-union.test.cjs`. A avaliação não modifica fatos objetivos e não foi feita nos estudos pessoais.

### Disposição final dos itens

Implementações desta candidata: itens 8–12, 13 (apenas teto+piso, isolado rejeitado), 14–15 (projeção e gates testados, sem validar coeficientes como ótimos), 19 (filtro de contatos), 20 (módulo separado e reserva condicionada). Itens 1, 3–7, 16–18, 21 e 23 preservados sem redesenho; item 2 não incorporado por falta de efetividade pedagógica demonstrada; item 22 protegido, contraprova sintética sem apagar marcas ou forçar resolução de fatos; não foi possível reexecutar a fixture exata da RC1. Item 24 atualizado no Mapa. Não se declara reteste humano, aprendizado, domínio ou homologação física mediante simulação.

### Contraprovas adicionais da integração

A primeira passagem da bateria histórica flagrou uma incompatibilidade: o novo HTML podia chamar `Mentor.writingBudget` enquanto o ensaio de atualização ainda entregava a dependência antiga. O roteador da fixture agora usa a versão real declarada no HTML e o motor, por segurança, também tem retorno à reserva legada se essa função não existir. O teste unitário remove a função propositalmente: a agenda continua íntegra (30 min de escrita), em vez de falhar. A reprodução de atualização do shell `cbc4fc2` confirma a conciliação e 310 s sem reabrir aviso. Nenhuma proteção de fatos foi relaxada.

O piloto de 150 trajetórias revelou ainda uma repetição de bloco leve opcional no caso RFB, 360 min/dia, execução parcial e reteste ruim, após expirar o risco (ausente na base para o mesmo caso). O diagnóstico de lacuna podia contornar a alternância do bloco anterior. Agora o diagnóstico opcional não promove imediatamente o mesmo grupo do bloco leve anterior; adia medição quando necessário, sem suprimir recuperação protegida, retomada ou fator de risco. O caso focalizado integra a suíte e exige zero repetição, 28 dias e 360 min/dia, sem erro de capacidade. A validação final repete também a grade ampla; nenhum job falho é simplesmente reexecutado para ocultar erro.
