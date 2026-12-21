# Mentor de Estudos | Piloto acelerado

Base 397112e, 21/12/2026. Simulação com registros fictícios. Nenhum acesso a contas, Drive ou dados de alunos. A conclusão possível é sobre a distribuição da agenda. Retenção, dificuldade percebida e ganho de nota exigem uso real.

## Como repetir

Na raiz do projeto, com Node.js 24, execute os comandos abaixo. Os arquivos JSON são saídas temporárias. O avaliador retorna código 1 quando falta algum cenário ou há reprovação.

```sh
node tests/piloto/simular.cjs index.html painel
node tests/piloto/simular.cjs > geral.json
node tests/piloto/simular.cjs index.html rfb > receita.json
node tests/piloto/avaliar.cjs geral.json receita.json > resultado.json
```

O simulador usa a função weekly da aplicação em uma máquina virtual Node, com a tela simulada e o relógio iniciado em 15/01/2027. A cada dia abre Hoje, registra a execução e avança a data. O caso de faltas abre a agenda mesmo sem cumprir blocos nos dias 4 a 7 e 17 a 19. Se o aplicativo ficar fechado, os dias não abertos não entram na memória de ofertas. O caso parcial faz a primeira metade dos blocos, arredondada para cima, ou metade do tempo de um bloco único. Na Receita o estudante não atualiza o estágio dos assuntos. Nos demais objetivos o aluno marca o início. A prova da Receita é a configuração embutida com 766 itens. A rodada de seis horas usa um simulado com zero em Português, dois acertos nas demais básicas e dois retestes de dez questões com 1 ou 10 acertos cada. Há diferenças de preparação em relação ao PDF anterior.

## O que mudou

- A classificação da Matriz e os multiplicadores V5 permanecem. Ao terminar a carga intensa, havendo alternativa elegível, a prática evita repetir a última matéria leve e desfavorece a terceira prática do mesmo grupo. Considera o risco medido, as práticas do dia e o tempo recente em 7 e 14 dias. Mantém a ordem dos assuntos dentro dos grupos. Diagnóstico, escolhas explícitas, reposição e blocos iniciados têm tratamento próprio.
- Para a prática o limite de preferência é o maior entre 35% e 1,25 dividido pela quantidade de grupos ativos. Com duas matérias, impor 35% às duas deixaria 30% do tempo sem destino. Com risco medido, a Semana identifica a razão da prioridade. Um módulo incompleto por si só não dá essa exceção.
- Em dias abaixo de 240 minutos com pelo menos quatro grupos, o plano também compara as ofertas com 35% da capacidade semanal e 35% de duas semanas. A semana mantém no máximo 13 datas anteriores de propostas com identificadores e minutos. Não são sessões, créditos ou quitação de revisões. Essa parte do plano pode acompanhar o backup e a sincronização. A capacidade semanal é a configurada no momento do cálculo. Mudanças de carga, pausas e escolhas explícitas podem levar a proporções diferentes.
- Após uma lacuna, o rodízio considera as ofertas das duas últimas datas recentes e o último contato real. Entre 180 e 239 minutos, se um segundo bloco intenso iria novamente para um grupo em risco, uma matéria atrasada pode ocupar uma vaga. A primeira proteção permanece.
- Em Semana, a distribuição anterior pode ser reativada no aparelho para todos os objetivos, sem apagar os estudos. A opção restaura a escolha anterior dos blocos. Acompanhamento opcional por objetivo começa desligado e fica no navegador. A janela de 28 dias é atualizada ao abrir Hoje ou Semana. O resumo conta a primeira agenda, alterações observadas, últimas marcações de conclusão e registros de tempo, correção e comparabilidade. Não infere reincidência pelo simples registro de erro. A comparação entre aparelhos pode ficar incompleta. A desativação remove o resumo daquele objetivo. O resumo JSON é separado da cópia completa dos estudos em JSON. Use a cópia completa para restaurar.

## Critérios e resultados

150 trajetórias de 28 dias, com 30, 60, 180, 360 ou 480 minutos. Foram testados estudo livre com duas ou seis matérias, pré com pesos, pós sem pesos, módulo incompleto, três riscos simultâneos, controle e estagnação com 75% de cobertura, retestes bom e ruim. A estagnação suspendeu o incentivo inicial, de fator 1,179 para 1,074. Não garante mudança nos minutos quando o restante da ordem se mantém.

