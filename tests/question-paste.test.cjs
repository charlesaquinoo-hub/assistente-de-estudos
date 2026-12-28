'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{parseQuestionPaste}=require('../simulados');
const example='Questão 12 (Dúvida)\nFonte: Prova fictícia\nEnunciado\nContinuação\nA) Um\nB. Dois\nC- Três\nD: Quatro\nGabarito: C\nExplicação: Fictícia\nSegunda linha.';
test('texto colado preserva enunciado, fonte, quatro alternativas, gabarito e explicação',()=>{
 const [r]=parseQuestionPaste(example);assert.equal(r.type,'Dúvida');assert.equal(r.number,'12');assert.equal(r.source,'Prova fictícia');assert.equal(r.prompt,'Enunciado\nContinuação');assert.deepEqual(r.options,{A:'Um',B:'Dois',C:'Três',D:'Quatro'});assert.equal(r.correct,'C');assert.equal(r.explanation,'Fictícia\nSegunda linha.');assert.deepEqual(r.errors,[])
});
test('texto colado mantém boas questões e isola ausências de explicação/gabarito/alternativa',()=>{
 const rows=parseQuestionPaste([example,example.replace('Questão 12','Questão 13').replace('Gabarito: C',''),example.replace('Questão 12','Questão 14').replace('Explicação: Fictícia\nSegunda linha.',''),example.replace('Questão 12','Questão 15').replace('B. Dois\n','')].join('\n'));
 assert.equal(rows.length,4);assert.equal(rows[0].errors.length,0);assert.ok(rows[1].errors.includes('Gabarito ausente ou inválido.'));assert.ok(rows[2].errors.includes('Explicação ausente ou muito longa.'));assert.match(rows[3].errors[0],/quatro ou cinco/)
});

test('limite exato de sourceId preserva as demais questões do lote',()=>{
 const prefix=(n)=>(' · questão '+n+' · #'+'0'.repeat(16)).length;
 const at=180-prefix('12'),source='X'.repeat(at);
 const good=example.replace('Prova fictícia',source),bad=example.replace('Prova fictícia',source+'X');
 const rows=parseQuestionPaste([good,bad,example].join('\n'));
 assert.equal(rows.length,3);assert.equal(rows[0].errors.length,0);assert.equal((rows[0].source+' · questão '+rows[0].number+' · #'+'a'.repeat(16)).length,180);
 assert.equal(rows[1].errors.length,1);assert.match(rows[1].errors[0],/Fonte muito longa/);assert.equal(rows[2].errors.length,0)
});
