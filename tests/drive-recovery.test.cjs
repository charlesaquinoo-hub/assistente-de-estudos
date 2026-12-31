'use strict';

// Recovery protocol tests run real application functions in an isolated VM.
// Drive, local storage and user confirmation are simulated; no account or user data.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const source = fs.readFileSync(process.env.STUDY_APP_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));

function extractFunction(name) {
  const start = new RegExp('^(?:async )?function ' + name + '\\s*\\(', 'm').exec(source);
  assert.ok(start, 'Application function exists: ' + name);
  for (let end = source.indexOf('\n', start.index); end !== -1; end = source.indexOf('\n', end + 1)) {
    const candidate = source.slice(start.index, end);
    try { new vm.Script('(' + candidate + '\n)'); return candidate; }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  }
  throw new Error('Incomplete application function: ' + name);
}

function fixture() {
  return {
    topics: [{ id: 'topic-a', name: 'Assunto A', group: 'Matéria A', subject: 'Matéria A', source: 'Exemplo', inc: null }],
    plans: [{ name: 'Objetivo de teste', ids: ['topic-a'], weights: { 'Matéria A': 1 }, ref: 'Exemplo', own: true,
      focusHistory: [{ id: 'topic-a', ms: 1000, ended: 1700000000000 }], quizHistory: [] }],
    active: 0,
    cards: [{ id: 'topic-a', ankiKey: 'example-card', q: 'Pergunta de teste', a: 'Resposta de teste', due: 0, step: 0 }],
    logs: [{ id: 'topic-a', n: 2, ok: 1, fresh: true, time: 1700000000000 }],
    reviewDays: [{ id: 'topic-a', day: '2023-11-14' }],
  };
}

