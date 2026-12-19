#!/usr/bin/env node
'use strict';
// Uses the same validator shipped in the app. No dependencies or network calls.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const normal=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function readJson(file){
 if(fs.statSync(file).size>16*1024*1024)throw Error('O limite da configuração é 16 MB.');
 return JSON.parse(fs.readFileSync(file,'utf8'));
}
function validatePreset(value){
 const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),start=source.indexOf('function validateContestPreset(');
 if(start<0)throw Error('Validador não encontrado no aplicativo.');
 let fn;for(let end=source.indexOf('\n',start);end>=0;end=source.indexOf('\n',end+1)){const candidate=source.slice(start,end);try{new vm.Script('('+candidate+'\n)');fn=candidate;break}catch{}}
 if(!fn)throw Error('Não foi possível ler o validador.');
 const context=vm.createContext({structuredClone,normal,input:value});
 vm.runInContext(fn+';result=validateContestPreset(input);',context,{timeout:5000});
 return context.result;
}
if(require.main===module)try{
 const file=process.argv[2];if(!file)throw Error('Uso: node scripts/validar-concurso.cjs caminho/concurso.json');
 const p=validatePreset(readJson(file));console.log(JSON.stringify({valid:true,format:p.format,name:p.name,disciplines:p.groups.length,topics:p.groups.reduce((n,g)=>n+Math.max(1,g.body.split('\n').filter(x=>x.trim()).length),0),incidences:p.incidences?.length||0,note:'Estrutura validada; compare o conteúdo integral com o edital original.'},null,2));
}catch(error){console.error(error.message);process.exitCode=1}
module.exports={normal,readJson,validatePreset};
