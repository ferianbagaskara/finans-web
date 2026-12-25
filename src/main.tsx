import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './styles/index.css';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initLanguage } from './i18n';
import { registerPreloadErrorRecovery } from './lib/recovery';
import { initTheme } from './lib/theme';
import { isPersistentKvAvailable } from './storage/kv';
import { canSafelyReloadForDeployment, useFinerraStore } from './store/useFinerraStore';

registerPreloadErrorRecovery({
  canSafelyReload: () =>
    canSafelyReloadForDeployment(useFinerraStore.getState(), isPersistentKvAvailable()),
});
initTheme();
initLanguage();

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
  window.__FINERRA_BOOTED__ = true;
}