function harness(options = {}) {
  const storage = options.storage || new Map();
  const events = [], requests = [], uploads = [], saves = [], reads = [], messages = [], timers = new Map();
  const hooks = { ...options.hooks };
  let timerId = 0, nextRevision = 0, filesCalls = 0, confirmCalls = 0;
  let files = clone(options.files || [{ id: 'prior-base', appProperties: {} }, { id: 'cloud-a', appProperties: { p: 'prior-base' } }]);
  const cloud = options.cloud || Object.fromEntries(files.map(file => [file.id, fixture()]));
  const context = vm.createContext({
    console, Blob, Response, URL, Headers, Request, structuredClone, crypto: webcrypto,
    setTimeout(fn) { const id = ++timerId; timers.set(id, fn); events.push({ kind: 'timer', id }); return id; },
    clearTimeout(id) { timers.delete(id); },
    state: clone(options.state || fixture()), RotacaoDrive: require('../rotacao-drive.js'), driveToken: 'fixture-token', driveBusy: false, driveLoginPending: false, studyReplacementBusy: false,
    driveClock: 0, driveMessage: '', driveEdit: 0, driveBase: 'prior-base', driveCache: new Map(),
    storageBlocked: false, storageMode: 'IndexedDB', storageError: '', studyQueue: Promise.resolve(),
    followReady: '', followBusy: false, followCan: () => false,
    driveBankWait:0,drivePauseKey: 'estudos-drive-sync-paused-v1', driveSyncPaused: false, driveConflict: false,
    driveName: 'estudos-revisao-v1',
    window: { CompressionStream: true, Worker: true }, navigator: { onLine: true },
    document: { querySelector() { return null; }, querySelectorAll() { return []; } },
    equalStudy: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    validate(value) { return value; },
    async createStudyCheckpoint(reason, snapshot) {
      events.push({ kind: 'checkpoint', reason, state: clone(snapshot) });
      if (hooks.checkpoint) await hooks.checkpoint(reason, snapshot, api);
      return 'checkpoint-before-restore';
    },
    localStorage: {
      getItem(key) { if (hooks.readStorage) hooks.readStorage(key); return storage.get(key) ?? null; },
      setItem(key, value) {
        if (hooks.writeStorage) hooks.writeStorage(key, String(value));
        events.push({ kind: 'storage-set', key, value: String(value), state: clone(context.state) });
        storage.set(key, String(value));
      },
      removeItem(key) {
        if (hooks.removeStorage) hooks.removeStorage(key);
        events.push({ kind: 'storage-remove', key }); storage.delete(key);
      },
    },
    smallGet(key) { try { return context.localStorage.getItem(key) || ''; } catch { return ''; } },
    updateDriveRecovery() { events.push({ kind: 'recovery-view' }); },
    updateStorageProtection() { events.push({ kind: 'storage-protection' }); },
    updateReceiptDrive() {}, updateDeckDrive() {},
    driveStatus(message) { context.driveMessage = message; messages.push(message); },
    showStorage(message) { context.storageError = message; },
    render() { events.push({ kind: 'render' }); },
    refreshDriveView() { events.push({ kind: 'refresh' }); },
    confirm(message) {
      confirmCalls++; events.push({ kind: 'confirm' });
      return hooks.confirm ? hooks.confirm(message, api) : options.confirm !== false;
    },
    async chooseDriveRecovery(local, remote) {
      if(options.choice==='remote')return 'remote';
      return context.confirm('Neste aparelho:\n'+local.plans.length+' objetivos\nNo Drive:\n'+remote.length+' cópias')?'local':null;
    },
    alert(message) { events.push({ kind: 'alert', message }); },
    async driveFiles() {
      filesCalls++; events.push({ kind: 'files', call: filesCalls });
      if (hooks.files) await hooks.files(filesCalls, api);
      return clone(files);
    },
    async readRevision(id) {
      reads.push(id); events.push({ kind: 'read', id });
      if (hooks.readRevision) await hooks.readRevision(id, api);
      assert.ok(cloud[id], 'Only observed revisions are read');
      return clone(cloud[id]);
    },
    openDriveWorker() {
      events.push({ kind: 'worker-open' });
      return {
        async run(operation, value) {
          assert.equal(operation, 'encode', 'Recovery writes a selected snapshot, without an implicit merge');
          if (hooks.encode) await hooks.encode(value, api);
          return new Blob([JSON.stringify(value)], { type: 'application/json' });
        },
        close() { events.push({ kind: 'worker-close' }); },
      };
    },
    async driveRequest(url, request) {
      requests.push({ url, method: request?.method || 'GET' });
      assert.equal(request.method, 'POST', 'Recovery may only append immutable revisions');
      assert.match(url, /\/upload\/drive\/v3\/files\?uploadType=multipart&fields=id$/);
      const body = await request.body.text();
      const boundary = '--' + request.headers['Content-Type'].split('boundary=')[1];
      const parts = body.split(boundary).filter(part => part.includes('Content-Type:'));
      assert.equal(parts.length, 2);
      const metadata = JSON.parse(parts[0].split('\r\n\r\n')[1].trim());
      const snapshot = JSON.parse(parts[1].split('\r\n\r\n')[1].trim());
      const id = 'recovery-' + (++nextRevision);
      const upload = { id, metadata, snapshot };
      uploads.push(upload); events.push({ kind: 'upload', id });
      if (hooks.upload) await hooks.upload(upload, api);
      files.push({ id, appProperties: metadata.appProperties }); cloud[id] = clone(snapshot);
      return new Response(JSON.stringify({ id }), { status: 200 });
    },
    async scheduleSave(snapshot, base) {
      const copy = clone(snapshot); saves.push({ state: copy, base });
      events.push({ kind: 'save-start', base });
      if (hooks.save) await hooks.save(copy, base, api);
      if (base !== undefined) context.driveBase = base;
      events.push({ kind: 'save-commit', base });
    },
    fetch() { throw new Error('Network access is forbidden in recovery fixtures'); },
  });
  function run(code) { return vm.runInContext(code, context, { timeout: 2000 }); }
  const api = {
    context, storage, events, requests, uploads, saves, reads, messages, timers, hooks, run,
    load(...names) { for (const name of names) run(extractFunction(name)); return api; },
    pause() { run('drivePauseSync(true)'); },
    files() { return clone(files); },
    setFiles(value) { files = clone(value); },
    get filesCalls() { return filesCalls; },
    get confirmCalls() { return confirmCalls; },
  };
  api.load('parents', 'heads', 'ancestors', 'commonDriveAncestor', 'assertDriveConnection', 'cacheDriveRevision', 'writeRevision', 'drivePauseSync',
    'driveRecoveryBlocked', 'driveConflictMessage', 'driveRecoverySummary', 'driveBaseUnavailable', 'driveRecoverLocal',
    'lockStudyEditing', 'commitStudyReplacement', 'restoreStudyBackup', 'persist', 'driveBankPriority','driveBankActive','deferBackgroundDrive','runBackgroundDrive','resumeBackgroundDrive','queueDrive', 'driveSync');
  return api;
}

