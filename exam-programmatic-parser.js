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
// Literal evidence is necessary but not sufficient: a number must also belong
// to this role, discipline and unit. Unclear layouts remain pending for review.
function examEvidenceScope(evidence, pages, role, groups = [], group = '') {
  const index = evidence?.pagina - 1, quote = examLiteral(evidence?.texto);
  if (!Number.isInteger(evidence?.pagina) || index < 0 || !pages[index] || !quote || !examTextKey(role)) return false;
  const source = examLiteral(pages[index].text), start = source.indexOf(quote);
  if (start < 0 || source.indexOf(quote, start + 1) >= 0) return false;
  const roleKey = examTextKey(role), key = examTextKey(quote), groupKey = examTextKey(group);
  if (groupKey && !key.includes(groupKey)) return false;
  if (groupKey && groups.some(name => examTextKey(name) !== groupKey && key.includes(examTextKey(name)))) return false;
  const scoped = examPagesForRole(pages, role)[index];
  if (!scoped || !examLiteral(scoped.text).includes(quote)) return false;
  const common = text => /\b(?:para|a) (?:ambos|todos) os cargos\b|\bcomum (?:a|para) (?:ambos|todos) os cargos\b/.test(examTextKey(text));
  // A quote explicitly headed by a different role must never inherit the
  // selected role from another paragraph on the same page.
  for (const match of String(evidence.texto).matchAll(/(?:^|[;\n])\s*([^:;\n]{2,160}):/g)) {
    const label = examTextKey(match[1]);
    if (label.includes(roleKey) || label === groupKey || groups.some(g => examTextKey(g) === label) ||
        /^(?:cargo|disciplinas?|total|numero|quantidade|valor|pontuacao|minimo|percentual|questoes|pontos)\b/.test(label)) continue;
    return false;
  }
  const explicitCargo = quote.match(/(?:^|[;\n])\s*(?:cargo|conte[uú]do program[aá]tico)\s*[:–—-]\s*([^;\n]+)/i);
  if (explicitCargo && !examTextKey(explicitCargo[1]).startsWith(roleKey)) return false;
  if (common(quote) || key.includes(roleKey)) return true;
  const knownGroups = new Set(groups.map(examTextKey));
  let selected = false, file = '';
  for (let pageIndex = 0; pageIndex <= index; pageIndex++) {
    const page = pages[pageIndex];
    if (page.file !== file) { selected = false; file = page.file; }
    let cursor = 0;
    for (const raw of String(page.text || '').split('\n')) {
      const line = examLiteral(raw); if (!line) continue;
      const remaining = pageIndex === index ? start - cursor : Infinity;
      if (remaining < 0) break;
      const before = line.slice(0, Math.min(line.length, remaining));
      if (common(before)) selected = true;
      const heading = before.match(/^(?:cargo|conte[uú]do program[aá]tico)\s*[:–—-]\s*(.+)$/i)?.[1];
      if (heading) selected = examRoleMatches(heading, role);
      else if (examRoleMatches(before, role)) selected = true;
      else if (before.trim().endsWith(':') && !knownGroups.has(examTextKey(before)) && !/^(?:total|numero|quantidade|valor|pontuacao|disciplina|questoes|pontos)\b/.test(examTextKey(before))) selected = false;
      else if (remaining >= line.length && before && before.length <= 160 && !/[\d.,;!?]/.test(before) &&
        !knownGroups.has(examTextKey(before)) && !/^(?:modulo|conhecimentos|prova|disciplinas?|total|numero|quantidade|valor|pontuacao|questoes|pontos|anexo)\b/.test(examTextKey(before)) &&
        (before === before.toLocaleUpperCase('pt-BR') || before.split(/\s+/).every(word => /^(?:e|de|da|do|dos|das|em|para|a|o)$/i.test(word) || /^\p{Lu}[\p{L}\p{M}'’–—-]*$/u.test(word)))) selected = false;
      if (pageIndex === index && cursor + line.length >= start) break;
      cursor += line.length + 1;
    }
  }
  return selected;
}
function examMeasureValue(record, pages, {role, group = '', groups = [], unit} = {}) {
  const value = record?.valor;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !examEvidenceScope(record.evidencia, pages, role, groups, group)) return null;
  if (unit === 'questions' && (!Number.isSafeInteger(value) || value <= 0)) return null;
  if (unit === 'percent' && value > 100) return null;
  const text = examLiteral(record.evidencia.texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const number = '(\\d+(?:[.,]\\d+)?)', written = '(?:\\s*\\([^)]*\\))?';
  const units = unit === 'questions' ? '(?:questoes|questao)' : unit === 'percent' ? '(?:%|por cento)' : 'pontos?';
  const matches = [...text.matchAll(new RegExp(number + written + '\\s*' + units + '(?![a-z])', 'g'))];
  if (unit !== 'perQuestion' && unit !== 'percent') {
    const label = unit === 'questions' ? '(?:(?:numero|quantidade|total) de )?questoes' : '(?:(?:total|valor) (?:de |em ))?pontos?(?: totais?)?';
    matches.push(...[...text.matchAll(new RegExp(label + '\\s*(?:[:=–—-]|(?:e|sera) de)\\s*' + number, 'g'))].map(m => Object.assign([m[0],m[1]], {index:m.index})));
    const totalLabel = unit === 'questions' ? '(?:numero|quantidade|total) de questoes' : '(?:total|valor total) (?:de |em )?pontos?';
    matches.push(...text.matchAll(new RegExp(totalLabel + '\\s*[:=–—-]?\\s*' + number, 'g')));
  }
  const values = matches.filter(match => {
    if (unit === 'questions' || unit === 'percent') return true;
    const before = text.slice(Math.max(0, match.index - 70), match.index), after = text.slice(match.index + match[0].length, match.index + match[0].length + 45);
    const perQuestion = /^\s*[,;:]?\s*(?:(?:por|cada)\s+questao|para cada questao)\b/.test(after) ||
      /\b(?:cada questao|por questao)\b[^.;\n\d]{0,50}$/.test(before) || /\b(?:questoes|questao)\s*(?:de|valendo|com (?:o )?valor de)\s*$/.test(before);
    return unit === 'perQuestion' ? perQuestion : !perQuestion;
  }).map(match => Number(match[1].replace(',', '.')));
  return values.length && values.every(n => n === value) ? value : null;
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
if (typeof module !== 'undefined' && module.exports) module.exports = {parseProgrammaticSyllabus, examChunks, examPagesForRole, mergeExamParts, examTextKey, examLiteral, examRoleMatches, examEvidenceScope, examMeasureValue};
