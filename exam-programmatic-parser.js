/* Local, read-only syllabus helpers. They never infer official weights or edit studies. */
'use strict';
function examTextKey(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function examLiteral(value) {
  return String(value || '').normalize('NFC').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();
}
function examRoleMatches(a, b) {
  const x = examTextKey(a), y = examTextKey(b);
  return !!x && !!y && (x === y || x.startsWith(y + ' da receita federal') || y.startsWith(x + ' da receita federal'));
}
function parseProgrammaticSyllabus(pages, selectedRole = '') {
  if (!Array.isArray(pages) || !pages.length) return null;
  const lines = pages.flatMap((p, pageIndex) => String(p.text || '').replace(/\r/g, '').split('\n')
    .map(examLiteral).filter(Boolean).map(text => ({text, page: p.page, file: p.file, pageIndex})));
  const roleAt = text => text.match(/^CONTE[ÚU]DO PROGRAM[ÁA]TICO\s*[-–—:]\s*(.+)$/i)?.[1]?.trim()
    || text.match(/^CARGO\s*[:–—-]\s*(.+)$/i)?.[1]?.trim() || '';
  const roles = [...new Set(lines.map(x => roleAt(x.text)).filter(Boolean))];
  if (roles.length > 1 && !selectedRole) return {name: '', roles, groups: [], warnings: ['Selecione o cargo antes de separar as disciplinas.'], count: 0};
  if (selectedRole && roles.length && !roles.some(role => examRoleMatches(role, selectedRole))) return null;
  const role = selectedRole || roles[0] || '', groups = [], warnings = [];
  let active = null, currentRole = '', module = '';
  const safeName = value => /^[\p{L}][\p{L}\p{M} 0-9\-/–&,()]{2,100}$/u.test(value)
    && !/^(?:observa[cç][aã]o|conte[uú]do|m[oó]dulo|ap[eê]ndice|anexo|tabela|prova|cargo|provas|conhecimentos|total|quest[oõ]es)\b/i.test(value)
    && !/\b(?:lei|decreto|artigo)\s*\d/i.test(value);
  const finish = () => { if (active) groups.push(active); active = null; };
  for (let i = 0; i < lines.length; i++) {
    const first = lines[i].text, nextRole = roleAt(first);
    if (nextRole) { if (currentRole && !examRoleMatches(currentRole, nextRole)) finish(); currentRole = nextRole; continue; }
    if (roles.length > 1 && !examRoleMatches(currentRole, role)) continue;
    if (role && examRoleMatches(first, role)) continue;
    if (/^(?:M[ÓO]DULO|CONHECIMENTOS)\b/i.test(first)) { module = first; continue; }
    if (/^(?:CONTE[ÚU]DO PROGRAM[ÁA]TICO|ANEXO)\b/i.test(first) || /^\d+$/.test(first)) continue;
    let found = null;
    // A header can occupy several PDF lines. A numbered topic must follow it.
    for (let size = 1; size <= 3 && i + size <= lines.length; size++) {
      const slice = lines.slice(i, i + size);
      if (slice.some(x => x.pageIndex !== lines[i].pageIndex)) break;
      const combined = slice.map(x => x.text).join(' ');
      const inline = combined.match(/^(.{3,105}?)\s*[:.]\s*(1(?:\.\d+)*[.)]?\s+[\p{L}].*)$/u);
      if (inline && safeName(inline[1].trim())) { found = {name: inline[1].trim(), first: inline[2], used: size}; break; }
      const heading = combined.replace(/^\d+[.)]\s+/, '').replace(/[:.]$/, '').trim();
      const numbered = /^\d+[.)]\s+/.test(combined), upper = heading === heading.toLocaleUpperCase('pt-BR');
      const titleCase = heading.split(/\s+/).every(word => /^(?:e|de|da|do|dos|das|em|para|a|o)$/i.test(word) || /^\p{Lu}/u.test(word));
      if (safeName(heading) && !/\d/.test(heading) && (upper || !numbered && (titleCase || /:$/.test(combined))) && /^\d+(?:\.\d+)*[.)]?\s+\p{L}/u.test(lines[i + size]?.text || '')) {
        found = {name: heading, first: '', used: size}; break;
      }
    }
    if (found) {
      finish(); active = {name: found.name, module, source: lines[i], parts: found.first ? [found.first] : []};
      i += found.used - 1; continue;
    }
    if (active) active.parts.push(first);
  }
  finish();
  const result = [], lookup = new Map();
  for (const group of groups) {
    const content = group.parts.join('\n').trim();
    if (!/^\d+(?:\.\d+)*[.)]?\s+\p{L}/u.test(content)) continue;
    // Keep every textual item, including divergent items that reuse the same number.
    const marked = content.replace(/(^|\n)(\d{1,3}(?:\.\d{1,3})*[.)]?)\s+(?=\p{L})/gu, '$1\u0001$2 ')
      .replace(/\s(\d{1,3}(?:\.\d{1,3})*[.)])\s+(?=\p{L})/gu, ' \u0001$1 ');
    const items = marked.split('\u0001').map(examLiteral).filter(Boolean);
    const key = examTextKey(group.name);
    let row = lookup.get(key);
    if (!row) {
      row = {name: group.name, weight: null, questions: null,
        source: group.source.file + (group.source.page ? ' · p. ' + group.source.page : ' · texto'),
        note: 'Leitura local do conteúdo; pesos e questões não informados. ' + group.module, body: '', _items: []};
      result.push(row); lookup.set(key, row);
    } else warnings.push('Disciplina repetida: ' + group.name + '. Confira os itens reunidos.');
    const seen = new Set(row._items.map(examLiteral));
    for (const item of items) if (!seen.has(examLiteral(item))) { row._items.push(item); seen.add(examLiteral(item)); }
  }
  for (const row of result) { row.body = row._items.join('\n'); delete row._items; }
  if (!result.length || result.length > 100) return null;
  if (!role) warnings.push('Informe o cargo antes de criar o objetivo.');
  return {name: role, roles, groups: result, warnings: [...new Set(warnings)], source: pages[0]?.file || 'Documento',
    count: result.reduce((n, group) => n + group.body.split('\n').filter(Boolean).length, 0)};
}