function allAncestors(id, files) {
  const map = new Map(files.map(file => [file.id, file]));
  const found = new Set(), pending = [id];
  while (pending.length) {
    const next = pending.pop(); if (!next || found.has(next)) continue;
    found.add(next); const props = map.get(next)?.appProperties || {};
    pending.push(props.p, props.q);
  }
  return found;
}


test('restaurar cópia persiste a pausa antes de substituir e salvar o histórico', async () => {
  const h = harness();
  const before = clone(h.context.state), imported = fixture();
  imported.plans[0].name = 'Cópia conferida'; imported.cards.push({ ...imported.cards[0], ankiKey: 'second-card' });
  h.context.imported = imported;
  h.hooks.save = (snapshot, base, api) => {
    assert.equal(api.storage.get(api.context.drivePauseKey), '1', 'Local save requires a durable pause');
    assert.deepEqual(snapshot, imported);
  };
  assert.equal(await h.run('restoreStudyBackup(imported)'), true);
  assert.deepEqual(clone(h.context.state), imported);
  const firstPause = h.events.find(event => event.kind === 'storage-set');
  assert.deepEqual(firstPause.state, before, 'Pause is written while original state is still current');
  assert.ok(h.events.indexOf(firstPause) < h.events.findIndex(event => event.kind === 'save-start'));
  assert.equal(h.context.driveSyncPaused, true);
  assert.equal(h.requests.length, 0);
});

test('falha ao persistir a pausa impede restaurar dados em memória ou gravar', async () => {
  for (const mode of ['write', 'verify']) {
    const h = harness(), before = clone(h.context.state);
    h.context.imported = { ...fixture(), active: 0, cards: [] };
    if (mode === 'write') h.hooks.writeStorage = () => { throw Error('quota unavailable'); };
    else h.hooks.readStorage = () => { throw Error('storage unavailable'); };
    await assert.rejects(h.run('restoreStudyBackup(imported)'));
    assert.deepEqual(clone(h.context.state), before);
    assert.equal(h.saves.length, 0);
    assert.equal(h.requests.length, 0);
    assert.equal(h.context.driveSyncPaused, true, 'Memory must fail closed too');
  }
});

test('pausa persistente bloqueia fila e sincronização normal, inclusive após recarregar', async () => {
  const initial = harness(); initial.pause();
  for (const h of [initial, harness({ storage: initial.storage })]) {
    h.run('queueDrive()'); await h.run('driveSync()');
    assert.equal(h.filesCalls, 0);
    assert.equal(h.requests.length, 0);
    assert.equal(h.timers.size, 0);
    assert.equal(h.saves.length, 0);
    assert.equal(h.run('driveRecoveryBlocked()'), true);
  }
  const blocked = harness(); blocked.hooks.readStorage = () => { throw Error('unavailable'); };
  blocked.run('queueDrive()'); await blocked.run('driveSync()');
  assert.equal(blocked.filesCalls, 0, 'Unreadable storage cannot silently authorize sync');
  assert.equal(blocked.timers.size, 0);
});

test('cancelar a recuperação não cria revisão nem grava localmente', async () => {
  const h = harness({ confirm: false }); h.pause();
  const before = clone(h.context.state), files = h.files();
  await h.run('driveRecoverLocal()');
  assert.equal(h.confirmCalls, 1);
  assert.equal(h.uploads.length, 0); assert.equal(h.saves.length, 0);
  assert.deepEqual(h.files(), files); assert.deepEqual(clone(h.context.state), before);
  assert.equal(h.context.driveSyncPaused, true);
  assert.equal(h.context.driveBusy, false);
});

test('a confirmação revalida os heads do Drive antes de enviar a revisão', async () => {
  const h = harness({ hooks: { confirm(message, api) {
    api.setFiles([...api.files(), { id: 'concurrent-head', appProperties: {} }]); return true;
  } } }); h.pause();
  await h.run('driveRecoverLocal()');
  assert.equal(h.confirmCalls, 1); assert.ok(h.filesCalls >= 2);
  assert.equal(h.uploads.length, 0); assert.equal(h.saves.length, 0);
  assert.equal(h.context.driveSyncPaused, true);
});

