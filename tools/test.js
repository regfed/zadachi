const { JSDOM } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync('dist/index.html', 'utf8');
const today = (() => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })();

// in-memory "server"
const db = {
  tasks: [{ id: 't1', title: 'Полити квіти', status_id: 'active', parent_id: '', project_id: '', sort_order: 1000, prev_task_ids: '', description: 'опис', priority: '', due_date: '2026-12-01', tags: 'дім', created_at: '', updated_at: '', completed_at: '', is_archived: false, is_favorite: true, hide_subtasks_gtd: false, gtd_mode: '', repeat: 'w:1' },
          { id: 't2', title: 'Інша', status_id: 'active', parent_id: '', project_id: '', sort_order: 2000, prev_task_ids: '', description: '', priority: '', due_date: '', tags: '', created_at: '', updated_at: '', completed_at: '', is_archived: false, is_favorite: false, hide_subtasks_gtd: false, gtd_mode: '', repeat: '' }],
  statuses: [{ id: 'active', name: 'Активна', color: '#2f80ed', sort_order: 1, is_done: false, is_active: true }, { id: 'done', name: 'Виконано', color: '#27ae60', sort_order: 5, is_done: true, is_active: false }],
  projects: [], settings: { fields: [], buttons: [], general: {} }
};
let n = 0; const calls = [];
let online = true;
function server(fn, args) {
  calls.push(fn + ' ' + JSON.stringify(args).slice(0, 150));
  if (fn === 'getInitialData') return JSON.parse(JSON.stringify({ tasks: db.tasks.filter(t => !t.is_archived), statuses: db.statuses, projects: db.projects, settings: db.settings }));
  if (fn === 'createTask') { const t = Object.assign({ id: 's' + (++n), is_archived: false, repeat: '' }, args[0]); db.tasks.push(t); return t; }
  if (fn === 'updateTask') { const t = db.tasks.find(x => x.id === args[0]); if (!t) throw new Error('Задачу не знайдено: ' + args[0]); Object.assign(t, args[1]); return t; }
  if (fn === 'archiveTask') { const t = db.tasks.find(x => x.id === args[0]); t.is_archived = true; return t; }
  if (fn === 'restoreTasks') { args[0].forEach(id => { db.tasks.find(x => x.id === id).is_archived = false; }); return true; }
  if (fn === 'saveSetting') { db.settings.general[args[0]] = args[1]; return true; }
  throw new Error('unknown ' + fn);
}

function boot(storage) {
  const dom = new JSDOM(html, {
    url: 'https://user.github.io/zadachi/' + (storage ? '' : '?k=SECRET'), runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      if (storage) Object.keys(storage).forEach(k => w.localStorage.setItem(k, storage[k]));
      w.fetch = async (url, opt) => {
        if (!online) throw new TypeError('Failed to fetch');
        const req = JSON.parse(opt.body);
        if (req.token !== 'SECRET') return { ok: true, json: async () => ({ ok: false, error: 'Немає доступу' }) };
        try { const r = server(req.fn, req.args); return { ok: true, json: async () => ({ ok: true, result: JSON.parse(JSON.stringify(r)) }) }; }
        catch (e) { return { ok: true, json: async () => ({ ok: false, error: e.message }) }; }
      };
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
      w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
    }
  });
  const errs = [];
  dom.window.addEventListener('error', e => errs.push(e.message));
  dom.errs = errs;
  return dom;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  // 1) first start online with token
  let dom = boot(null); let w = dom.window;
  await sleep(800);
  console.log('errors:', dom.errs);
  console.log('token stored:', w.localStorage.getItem('todo_api_token'), 'url:', w.location.href);
  console.log('tasks rendered:', w.document.querySelectorAll('#task-list .task-title').length, [...w.document.querySelectorAll('#task-list .task-title')].map(e => e.textContent));
  console.log('repeat icon:', w.document.querySelectorAll('#task-list .task-repeat').length, w.document.querySelector('.task-repeat') && w.document.querySelector('.task-repeat').title);

  // 2) complete regular task
  w.eval("toggleComplete('t1')");
  await sleep(1500);
  const live = JSON.parse(w.eval("JSON.stringify(state.tasks.map(t=>({id:t.id,title:t.title,st:t.status_id,due:t.due_date,rep:t.repeat,fav:t.is_favorite,tags:t.tags,desc:t.description,so:t.sort_order})))"));
  console.log('client tasks:', live);
  console.log('server tasks:', db.tasks.map(t => [t.id, t.title, t.status_id, t.due_date, t.repeat, t.is_favorite, t.tags, t.description]));
  // 3) undo
  w.eval('undoLast()'); await sleep(1500);
  console.log('after undo server:', db.tasks.map(t => [t.id, t.status_id, t.repeat, t.is_archived]));
  w.eval('redoLast()'); await sleep(1500);
  console.log('after redo server:', db.tasks.map(t => [t.id, t.status_id, t.repeat, t.is_archived, t.due_date]));
  await sleep(600);
  const snap = w.localStorage.getItem('todo_snapshot_v1');
  console.log('snapshot tasks:', JSON.parse(snap).tasks.map(t => t.id + ':' + t.title));

  // 4) offline start from snapshot, add a task, then go online
  const store = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store[k] = w.localStorage.getItem(k); }
  w.close();
  online = false; calls.length = 0;
  dom = boot(store); w = dom.window;
  Object.defineProperty(w.navigator, 'onLine', { get: () => online, configurable: true });
  await sleep(600);
  console.log('offline errors:', dom.errs);
  console.log('offline rendered:', [...w.document.querySelectorAll('#task-list .task-title')].map(e => e.textContent));
  w.eval("createTask('Офлайн задача','','')"); await sleep(300);
  console.log('save status:', w.document.getElementById('save-status').textContent, 'queue:', w.eval('queue.length'));
  online = true; w.dispatchEvent(new w.Event('online')); await sleep(2500);
  console.log('after online server titles:', db.tasks.filter(t => !t.is_archived).map(t => t.title), 'calls:', calls);
  console.log('final errors:', dom.errs);
  process.exit(0);
})();