// Each segment keeps its original PAGE index. Oversized pages are divided at
// whitespace with overlap, so no page or text tail is silently discarded.
function examChunks(pages, limit = 14000) {
  if (!Array.isArray(pages) || !Number.isInteger(limit) || limit < 1000) throw Error('Limite inválido para leitura do edital.');
  const chunks = []; let batch = [], size = 0;
  for (let index = 0; index < pages.length; index++) {
    const page = pages[index], text = String(page.text || '');
    const sourceIndex = page.sourceIndex || index + 1;
    if (!text.trim()) continue;
    let start = 0;
    while (start < text.length) {
      let stop = Math.min(start + limit, text.length);
      if (stop < text.length) {
        const breakAt = Math.max(text.lastIndexOf('\n', stop), text.lastIndexOf(' ', stop));
        if (breakAt > start + limit / 2) stop = breakAt;
      }
      const part = {...page, sourceIndex, text: text.slice(start, stop)};
      if (batch.length && size + part.text.length > limit) { chunks.push(batch); batch = []; size = 0; }
      batch.push(part); size += part.text.length;
      if (stop === text.length) break;
      chunks.push(batch); batch = []; size = 0;
      // Overlap also retains the start of a sentence at a segment boundary.
      const overlapAt = text.lastIndexOf(' ', Math.max(start + 1, stop - 500));
      start = overlapAt > start ? overlapAt + 1 : stop;
    }
  }
  if (batch.length) chunks.push(batch);
  return chunks;
}

function examPagesForRole(pages, role) {
  if (!role) return pages;
  const heading = line => line.match(/^(?:CONTE[ÚU]DO PROGRAM[ÁA]TICO|CARGO)\s*[-–—:]\s*(.+)$/i)?.[1]?.trim() || '';
  const roles = [...new Set(pages.flatMap(page => String(page.text || '').split('\n').map(line => heading(line.trim())).filter(Boolean)))];
  if (roles.length < 2 || !roles.some(name => examRoleMatches(name, role))) return pages;
  let current = '';
  return pages.map((page, index) => ({...page, sourceIndex: index + 1, text: String(page.text || '').split('\n').filter(line => {
    const next = heading(line.trim()); if (next) current = next;
    // General instructions before a cargo section remain available to both.
    return !current || examRoleMatches(current, role);
  }).join('\n')}));
}

function mergeExamParts(parts) {
  const merged = {cargo: null, dia: [], disciplinas: [], regras: {modulos: []}, cargos: [], issues: []};
  const groups = new Map(), conflicts = new Set();
  const measure = (target, source, key, label) => {
    if (source[key] == null || conflicts.has(label)) return;
    if (target[key] == null) target[key] = source[key];
    else if (target[key].valor !== source[key].valor) { target[key] = null; conflicts.add(label); merged.issues.push('Valores divergentes em ' + label + '; confira o documento.'); }
  };
  for (const part of parts) {
    if (!part || typeof part !== 'object' || Array.isArray(part)) throw Error('A IA devolveu uma estrutura inválida.');
    if (part.cargo && !merged.cargo) merged.cargo = part.cargo;
    if (Array.isArray(part.cargos)) merged.cargos.push(...part.cargos);
    if (Array.isArray(part.dia)) merged.dia.push(...part.dia);
    for (const key of ['totalQuestoes', 'totalPontos', 'valorPorQuestao']) measure(merged, part, key, key);
    if (part.disciplinas != null && !Array.isArray(part.disciplinas)) throw Error('A IA devolveu disciplinas inválidas.');
    for (const group of part.disciplinas || []) {
      if (typeof group?.nome !== 'string' || !group.nome.trim() || !Array.isArray(group.assuntos)) throw Error('A IA devolveu uma disciplina inválida.');
      const key = examTextKey(group.nome); let current = groups.get(key);
      if (!current) { current = {...group, assuntos: []}; groups.set(key, current); merged.disciplinas.push(current); }
      if (!current.fonte && group.fonte) current.fonte = group.fonte;
      const seen = new Set(current.assuntos.map(item => examLiteral(item?.texto)));
      for (const item of group.assuntos) if (!seen.has(examLiteral(item?.texto))) { current.assuntos.push(item); seen.add(examLiteral(item?.texto)); }
      for (const field of ['questoes', 'pontos']) measure(current, group, field, group.nome + ' / ' + field);
    }
    const rules = part.regras;
    if (Array.isArray(rules?.modulos)) merged.regras.modulos.push(...rules.modulos);
    if (rules?.naoZerar) merged.regras.naoZerar = rules.naoZerar;
    if (rules?.discursiva) {
      if (!merged.regras.discursiva) merged.regras.discursiva = rules.discursiva;
      else if (JSON.stringify(merged.regras.discursiva) !== JSON.stringify(rules.discursiva)) {
        merged.issues.push('Regras da discursiva em mais de uma parte; confira a versão consolidada.');
      }
    }
  }
  return merged;
}
if (typeof module !== 'undefined' && module.exports) module.exports = {parseProgrammaticSyllabus, examChunks, examPagesForRole, mergeExamParts, examTextKey, examLiteral, examRoleMatches};