test('alteração local depois da prévia invalida a confirmação sem perder a edição', async () => {
  const extra = { id: 'topic-a', n: 3, ok: 2, fresh: true, time: 1700000005000 };
  const h = harness({ hooks: { confirm(message, api) {
    api.context.state.logs.push(extra); api.context.driveEdit++; return true;
  } } }); h.pause();
  await h.run('driveRecoverLocal()');
  assert.equal(h.confirmCalls, 1);
  assert.equal(h.uploads.length, 0); assert.equal(h.saves.length, 0);
  assert.deepEqual(clone(h.context.state.logs.at(-1)), extra);
  assert.equal(h.context.driveSyncPaused, true);
});

test('recuperação cria revisões imutáveis cobrindo todos os heads sem alterar originais', async () => {
  const original = [{ id: 'prior-base', appProperties: {} }, ...['cloud-a', 'cloud-b', 'cloud-c', 'cloud-d'].map(id => ({ id, appProperties: { p: 'prior-base' } }))];
  const h = harness({ files: original }); h.pause();
  const snapshot = clone(h.context.state);
  await h.run('driveRecoverLocal()');
  assert.equal(h.confirmCalls, 1);
  assert.ok(h.uploads.length > 1, 'More than two heads require an ancestry chain');
  for (const upload of h.uploads) {
    assert.deepEqual(upload.metadata.parents, ['appDataFolder']);
    assert.deepEqual(upload.snapshot, snapshot);
    const predecessors = [upload.metadata.appProperties.p, upload.metadata.appProperties.q].filter(Boolean);
    assert.ok(predecessors.length >= 1 && predecessors.length <= 2);
  }
  const final = h.uploads.at(-1).id, ancestors = allAncestors(final, h.files());
  for (const file of original) assert.ok(ancestors.has(file.id), 'Preserve ancestor ' + file.id);
  assert.deepEqual(h.files().filter(file => original.some(old => old.id === file.id)), original);
  assert.ok(h.requests.every(request => request.method === 'POST'));
  assert.equal(h.saves.at(-1).base, final);
  assert.equal(h.context.driveBase, final);
  assert.equal(h.context.driveSyncPaused, false);
  assert.equal(h.storage.has(h.context.drivePauseKey), false);
});

test('edições durante o upload sobrevivem e são reenfileiradas após recuperar', async () => {
  const extra = { id: 'topic-a', n: 4, ok: 3, fresh: true, time: 1700000009000 };
  const h = harness({ hooks: { upload(upload, api) {
    api.context.state.logs.push(extra); api.context.driveEdit++;
  } } }); h.pause();
  const prior = clone(h.context.state);
  await h.run('driveRecoverLocal()');
  assert.deepEqual(h.uploads[0].snapshot, prior, 'Upload stays the snapshot reviewed at confirmation');
  assert.deepEqual(clone(h.context.state.logs.at(-1)), extra);
  assert.deepEqual(h.saves.at(-1).state.logs.at(-1), extra);
  assert.equal(h.context.driveSyncPaused, false);
  assert.equal(h.timers.size, 1, 'New local work must be scheduled for normal sync');
});

test('falha de gravação local após upload mantém a pausa e a revisão antiga vinculada', async () => {
  const h = harness({ hooks: { save() { throw Error('local commit failed'); } } }); h.pause();
  const before = clone(h.context.state);
  await h.run('driveRecoverLocal()');
  assert.equal(h.uploads.length, 1, 'Remote append may have succeeded before local save failed');
  assert.equal(h.context.driveBase, 'prior-base');
  assert.equal(h.context.driveSyncPaused, true);
  assert.equal(h.storage.get(h.context.drivePauseKey), '1');
  assert.deepEqual(clone(h.context.state), before);
  assert.equal(h.timers.size, 0);
});

test('concorrência descoberta após upload mantém pausa mesmo com gravação local concluída', async () => {
  const h = harness({ hooks: { upload(upload, api) {
    api.setFiles([...api.files(), { id: 'late-head', appProperties: {} }]);
  } } }); h.pause();
  await h.run('driveRecoverLocal()');
  assert.equal(h.uploads.length, 1);
  assert.equal(h.context.driveSyncPaused, true);
  assert.equal(h.storage.get(h.context.drivePauseKey), '1');
  assert.equal(h.timers.size, 0);
  assert.ok(h.files().some(file => file.id === 'late-head'));
});

