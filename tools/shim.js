/* PWA-обгортка: замінює google.script.* (Apps Script) на запити до API та історію браузера,
   зберігає копію даних на телефоні, щоб застосунок відкривався без інтернету. */
(function () {
  'use strict';
  var API_URL = '__API_URL__';
  var TOKEN_KEY = 'todo_api_token';
  var SNAP_KEY = 'todo_snapshot_v1';

  // Ключ доступу приходить один раз у посиланні …?k=КЛЮЧ і зберігається на пристрої
  try {
    var u = new URL(location.href);
    var k = u.searchParams.get('k');
    if (k) {
      localStorage.setItem(TOKEN_KEY, k);
      u.searchParams.delete('k');
      history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    }
  } catch (e) {}
  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  window.PWA_HAS_TOKEN = !!token();

  function rpc(fn, args) {
    return fetch(API_URL, {
      method: 'POST',
      // text/plain — «простий» запит без попередньої перевірки CORS
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: token(), fn: fn, args: args || [] }),
      redirect: 'follow',
      cache: 'no-store'
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.error) || 'Помилка сервера');
      return j.result;
    });
  }

  function makeRunner() {
    var ok = function () {}, fail = function () {};
    var target = {};
    var proxy = new Proxy(target, {
      get: function (_, name) {
        if (name === 'withSuccessHandler') return function (f) { ok = f; return proxy; };
        if (name === 'withFailureHandler') return function (f) { fail = f; return proxy; };
        if (name === 'withUserObject') return function () { return proxy; };
        return function () { rpc(String(name), Array.prototype.slice.call(arguments)).then(ok, fail); };
      }
    });
    return proxy;
  }

  var changeHandler = null;
  window.addEventListener('popstate', function (e) {
    if (changeHandler) changeHandler({ state: e.state, location: { hash: location.hash.slice(1), parameter: {} } });
  });

  window.google = {
    script: {
      get run() { return makeRunner(); },
      history: {
        push: function (state, params, hash) { history.pushState(state, '', '#' + (hash || '')); },
        replace: function (state, params, hash) { history.replaceState(state, '', '#' + (hash || '')); },
        setChangeHandler: function (f) { changeHandler = f; }
      },
      url: {
        getLocation: function (cb) { cb({ hash: location.hash.slice(1), parameter: {}, parameters: {} }); }
      }
    }
  };

  // Остання копія даних з пристрою — застосунок відкривається одразу, навіть офлайн
  try {
    var snap = JSON.parse(localStorage.getItem(SNAP_KEY) || 'null');
    window.INITIAL_DATA = (snap && snap.tasks) ? snap : null;
  } catch (e) { window.INITIAL_DATA = null; }
  window.PWA_SNAP_KEY = SNAP_KEY;
})();
