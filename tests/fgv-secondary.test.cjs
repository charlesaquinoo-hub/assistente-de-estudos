'use strict';
// Real app functions, synthetic records. No account, Drive or production I/O.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(){
 const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),source=h.split('<script>').pop().split('</script>')[0];
 const el=new Proxy(function(){return el},{get:(o,k)=>k===Symbol.iterator?function*(){}:o[k]??el});el.querySelector=()=>el;
 const c=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},StudyReview:require('../study-review.js'),Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}}});
 const r=s=>vm.runInContext(s,c);
 r('var window=globalThis,self=globalThis;');r(fs.readFileSync(path.join(__dirname,'../mentor.js'),'utf8'));r(source.split('\ninitStorage();')[0]);
 r('state=legacyInitial();var p=Mentor.update26(state),items=syllabusTopics();')
 return r
}
function fixture(){
 const r=app();
 r(`var d=localDay('2027-01-01'),ctx=planningContext(items,p,+d),list=items.filter(t=>t.group==='Legislação Aduaneira'),
 a=list.find(t=>t.name.startsWith('1.1. ')),b=list.find(t=>t.name.startsWith('5.3.6. ')),pair=[a,b];
 function top(){return adaptiveRank(pair,null,null,60,ctx)[0].id}
 function refresh(){ctx=planningContext(items,p,+d)}`);
 return r
}
test('FGV • Auditor Q54 altera a ordem sem criar taxa, nota, cobertura ou contato',()=>{
 const r=fixture();assert.ok(r(`var before=JSON.stringify(state),e=ctx.entries.get(b.id);
 top()===b.id && ctx.distributionReasons.get(b.id).includes('Auditor 2023 tarde Q54')&& e.inc===null&&e.examPercent===null&&!e.sample&&before===JSON.stringify(state)`))
});
test('FGV • Analista antes de Auditor e amostra própria antes de referência histórica',()=>{
 const r=fixture();assert.ok(r(`var own=list.find(t=>t.name.startsWith('5.1.1. '));pair=[b,own]; top()===own.id`))
 assert.ok(r(`pair=[a,b];p.incidence={[a.id]:{value:10,source:'FGV ATRFB 2023',scope:'materia',priority:1}};refresh();top()===a.id`))
});
test('FGV • sem promoção de fonte avulsa de outra banca nem transferência para um filho',()=>{
 const r=fixture();assert.ok(r(`var other=list.find(t=>t.name.startsWith('1.3. '));if(fgvEvidence26.has(other.group+'|'+other.name))throw Error('Controle com fonte FGV');pair=[a,other];p.incidence={[other.id]:{value:98,source:'CEBRASPE Auditor Fiscal',priority:1}};refresh(); top()===a.id&& !fgvEvidence26.has('Legislação Tributária|10.3.9. Fiscalização.')`))
});
test('FGV • mantém prioridade explícita, pré-requisito, risco e retomada',()=>{
 for(const cmd of ["p.incidence={[a.id]:{priority:2}};refresh()","p.incidence={[b.id]:{prerequisites:[a.name]}};refresh()","ctx.balance.rows.get(a.group).risk=true","p.stages={[a.id]:1};refresh()","p.priorityConfig.mode='original';refresh()"]){
 const r=fixture();assert.ok(r(cmd+";top()===a.id"),cmd)}
});
test('FGV • Administrativo, Licitações antes de Improbidade sob condições equivalentes',()=>{
 const r=fixture();assert.ok(r(`var ad=items.filter(t=>t.group==='Direito Administrativo');adaptiveRank(ad,null,null,60,ctx)[0].name.startsWith('13. ')`))
});
test('FGV • 766 assuntos, chaves únicas, prova sem duplicação e agenda determinística',()=>{
 const r=fixture();assert.ok(r(`items.length===766&&[...fgvEvidence26.keys()].every(k=>items.filter(t=>t.group+'|'+t.name===k).length===1)&&![...fgvEvidence26.values()].some(v=>v[1].includes('Auditor 2023 tarde Q24'))`));
 assert.ok(r(`p.capacity={minutes:Array(7).fill(240),block:60,auto:false};var w1=makeWeek(d),w2=makeWeek(d);JSON.stringify(w1)===JSON.stringify(w2)&&w1.some(x=>x.slots.some(s=>s.distribution?.includes('Desempate FGV')))`))
});
test('FGV • Probabilidade de RLM ganha de conjuntos sem receber taxa de Estatística',()=>{
 const r=fixture();assert.ok(r(`var pick=(g,k)=>items.find(t=>t.group.startsWith(g)&&t.name.startsWith(k+'. '));pair=[pick('Raciocínio','1.2'),pick('Raciocínio','1.10')];top()===pair[1].id&&ctx.entries.get(pair[1].id).inc===null`))
})
test('FGV • mesma tabela fiscal, Obrigação antes de Competência, sem propagar ao filho',()=>{
 const r=fixture();assert.ok(r(`var pick=k=>items.find(t=>t.group.startsWith('Direito Tribut')&&t.name.startsWith(k+'. '));pair=[pick('1.1'),pick('1.8')];top()===pair[1].id&&!fgvEvidence26.has(pick('1.16.2').group+'|'+pick('1.16.2').name)`))
})
test('FGV • novo Raio-X de Analista prefere operações financeiras (12,5%, n=120), sem alterar peso ou cobertura',()=>{
 const r=fixture();assert.ok(r(`var pick=k=>items.find(t=>t.group==='Contabilidade Geral'&&t.name.startsWith(k+'. '));pair=[pick('8'),pick('13')];var row=ctx.balance.rows.get(pair[0].group),saved=JSON.stringify(row);top()===pair[0].id&&JSON.stringify(row)===saved&&!ctx.entries.get(pair[0].id).sample&&ctx.entries.get(pair[0].id).inc===null`))
})