test('cronômetro ativo bloqueia recuperação e restauração antes de qualquer envio', async () => {
  const state = fixture(); state.plans[0].timer = { id: 'topic-a', duration: 30000, left: 25000, end: 0 };
  const h = harness({ state }); h.pause();
  await h.run('driveRecoverLocal()');
  assert.equal(h.confirmCalls, 0); assert.equal(h.requests.length, 0); assert.equal(h.saves.length, 0);
  h.context.imported = fixture();
  await assert.rejects(h.run('restoreStudyBackup(imported)'));
  assert.deepEqual(clone(h.context.state), state);
});

test('sucesso só retira a pausa depois do commit local e da conferência dos heads', async () => {
  const h = harness(); h.pause(); h.events.length = 0;
  await h.run('driveRecoverLocal()');
  const saved = h.events.findIndex(event => event.kind === 'save-commit');
  const unpaused = h.events.findIndex(event => event.kind === 'storage-remove');
  const lastCheck = h.events.map((event, index) => event.kind === 'files' ? index : -1).filter(index => index >= 0).at(-1);
  assert.ok(saved >= 0 && unpaused > saved, 'Release follows local durable save');
  assert.ok(lastCheck > saved && unpaused > lastCheck, 'Release follows remote tip verification');
  assert.equal(h.context.driveBusy, false);
  assert.equal(h.context.driveSyncPaused, false);
  assert.equal(h.timers.size, 0, 'Unchanged successful recovery does not create an upload loop');
});


test('prévia conta registros de todos os objetivos sem modificar dados', () => {
  const h = harness(), snapshot = fixture();
  snapshot.plans.push({ ...clone(snapshot.plans[0]), name: 'Segundo objetivo', focusHistory: [
    { id: 'topic-a', ms: 2000, ended: 1700000010000 }, { id: 'topic-a', ms: 3000, ended: 1700000020000 },
  ], quizHistory: [{ ids: [1], missed: [], ok: 1, total: 1, form: 0 }] });
  snapshot.plans[0].quizHistory.push({ ids: [0], missed: [0], ok: 0, total: 1, form: 0 });
  snapshot.logs.push({ ...snapshot.logs[0], time: 1700000030000 });
  snapshot.cards.push({ ...snapshot.cards[0], ankiKey: 'second' }, { ...snapshot.cards[0], ankiKey: 'third' });
  snapshot.reviewDays.push({ id: 'topic-a', day: '2023-11-15' });
  h.context.snapshot = snapshot; const before = clone(snapshot);
  assert.deepEqual(clone(h.run('driveRecoverySummary(snapshot)')), { plans: 2, cards: 3, logs: 2, focus: 3, quizzes: 2, reviewDays: 2 });
  assert.deepEqual(snapshot, before);
});

test('falha na última consulta do Drive mantém a pausa após upload e save', async () => {
  const h = harness({ hooks: { files(call, api) { if (api.saves.length) throw Error('verification unavailable'); } } }); h.pause();
  await h.run('driveRecoverLocal()');
  assert.equal(h.uploads.length, 1); assert.equal(h.saves.length, 1);
  assert.equal(h.context.driveSyncPaused, true);
  assert.equal(h.storage.get(h.context.drivePauseKey), '1');
  assert.equal(h.events.some(event => event.kind === 'storage-remove'), false);
});

test('revisão de vínculo ausente impede recuperar para uma conta diferente', async () => {
  const h = harness({ files: [{ id: 'unrelated-account-head', appProperties: {} }] }); h.pause();
  await h.run('driveRecoverLocal()');
  assert.equal(h.confirmCalls, 0); assert.equal(h.uploads.length, 0); assert.equal(h.saves.length, 0);
  assert.equal(h.context.driveBase, 'prior-base');
  assert.equal(h.context.driveSyncPaused, true);
});

test('restauração revalida edição e cronômetro depois de aguardar a fila local', async () => {
  for (const change of ['activity', 'timer']) {
    const h = harness();
    let releaseQueue;
    h.context.studyQueue = new Promise(resolve => { releaseQueue = resolve; });
    h.context.imported = { ...fixture(), cards: [] };
    const restoring = h.run('restoreStudyBackup(imported)');
    assert.equal(h.storage.get(h.context.drivePauseKey), '1');
    if (change === 'activity') {
      h.context.state.logs.push({ id: 'topic-a', n: 3, ok: 2, fresh: true, time: 1700000050000 });
      h.context.driveEdit++;
    } else {
      h.context.state.plans[0].timer = { id: 'topic-a', duration: 30000, left: 30000, end: 0 };
    }
    const current = clone(h.context.state);
    releaseQueue();
    await assert.rejects(restoring);
    assert.deepEqual(clone(h.context.state), current, 'New activity must not be replaced by the imported copy');
    assert.equal(h.saves.length, 0); assert.equal(h.requests.length, 0);
    assert.equal(h.context.driveSyncPaused, true);
    assert.equal(h.context.driveBusy, false);
  }
});

