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
 const r=fixture();assert.ok(r(`var other=list.find(t=>t.name.startsWith('1.2. '));pair=[a,other];p.incidence={[other.id]:{value:98,source:'CEBRASPE Auditor Fiscal',priority:1}};refresh(); top()===a.id&& !fgvEvidence26.has('Legislação Tributária|10.3.9. Fiscalização.')`))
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