const v2Direct=["Contabilidade Geral|1.6. Patrimônio líquido: capital social, adiantamentos para aumento de capital, ajustes de avaliação patrimonial, ações em tesouraria, prejuízos acumulados, reservas de capital e de lucros, cálculos, constituição, utilização, reversão, registros contábeis e formas de evidenciação.","Contabilidade Geral|11. Operações com mercadorias, fatores que alteram valores de compra e venda, forma de registro e apuração do custo das mercadorias ou dos serviços vendidos (NBC TG 16 (R2)).","Contabilidade Geral|14.5. Demonstração do Fluxo de Caixa: obrigatoriedade, conceito, métodos de elaboração e forma de apresentação.","Direito Administrativo|10.3. Controle legislativo.","Direito Administrativo|11. Responsabilidade extracontratual do Estado.","Direito Administrativo|12. Improbidade Administrativa (Lei nº 8.429/1992).","Direito Administrativo|13. Lei de Licitações e Contratos da Administração Pública (Lei nº 14.133/2021).","Direito Administrativo|18. Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018).","Direito Administrativo|4.2.4. Sociedades de economia mista.","Direito Administrativo|9. Processo administrativo (Lei nº 9.784/1999).","Direito Constitucional|12. Dos direitos e garantias fundamentais.","Direito Constitucional|13.3. Dos servidores públicos.","Direito Constitucional|14.1.3. Tribunal de Contas da União.","Direito Constitucional|14.3.4. Os Tribunais Regionais Federais e os Juízes Federais.","Direito Constitucional|15. Funções essenciais à Justiça: Ministério Público, Advocacia Pública, Advocacia e Defensoria Pública.","Direito Constitucional|17.2. Das finanças públicas.","Direito Constitucional|17.2.1. Do orçamento.","Direito Constitucional|19. Da ordem social.","Direito Constitucional|3.5. Classificação.","Direito Constitucional|8.3. Controle difuso e controle concentrado.","Direito Constitucional|8.5. Efeitos das decisões no controle de constitucionalidade.","Direito Constitucional|9. Emenda, reforma e revisão constitucional.","Direito Tributário e Previdenciário|1.12.2. Responsabilidade dos sucessores.","Direito Tributário e Previdenciário|1.13.3.1. Modalidades de lançamento.","Direito Tributário e Previdenciário|1.19. Processo Administrativo Fiscal (Decreto nº 70.235/1972).","Direito Tributário e Previdenciário|1.2.1. Imunidades.","Direito Tributário e Previdenciário|2.2.3. Organização e princípios constitucionais.","Direito Tributário e Previdenciário|2.8. Financiamento da seguridade social.","Direito Tributário e Previdenciário|2.8.1.1. Contribuições sociais: natureza e espécies.","Direito Tributário e Previdenciário|2.8.3. Receitas das contribuições sociais: dos segurados, das empresas, do empregador doméstico, do produtor rural, do clube de futebol profissional, de concursos de prognósticos e de outras fontes.","Direito Tributário e Previdenciário|2.8.5.2. Parcelas integrantes e parcelas não integrantes.","Fluência em Dados|12.1. Conceitos e aplicações de inteligência artificial e de aprendizado de máquina.","Fluência em Dados|15. Processamento de linguagem natural.","Fluência em Dados|2.1. Conceitos de analytics.","Fluência em Dados|7.1. SQL.","Fluência em Dados|7.2. Python.","Fluência em Dados|7.3. R.","Fluência em Dados|9. Big Data.","Inglês|1.1. Vocabulário e estruturas gramaticais relevantes à construção dos sentidos do texto.","Inglês|1.2. Identificação de ideias principais e secundárias.","Inglês|1.3. Identificação de informações explícitas e implícitas e realização de inferências.","Legislação Aduaneira|3.1.1. Despacho Aduaneiro de Importação.","Legislação Aduaneira|4.1.2.1. Admissão Temporária.","Legislação Aduaneira|4.1.2.2. Exportação Temporária.","Legislação Aduaneira|5.1.1. Incidência e Fato Gerador.","Legislação Aduaneira|5.1.2. Sujeição Passiva.","Legislação Aduaneira|5.1.4. Imunidades, Isenções e Reduções.","Legislação Aduaneira|5.2. Imposto de Exportação.","Legislação Aduaneira|5.2.3. Cálculo e Pagamento.","Legislação Aduaneira|5.3.1. Imposto sobre Produtos Industrializados Vinculados à Importação.","Legislação Aduaneira|6.3. Espécies de Penalidades.","Legislação Tributária|1.3. Tributação das Pessoas Físicas.","Legislação Tributária|1.3.7. Recolhimento mensal obrigatório (carnê-leão).","Legislação Tributária|1.4.8. Lucros, rendimentos e ganhos de capital obtidos no exterior.","Legislação Tributária|2.5. Apuração.","Legislação Tributária|3.2. Contribuição para o PIS/Pasep e Contribuição para o Financiamento da Seguridade Social – COFINS.","Legislação Tributária|4.1. Princípios e regras constitucionais aplicáveis ao imposto.","Legislação Tributária|4.4. Base de Cálculo.","Legislação Tributária|5.3. Sujeição Passiva.","Legislação Tributária|6.4. Base de Cálculo.","Legislação Tributária|7. Contribuição de Intervenção no Domínio Econômico incidente sobre a comercialização de petróleo e seus derivados, gás natural e seus derivados, e álcool etílico combustível.","Português|1. Compreensão e interpretação de textos de gêneros variados.","Português|11. Variação linguística.","Português|11.2. Adequação à norma-padrão. Observação: os conteúdos deste programa serão abordados sob a perspectiva textual, considerando-se sua função na organização, na compreensão e na construção dos sentidos dos textos, sem ênfase em nomenclaturas, classificações ou exceções gramaticais descontextualizadas.","Português|2.3. Argumentação.","Português|3. Organização e estruturação do texto.","Português|3.1. Coerência e coesão textual."];

