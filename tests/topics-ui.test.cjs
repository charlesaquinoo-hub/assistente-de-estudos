'use strict';

// View state only: no study data, storage, network or browser startup runs here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(process.env.STUDY_APP_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');

function extractFunction(name) {
  const match = new RegExp('^function ' + name + '\\(', 'm').exec(source);
  assert.ok(match, 'Function exists: ' + name);
  for (let end = source.indexOf('\n', match.index); end !== -1; end = source.indexOf('\n', end + 1)) {
    const candidate = source.slice(match.index, end);
    try {
      new vm.Script('(' + candidate + '\n)');
      return candidate;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  throw new Error('Incomplete function: ' + name);
}

function group(name, open, texts) {
  const rows = texts.map(text => ({ dataset: { topicSearch: text }, hidden: false }));
  return {
    dataset: { subjectGroup: JSON.stringify(['group', name]) }, open, hidden: false, rows,
    querySelectorAll(selector) {
      assert.equal(selector, '.topicProgress[data-topic-search]');
      return rows;
    },
  };
}

function harness(groups = []) {
  const plans = [{ name: 'Concurso A' }, { name: 'Concurso B' }];
  const elements = {
    '#topicGroups': { querySelectorAll: () => groups },
    '#topicSearchStatus': { textContent: '' },
    '#topicSearchEmpty': { hidden: true },
    '#topicSearchClear': { hidden: true },
    '#topicReferences': { hidden: false },
  };
  const ctx = vm.createContext({
    plans, active: 0, fmt: String,
    document: {
      querySelector: selector => elements[selector] || null,
      querySelectorAll(selector) {
        assert.equal(selector, '#topicGroups details[data-subject-group]');
        return groups;
      },
    },
  });
  const run = code => vm.runInContext(code, ctx, { timeout: 1000 });
  const normal = /^const normal=.*$/m.exec(source);
  assert.ok(normal, 'Use the application normalizer');
  run(normal[0] + '\nconst plan=()=>plans[active];const subjectViews=new WeakMap();let displayedGroups=null;');
  for (const name of ['subjectView', 'rememberSubjectGroups', 'topicSearchMatches', 'applyTopicSearch']) run(extractFunction(name));
  run('displayedGroups=subjectView().all;');
  return { run, plans, elements };
}

test('topic search accepts accents, case and terms across the topic and subject', () => {
  const h = harness();
  assert.equal(h.run("topicSearchMatches('Constituição e lançamento do crédito Direito Tributário', 'TRIBUTARIO credito')"), true);
  assert.equal(h.run("topicSearchMatches('Pontuação Língua Portuguesa Português', 'portugues PONTUACAO')"), true);
  assert.equal(h.run("topicSearchMatches('Pontuação Língua Portuguesa Português', 'matematica')"), false);
  assert.equal(h.run("topicSearchMatches('Pontuação Língua Portuguesa Português', '  ')"), true);
});

test('search opens matching groups, shows zero results, and restores expansion after clearing', () => {
  const portuguese = group('Português', false, ['Crase Língua Portuguesa', 'Pontuação Língua Portuguesa']);
  const tax = group('Tributário', true, ['Crédito tributário Direito Tributário']);
  const h = harness([portuguese, tax]);

  h.run("subjectView().query='CRASE portugues';applyTopicSearch();");
  assert.equal(portuguese.open, true);
  assert.equal(portuguese.hidden, false);
  assert.deepEqual(portuguese.rows.map(row => row.hidden), [false, true]);
  assert.equal(tax.hidden, true);
  assert.equal(h.elements['#topicSearchStatus'].textContent, '1 resultado neste filtro.');
  assert.equal(h.elements['#topicReferences'].hidden, true);
  assert.equal(h.elements['#topicSearchClear'].hidden, false);

  // Leaving the screen while a search forced groups open must not save that expansion.
  h.run('rememberSubjectGroups();');
  assert.equal(h.run("subjectView().all.get(JSON.stringify(['group','Português']))"), false);
  assert.equal(h.run("subjectView().all.get(JSON.stringify(['group','Tributário']))"), true);

  h.run("subjectView().query='estatistica';applyTopicSearch();");
  assert.equal(h.elements['#topicSearchStatus'].textContent, '0 resultados neste filtro.');
  assert.equal(h.elements['#topicSearchEmpty'].hidden, false);
  assert.equal(portuguese.hidden, true);
  assert.equal(tax.hidden, true);

  h.run("subjectView().query='';applyTopicSearch();");
  assert.equal(portuguese.open, false);
  assert.equal(tax.open, true);
  assert.equal(portuguese.hidden, false);
  assert.equal(tax.hidden, false);
  assert.deepEqual(portuguese.rows.map(row => row.hidden), [false, false]);
  assert.equal(h.elements['#topicSearchStatus'].textContent, '3 assuntos neste filtro.');
  assert.equal(h.elements['#topicSearchEmpty'].hidden, true);
  assert.equal(h.elements['#topicSearchClear'].hidden, true);
  assert.equal(h.elements['#topicReferences'].hidden, false);
});

test('query, filter and expansion belong to each objective without changing study data', () => {
  const portuguese = group('Português', true, ['Crase Língua Portuguesa']);
  const h = harness([portuguese]);
  const original = JSON.stringify(h.plans);
  h.run("rememberSubjectGroups();subjectView().query='crase';subjectView().scope='studied';subjectView().studied.set(JSON.stringify(['group','Português']),false);active=1;");
  assert.equal(h.run('subjectView().query'), '');
  assert.equal(h.run('subjectView().scope'), 'all');
  assert.equal(h.run('subjectView().all.size'), 0);

  h.run("subjectView().query='tributario';subjectView().all.set(JSON.stringify(['group','Tributário']),true);active=0;");
  assert.equal(h.run('subjectView().query'), 'crase');
  assert.equal(h.run('subjectView().scope'), 'studied');
  assert.equal(h.run("subjectView().all.get(JSON.stringify(['group','Português']))"), true);
  assert.equal(h.run("subjectView().studied.get(JSON.stringify(['group','Português']))"), false);
  assert.equal(h.run("subjectView().all.has(JSON.stringify(['group','Tributário']))"), false);
  assert.equal(JSON.stringify(h.plans), original);
});
