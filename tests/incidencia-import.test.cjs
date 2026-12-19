'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {buildIncidenceImport}=require('../scripts/importar-incidencias.cjs');
const model=require('../examples/concurso-modelo.json'),example=require('../examples/incidencias-modelo.json');
const row=(changes={})=>({...example.rows[0],...changes});
const evidence=(rows)=>({...example,rows});
const preview=(rows,preset=model)=>buildIncidenceImport(preset,evidence(rows));
test('apply adds only matched legacy-compatible data and preserves program and metadata',()=>{
 const {preset,report}=preview([row({group:' lingua portuguesa ',topic:'1. COMPREensao de textos.',value:0})]);
 assert.deepEqual(report.added,[row({value:0})]);
 assert.deepEqual(report.missing,[{group:'Língua Portuguesa',topic:'2. Ortografia.'}]);
 assert.deepEqual({...preset,incidences:[]},model);
 assert.equal(model.incidences.length,0);
});
test('unmapped, absence and invalid rows never become percentages',()=>{
 const {preset,report}=preview([row({topic:'Compreensão de textos.',value:9}),
  row({value:null}),row({topic:'2. Ortografia.',source:''}),row({topic:'Matemática',group:'Matemática'})]);
 assert.deepEqual(report.notApplied.map(x=>x.status),['no_exact_topic','unknown_value','invalid_evidence','no_exact_topic']);
 assert.equal(report.missing.length,2);assert.deepEqual(preset.incidences,[]);
});
test('do not fill children or overwrite evidence and ignore all copies of a duplicate',()=>{
 const preset=structuredClone(model);
 preset.groups[0].body+='\n1.1. Texto argumentativo.';
 preset.incidences=[row({topic:'2. Ortografia.',value:12,priority:2})];
 const works=preview([row(),row({topic:'2. Ortografia.',value:90})],preset);
 assert.equal(works.preset.incidences[0].value,12);
 assert.equal(works.preset.incidences[0].priority,2);
 assert.equal(works.report.missing[0].topic,'1.1. Texto argumentativo.');
 const duplicates=preview([row(),row({value:42,topic:'1. COMPREENSÃO de textos.'})],preset);
 assert.deepEqual(duplicates.report.notApplied.map(x=>x.status),['duplicate_evidence','duplicate_evidence']);
 assert.equal(duplicates.preset.incidences.length,1);
});
test('two titles that collapse to one in the application cannot be selected',()=>{
 const preset=structuredClone(model);
 preset.groups[0].body+='\n1: Compreensão de textos.';
 const result=preview([row()],preset);
 assert.equal(result.report.notApplied[0].status,'ambiguous_topic');
 assert.equal(result.report.added.length,0);
});
test('different exam edition or role refuses the entire evidence before adding anything',()=>{
 assert.throws(()=>buildIncidenceImport(model,{...example,target:{...example.target,source:'Outra edição'}}),/cargo e edição/);
 assert.throws(()=>buildIncidenceImport(model,{...example,target:{...example.target,name:'Outro cargo'}}),/cargo e edição/);
});
test('CLI is preview by default; explicit output writes a new file and refuses overwrite',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'estudos-inc-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const output=path.join(dir,'concurso.json'),script=path.resolve(__dirname,'../scripts/importar-incidencias.cjs'),input=path.resolve(__dirname,'../examples/concurso-modelo.json'),manifest=path.resolve(__dirname,'../examples/incidencias-modelo.json');
 const invoke=(...args)=>spawnSync(process.execPath,[script,input,manifest,...args],{encoding:'utf8',cwd:dir});
 const dry=invoke();assert.equal(dry.status,0);assert.equal(JSON.parse(dry.stdout).mode,'preview_only');assert.deepEqual(fs.readdirSync(dir),[]);
 assert.equal(invoke('--output',output).status,0);
 const bytes=fs.readFileSync(output);
 assert.equal(JSON.parse(bytes).incidences.length,1);
 assert.equal(invoke('--output',output).status,1);
 assert.deepEqual(fs.readFileSync(output),bytes);
});