test('FGV • mesma trajetória v2 de 67 entradas: precedência contábil, 4h/dia e nenhuma mutação dos fatos',()=>{
 const r=fixture(),keys=JSON.stringify(v2Direct);
 const result=r(`p.capacity={minutes:Array(7).fill(240),block:60,auto:false};
 p.stages=Object.fromEntries(items.filter(t=>${keys}.includes(t.group+'|'+t.name)).map(t=>[t.id,2]));
 var initial=JSON.stringify(state),week=makeWeek(d),seen=new Set(items.filter(t=>stage(t.id)===2).map(t=>t.name)),violations=[],selected=[];
 for(const day of week)for(const slot of day.slots){
  const t=items.find(x=>x.id===slot.id);if(!t||t.group!=='Contabilidade Geral'||slot.review||slot.discursive||slot.recovered)continue;
  const deps=fgvAccountingPrerequisites26.get(t.group+'|'+t.name)||[];
  if(stage(t.id)!==2)for(const dep of deps)if(!seen.has(dep))violations.push([t.name,dep]);
  seen.add(t.name);selected.push(t.name);
 }
 JSON.stringify({violations,selected,total:week.reduce((n,x)=>n+x.slots.reduce((m,s)=>m+s.min,0),0),unchanged:initial===JSON.stringify(state)})`);
 const o=JSON.parse(result);assert.equal(o.total,1680);assert.ok(o.unchanged);assert.equal(o.violations.length,0,JSON.stringify(o));assert.ok(o.selected.some(n=>n.startsWith('1.1. ')));assert.ok(o.selected.some(n=>n.startsWith('3. ')));
});
test('FGV • dependência é planejamento e não grava etapa, incidência ou contato',()=>{
 const r=fixture();assert.ok(r(`var c=items.filter(t=>t.group==='Contabilidade Geral'),advanced=c.find(t=>t.name.startsWith('8. ')),base=c.find(t=>t.name.startsWith('4. ')),account=c.find(t=>t.name.startsWith('3. ')),pat=c.find(t=>t.name.startsWith('1.1. '));
 var before=JSON.stringify(state);pair=[advanced,base,account,pat];top()===pat.id&&before===JSON.stringify(state)&&!p.stages?.[pat.id]&&ctx.entries.get(advanced.id).inc===null`));
 assert.ok(r(`p.stages={[pat.id]:2,[account.id]:2,[base.id]:2};refresh();top()===advanced.id`));
});
test('FGV • dependências sem ciclos e catálogo literal sem multiplicar amostras por filhos',()=>{
 const r=fixture();assert.ok(r(`var visiting=new Set(),checked=new Set();function acyclic(k){if(visiting.has(k))return false;if(checked.has(k))return true;visiting.add(k);for(const n of fgvAccountingPrerequisites26.get(k)||[])if(!acyclic('Contabilidade Geral|'+n))return false;visiting.delete(k);checked.add(k);return true;}[...fgvAccountingPrerequisites26.keys()].every(acyclic)&&[...fgvAccountingPrerequisites26].reduce((n,[k,d])=>n+d.length,0)===15&&[...fgvAccountingPrerequisites26].every(([key,deps])=>items.some(t=>t.group+'|'+t.name===key)&&deps.every(n=>items.some(t=>t.group==='Contabilidade Geral'&&t.name===n)))&&
 [...fgvEvidence26].filter(([k,v])=>v[4]===2).every(([k,v])=>v[2].startsWith('RX-ATRFB-2027|')&&v[3]>0)&&
 [...fgvEvidence26.values()].filter(v=>v[4]===2).every(v=>!v[1].includes('0,00%'))`))
});

