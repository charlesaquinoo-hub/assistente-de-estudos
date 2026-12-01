/* Parser conservador de anexos com conteudo programatico numerado.
 * Nao interpreta tabelas de pesos nem inventa incidencias.
 */
function parseProgrammaticSyllabus(pages) {
  if (!Array.isArray(pages) || !pages.length) return null;
  const lines = pages.flatMap((p) => String(p.text || '').replace(/\r/g, '').split('\n')
    .map(v => v.replace(/\s+/g, ' ').trim()).filter(Boolean).map(text => ({text, page:p.page, file:p.file})));
  if (lines.length < 12) return null;
  const title = lines.find(row => /CONTE[ÚU]DO PROGRAM[ÁA]TICO\s*[-–]\s*/i.test(row.text))?.text || '';
  let role = title.match(/CONTE[ÚU]DO PROGRAM[ÁA]TICO\s*[-–]\s*([^\n]+)/i)?.[1]?.trim() || '';
  const groups = [], warnings = [];
  let active = null, module = '';
  const safeName = name => /^[\p{Lu}][\p{L}\p{M} 0-9\-/–&,()]{2,84}$/u.test(name)
    && !/^(?:observa[cç][aã]o|conte[uú]do|m[oó]dulo|ap[eê]ndice|anexo|tabela|prova|cargo|provas)\b/i.test(name)
    && !/\b(?:n[ºo]|lei\s*|decreto|artigo)\s*\d/i.test(name);
  for (let i=0;i<lines.length;i++) {
    const first = lines[i].text;
    if (/^M[ÓO]DULO\s+[IVX]+\s*[-–]/i.test(first)) {
      module=first; continue;
    }
    let found = null;
    // Algumas tabelas e PDFs quebram o titulo ou ate "1." em linhas diferentes.
    for (let size=1;size<=4 && i+size<=lines.length;size++) {
      const combined=lines.slice(i,i+size).map(x=>x.text).join(' ');
      const match=combined.match(/^(.{3,90}?)\s*[:.]\s*1\s*\.\s+(?=[\p{L}])/u);
      if (match && safeName(match[1].trim())) {
        found={name:match[1].trim(),bodyStart:match[0].length-2, raw:combined, used:size, page:lines[i].page};
        // Preservar o "1." porque faz parte do primeiro item.
        found.firstItem=combined.slice(match[0].lastIndexOf('1.'));
        break;
      }
    }
    if (found) {
      if (active) groups.push(active);
      active={name:found.name,module,sourcePage:found.page,parts:[found.firstItem]};
      i+=found.used-1;
      continue;
    }
    if (active && !/^CONTE[ÚU]DO PROGRAM[ÁA]TICO\s*[-–]/i.test(first)) active.parts.push(first);
  }
  if (active) groups.push(active);
  if (groups.length < 3) return null;
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const result=[], lookup=new Map();
  for (const group of groups) {
    const content=group.parts.join(' ').replace(/\s+/g,' ').trim();
    // Top-level "1. ", "2. " ...; nao fracionar em "1.2." e "1.2.1.".
    const boundaries=[...content.matchAll(/(?:^|\s)(\d{1,3})\.\s+(?=[\p{L}])/gu)].map(m=>({index:m.index+(m[0].startsWith(' ')?1:0),num:Number(m[1])}));
    if (!boundaries.length || boundaries[0].num !== 1) {warnings.push('Nao foi possivel separar: '+group.name);continue;}
    const items=[];
    for (let j=0;j<boundaries.length;j++) {
      const start=boundaries[j].index,stop=boundaries[j+1]?.index??content.length;
      const item=content.slice(start,stop).trim();
      if (item.length>3) items.push({num:boundaries[j].num,text:item});
    }
    if (!items.length) continue;
    const key=norm(group.name);
    let existing=lookup.get(key);
    if (!existing) {
      existing={name:group.name,weight:null,questions:null,source:group.sourcePage ? String(group.sourcePage)+'ª página do PDF':'Conteúdo programático',note:'Sem quadro oficial de pesos/questões no anexo: pesos não informados. '+group.module,body:'',_items:[]};
      lookup.set(key,existing);result.push(existing);
    } else warnings.push('Matéria repetida no documento, consolidada: '+group.name);
    for (const item of items) {
      const prev=existing._items.find(x=>x.num===item.num);
      if (prev) {
        if (norm(prev.text)!==norm(item.text) && Math.abs(prev.text.length-item.text.length)>Math.max(40,prev.text.length*.2)) warnings.push('Itens de conteudo divergentes na materia repetida: '+group.name);
        if (item.text.length>=prev.text.length || norm(item.text).length>=norm(prev.text).length) prev.text=item.text;
      } else existing._items.push(item);
    }
  }
  function splitLong(topic, depth) {
    if (topic.length<=650 || depth>2) return [topic];
    const root=topic.match(/^(\d+(?:\.\d+){0,2})\.\s+/);
    if (!root) return [topic];
    const expression=new RegExp('(?:^|\\s)('+root[1].replace(/\./g,'\\.')+'\\.\\d{1,2})\\.\\s+(?=[A-Za-zÀ-ÿ])','g');
    const points=[...topic.matchAll(expression)].map(m=>m.index+(m[0].startsWith(' ')?1:0)).filter(x=>x>0);
    if (points.length<2) return [topic];
    const slices=[topic.slice(0,points[0]).trim()];
    for(let k=0;k<points.length;k++) slices.push(topic.slice(points[k],points[k+1]??topic.length).trim());
    return slices.filter(Boolean).flatMap(t=>splitLong(t,depth+1));
  }
  for (const row of result) {
    // Evitar itens identicos e nao criar peso/questoes ficticios.
    const seen=new Set();row.body=row._items.filter(x=>{const k=norm(x.text);if(seen.has(k))return false;seen.add(k);return true})
      .flatMap(x=>splitLong(x.text,0)).join('\n');delete row._items;
  }
  if (result.length < 3 || result.some(r=>!r.body))return null;
  if (result.length>50) return null;
  if (!role) warnings.push('Informe o cargo antes de aplicar o objetivo.');
  return {name:role,groups:result,warnings,source:pages[0]?.file||'PDF',count:result.reduce((v,g)=>v+g.body.split('\n').filter(Boolean).length,0)};
}
if (typeof module !== 'undefined' && module.exports) module.exports = parseProgrammaticSyllabus;