test('troca da conexão durante encode impede POST da revisão para outra conta', async () => {
  const h = harness({ hooks: { encode(snapshot, api) { api.context.driveToken = 'different-fixture-token'; } } });
  const before = clone(h.context.state), files = h.files();
  await assert.rejects(h.run('writeRevision(state,["cloud-a"],openDriveWorker())'));
  assert.equal(h.requests.length, 0, 'The upload cannot use credentials different from those checked before encode');
  assert.equal(h.uploads.length, 0); assert.equal(h.saves.length, 0);
  assert.deepEqual(clone(h.context.state), before); assert.deepEqual(h.files(), files);
});


test('falha na cópia de segurança impede restaurar e conserva a pausa', async () => {
  const h = harness({ hooks: { checkpoint() { throw Error('sem espaço para segurança'); } } });
  const before = clone(h.context.state); h.context.imported = { ...fixture(), cards: [] };
  await assert.rejects(h.run('restoreStudyBackup(imported)'), /sem espaço/);
  assert.deepEqual(clone(h.context.state), before); assert.equal(h.saves.length, 0);
  assert.equal(h.context.driveSyncPaused, true); assert.equal(h.requests.length, 0);
});

test('alteração durante checkpoint impede substituir histórico recém-editado', async () => {
  const h = harness({ hooks: { checkpoint(reason, snapshot, api) {
    assert.equal(reason, 'antes-restauracao');
    api.context.state.cards.push({ ...api.context.state.cards[0], q: 'Editado durante a cópia' });
    api.context.driveEdit++;
  } } });
  h.context.imported = { ...fixture(), cards: [] };
  await assert.rejects(h.run('restoreStudyBackup(imported)'), /mudou durante a cópia/);
  assert.equal(h.context.state.cards.length, 2); assert.equal(h.saves.length, 0);
  assert.equal(h.requests.length, 0);
});

test('usar cópia do Drive preserva a local, não envia nada e alinha a base',async()=>{
 const local=fixture(),remote=fixture();remote.plans[0].name='Objetivo no Drive';
 const h=harness({choice:'remote',state:local,cloud:{'cloud-a':remote}});
 h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),true);
 assert.deepEqual(clone(h.context.state),remote);
 assert.deepEqual(h.events.find(e=>e.kind==='checkpoint').state,local);
 assert.equal(h.context.driveBase,'cloud-a');
 assert.equal(h.uploads.length,0);
 assert.equal(h.context.driveSyncPaused,false);
});
test('falha na proteção da cópia local mantém o conflito pausado',async()=>{
 const local=fixture(),remote=fixture();remote.plans[0].name='Objetivo no Drive';
 const h=harness({choice:'remote',state:local,cloud:{'cloud-a':remote},hooks:{checkpoint(){throw Error('sem espaço')}}});
 h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.deepEqual(clone(h.context.state),local);
 assert.equal(h.saves.length,0);
 assert.equal(h.uploads.length,0);
 assert.equal(h.context.driveSyncPaused,true);
});
test('mudança no Drive durante a cópia de segurança impede trocar o histórico',async()=>{
 const local=fixture(),remote=fixture();remote.plans[0].name='Objetivo no Drive';
 const h=harness({choice:'remote',state:local,cloud:{'cloud-a':remote},hooks:{checkpoint(_r,_s,h){h.setFiles([...h.files(),{id:'cloud-b',appProperties:{p:'cloud-a'}}])}}});
 h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.deepEqual(clone(h.context.state),local);
 assert.equal(h.saves.length,0);
 assert.equal(h.uploads.length,0);
 assert.equal(h.context.driveSyncPaused,true);
});