test('FGV • hierarquia sem comparação entre amostras distintas nem desconto arbitrário',()=>{
 const r=fixture();assert.ok(r(`!fgvBetter26([0,'a','A',9999,2],[0,'b','B',1,2])&&fgvBetter26([0,'a','A',9999,2],[0,'b','A',1,2])&&fgvBetter26([0,'a','A',1,2],[0,'b','B',9999,1])&&fgvBetter26([1,'prova Analista'],[0,'b','B',9999,2])`))
});
test('Contabilidade • base pendente continua visível mesmo com oferta ou tempo, sem gravação',()=>{
 const r=fixture();
 assert.ok(r(`var ca=items.filter(t=>t.group==='Contabilidade Geral'),pat=ca.find(t=>t.name.startsWith('1.1. ')),conta=ca.find(t=>t.name.startsWith('3. ')),slot={distribution:'Alternância',min:60};
 p.stages={[pat.id]:1};p.focusHistory=[{id:pat.id,ms:3600000,date:'2027-01-01',ended:+d}];var snap=JSON.stringify([state,slot]);
 accountingOfferNote26(conta,slot,p).includes(pat.name)&&JSON.stringify([state,slot])===snap`));
 assert.ok(r(`p.stages[pat.id]=2;accountingOfferNote26(conta,slot,p)==='Alternância'`));
});
test('Contabilidade • base ausente avisa, não bloqueia e não duplica o motivo',()=>{
 const r=fixture();assert.ok(r(`var ca=items.filter(t=>t.group==='Contabilidade Geral'),pat=ca.find(t=>t.name.startsWith('1.1. ')),conta=ca.find(t=>t.name.startsWith('3. ')),slot={distribution:'Base de Contabilidade antes de 14.1 · Base de Contabilidade antes de 2'};
 var once=accountingOfferNote26(pat,slot,p)==='Base de Contabilidade antes de 14.1';delete p.edital.bindings[pat.id];
 once&&accountingOfferNote26(conta,slot,p).includes('Confira a base 1.1')&&accountingOfferNote26(conta,{...slot,done:true},p)===slot.distribution`))
});
test('Recintos • Q60 altera a Semana sem converter referência em percentual nem alterar histórico',()=>{
 const r=fixture();assert.ok(r(`var rec=list.find(t=>t.name.startsWith('1.2. '));pair=[a,rec];
 p.capacity={minutes:Array(7).fill(240),block:60,auto:false};p.stages=Object.fromEntries(items.filter(t=>!pair.includes(t)).map(t=>[t.id,2]));refresh();
 var snapshot=JSON.stringify(state),first=makeWeek(d)[0].slots[0];
 first.id===rec.id&&first.distribution.includes('Q60')&&ctx.entries.get(rec.id).inc===null&&snapshot===JSON.stringify(state)`))
});
test('Recintos • mesma dupla com referência FGV e sem ela, CEBRASPE não decide',()=>{
 const r=fixture();assert.ok(r(`var rec=list.find(t=>t.name.startsWith('1.2. '));pair=[a,rec];p.incidence={[rec.id]:{value:98,source:'CEBRASPE Auditor Fiscal',priority:1}};refresh();var withRef=top();fgvEvidence26.delete(rec.group+'|'+rec.name);refresh();withRef===rec.id&&top()===a.id`))
});
test('Doze questões distintas • CFC abaixo das fiscais e ausência de taxa inferida',()=>{
 const r=fixture();assert.ok(r(`var plus=[...fgvEvidence26.values()].filter(v=>v[1].includes('tipo 1 Q')),cf=plus.filter(v=>v[4]===-1);
 plus.length===12&&new Set(plus.map(v=>v[1])).size===12&&plus.every(v=>v[0]===0&&!v[2]&&!v[3])&&cf.length===4&&cf.every(v=>fgvBetter26([0,'fiscal'],v)&&!fgvBetter26(v,[0,'fiscal'])&&fgvBetter26(v,null))`))
});
test('FGV • 244 vínculos consultáveis e 12 adaptações no fluxo de importação, sem duplicação',()=>{
 const r=fixture(),bank=fs.readFileSync(path.join(__dirname,'../auditoria/Questoes_FGV_12.json'),'utf8');
 const s=JSON.parse(r(`var before27=JSON.stringify(state),batch27=${bank},opts27={five:true,reserved:false,quizOnly:false},pre27=previewMockBulk(batch27,opts27);
 JSON.stringify({bad:pre27.rejected,count:pre27.accepted.length,again:Simulados.previewImport(batch27,studyItems(),pre27.accepted,opts27).accepted.length,ok:pre27.accepted.every((q,i)=>!q.mockReserve&&!q.quizOnly&&q.answers[0]===batch27.questions[i].options['ABCDE'.indexOf(batch27.questions[i].correct)]),rows:items.filter(t=>rxNote27(t,p).includes('Percentual do tema')).length,stable:before27===JSON.stringify(state)})`));
 assert.deepEqual(s,{bad:[],count:12,again:0,ok:true,rows:244,stable:true})
});

