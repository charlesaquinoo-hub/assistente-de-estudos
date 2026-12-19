#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {normal,readJson,validatePreset}=require('./validar-concurso.cjs');
const format='assistente-incidencias-v1';
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
// Preserve numbering and punctuation while ignoring case, accents, and spacing.
// The looser application identity is also checked so import cannot select an
// ambiguous ID after the app has normalized two different titles to one.
const exact=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const key=(group,topic,normalizer)=>JSON.stringify([normalizer(group),normalizer(topic)]);
function buildIncidenceImport(input, evidence){
 const preset=validatePreset(input);
 if(!object(evidence)||evidence.format!==format||!object(evidence.target)||!Array.isArray(evidence.rows)||evidence.rows.length>50000)
  throw Error('Envie assistente-incidencias-v1 com objetivo e uma lista de até 50.000 evidências.');
 if(!text(preset.source,4096)||!text(evidence.target.name,240)||!text(evidence.target.source,4096)||
    exact(evidence.target.name)!==exact(preset.name)||exact(evidence.target.source)!==exact(preset.source))
  throw Error('Nome e fonte do objetivo não correspondem à configuração. Confira cargo e edição; nenhum dado foi alterado.');
 const syllabus=[],appKeys=new Map(),exactKeys=new Map();
 for(const {name,body} of preset.groups){
  for(const topic of body.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
   const entry={group:name.trim(),topic};
   syllabus.push(entry);
   const ak=key(entry.group,topic,normal),ek=key(entry.group,topic,exact);
   appKeys.set(ak,(appKeys.get(ak)||0)+1);
   exactKeys.set(ek,exactKeys.has(ek)?null:entry);
  }
 }
 const previous=new Map((preset.incidences||[]).map(row=>[key(row.group,row.topic,normal),row]));
 const issues=[],rows=[],received=new Map();
 for(const [i,row] of evidence.rows.entries()){
  if(!object(row)||!text(row.group,240)||!text(row.topic,4096)){
   issues.push({row:i+1,status:'invalid_target'});continue;
  }
  const ek=key(row.group,row.topic,exact);
  const hit=exactKeys.get(ek),ak=key(row.group,row.topic,normal);
  received.set(ek,(received.get(ek)||0)+1);
  rows.push({line:i+1,row,hit,ek,ak});
 }
 const newRows=[];
 for(const {line,row,hit,ek,ak} of rows){
  const reference={row:line,group:row.group,topic:row.topic};
  const addIssue=status=>issues.push({...reference,status});
  if(received.get(ek)>1){addIssue('duplicate_evidence');continue}
  if(hit===null||appKeys.get(ak)>1){addIssue('ambiguous_topic');continue}
  if(!hit){addIssue('no_exact_topic');continue}
  if(row.value===null||row.value===undefined){addIssue('unknown_value');continue}
  if(!Number.isFinite(row.value)||row.value<0||row.value>100||!text(row.source,4096)||
    !['materia','bloco','prova'].includes(row.scope)||
    row.sampleId!==undefined&&!text(row.sampleId,240)||
    row.sampleGroup!==undefined&&!text(row.sampleGroup,240)){
   addIssue('invalid_evidence');continue;
  }
  if(previous.has(ak)){addIssue('existing_preserved');continue}
  newRows.push({...hit,value:row.value,source:row.source.trim(),scope:row.scope,
   ...(row.sampleId===undefined?{}:{sampleId:row.sampleId.trim()}),
   ...(row.sampleGroup===undefined?{}:{sampleGroup:row.sampleGroup.trim()})});
 }
 const byKey=new Map([...previous,...newRows.map(row=>[key(row.group,row.topic,normal),row])]);
 const missing=syllabus.filter(t=>!Number.isFinite(byKey.get(key(t.group,t.topic,normal))?.value)||appKeys.get(key(t.group,t.topic,normal))>1);
 const next=structuredClone(preset);
 if(newRows.length)next.incidences=[...(next.incidences||[]),...newRows];
 return {preset:validatePreset(next),report:{
  target:{name:preset.name,source:preset.source},received:evidence.rows.length,added:newRows,
  notApplied:issues.sort((a,b)=>a.row-b.row),missing,
  note:'Dados fornecidos e referências não são aferidos pelo programa. Sem evidência, o assunto continua sem percentual.'
 }};
}
if(require.main===module)try{
 const args=process.argv.slice(2);
 if(!(args.length===2||args.length===4&&args[2]==='--output'))
  throw Error('Uso: node scripts/importar-incidencias.cjs concurso.json evidencias.json [--output novo-concurso.json]');
 const built=buildIncidenceImport(readJson(args[0]),readJson(args[1]));
 if(args.length===4)fs.writeFileSync(args[3],JSON.stringify(built.preset,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({mode:args.length===4?'saved_new_file':'preview_only',...built.report},null,2));
}catch(error){console.error(error.message);process.exitCode=1}
module.exports={buildIncidenceImport};
