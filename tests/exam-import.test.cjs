'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const helpers=require('../exam-programmatic-parser.js');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function fn(name){
 const match=new RegExp('^(?:async )?function '+name+'\\(', 'm').exec(source);assert.ok(match,name);
 let end=source.indexOf('\n',match.index);
 for(let i=0;i<700&&end>=0;i++,end=source.indexOf('\n',end+1)){
  const code=source.slice(match.index,end);try{new vm.Script('('+code+')');return code}catch{}
 }
 throw Error('Function incomplete: '+name);
}
function harness(options={}){
 const listeners={},message={textContent:''},calls={render:0,persist:0,fetch:[]};
 const draft={pages:[],role:'Auditor-Fiscal',roles:[],groups:[],warning:'',busy:false,controller:null,aiCache:null};
 const ctx=vm.createContext({...helpers,console,JSON,Map,Set,Promise,AbortController,DOMException,Uint8Array,Blob,URL,setTimeout,clearTimeout,
  normal:helpers.examTextKey,editalDraft:draft,examPriorityRules:'Use somente o edital.',geminiKey:'TEST_SECRET_KEY',modelName:'gemini-test',
  state:{plans:[{name:'Analista',ids:['old']}],cards:[{id:'card-old'}],logs:[{id:'old',n:1}]},
  document:{querySelector:s=>s==='#examMessage'?message:null,querySelectorAll:()=>[],addEventListener:(type,handler)=>{(listeners[type]??=[]).push(handler)}},
  $:()=>message,render:()=>{calls.render++},persist:()=>{calls.persist++},
  fetch:async (...args)=>{calls.fetch.push(args);if(!options.fetch)throw Error('Unexpected network');return options.fetch(...args)},
  ...options.globals});
 const run=code=>vm.runInContext(code,ctx,{timeout:3000});
 const load=(...names)=>{for(const name of names)run(fn(name))};
 load('locationLabel','rawText','sameExamRole','citedLine','citedNumber','roleObjectiveReference','validatedExamRules','validateAI',
  'examProgress','examResponseJSON','examPartValid','gemini','askExamAI','aiRead','examClues','prepareExamPages','extractPages');
 return {ctx,draft,calls,message,run,load,listeners,
  handlers(){const start=source.indexOf("document.addEventListener('change',async e=>{if(!['examFile'");const stop=source.indexOf('// BEGIN TUTOR DEMANDA',start);assert.ok(start>=0&&stop>start);run(source.slice(start,stop))},
  async click(action){for(const handler of listeners.click||[])await handler({target:{closest:()=>({dataset:{exam:action}})}})},
  async file(file,id='examFile'){for(const handler of listeners.change||[])await handler({target:{id,files:[file]}})}
 };
}
const page=(text,file='edital.txt',n=null)=>({text,file,page:n});
const response=data=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(data)}]}}]});
function completeFor(body,extra={}){const text=JSON.parse(body).contents[0].parts[0].text;return {completo:true,paginasConferidas:[...new Set([...text.matchAll(/\[\[PAGE:(\d+)\]\]/g)].map(m=>+m[1]))],...extra};}
function citedData(extra={}){return {cargo:{texto:'Auditor-Fiscal',pagina:1},disciplinas:[{nome:'Português',fonte:{texto:'Português',pagina:1},assuntos:[{texto:'1. Textos.',pagina:1}]}],...extra};}

