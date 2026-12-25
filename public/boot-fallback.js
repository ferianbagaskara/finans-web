(function () {
  var BASE_PATH = '/finerra/';
  var BASE_NO_SLASH = '/finerra';
  var BASE_SEGMENT = 'finerra';
  var STORAGE_PREFIXES = ['finerra-', 'finerra:'];
  var FALLBACK_TIMEOUT_MS = 5000;

  try {
    if (window.localStorage) {
      var storedTheme = window.localStorage.getItem('finerra-theme');
      if (storedTheme === 'dark') {
        document.documentElement.classList.add('dark');
      }
    }
  } catch (err) {
    // Ignore blocked localStorage.
  }

  function isFinerraStorageKey(key) {
    if (typeof key !== 'string') return false;
    for (var i = 0; i < STORAGE_PREFIXES.length; i += 1) {
      if (key.indexOf(STORAGE_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function isFinerraCacheName(name) {
    if (typeof name !== 'string') return false;
    return (
      name.indexOf('finerra-') === 0 ||
      name.indexOf(BASE_PATH) !== -1 ||
      name.indexOf(BASE_SEGMENT) !== -1
    );
  }

  function isFinerraScope(scope) {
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

  function clearFinerraSessionKeys() {
    try {
      var store = window.sessionStorage;
      if (!store) return;
      var keys = [];
      for (var i = 0; i < store.length; i += 1) {
        var key = store.key(i);
        if (key !== null && isFinerraStorageKey(key)) {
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

  function refreshFinerraCacheAndReload(button) {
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
                if (isFinerraScope(regs[i].scope)) {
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
                if (isFinerraCacheName(keys[i])) {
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

    clearFinerraSessionKeys();

    Promise.allSettled(tasks).finally(function () {
      window.location.reload();
    });
  }

  function revealFallback() {
    if (window.__FINERRA_BOOTED__ === true) return;
    var el = document.getElementById('finerra-boot-fallback');
    if (!el) return;
    el.classList.add('finerra-boot-fallback--visible');

    var btn = document.getElementById('finerra-boot-refresh-cache');
    if (btn && !btn.dataset.wired) {
      btn.hidden = false;
      btn.dataset.wired = '1';
      btn.addEventListener('click', function () {
        refreshFinerraCacheAndReload(btn);
      });
    }
  }

  window.addEventListener(
    'error',
    function (event) {
      if (window.__FINERRA_BOOTED__ === true) return;
      var target = event && event.target;
      if (target && target.tagName === 'SCRIPT') {
        revealFallback();
      }
    },
    true,
  );

  window.setTimeout(function () {
    if (window.__FINERRA_BOOTED__ !== true) {
      revealFallback();
    }
  }, FALLBACK_TIMEOUT_MS);
})();
