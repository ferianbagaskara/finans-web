(function () {
  var BASE_PATH = '/finans-web/';
  var BASE_NO_SLASH = '/finans-web';
  var BASE_SEGMENT = 'finans-web';
  var STORAGE_PREFIXES = ['finans-', 'finans:'];
  var FALLBACK_TIMEOUT_MS = 5000;

  try {
    if (window.localStorage && window.localStorage.getItem('finans-theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (err) {
    // Ignore blocked localStorage.
  }

  function isFinansStorageKey(key) {
    if (typeof key !== 'string') return false;
    for (var i = 0; i < STORAGE_PREFIXES.length; i += 1) {
      if (key.indexOf(STORAGE_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function isFinansCacheName(name) {
    if (typeof name !== 'string') return false;
    return (
      name.indexOf('finans-') === 0 ||
      name.indexOf(BASE_PATH) !== -1 ||
      name.indexOf(BASE_SEGMENT) !== -1
    );
  }

  function isFinansScope(scope) {
    try {
      var parsed = new URL(scope, window.location.origin);
      if (parsed.origin !== window.location.origin) return false;
      return (
        parsed.pathname === BASE_NO_SLASH ||
        parsed.pathname.indexOf(BASE_PATH) === 0
      );
    } catch (err) {
      return false;
    }
  }

  function clearFinansSessionKeys() {
    try {
      var store = window.sessionStorage;
      if (!store) return;
      var keys = [];
      for (var i = 0; i < store.length; i += 1) {
        var key = store.key(i);
        if (key !== null && isFinansStorageKey(key)) {
          keys.push(key);
        }
      }
      for (var j = 0; j < keys.length; j += 1) {
        try {
          store.removeItem(keys[j]);
        } catch (err) {
          // Ignore individual removal errors.
        }
      }
    } catch (err) {
      // Ignore blocked sessionStorage.
    }
  }

  function refreshFinansCacheAndReload(button) {
    if (button) {
      button.disabled = true;
      button.textContent = 'Refreshing cache…';
    }

    var tasks = [];

    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then(function (regs) {
              var pending = [];
              for (var i = 0; i < regs.length; i += 1) {
                if (isFinansScope(regs[i].scope)) {
                  pending.push(regs[i].unregister());
                }
              }
              return Promise.allSettled(pending);
            })
            .catch(function () {}),
        );
      }
    } catch (err) {
      // Ignore service worker API errors.
    }

    try {
      if ('caches' in window && window.caches && window.caches.keys) {
        tasks.push(
          window.caches
            .keys()
            .then(function (keys) {
              var pending = [];
              for (var i = 0; i < keys.length; i += 1) {
                if (isFinansCacheName(keys[i])) {
                  pending.push(window.caches.delete(keys[i]));
                }
              }
              return Promise.allSettled(pending);
            })
            .catch(function () {}),
        );
      }
    } catch (err) {
      // Ignore cache storage errors.
    }

    clearFinansSessionKeys();

    Promise.allSettled(tasks).finally(function () {
      window.location.reload();
    });
  }

  function revealFallback() {
    if (window.__FINANS_BOOTED__ === true) return;
    var el = document.getElementById('finans-boot-fallback');
    if (!el) return;
    el.classList.add('finans-boot-fallback--visible');

    var btn = document.getElementById('finans-boot-refresh-cache');
    if (btn && !btn.dataset.wired) {
      btn.hidden = false;
      btn.dataset.wired = '1';
      btn.addEventListener('click', function () {
        refreshFinansCacheAndReload(btn);
      });
    }
  }

  window.addEventListener(
    'error',
    function (event) {
      if (window.__FINANS_BOOTED__ === true) return;
      var target = event && event.target;
      if (target && target.tagName === 'SCRIPT') {
        revealFallback();
      }
    },
    true,
  );

  window.setTimeout(function () {
    if (window.__FINANS_BOOTED__ !== true) {
      revealFallback();
    }
  }, FALLBACK_TIMEOUT_MS);
})();