function dreFixture(){
 const r=fixture();r(`var ca=items.filter(t=>t.group==='Contabilidade Geral'),pick=n=>ca.find(t=>t.name.startsWith(n+'. ')),dre=pick('14.2'),ant=pick('9'),ap=pick('13'),base=pick('4');
 pair=[ant,dre];p.stages={[base.id]:2};refresh()`);return r
}
test('Grupos • DRE vence antecipações na Semana por 5,83% contra 1,67%, sem gravar incidência',()=>{
 const r=dreFixture();assert.ok(r(`var snap27=JSON.stringify(state),id27=top(),why=ctx.distributionReasons.get(id27);
 id27===dre.id&&why.includes('Referência do grupo')&&why.includes('5,83%')&&why.includes('120')&&pair.every(t=>ctx.entries.get(t.id).inc===null)&&snap27===JSON.stringify(state)`));
 assert.ok(r(`p.capacity={minutes:Array(7).fill(240),block:60,auto:false};p.stages=Object.fromEntries(items.filter(t=>!pair.includes(t)).map(t=>[t.id,2]));var before27=JSON.stringify(state),w27=makeWeek(d);w27[0].slots[0].id===dre.id&&before27===JSON.stringify(state)`));
});
test('Grupos • uma unidade de quatro membros e um único percentual, sem extrapolar entre tabelas',()=>{
 const r=dreFixture();assert.ok(r(`var four=rxUnits27.find(u=>u[0]==='Contabilidade Geral#G3+4+5/J4+5'),all27=rxUnits27.flatMap(u=>u[5]);
 four[5].length===4&&four[3]===667&&four[5].every(k=>rxMembers27.get(k)===four)&&rxUnits27.length===31&&new Set(all27).size===all27.length&&all27.filter(k=>!fgvEvidence26.has(k)).length===49&&fgvEvidence26.size===228&&all27.every(k=>items.filter(t=>t.group+'|'+t.name===k).length===1)&&!fgvBetter26(rxUnitRef27(four),rxUnitRef27(rxUnits27.find(u=>u[0]==='Português#10')))`))
});
test('Grupos • contato real ou projetado em apuração retira o bônus de DRE e contato antigo expira',()=>{
 const r=dreFixture();assert.ok(r(`p.focusHistory=[{id:ap.id,date:'2026-12-15',ended:+d-17*86400000,ms:3600000}];refresh();top()===ant.id`));
 assert.ok(r(`p.focusHistory=[{id:ap.id,date:'2026-11-12',ended:+d-50*86400000,ms:3600000}];refresh();top()===dre.id`));
 assert.ok(r(`var backup27=JSON.stringify(state);ctx.projectContact({id:ap.id,min:60},dayKey(d),+d);top()===ant.id&&backup27===JSON.stringify(state)`))
});
test('Grupos • risco, prioridade manual, retomada, incidência própria e base pendente protegidos',()=>{
 const r=dreFixture();
 assert.ok(r(`ctx.balance.rows.get(dre.group).risk=true;top()===ant.id`));
 assert.ok(r(`refresh();adaptiveRank(pair,null,null,60,ctx,[ant.id])[0].id===ant.id`));
 assert.ok(r(`p.incidence={[ant.id]:{priority:2}};refresh();top()===ant.id`));
 assert.ok(r(`p.incidence={[ant.id]:{value:12,priority:1,source:'FGV ATRFB 2023',scope:'materia'}};refresh();top()===ant.id`));
 assert.ok(r(`p.incidence={};p.stages={};pair=[dre,base];refresh();top()===base.id`))
});
test('Grupos • uma ocorrência direta continua acima da unidade e grupo misto de linguagens fica fora',()=>{
 const r=dreFixture();assert.ok(r(`pair=[dre,pick('14.1')];top()===pair[1].id&&!rxUnits27.some(u=>u[0]==='Fluência em Dados#5')&&rxUnits27.every(u=>u[3]>0)`))
});

