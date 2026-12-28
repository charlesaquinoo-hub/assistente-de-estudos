'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(process.env.STUDY_APP_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');
const catalog = JSON.parse(html.match(/^const rankingAFRFB = (\[[\s\S]*?\n\]);/m)[1]);

function declaration(name) {
  const match = new RegExp('^(?:const|let) ' + name + '\\s*=', 'm').exec(html);
  assert.ok(match, 'Declaration exists: ' + name);
  for (let end = html.indexOf('\n', match.index); end >= 0; end = html.indexOf('\n', end + 1)) {
    const value = html.slice(match.index, end);
    try { new vm.Script(value + '\n;' + name); return value; } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
  }
  throw Error('Incomplete declaration: ' + name);
}

function functionSource(name) {
  const match = new RegExp('^(?:async )?function ' + name + '\\s*\\(', 'm').exec(html);
  assert.ok(match, 'Function exists: ' + name);
  for (let end = html.indexOf('\n', match.index); end >= 0; end = html.indexOf('\n', end + 1)) {
    const value = html.slice(match.index, end);
    try { new vm.Script('(' + value + '\n)'); return value; } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
  }
  throw Error('Incomplete function: ' + name);
}

function fixture() {
  const topics = [
    {id:'a',name:'Planejamento e gestão',group:'Administração Geral',subject:'Administração Geral',inc:null,source:'Programa de Auditor'},
    {id:'b',name:'Liderança',group:'Administração Geral',subject:'Administração Geral',inc:null,source:'Programa de Auditor'},
    {id:'c',name:'Português',group:'Língua Portuguesa',subject:'Língua Portuguesa',inc:null,source:'Programa de Auditor'},
    {id:'extra',name:'Prática complementar',group:'Administração Geral',subject:'Administração Geral',inc:null,source:'Anki'},
  ];
  return {topics, plans:[
    {name:'Receita Federal — Auditor-Fiscal',ref:'Programa do cargo',own:true,ids:topics.map(t=>t.id),weights:{'Administração Geral':1,'Língua Portuguesa':1},unknown:['Administração Geral','Língua Portuguesa'],practiceOnly:['extra'],stages:{a:1}},
    {name:'Receita · Analista',ref:'Receita Federal · Analista-Tributário',officialATRFB:true,ids:['a','extra'],weights:{'Administração Geral':10}},
  ],active:0,logs:[{id:'a',n:10,ok:7,fresh:true,time:1}],cards:[{id:'a',q:'Exemplo?',a:'Resposta',due:100,step:4,fsrs:{stability:20}}],reviewDays:[{id:'a',day:'2026-11-20'}]};
}

function harness() {
  const state = fixture(),calls={alerts:[],modal:null};
  const context = vm.createContext({
    state, rankingAFRFB:catalog, console, Date, structuredClone,
    plan:()=>state.plans[state.active], topics:()=>state.topics.filter(t=>state.plans[state.active].ids.includes(t.id)),
    fmt:n=>Number(n).toLocaleString('pt-BR'),
    esc:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    btn:(label,action,id)=>'<button data-act="'+action+'" data-id="'+id+'">'+label+'</button>',
    alert:text=>calls.alerts.push(text), modal:(title,body,save)=>{calls.modal={title,body,save};},
  });
  const run=source=>vm.runInContext(source,context,{timeout:2000});
  run(fs.readFileSync(path.join(__dirname,'..','mentor.js'),'utf8'));
  run('let ownConfirmed=false');run(declaration('normal'));run(declaration('historical'));run(declaration('historicalGroups'));
  for (const name of [
    'historicalReferenceEntries','historicalReferenceSource','historicalReferenceSample','historicalReferenceAllowed','historicalReferenceLink',
    'applyHistoricalReference','removeHistoricalReference','historicalReferenceDialog','referenceRanking',
    'incidenceLabel','evidenceKind','effectiveInc','isPractice','studyItems','incidenceSample','incidenceRankingGroups','viewPriorityRanking','priorityConfig','priorityBands',
    'planningContext','resolveExamWeights','historicalQuestions','isRevenueAnalyst','examStudyRules','cleanExamRules',
    'examParts','matchExamPart','subjectCategory','studySubjectMatch','dayKey','localDay','dayPlus',
  ]) run(functionSource(name));
  return {state,calls,context,run};
}