test('local: aceita uma disciplina, título em linhas distintas e itens hierárquicos sem inventar pesos',()=>{
 const data=helpers.parseProgrammaticSyllabus([page('CONTEÚDO PROGRAMÁTICO – Auditor-Fiscal\nDIREITO\nTRIBUTÁRIO:\n1. Tributos.\n1.1. Conceito.\n2. Crédito.')]);
 assert.equal(data.name,'Auditor-Fiscal');assert.equal(data.groups.length,1);assert.equal(data.groups[0].name,'DIREITO TRIBUTÁRIO');
 assert.equal(data.count,3);assert.equal(data.groups[0].weight,null);assert.equal(data.groups[0].questions,null);
});
test('local: não transforma o primeiro assunto em uma disciplina; números sem ponto são preservados',()=>{
 const data=helpers.parseProgrammaticSyllabus([page('CONTEÚDO PROGRAMÁTICO – Analista\nLÍNGUA PORTUGUESA\n1. Compreensão de textos.\n2. Ortografia.\nInglês\n1 Leitura\n2 Vocabulário')]);
 assert.deepEqual(data.groups.map(g=>g.name),['LÍNGUA PORTUGUESA','Inglês']);assert.equal(data.count,4);
});
test('local: um documento com dois cargos exige seleção e não mistura seus programas',()=>{
 const pages=[page('CONTEÚDO PROGRAMÁTICO – Analista\nPortuguês: 1. Texto do Analista.\nCONTEÚDO PROGRAMÁTICO – Auditor-Fiscal\nTributário: 1. Texto do Auditor.')];
 const choice=helpers.parseProgrammaticSyllabus(pages);assert.equal(choice.groups.length,0);assert.equal(choice.roles.length,2);
 const data=helpers.parseProgrammaticSyllabus(pages,'Auditor-Fiscal');assert.equal(data.groups.length,1);assert.match(data.groups[0].body,/Auditor/);assert.doesNotMatch(JSON.stringify(data.groups),/Analista/);
});
test('local: repetições com o mesmo número e textos diferentes não são descartadas',()=>{
 const data=helpers.parseProgrammaticSyllabus([page('CONTEÚDO PROGRAMÁTICO – Analista\nPortuguês: 1. Ortografia.\nPortuguês: 1. Sintaxe.')]);
 assert.match(data.groups[0].body,/Ortografia/);assert.match(data.groups[0].body,/Sintaxe/);assert.ok(data.warnings.length);
});
test('local: cabeçalho repetido na próxima página não apaga a continuação da matéria',()=>{
 const data=helpers.parseProgrammaticSyllabus([page('CONTEÚDO PROGRAMÁTICO – Analista\nPortuguês: 1. Ortografia.','edital.pdf',1),page('CONTEÚDO PROGRAMÁTICO – Analista\n2. Sintaxe.','edital.pdf',2)]);
 assert.equal(data.groups.length,1);assert.equal(data.count,2);assert.match(data.groups[0].body,/Sintaxe/);
});
test('IA: a seleção de cargo retira a seção do outro cargo mesmo quando os dois estão na mesma página',()=>{
 const pages=[page('Regras gerais\nCONTEÚDO PROGRAMÁTICO – Analista\nPortuguês: 1. Analista.\nCONTEÚDO PROGRAMÁTICO – Auditor-Fiscal\nTributário: 1. Auditor.')];
 const scoped=helpers.examPagesForRole(pages,'Auditor-Fiscal');
 assert.match(scoped[0].text,/Regras gerais/);assert.match(scoped[0].text,/Auditor/);assert.doesNotMatch(scoped[0].text,/Analista/);assert.equal(scoped[0].sourceIndex,1);
});
test('partes: um TXT extenso conserva todas as palavras, o final e o índice global da página',()=>{
 const words=Array.from({length:12000},(_,i)=>'PALAVRA_'+i),text=words.join(' ')+' FIM_DO_DOCUMENTO';
 const chunks=helpers.examChunks([page(text)],2500),combined=chunks.flat().map(p=>p.text).join(' ');
 assert.ok(chunks.length>10);for(const word of words)assert.ok(combined.includes(word),word);
 assert.match(combined,/FIM_DO_DOCUMENTO/);assert.ok(chunks.flat().every(p=>p.sourceIndex===1&&p.text.length<=2500));
});
test('PDF: extrai todas as páginas em ordem, preserva quebras e libera recursos mesmo na falha',async()=>{
 let destroyed=0,cleaned=0;
 const doc={numPages:2,getPage:async n=>({getTextContent:async()=>({items:[{str:'Página '+n,transform:[0,0,0,0,0,10],hasEOL:true},{str:'1. Assunto.',transform:[0,0,0,0,0,20]}]}),cleanup:()=>cleaned++}),destroy:async()=>destroyed++};
 const h=harness({globals:{studyPdfLibrary:async()=>({getDocument:()=>({promise:Promise.resolve(doc)})})}});
 h.ctx.file={name:'edital.pdf',arrayBuffer:async()=>new ArrayBuffer(0)};
 const pages=await h.run('extractPages(file)');assert.equal(pages.length,2);assert.match(pages[0].text,/Página 1\n1\. Assunto/);assert.equal(cleaned,2);assert.equal(destroyed,1);
 doc.getPage=async()=>({getTextContent:async()=>{throw Error('PDF corrompido')},cleanup:()=>cleaned++});
 await assert.rejects(h.run('extractPages(file)'),/corrompido/);assert.equal(destroyed,2);assert.equal(cleaned,3);
});
test('arquivo real na UI: TXT alimenta só a conferência; falha e página vazia preservam os estudos',async()=>{
 const h=harness();h.handlers();const saved=JSON.stringify(h.ctx.state);
 await h.file({name:'edital.txt',text:async()=>'CONTEÚDO PROGRAMÁTICO – Auditor-Fiscal\nPortuguês: 1. Textos. 2. Sintaxe.'});
 assert.equal(h.draft.groups.length,1);assert.equal(h.draft.role,'Auditor-Fiscal');assert.equal(h.calls.fetch.length,0);assert.equal(h.calls.persist,0);assert.equal(JSON.stringify(h.ctx.state),saved);
 const previous=JSON.stringify(h.draft.groups);await h.file({name:'vazio.txt',text:async()=>''});assert.equal(JSON.stringify(h.draft.groups),previous);assert.match(h.draft.warning,/sem texto extraível/);
 h.ctx.pages=[page('Cargo: Auditor-Fiscal\nPortuguês: 1. Textos.'),page('', 'edital.pdf',2)];
 assert.match(h.run('prepareExamPages(pages).warning'),/1 página\(s\) sem texto/);
});
test('IA: JSON aparentemente válido com MAX_TOKENS, conteúdo bloqueado e ausência de STOP são rejeitados',()=>{
 const h=harness();for(const finishReason of ['MAX_TOKENS','CONTINUATION','SAFETY',undefined]){
  h.ctx.response={candidates:[{finishReason,content:{parts:[{text:'{}'}]}}]};assert.throws(()=>h.run('examResponseJSON(response)'));
 }
 h.ctx.response={promptFeedback:{blockReason:'SAFETY'}};assert.throws(()=>h.run('examResponseJSON(response)'),/não devolveu/);
});
test('IA: lê o documento extenso inteiro em ordem, sem enviar dados de estudo ou chave dentro do texto',async()=>{
 const bodies=[];const h=harness({fetch:async(url,opts)=>{bodies.push(JSON.parse(opts.body));assert.doesNotMatch(url,/TEST_SECRET_KEY/);assert.equal(opts.headers['x-goog-api-key'],'TEST_SECRET_KEY');return {ok:true,json:async()=>response(completeFor(opts.body,{cargos:[]}))}}});
 h.draft.pages=[page(('texto ').repeat(12000)+'FIM_VERIFICADO')];h.draft.role='';
 await h.run('askExamAI("Liste os cargos")');assert.ok(bodies.length>1);
 const sent=JSON.stringify(bodies);assert.match(sent,/FIM_VERIFICADO/);assert.doesNotMatch(sent,/card-old|TEST_SECRET_KEY|"Analista"/);assert.equal(h.calls.persist,0);
});
test('IA: limite de saída divide somente a parte incompleta e termina com resultados completos',async()=>{
 let calls=0;const h=harness({fetch:async(url,opts)=>({ok:true,json:async()=>++calls===1?{candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'{}'}]}}]}:response(completeFor(opts.body,{cargos:[]}))})});
 h.draft.pages=[page(('texto ').repeat(1700))];h.draft.role='';await h.run('askExamAI("Liste os cargos")');assert.ok(calls>=3);assert.equal(h.calls.persist,0);
});
test('IA: a cota interrompe sem aplicar resultado parcial e a segunda tentativa reaproveita partes concluídas',async()=>{
 let calls=0,fail=true;const h=harness({fetch:async(url,opts)=>{calls++;if(calls===2&&fail)return {ok:false,status:429};return {ok:true,json:async()=>response(completeFor(opts.body,{cargos:[]}))}}});
 h.draft.pages=[page(('texto ').repeat(6000))];h.draft.role='';h.draft.groups=[{name:'Anterior',body:'conferido'}];
 await assert.rejects(h.run('askExamAI("Liste os cargos")'),/Cota/);assert.equal(h.draft.groups[0].name,'Anterior');
 const total=helpers.examChunks(h.draft.pages).length;fail=false;await h.run('askExamAI("Liste os cargos")');assert.equal(calls,total+1);assert.equal(h.calls.persist,0);
});
test('IA: uma citação inventada, de outro cargo ou sem cobertura das páginas impede a aplicação',()=>{
 const h=harness();h.ctx.pages=[page('Auditor-Fiscal\nPortuguês\n1. Textos.')];h.ctx.chunk=[{...h.ctx.pages[0],sourceIndex:1}];
 for(const invalid of [citedData({cargo:{texto:'Analista',pagina:1}}),citedData({disciplinas:[{nome:'Português',fonte:{texto:'Português',pagina:1},assuntos:[{texto:'1. Textos inventados.',pagina:1}]}]})]){
  h.ctx.data={completo:true,paginasConferidas:[1],...invalid};assert.throws(()=>h.run('examPartValid(data,pages,chunk,"Auditor-Fiscal")'));
 }
 h.ctx.data={completo:true,paginasConferidas:[],...citedData()};assert.throws(()=>h.run('examPartValid(data,pages,chunk,"Auditor-Fiscal")'),/todas as páginas/);
 h.ctx.data={completo:true,paginasConferidas:[1],...citedData()};h.ctx.chunk=[{...h.ctx.pages[0],text:'Auditor-Fiscal\nPortuguês',sourceIndex:1}];
 assert.throws(()=>h.run('examPartValid(data,pages,chunk,"Auditor-Fiscal")'),/nesta parte/);
});
test('IA: a UI aplica resultado completo somente ao rascunho e libera o botão após erro ou sucesso',async()=>{
 const h=harness({fetch:async(url,opts)=>({ok:true,json:async()=>response(completeFor(opts.body,citedData()))})});h.handlers();
 h.draft.pages=[page('Auditor-Fiscal\nPortuguês\n1. Textos.')];const before=JSON.stringify(h.ctx.state);
 await h.click('ai');assert.equal(h.draft.groups.length,1);assert.equal(h.draft.groups[0].body,'1. Textos.');assert.equal(h.draft.busy,false);assert.equal(h.draft.controller,null);assert.equal(h.calls.persist,0);assert.equal(JSON.stringify(h.ctx.state),before);
 h.ctx.fetch=async()=>({ok:false,status:403});h.draft.aiCache=null;await h.click('ai');assert.equal(h.draft.groups.length,1);assert.equal(h.draft.busy,false);assert.match(h.draft.warning,/acesso/);
});
test('IA: cancelar interrompe a chamada e preserva o rascunho e todos os dados',async()=>{
 let started;const ready=new Promise(resolve=>started=resolve);
 const h=harness({fetch:async(url,opts)=>new Promise((resolve,reject)=>{started();opts.signal.addEventListener('abort',()=>reject(new DOMException('cancel','AbortError')),{once:true})})});h.handlers();
 h.draft.pages=[page('Auditor-Fiscal\nPortuguês\n1. Textos.')];h.draft.groups=[{name:'Anterior',body:'1. Guardado.'}];
 const before=JSON.stringify(h.ctx.state),pending=h.click('ai');await ready;await h.click('cancelAI');await pending;
 assert.equal(h.draft.groups[0].name,'Anterior');assert.equal(h.draft.busy,false);assert.equal(h.draft.controller,null);assert.match(h.draft.warning,/cancelada/);assert.equal(JSON.stringify(h.ctx.state),before);
});
test('IA: mudança de documento durante resposta atrasada é rejeitada',async()=>{
 let deliver;const h=harness({fetch:async(url,opts)=>new Promise(resolve=>{deliver=()=>resolve({ok:true,json:async()=>response(completeFor(opts.body,{cargos:[]}))})})});
 h.draft.pages=[page('Auditor-Fiscal')];h.draft.role='';const pending=h.run('askExamAI("Liste os cargos")');
 await Promise.resolve();h.draft.pages=[page('Outro arquivo')];deliver();await assert.rejects(pending,/mudou/);
});
test('incidência oficial: total genérico não vira quantidade de cada disciplina e conflito mantém pesos vazios',()=>{
 const h=harness();h.ctx.pages=[page('Auditor-Fiscal\nPortuguês\n1. Textos.\nTotal de questões 140')];h.ctx.data=citedData({disciplinas:[{...citedData().disciplinas[0],questoes:{valor:140,evidencia:{texto:'Total de questões 140',pagina:1}}}]});
 const result=h.run('validateAI(data,pages,"Auditor-Fiscal")');assert.equal(result.rows[0].questions,null);assert.equal(result.rows[0].weight,null);
 const merged=helpers.mergeExamParts([{disciplinas:[{nome:'Português',assuntos:[],questoes:{valor:10}}]},{disciplinas:[{nome:'Português',assuntos:[],questoes:{valor:12}}]}]);assert.equal(merged.disciplinas[0].questoes,null);assert.ok(merged.issues.length);
});