test('Novidades • 37 entradas confirmadas no programa, inclusive matérias menores, sem criar taxa',()=>{
 const r=fixture();assert.ok(r(`var novos27=[...ctx.entries.values()].filter(e=>e.novelty),pol27=novos27.find(e=>e.t.name.includes('647/2026'));
 novos27.length===37&&novos27.every(e=>e.earlyNovelty)&&pol27.inc===null&&novos27.some(e=>e.t.name.includes('225/2026'))&&novos27.some(e=>e.t.name.includes('Remessa Conforme'))&&novos27.some(e=>e.t.name.includes('Microsoft Fabric'))&&items.some(t=>!ctx.entries.get(t.id).novelty&&ctx.entries.get(t.id).inc===null)`));
 assert.ok(r(`p.focusHistory=[{id:pol27.t.id,ms:900000,ended:+d-86400000,date:'2026-12-31'}];refresh();ctx.entries.get(pol27.t.id).noveltySeen&&!ctx.entries.get(pol27.t.id).earlyNovelty`))
});
test('Novidades • primeira semana de 4h oferece LC e política de IA, sem repetir reserva, nem fabricar estudo',()=>{
 const r=fixture();assert.ok(r(`var snapN=JSON.stringify(state),cfgN={minutes:Array(7).fill(240),block:60,auto:false},weekN=makeWeek(d,[],null,{cfg:cfgN}),
 novelSlots=s=>s.distribution?.includes('Novo no edital'), diagN=weekN.flatMap(day=>day.slots.filter(novelSlots));
 weekN.every(day=>day.slots.filter(novelSlots).length<=1&&day.slots.reduce((s,t)=>s+t.min,0)===240)&&diagN.length===new Set(diagN.map(s=>s.id)).size&&diagN.every(s=>s.min===15)&&['647/2026','225/2026'].every(x=>diagN.some(s=>ctx.entries.get(s.id).t.name.includes(x)))&&snapN===JSON.stringify(state)&&JSON.stringify(weekN)===JSON.stringify(makeWeek(d,[],null,{cfg:cfgN}))`))
});
test('Novidades • agenda de trinta minutos mantém dias inteiros e no máximo uma substituição curta',()=>{
 const r=fixture();assert.ok(r(`var daysN=makeWeek(d,[],null,{cfg:{minutes:Array(7).fill(30),block:30,auto:false}});daysN.every(day=>day.slots.reduce((m,s)=>m+s.min,0)===30)&&daysN.flatMap(day=>day.slots.filter(s=>s.distribution?.includes('primeiro contato em bloco curto'))).length===1`))
});
