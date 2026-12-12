'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

const source=readFileSync(join(__dirname,'../index.html'),'utf8');
const code=source.slice(source.indexOf('function readCardCsv('),source.indexOf('function cardCsvImport('));
const {readCardCsv,cardCsvSelection}=new Function(code+'\nreturn {readCardCsv,cardCsvSelection}')();

test('NotebookLM CSV reads quoted commas, quotes, accents, BOM and line breaks',()=>{
 assert.deepEqual(readCardCsv('\uFEFFFront,Back,Tags\r\n"SELECT a,b","É ""válido"".\r\nOutro exemplo.",sql\r\n'),[{q:'SELECT a,b',a:'É "válido".\r\nOutro exemplo.'}]);
 assert.deepEqual(readCardCsv('Pergunta;Resposta\nPor quê?;Porque sim.'),[{q:'Por quê?',a:'Porque sim.'}]);
 assert.deepEqual(readCardCsv('Question,Answer\nQ,A'),[{q:'Q',a:'A'}]);
});

test('malformed CSV, ambiguous headers and incomplete records reject the whole batch',()=>{
 for(const raw of ['Front,Front,Back\n1,2,3','Front,Back\na,b\nc,','Front,Back\n"a,b','Front,Back\na,b,c','Front,Back\n"a"x,b','Front,Back\n','not csv'])assert.throws(()=>readCardCsv(raw),Error,raw);
});

test('deduplication matches the current objective and never mutates existing cards',()=>{
 const cards=[{id:'sql',q:'Já existe?',a:'Original',lastReview:24},{id:'outro',q:'Par existente',a:'Correto'},{id:'exterior',q:'Novo',a:'Vem de outro objetivo'}];
 const frozen=structuredClone(cards);
 const rows=[{q:'Já existe?',a:'Diferente'},{q:'Par existente',a:'Correto'},{q:'Par existente',a:'Outro significado'},{q:'Novo',a:'Vem de outro objetivo'},{q:'Novo',a:'Repetido na planilha'}];
 assert.deepEqual(cardCsvSelection(rows,cards,'sql',new Set(['sql','outro'])),[rows[2],rows[3]]);
 assert.deepEqual(cards,frozen);
});