test('catálogo preserva os 318 itens e distingue 289 percentuais de 29 ordens sem valor',()=>{
  const h=harness(),rows=h.run('historicalReferenceEntries()');
  assert.equal(rows.length,318);
  assert.equal(rows.filter(r=>r.value!==null).length,289);
  assert.equal(rows.filter(r=>r.value===null).length,29);
  assert.equal(rows[0].value,39.64);
  assert.equal(rows[0].name,catalog[0].rows[0][0]);
  assert.equal(rows[0].page,6);
  assert.equal(new Set(rows.map(r=>r.key)).size,318);
  assert.equal(h.run('historicalReferenceEntries([{subject:"X",page:1,rows:[["A","101%"],["B","1,5%"],["C",null]]}])[0].value'),null);
});

test('vínculo exige cargo correto, assunto do edital e confirmação explícita',()=>{
  const h=harness(),before=JSON.stringify(h.state);
  assert.throws(()=>h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",false)'),/confirme/);
  assert.throws(()=>h.run('applyHistoricalReference(plan(),topics(),"0:0","extra",true)'),/assunto do edital/);
  assert.throws(()=>h.run('applyHistoricalReference(plan(),studyItems(),"17:0","a",true)'),/não informa um percentual/);
  assert.throws(()=>h.run('applyHistoricalReference(plan(),studyItems(),"99:99","a",true)'),/não informa um percentual/);
  assert.equal(JSON.stringify(h.state),before);
  for(const name of ['Receita · Analista','Receita Federal — Analista-Tributário','SEFAZ — Auditor-Fiscal','Auditor de Controle Externo']){
    h.state.plans[0].name=name;
    assert.equal(h.run('historicalReferenceAllowed(plan())'),false,name);
    assert.throws(()=>h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",true)'),/não corresponde/);
    assert.equal(h.state.plans[0].incidence,undefined);
  }
});

test('vincular registra origem e escopo sem modificar pesos, progresso, cartões ou outro objetivo',()=>{
  const h=harness(),before=structuredClone(h.state);
  h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",true)');
  const record=h.state.plans[0].incidence.a;
  assert.equal(record.value,39.64);assert.equal(record.scope,'materia');
  assert.equal(record.sampleGroup,'Administração Geral');
  assert.match(record.source,/Auditor-Fiscal.*p\. 6.*Categoria:/);
  assert.equal(h.run('historicalReferenceLink(plan(),historicalReferenceEntries()[0])'),'a');
  const expected=structuredClone(before);expected.plans[0].incidence=structuredClone(h.state.plans[0].incidence);
  assert.deepEqual(JSON.parse(JSON.stringify(h.state)),JSON.parse(JSON.stringify(expected)));
  const restored=JSON.parse(JSON.stringify(record));
  h.state.plans[0].incidence.a=restored;
  assert.equal(h.run('historicalReferenceLink(plan(),historicalReferenceEntries()[0])'),'a','A fonte mantém a identidade após exportar/restaurar JSON.');
});

test('uma categoria não multiplica seu percentual em dois assuntos e remover conserva prioridades manuais',()=>{
  const h=harness();
  h.state.plans[0].incidence={a:{value:5,source:'Fonte antiga',sampleGroup:'Administração Geral',scope:'materia',priority:2,prerequisites:['Introdução']}};
  h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",true)');
  assert.equal(h.state.plans[0].incidence.a.priority,2);
  assert.deepEqual(Array.from(h.state.plans[0].incidence.a.prerequisites),['Introdução']);
  const before=JSON.stringify(h.state);
  assert.throws(()=>h.run('applyHistoricalReference(plan(),studyItems(),"0:0","b",true)'),/duas vezes/);
  assert.equal(JSON.stringify(h.state),before);
  assert.equal(h.run('removeHistoricalReference(plan(),"0:0")'),true);
  assert.equal(h.state.plans[0].incidence.a.value,null);
  assert.equal(h.state.plans[0].incidence.a.priority,2);
  assert.equal(h.run('removeHistoricalReference(plan(),"0:0")'),false);
  h.run('applyHistoricalReference(plan(),studyItems(),"0:0","b",true)');
  assert.equal(h.run('historicalReferenceLink(plan(),historicalReferenceEntries()[0])'),'b');
});

test('modal começa sem assunto escolhido e rejeita confirmação após trocar de objetivo',()=>{
  const h=harness();h.run('historicalReferenceDialog("0:0")');
  assert.match(h.calls.modal.body,/<option value="">Selecione o assunto/);
  assert.doesNotMatch(h.calls.modal.body,/<option value="[abc]" selected/);
  assert.match(h.calls.modal.body,/name="referenceConfirmed" required/);
  h.state.active=1;
  const form=new Map([['referenceTopic','a'],['referenceConfirmed','on']]);
  assert.equal(h.calls.modal.save(form),false);
  assert.match(h.calls.alerts[0],/objetivo mudou/);
  assert.equal(h.state.plans[0].incidence,undefined);
  assert.equal(h.state.plans[1].incidence,undefined);
});

test('ranking mostra incidência e fonte com pesos desconhecidos, sem inventar percentual da prova',()=>{
  const h=harness();
  h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",true)');
  const before=JSON.stringify(h.state),rendered=h.run('viewPriorityRanking()');
  assert.match(rendered,/39,64% na amostra da matéria/);
  assert.match(rendered,/PDF incorporado, p\. 6/);
  assert.match(rendered,/1\/3 assuntos com percentual/);
  assert.match(rendered,/Sem base suficiente de pesos/);
  assert.doesNotMatch(rendered,/39,64% calculados/);
  assert.doesNotMatch(rendered,/Ranking estimado na prova/);
  assert.equal(JSON.stringify(h.state),before,'Consultar não altera os dados.');
});

test('ranking separa base do bloco e matéria, preserva zero conhecido e deixa desconhecido fora da ordenação',()=>{
  const h=harness();
  h.state.plans[0].incidence={
    a:{value:0,source:'Fonte A',sampleGroup:'Amostra geral',scope:'materia',priority:1},
    b:{value:20,source:'Fonte B',sampleGroup:'Amostra geral',scope:'bloco',priority:1},
    c:{value:null,source:'Sem dado',scope:'materia',priority:1},
  };
  const groups=h.run('incidenceRankingGroups(studyItems(),plan())');
  assert.equal(groups.length,2);assert.equal(groups[0].scope,'materia');assert.equal(groups[1].scope,'bloco');
  assert.equal(groups[0].rows[0].value,0);
  const rendered=h.run('viewPriorityRanking()');
  assert.match(rendered,/0% na amostra da matéria/);
  assert.match(rendered,/20% na amostra do bloco/);
  assert.match(rendered,/2\/3 assuntos/);
});

test('estimativa com pesos históricos aparece separada e identifica a base histórica',()=>{
  const h=harness();
  const p=h.state.plans[0];p.unknown=[];p.weights={'Administração Geral':10,'Língua Portuguesa':10};
  p.examWeights={'Administração Geral':{basis:'historico',source:'Distribuição anterior'},'Língua Portuguesa':{basis:'historico',source:'Distribuição anterior'}};
  h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",true)');
  const rendered=h.run('viewPriorityRanking()');
  assert.match(rendered,/39,64% na amostra da matéria/);
  assert.match(rendered,/Estimativas para planejamento/);
  assert.match(rendered,/19,82% calculados · Base: Histórico/);
  assert.match(rendered,/não é uma frequência observada nem uma previsão/);
});

test('consulta do catálogo no Analista não oferece aplicação e escapa nomes e fontes do objetivo',()=>{
  const h=harness();h.state.active=1;
  const before=JSON.stringify(h.state),reference=h.run('referenceRanking()');
  assert.match(reference,/318 itens/);assert.match(reference,/não altera o plano de Analista/);
  assert.doesNotMatch(reference,/data-reference-link=/);
  assert.match(reference,/Ordem histórica · sem percentual informado/);
  assert.equal(JSON.stringify(h.state),before);
  h.state.active=0;h.state.topics[0].name='<img src=x onerror=alert(1)>';
  h.state.plans[0].incidence={a:{value:20,source:'<script>alert(1)</script>',scope:'materia',priority:1}};
  const rendered=h.run('viewPriorityRanking()');
  assert.doesNotMatch(rendered,/<img|<script>/);
  assert.match(rendered,/&lt;img/);assert.match(rendered,/&lt;script&gt;/);
});

test('intensivo e ranking separam percentuais de bancas e períodos diferentes',()=>{
 const h=harness(),p=h.state.plans[0];p.priorityConfig={mode:'intensive',coverage:85};
 p.incidence={a:{value:90,source:'FGV, 2022, amostra A',sampleGroup:'Administração Geral',scope:'materia'},b:{value:90,source:'Cebraspe, 2024, amostra B',sampleGroup:'Administração Geral',scope:'materia'}};
 const bands=h.run('priorityBands(studyItems(),plan())'),groups=h.run('incidenceRankingGroups(studyItems(),plan())');
 assert.equal(bands.get('a'),'main');assert.equal(bands.get('b'),'main');assert.equal(groups.length,2);
 p.incidence.b.source=p.incidence.a.source;
 assert.equal(h.run('priorityBands(studyItems(),plan()).get("b")'),'later');assert.equal(h.run('incidenceRankingGroups(studyItems(),plan()).length'),1);
});
test('identidade explícita reúne citações de páginas diferentes e respeita escopo e disciplina',()=>{
 const h=harness(),p=h.state.plans[0];p.priorityConfig={mode:'intensive',coverage:85};
 p.incidence={a:{value:90,source:'Amostra FGV, p. 10',sampleId:'fgv-2022',sampleGroup:'Administração Geral',scope:'materia'},b:{value:90,source:'Amostra FGV, p. 11',sampleId:'fgv-2022',sampleGroup:'Administração Geral',scope:'materia'}};
 assert.equal(h.run('priorityBands(studyItems(),plan()).get("b")'),'later');assert.equal(h.run('incidenceRankingGroups(studyItems(),plan()).length'),1);
 p.incidence.b.scope='bloco';assert.equal(h.run('priorityBands(studyItems(),plan()).get("b")'),'main');assert.equal(h.run('incidenceRankingGroups(studyItems(),plan()).length'),2);
 p.incidence.b.scope='materia';h.state.topics[1].group='Outra disciplina';
 assert.equal(h.run('priorityBands(studyItems(),plan()).get("b")'),'main');assert.equal(h.run('incidenceRankingGroups(studyItems(),plan()).length'),2);
});
test('catálogo mantém identidade comum entre categorias/páginas, inclusive em registros antigos sem sampleId',()=>{
 const h=harness(),p=h.state.plans[0];p.priorityConfig={mode:'intensive',coverage:30};
 h.run('applyHistoricalReference(plan(),studyItems(),"0:0","a",true)');h.run('applyHistoricalReference(plan(),studyItems(),"0:1","b",true)');
 assert.equal(typeof p.incidence.a.sampleId,'string');assert.equal(p.incidence.a.sampleId,p.incidence.b.sampleId);
 assert.equal(h.run('incidenceRankingGroups(studyItems(),plan()).length'),1);
 delete p.incidence.a.sampleId;delete p.incidence.b.sampleId;p.incidence.b.source=p.incidence.b.source.replace('p. 6','p. 7');
 assert.equal(h.run('incidenceRankingGroups(studyItems(),plan()).length'),1);assert.equal(h.run('priorityBands(studyItems(),plan()).get("b")'),'later');
});

test('referência de Auditor em Analista não vira evidência do cargo nem estimativa da prova',()=>{
 const h=harness();h.state.active=1;
 h.state.plans[1].incidence={a:{value:20,source:'Auditor Fiscal da Receita Federal',scope:'prova'}};
 const s=h.run('viewPriorityRanking()');
 assert.match(s,/Outro cargo · confiança limitada/);
 assert.match(s,/Auditor Fiscal da Receita Federal/);
 assert.doesNotMatch(s,/20% calculados/);
 h.state.plans[1].incidence.a.source='Sem fonte';
 assert.match(h.run('viewPriorityRanking()'),/confiança desconhecida/);
});