- Reprovar dia sem plano na grade, estouro de tempo ou carga intensa, bloco acima de 90 minutos ou abaixo do piso da atividade, repetição leve consecutiva, falha de retomada ou sinal esperado ausente. A grade tem alternativas de prática. Um objetivo com uma única matéria não oferece essa escolha.
- Para quatro ou mais grupos, reprovar concentração planejada acima de 35% em janela completa de 7, 14 ou 28 dias sem sinal de risco naquele grupo durante a janela. O avaliador usa uma casa decimal. A parcela é calculada sobre os minutos oferecidos. O limite é uma regra operacional para o piloto, sem validação pedagógica universal.
- Reprovar mais de max(7, teto de 2 × grupos / vagas diárias) dias consecutivos sem oferta ou sem contato em dias com execução. Vagas na grade são 1, 2 ou 4 conforme a carga. Manter aviso separado nos dias corridos sem execução. Para 6 e 8 horas integrais com reteste ruim, exigir mais minutos do que com reteste bom e no máximo três dias seguidos sem Português.
- A é o plano e B é a execução, identificados por a e b no JSON. peaks apresenta os máximos em 7, 14 e 28 dias. gap inclui faltas e activeGap usa dias com estudo. Em seis horas integrais o reteste ruim passou de 4.850 a 2.842 minutos de Português. O bom passou de 5.200 a 1.872. O cenário ruim chegou a 35,6% em sete dias com risco. Em 28 dias, 28,2% contra 18,6% no bom. Os testes não demonstram aprovação no concurso.
- O painel foi testado com consentimento, observação repetida, reversão com bloco concluído e leitura de cópia JSON pelo validador. O piloto não substitui a regressão de navegador nem mede aprendizagem.

## Revisão individual dos 39 cenários

Os 39 pertencem à primeira rodada local depois de alternar a prática. Foram 27 com faltas, oito parciais e quatro integrais. A nova avaliação exige também o limite de concentração para faltas, parciais e dias curtos. Restaram 19 avisos de tempo corrido em oito cenários. Os oito incluem faltas. Nenhuma janela avaliada ficou acima do limite de dias com estudo sem contato ou de dias sem oferta.

| Cenário / minutos / execução | Alerta inicial | Após ajuste |
|---|---|---|
| bom/30/faltas | 42,9% de concentração máxima | Sem alerta |
| bom/360/faltas | 9 dias corridos sem registro | 9 dias corridos sem registro |
| bom/480/faltas | 9 dias corridos sem registro | 9 dias corridos sem registro |
| bom/60/faltas | 42,9% de concentração máxima | Sem alerta |
| controle/180/faltas | 40,6% de concentração máxima | 8 dias corridos sem registro |
| controle/30/faltas | 57,1% de concentração máxima | Sem alerta |
| controle/30/integral | 42,9% de concentração máxima | Sem alerta |
| controle/30/parcial | 42,9% de concentração máxima | Sem alerta |
| controle/60/faltas | 57,1% de concentração máxima | Sem alerta |
| controle/60/integral | 42,9% de concentração máxima | Sem alerta |
| controle/60/parcial | 42,9% de concentração máxima | Sem alerta |
| estagnada/180/faltas | 40,6% de concentração máxima | 8 dias corridos sem registro |
| estagnada/30/faltas | 57,1% de concentração máxima | Sem alerta |
| estagnada/30/integral | 42,9% de concentração máxima | Sem alerta |
| estagnada/30/parcial | 42,9% de concentração máxima | Sem alerta |
| estagnada/60/faltas | 57,1% de concentração máxima | Sem alerta |
| estagnada/60/integral | 42,9% de concentração máxima | Sem alerta |
| estagnada/60/parcial | 42,9% de concentração máxima | Sem alerta |
| incompleto/180/faltas | 40,6% de concentração máxima e 8 dias corridos sem registro | 8 dias corridos sem registro |
| incompleto/30/faltas | 57,1% de concentração máxima | Sem alerta |
| incompleto/30/parcial | 42,9% de concentração máxima | Sem alerta |
| incompleto/60/faltas | 57,1% de concentração máxima | Sem alerta |
| incompleto/60/parcial | 42,9% de concentração máxima | Sem alerta |
| manual/180/faltas | 42,9% de concentração máxima | Sem alerta |
| manual/30/faltas | 57,1% de concentração máxima | Sem alerta |
| manual/60/faltas | 57,1% de concentração máxima | Sem alerta |
| pos/180/faltas | 44,8% de concentração máxima | Sem alerta |
| pos/30/faltas | 57,1% de concentração máxima | Sem alerta |
| pos/60/faltas | 57,1% de concentração máxima | Sem alerta |
| pre/180/faltas | 38,1% de concentração máxima e 8 dias corridos sem registro | 8 dias corridos sem registro |
| pre/30/faltas | 57,1% de concentração máxima | Sem alerta |
| pre/30/parcial | 42,9% de concentração máxima | Sem alerta |
| pre/60/faltas | 57,1% de concentração máxima | Sem alerta |
| pre/60/parcial | 42,9% de concentração máxima | Sem alerta |
| risco/180/faltas | 9 dias corridos sem registro | Sem alerta |
| ruim/30/faltas | 42,9% de concentração máxima | Sem alerta |
| ruim/360/faltas | 9 dias corridos sem registro | 9 dias corridos sem registro |
| ruim/480/faltas | 9 dias corridos sem registro | 9 dias corridos sem registro |
| ruim/60/faltas | 42,9% de concentração máxima | Sem alerta |
