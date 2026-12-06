/* PWA: зберігати копію даних на пристрої та оновлювати її з сервера */
(function () {
  'use strict';
  var timer = null;

  // Знімок пишемо лише після того, як дані справді завантажилися (щоб не зберегти порожній стан)
  var ready = !!window.INITIAL_DATA;
  var origInit = init;
  init = function () { origInit.apply(null, arguments); ready = true; scheduleSnapshot(); };

  function snapshot() {
    timer = null;
    if (!ready) return;
    try {
      // Тимчасові id, які сервер уже замінив, записуються справжніми
      localStorage.setItem(window.PWA_SNAP_KEY, JSON.stringify({
        tasks: mapArg(state.tasks.filter(function (t) { return !t.is_archived; })),
        statuses: mapArg(state.statuses),
        projects: mapArg(state.projects),
        settings: state.settings,
        saved_at: new Date().toISOString()
      }));
    } catch (e) {}
  }
  function scheduleSnapshot() {
    if (!timer) timer = setTimeout(snapshot, 400);
  }

  var origRender = renderAll;
  renderAll = function () { origRender.apply(null, arguments); scheduleSnapshot(); };
  var origSave = saveSettingLater;
  saveSettingLater = function (key, value) {
    state.settings.general = state.settings.general || {};
    state.settings.general[key] = value;
    origSave(key, value);
    scheduleSnapshot();
  };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') snapshot();
  });

  function refresh() {
    if (queue.length) return;            // спершу відправиться черга, потім дані оновляться самі
    call('getInitialData').then(function (d) {
      if (queue.length) return;
      init(d);
      snapshot();
      setSave('saved');
    }).catch(function (err) {
      if (!isNetworkError(err)) setSave('error', (err && err.message) || String(err));
    });
  }

  if (!window.PWA_HAS_TOKEN) {
    setSave('error', 'Немає ключа доступу — відкрийте застосунок за посиланням з ключем');
  } else if (window.INITIAL_DATA && navigator.onLine !== false) {
    refresh();                           // показали копію з пристрою — тепер свіжі дані з таблиці
  }
  // Повернулися в застосунок з інтернетом — підтягнути зміни з іншого пристрою
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && navigator.onLine !== false && !ui.editingId) refresh();
  });
  window.addEventListener('online', function () { setTimeout(refresh, 1500); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