// Older devices may return after the last full revision they saw was rotated.
// A missing proof must block upload, not prevent a confirmed read-only recovery.
function staleDevice({choice='remote',proof=null,files,cloud,hooks={},failProof=false}={}){
 const local=fixture();local.plans[0].name='Aparelho antigo';local.plans[0].focusHistory[0].ms=120000;
 const fresh=fixture();fresh.plans[0].name='Objetivo atualizado no Drive';fresh.cards.push({...fresh.cards[0],ankiKey:'new-card',q:'Novo cartão'});
 const h=harness({state:local,files:files||[{id:'new-head',appProperties:{}}],cloud:cloud||{'new-head':fresh},choice,hooks});
 let stored=proof;
 h.context.driveOfflineBaseKey='offline-proof';
 h.context.driveOfflineAccount=async()=> 'conta-a';
 h.context.studyCheckpointRead=async()=>stored;
 h.context.readOfflineDriveBase=async()=>null;
 h.load('makeOfflineDriveBase','checkpointDigest');
 h.context.storeOfflineDriveBase=async p=>{if(!failProof)stored=p};
 h.context.chooseDriveRecovery=async (l,r,only)=>{h.readOnly=only;return choice};
 return {h,local,fresh,get proof(){return stored}};
}
test('base inacessível pausa a sincronização e permite baixar a versão atual sem POST ou DELETE',async()=>{
 const {h,local,fresh}=staleDevice();
 await h.run('driveSync()');
 assert.match(h.context.driveMessage,/Conferir e resolver/);
 assert.equal(h.context.driveSyncPaused,true);assert.equal(h.context.driveConflict,true);
 assert.equal(h.uploads.length,0);assert.equal(h.saves.length,0);assert.equal(h.reads.length,0);
 assert.equal(await h.run('driveRecoverLocal()'),true);
 assert.equal(h.readOnly,true);
 assert.deepEqual(clone(h.context.state),fresh);
 assert.deepEqual(h.events.find(e=>e.kind==='checkpoint').state,local);
 assert.equal(h.context.driveBase,'new-head');assert.equal(h.context.driveSyncPaused,false);
 assert.equal(h.requests.length,0);assert.equal(h.uploads.length,0);
 assert.equal(h.files().length,1);
});
test('base inacessível não permite promover aparelho antigo nem se a escolha for forjada',async()=>{
 const {h,local}=staleDevice({choice:'local'});h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.equal(h.readOnly,true);assert.equal(h.requests.length,0);assert.equal(h.saves.length,0);
 assert.deepEqual(clone(h.context.state),local);assert.equal(h.context.driveSyncPaused,true);
});
test('base inacessível e prova de outra conta: não lê nem envia histórico',async()=>{
 const {h,local}=staleDevice({proof:{id:'prior-base',owner:'conta-b'}});h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.match(h.context.driveMessage,/outra conta Google/);
 assert.equal(h.reads.length,0);assert.equal(h.requests.length,0);assert.equal(h.saves.length,0);
 assert.deepEqual(clone(h.context.state),local);
});
test('base inacessível com dois heads não permite escolher uma versão como atual',async()=>{
 const files=[{id:'head-1',appProperties:{}},{id:'head-2',appProperties:{}}];
 const {h,local}=staleDevice({files,cloud:{'head-1':fixture(),'head-2':fixture()}});
 h.pause();assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.equal(h.readOnly,true);assert.equal(h.reads.length,2);
 assert.equal(h.saves.length,0);assert.equal(h.requests.length,0);assert.deepEqual(clone(h.context.state),local);
});
test('base inacessível e falha na cópia de segurança não substitui histórico local',async()=>{
 const {h,local}=staleDevice({hooks:{checkpoint(){throw Error('sem espaço')}}});h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.equal(h.requests.length,0);assert.equal(h.saves.length,0);assert.deepEqual(clone(h.context.state),local);
 assert.equal(h.context.driveSyncPaused,true);
});
test('base inacessível e falha em guardar nova prova não libera sincronização',async()=>{
 const {h,local,fresh}=staleDevice({failProof:true});h.pause();
 assert.equal(await h.run('driveRecoverLocal()'),false);
 assert.deepEqual(h.events.find(e=>e.kind==='checkpoint').state,local);
 assert.deepEqual(clone(h.context.state),fresh);assert.equal(h.context.driveBase,'new-head');
 assert.equal(h.requests.length,0);assert.equal(h.context.driveSyncPaused,true);
});
test('base compactada não recuperável é tratada como referência indisponível',()=>{
 const h=harness();
 assert.equal(h.run("driveBaseUnavailable('old',new Map([['old',{archived:true}]]))"),true);
 assert.equal(h.run("driveBaseUnavailable('current',new Map([['current',{}]]))"),false);
});
